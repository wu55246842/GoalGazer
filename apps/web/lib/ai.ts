import { generate, ModelError } from "./generate";
import { protocols, isProvider, newAccount, type Account } from "./platforms";

export type StrategyPreset = "balanced" | "aggressive" | "economy" | "survival";

export interface AIConfig extends Account {
  decisionIntervalMs: number;
  visionEnabled: boolean;
  useServerProxy: boolean;
  temperature: number;
  strategy: StrategyPreset;
}

export const STRATEGY_LABELS: Record<StrategyPreset, { name: string; promptHint: string }> = {
  balanced: {
    name: "均衡稳健",
    promptHint: "在进攻输出、防御生存与资源效率之间保持均衡，优先消除最大威胁。",
  },
  aggressive: {
    name: "激进进攻",
    promptHint: "采取高输出、高风险的激进战术，优先建造/选择最高 DPS 火力与集火核心目标。",
  },
  economy: {
    name: "经济运营",
    promptHint: "注重性价比与后期滚雪球，优先升级核心火力点位或选择经济/成长类增益。",
  },
  survival: {
    name: "生存优先",
    promptHint: "把零漏怪/保血量放在第一位，积极使用减速控制、风筝后撤、换弹和捡血包。",
  },
};

export const DEFAULT_CONFIG: AIConfig = {
  ...newAccount("openrouter"),
  model: "google/gemini-3.8-flash",
  decisionIntervalMs: 2400,
  visionEnabled: false,
  useServerProxy: false,
  temperature: 0.3,
  strategy: "balanced",
};

const STORAGE_KEY = "ai_arcade_llm_config_v2";
const LEGACY_KEY = "ai_arcade_openrouter_config_v1";

