export type StrategyPreset = "balanced" | "aggressive" | "economy" | "survival";

export interface OpenRouterConfig {
  apiKey: string;
  model: string;
  customModel: string;
  decisionIntervalMs: number;
  visionEnabled: boolean;
  useServerProxy: boolean;
  temperature: number;
  strategy: StrategyPreset;
}

export interface ModelOption {
  id: string;
  label: string;
  provider: string;
  supportsVision: boolean;
  speedTag: string;
}

export const OPENROUTER_MODELS: ModelOption[] = [
  {
    id: "google/gemini-3.8-flash",
    label: "Gemini 3.8 Flash",
    provider: "Google",
    supportsVision: true,
    speedTag: "极速多模态",
  },
  {
    id: "deepseek/deepseek-v4.1-flash-1214",
    label: "DeepSeek V4.1 Flash",
    provider: "DeepSeek",
    supportsVision: true,
    speedTag: "超低成本推荐",
  },
  {
    id: "openai/gpt-6-luna",
    label: "GPT-6 Luna",
    provider: "OpenAI",
    supportsVision: true,
    speedTag: "极速高智商",
  },
  {
    id: "anthropic/claude-haiku-5.5",
    label: "Claude Haiku 5.5",
    provider: "Anthropic",
    supportsVision: true,
    speedTag: "精准策略",
  },
  {
    id: "qwen/qwen4-35b-a3b",
    label: "Qwen4 35B A3B",
    provider: "Alibaba",
    supportsVision: true,
    speedTag: "中文超便宜",
  },
  {
    id: "openai/gpt-4o-mini",
    label: "GPT-4o Mini",
    provider: "OpenAI",
    supportsVision: true,
    speedTag: "经典稳定",
  },
  {
    id: "openrouter/free",
    label: "OpenRouter Free 路由",
    provider: "OpenRouter",
    supportsVision: true,
    speedTag: "免费试玩",
  },
  {
    id: "openrouter/auto",
    label: "OpenRouter Auto 路由",
    provider: "OpenRouter",
    supportsVision: true,
    speedTag: "自动选优",
  },
];

const DEPRECATED_MODEL_MAP: Record<string, string> = {
  "google/gemini-2.5-flash": "google/gemini-3.8-flash",
  "google/gemini-2.0-flash-001": "google/gemini-3.8-flash",
  "anthropic/claude-3.5-haiku": "anthropic/claude-haiku-5.5",
  "deepseek/deepseek-chat-v3-0324": "deepseek/deepseek-v4.1-flash-1214",
  "meta-llama/llama-3.3-70b-instruct": "qwen/qwen4-35b-a3b",
  "qwen/qwen-2.5-72b-instruct": "qwen/qwen4-35b-a3b",
};

export const STRATEGY_LABELS: Record<
  StrategyPreset,
  { name: string; promptHint: string }
> = {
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

export const DEFAULT_OPENROUTER_CONFIG: OpenRouterConfig = {
  apiKey: "",
  model: "google/gemini-3.8-flash",
  customModel: "",
  decisionIntervalMs: 2400,
  visionEnabled: false,
  useServerProxy: false,
  temperature: 0.3,
  strategy: "balanced",
};

const STORAGE_KEY = "ai_arcade_openrouter_config_v1";

export function loadOpenRouterConfig(): OpenRouterConfig {
  if (typeof window === "undefined") return DEFAULT_OPENROUTER_CONFIG;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_OPENROUTER_CONFIG;
    const parsed = JSON.parse(raw) as Partial<OpenRouterConfig>;
    const merged: OpenRouterConfig = {
      ...DEFAULT_OPENROUTER_CONFIG,
      ...parsed,
    };
    if (merged.model && DEPRECATED_MODEL_MAP[merged.model]) {
      merged.model = DEPRECATED_MODEL_MAP[merged.model];
      saveOpenRouterConfig(merged);
    }
    return merged;
  } catch {
    return DEFAULT_OPENROUTER_CONFIG;
  }
}

export interface LiveOpenRouterModel {
  id: string;
  name: string;
  isFree: boolean;
  supportsVision: boolean;
}