export function loadConfig(): AIConfig {
  try {
    const current = localStorage.getItem(STORAGE_KEY);
    const raw = current ?? localStorage.getItem(LEGACY_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const data = JSON.parse(raw);
    // Pre-migration keys always belong to OpenRouter, even with a custom model ID.
    const provider = current ? data.provider : "openrouter";
    if (!isProvider(provider)) return DEFAULT_CONFIG;
    const model = (!current && data.customModel?.trim()) || data.model || DEFAULT_CONFIG.model;
    if (typeof model !== "string" || typeof data.apiKey !== "string") return DEFAULT_CONFIG;
    return {
      ...DEFAULT_CONFIG,
      provider,
      model,
      apiKey: data.apiKey,
      customProtocol: Object.hasOwn(protocols, data.customProtocol) ? data.customProtocol : "chat",
      baseURL: provider === "custom" && typeof data.baseURL === "string" ? data.baseURL : "",
      useServerProxy: provider !== "custom" && data.useServerProxy === true,
      visionEnabled: data.visionEnabled === true,
      strategy: Object.hasOwn(STRATEGY_LABELS, data.strategy) ? data.strategy : DEFAULT_CONFIG.strategy,
      temperature: typeof data.temperature === "number" ? data.temperature : DEFAULT_CONFIG.temperature,
      decisionIntervalMs:
        typeof data.decisionIntervalMs === "number"
          ? data.decisionIntervalMs
          : DEFAULT_CONFIG.decisionIntervalMs,
    };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export function saveConfig(config: AIConfig) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    localStorage.removeItem(LEGACY_KEY);
  } catch {
    /* Private browsing may restrict storage. */
  }
}

export interface AIDecisionRequest {
  config: AIConfig;
  systemPrompt: string;
  statePrompt: string;
  imageDataUrl?: string | null;
  directOnly?: boolean;
  duelMoves?: number[];
  extendedRetry?: boolean;
  fast?: boolean;
  onUsage?(tokens: number): void;
  signal?: AbortSignal;
}

export interface AIDecisionResult {
  action: Record<string, unknown>;
  retried: boolean;
  rawText: string;
  model: string;
  latencyMs: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

// Strip only a whole Markdown wrapper. Never complete a partial instruction or
// promote a nested object from a truncated response to an executable action.
function extractAction(text: string, moveOnly = false): Record<string, unknown> | null {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  try {
    const obj = JSON.parse(fenced?.[1] ?? trimmed);
    if (moveOnly && obj && typeof obj === "object" && Object.keys(obj).length === 1 && "move" in obj)
      return { action: "PLAY", move: obj.move };
    return obj &&
      typeof obj === "object" &&
      !Array.isArray(obj) &&
      typeof obj.action === "string" &&
      obj.action.trim()
      ? obj
      : null;
  } catch {
    return null;
  }
}

// Only fixed, locally authored diagnostics may be displayed on a shared screen.
export class DecisionError extends Error {
  constructor(
    message: string,
    readonly truncated = false,
  ) {
    super(message);
  }
}

function normalizeMove(action: Record<string, unknown>, legal: number[]) {
  const value = action.move;
  // Some providers echo the option id as a quoted decimal.
  const move = typeof value === "string" && /^(0|[1-9][0-9]*)$/.test(value) ? Number(value) : value;
  if (action.action !== "PLAY" || typeof move !== "number" || !legal.includes(move)) return null;
  return { action: "PLAY", move };
}

export async function requestAIDecision(req: AIDecisionRequest): Promise<AIDecisionResult> {
  const { config, systemPrompt, statePrompt, imageDataUrl, signal } = req;
  const apiKey = config.apiKey.trim();
  if (!apiKey) {
    throw new Error("请先填写模型平台的 API Key 后再启动 AI 自动游玩。");
  }

  const strategyHint = STRATEGY_LABELS[config.strategy]?.promptHint ?? "";

  const { duelMoves } = req;
  const extended = !!duelMoves && req.extendedRetry;
  const startedAt = performance.now();
  let promptTokens = 0,
    completionTokens = 0,
    totalTokens = 0;
  let jsonMode = true;
  let retried = false;
  // One retry for malformed output, using exactly the same turn and abort signal.
  // A provider rejecting JSON mode before inference can fall back to plain text once.
  while (true) {
    signal?.throwIfAborted();
    const instruction = retried
      ? "上次输出不完整。重新选择，仅输出必要的动作字段，省略 reasoning，不要使用代码块。"
      : "仅输出一个 JSON 动作对象，不要使用代码块。reasoning 可选，限一句短句。";
    const text =
      duelMoves && req.fast
        ? statePrompt + '\n只回 JSON {"move":编号}，选一个可用整数，无解释。'
        : duelMoves
          ? statePrompt +
            "\n" +
            (retried ? "上次回复无效，请重新选择。" : "") +
            '只输出一个 JSON 对象，格式为 {"action":"PLAY","move":整数}，move 必须选自 [' +
            duelMoves.join(",") +
            "]。不要输出解释、推理过程或其他字段。"
          : `${statePrompt}\n\n[战术风格偏好] ${strategyHint}\n${instruction}`;
    let result;
    try {
      result = await generate({
        account: config,
        system: systemPrompt,
        text,
        image: config.visionEnabled ? imageDataUrl : null,
        fast: req.fast,
        limit: req.fast
          ? config.provider === "deepseek" && duelMoves
            ? 128
            : 512
          : extended
            ? 4096
            : retried
              ? 2048
              : 1024,
        temperature: retried ? 0 : config.temperature,
        proxy: config.useServerProxy,
        directOnly: req.directOnly,
        signal,
        jsonMode,
      });
    } catch (error) {
      if (
        jsonMode &&
        error instanceof ModelError &&
        [400, 404, 422].includes(error.status ?? 0) &&
        /response[_ ]?format|json[_ ]?(object|mode)|structured outputs?/i.test(error.message)
      ) {
        jsonMode = false;
        continue;
      }
      throw error;
    }
    signal?.throwIfAborted();
    totalTokens += result.totalTokens;
    promptTokens += result.promptTokens;
    completionTokens += result.completionTokens;
    req.onUsage?.(result.totalTokens);
    if (result.refused) throw new DecisionError("模型拒绝了本次请求，已暂停托管。");
    const { model, rawText, truncated } = result;
    const parsed = truncated ? null : extractAction(rawText, !!duelMoves && req.fast);
    const action = parsed && duelMoves ? normalizeMove(parsed, duelMoves) : parsed;
    if (action) {
      return {
        action,
        rawText,
        retried,
        model,
        promptTokens,
        completionTokens,
        totalTokens,
        latencyMs: Math.round(performance.now() - startedAt),
      };
    }
    if (req.fast) throw new DecisionError(truncated ? "回复截断" : "无效动作", truncated);
    if (retried || extended) {
      if (duelMoves) {
        if (truncated) throw new DecisionError("重试后回复仍被截断，可换用能简短回答的模型。", true);
        if (!rawText.trim()) throw new DecisionError("重试后模型仍未返回可用文本，请检查模型是否支持对话。");
        if (!parsed) throw new DecisionError("重试后仍未收到完整的 JSON 动作，请换用支持 JSON 的模型。");
        throw new DecisionError("重试后仍未选择有效操作，请换用能按编号回答的模型。");
      }
      const reason = truncated ? "模型回复被截断" : "未收到完整的 JSON 动作";
      throw new Error(reason + "，自动重试一次后仍未成功。未执行动作，请继续托管或更换模型。");
    }
    retried = true;
  }
}

export async function testConnection(config: AIConfig, signal: AbortSignal) {
  const started = performance.now();
  const result = await generate({
    account: config,
    system: "Respond briefly.",
    text: 'Reply ONLY with JSON {"status":"ready"}',
    limit: 512,
    temperature: 0,
    proxy: config.useServerProxy,
    signal,
    jsonMode: false,
  });
  if (!result.rawText.trim() || result.refused || result.truncated)
    throw new Error("模型未返回完整文本，请确认模型支持对话");
  return "连接成功 · " + result.model + " · " + Math.round(performance.now() - started) + " ms";
}