export async function fetchLiveOpenRouterModels(): Promise<LiveOpenRouterModel[]> {
  const res = await fetch("https://openrouter.ai/api/v1/models");
  if (!res.ok) {
    throw new Error(`无法拉取 OpenRouter 模型列表 (HTTP ${res.status})`);
  }
  const json = (await res.json()) as {
    data?: Array<{
      id: string;
      name?: string;
      pricing?: { prompt?: string };
      architecture?: { input_modalities?: string[] };
    }>;
  };
  const list = json.data ?? [];
  return list
    .filter((m) => m.id && !m.id.endsWith(":batch") && !m.id.endsWith(":tee"))
    .map((m) => ({
      id: m.id,
      name: m.name || m.id,
      isFree: m.id.endsWith(":free") || m.id === "openrouter/free" || m.pricing?.prompt === "0",
      supportsVision: Boolean(
        m.architecture?.input_modalities?.includes("image")
      ),
    }));
}

export function saveOpenRouterConfig(config: OpenRouterConfig): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore quota errors
  }
}

export function getActiveModel(config: OpenRouterConfig): string {
  const custom = config.customModel.trim();
  return custom.length > 0 ? custom : config.model;
}

export interface AIDecisionRequest {
  config: OpenRouterConfig;
  systemPrompt: string;
  statePrompt: string;
  imageDataUrl?: string | null;
  directOnly?: boolean;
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
function extractAction(text: string): Record<string, unknown> | null {
  const trimmed = text.trim();
  const fenced = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  try {
    const obj = JSON.parse(fenced?.[1] ?? trimmed);
    return obj && typeof obj === "object" && !Array.isArray(obj) &&
      typeof obj.action === "string" && obj.action.trim() ? obj : null;
  } catch {
    return null;
  }
}

interface Completion {
  model?: string;
  error?: { message?: string } | string;
  choices?: Array<{
    finish_reason?: string;
    error?: { message?: string };
    message?: { content?: string | {type: string; text?: string}[]; refusal?: string };
  }>;
  usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
}

async function callOpenRouterEndpoint(
  payload: Record<string, unknown>,
  apiKey: string,
  useServerProxy: boolean,
  signal?: AbortSignal,
  directOnly = false
): Promise<Response> {
  const doDirect = async () =>
    fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey.trim()}`,
        "HTTP-Referer":
          typeof window !== "undefined" ? window.location.origin : "https://ai-arcade.vercel.app",
        "X-Title": "AI Arcade Autonomous Gaming",
      },
      body: JSON.stringify(payload),
      signal,
    });

  const doProxy = async () =>
    fetch("/api/openrouter", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-openrouter-key": apiKey.trim(),
      },
      body: JSON.stringify(payload),
      signal,
    });

  if (directOnly) return doDirect();
  if (useServerProxy) {
    return doProxy();
  }

  try {
    return await doDirect();
  } catch (err) {
    if (signal?.aborted) throw err;
    // Automatic fallback to same-origin Next.js proxy if direct CORS/network fails
    return doProxy();
  }
}

export async function requestAIDecision(
  req: AIDecisionRequest
): Promise<AIDecisionResult> {
  const { config, systemPrompt, statePrompt, imageDataUrl, signal } = req;
  const apiKey = config.apiKey.trim();
  if (!apiKey) {
    throw new Error("请先配置 OpenRouter API Key 后再启动 AI 自动游玩。");
  }

  const model = getActiveModel(config);
  const strategyHint = STRATEGY_LABELS[config.strategy]?.promptHint ?? "";

  const startedAt = performance.now();
  let promptTokens = 0, completionTokens = 0, totalTokens = 0;
  let jsonMode = true;
  let retried = false;
  // One retry for malformed output, using exactly the same turn and abort signal.
  // A provider rejecting JSON mode before inference can fall back to plain text once.
  while (true) {
    signal?.throwIfAborted();
    const instruction = retried
      ? "上次输出不完整。重新选择，仅输出必要的动作字段，省略 reasoning，不要使用代码块。"
      : "仅输出一个 JSON 动作对象，不要使用代码块。reasoning 可选，限一句短句。";
    const text = `${statePrompt}\n\n[战术风格偏好] ${strategyHint}\n${instruction}`;
    const content = config.visionEnabled && imageDataUrl
      ? [{ type: "text", text }, { type: "image_url", image_url: { url: imageDataUrl } }]
      : text;
    const res = await callOpenRouterEndpoint({
      model,
      temperature: retried ? 0 : config.temperature,
      max_tokens: retried ? 2048 : 1024,
      ...(jsonMode ? { response_format: { type: "json_object" } } : {}),
      messages: [{ role: "system", content: systemPrompt }, { role: "user", content }],
    }, apiKey, config.useServerProxy, signal, req.directOnly);
    const data: Completion = await res.json().catch(() => ({}));
    signal?.throwIfAborted();
    const choice = data.choices?.[0];
    const error = typeof data.error === "string" ? data.error : data.error?.message;
    if (!res.ok || data.error || choice?.error || choice?.finish_reason === "error") {
      const detail = error || choice?.error?.message || "服务未返回可用结果";
      if (jsonMode && [400, 404, 422].includes(res.status) &&
          /response[_ ]?format|json[_ ]?(object|mode)|structured outputs?/i.test(detail)) {
        jsonMode = false;
        continue;
      }
      throw new Error(`OpenRouter 调用失败 (${res.status}): ${detail}`);
    }
    const usage = data.usage;
    const tokens = usage?.total_tokens ?? ((usage?.prompt_tokens ?? 0) + (usage?.completion_tokens ?? 0));
    totalTokens += tokens;
    promptTokens += usage?.prompt_tokens ?? 0;
    completionTokens += usage?.completion_tokens ?? 0;
    req.onUsage?.(tokens);
    if (choice?.message?.refusal || choice?.finish_reason === "content_filter") {
      throw new Error("模型拒绝了本次请求，已暂停托管。");
    }
    const response = choice?.message?.content;
    const rawText = Array.isArray(response)
      ? response.filter(part => part.type === "text").map(part => part.text).join("")
      : typeof response === "string" ? response : "";
    const truncated = choice?.finish_reason === "length";
    const action = truncated ? null : extractAction(rawText);
    if (action) {
      return {
        action, rawText, retried, model: data.model ?? model, promptTokens, completionTokens, totalTokens,
        latencyMs: Math.round(performance.now() - startedAt),
      };
    }
    if (retried) {
      const reason = truncated ? "模型回复被截断" : "未收到完整的 JSON 动作";
      throw new Error(reason + "，自动重试一次后仍未成功。未执行动作，请继续托管或更换模型。");
    }
    retried = true;
  }
}

export async function testOpenRouterConnection(
  apiKey: string,
  model: string,
  useServerProxy: boolean
): Promise<{ ok: boolean; message: string; latencyMs: number }> {
  const cleanKey = apiKey.trim();
  if (!cleanKey) {
    return { ok: false, message: "请输入 OpenRouter API Key", latencyMs: 0 };
  }

  const startedAt = performance.now();
  try {
    const res = await callOpenRouterEndpoint(
      {
        model,
        max_tokens: 24,
        temperature: 0,
        messages: [
          {
            role: "user",
            content: 'Reply ONLY with JSON: {"status":"ready"}',
          },
        ],
      },
      cleanKey,
      useServerProxy
    );
    const latencyMs = Math.round(performance.now() - startedAt);
    if (!res.ok) {
      let detail = `HTTP ${res.status}`;
      try {
        const j = (await res.json()) as { error?: { message?: string } | string };
        detail =
          typeof j.error === "string" ? j.error : j.error?.message ?? detail;
      } catch {
        // ignore
      }
      return { ok: false, message: `连接失败：${detail}`, latencyMs };
    }
    return {
      ok: true,
      message: `连接成功！模型 ${model} 已就绪 (${latencyMs}ms)`,
      latencyMs,
    };
  } catch (err) {
    const latencyMs = Math.round(performance.now() - startedAt);
    return {
      ok: false,
      message: `网络错误：${err instanceof Error ? err.message : String(err)}`,
      latencyMs,
    };
  }
}
