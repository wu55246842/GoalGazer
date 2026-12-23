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
    id: "google/gemini-2.5-flash",
    label: "Gemini 2.5 Flash",
    provider: "Google",
    supportsVision: true,
    speedTag: "极速推荐",
  },
  {
    id: "google/gemini-2.0-flash-001",
    label: "Gemini 2.0 Flash",
    provider: "Google",
    supportsVision: true,
    speedTag: "超低延迟",
  },
  {
    id: "openai/gpt-4o-mini",
    label: "GPT-4o Mini",
    provider: "OpenAI",
    supportsVision: true,
    speedTag: "稳定均衡",
  },
  {
    id: "anthropic/claude-3.5-haiku",
    label: "Claude 3.5 Haiku",
    provider: "Anthropic",
    supportsVision: false,
    speedTag: "推理精准",
  },
  {
    id: "deepseek/deepseek-chat-v3-0324",
    label: "DeepSeek V3",
    provider: "DeepSeek",
    supportsVision: false,
    speedTag: "高性价比",
  },
  {
    id: "meta-llama/llama-3.3-70b-instruct",
    label: "Llama 3.3 70B",
    provider: "Meta",
    supportsVision: false,
    speedTag: "开源强模型",
  },
  {
    id: "qwen/qwen-2.5-72b-instruct",
    label: "Qwen 2.5 72B",
    provider: "Alibaba",
    supportsVision: false,
    speedTag: "中文擅长",
  },
];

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
  model: "google/gemini-2.5-flash",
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
    return {
      ...DEFAULT_OPENROUTER_CONFIG,
      ...parsed,
    };
  } catch {
    return DEFAULT_OPENROUTER_CONFIG;
  }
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
  signal?: AbortSignal;
}

export interface AIDecisionResult {
  action: Record<string, unknown>;
  rawText: string;
  model: string;
  latencyMs: number;
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

function extractJsonObject(text: string): Record<string, unknown> {
  const trimmed = text.trim();
  // 1. Direct parse
  try {
    const parsed = JSON.parse(trimmed);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
  } catch {
    // continue
  }

  // 2. Code fence ```json ... ```
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenceMatch && fenceMatch[1]) {
    try {
      const parsed = JSON.parse(fenceMatch[1].trim());
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // continue
    }
  }

  // 3. Outermost { ... }
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start !== -1 && end > start) {
    try {
      const parsed = JSON.parse(trimmed.slice(start, end + 1));
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as Record<string, unknown>;
      }
    } catch {
      // continue
    }
  }

  throw new Error(`LLM 返回的内容不是合法 JSON：${trimmed.slice(0, 140)}`);
}

async function callOpenRouterEndpoint(
  payload: Record<string, unknown>,
  apiKey: string,
  useServerProxy: boolean,
  signal?: AbortSignal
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

  const userContent: unknown =
    config.visionEnabled && imageDataUrl
      ? [
          {
            type: "text",
            text: `${statePrompt}\n\n[战术风格偏好] ${strategyHint}\n请严格只输出一个 JSON 对象，不要包含额外解释文本。`,
          },
          {
            type: "image_url",
            image_url: { url: imageDataUrl },
          },
        ]
      : `${statePrompt}\n\n[战术风格偏好] ${strategyHint}\n请严格只输出一个 JSON 对象，不要包含额外解释文本。`;

  const payload: Record<string, unknown> = {
    model,
    temperature: config.temperature,
    max_tokens: 320,
    messages: [
      { role: "system", content: systemPrompt },
      { role: "user", content: userContent },
    ],
  };

  const startedAt = performance.now();
  const res = await callOpenRouterEndpoint(
    payload,
    apiKey,
    config.useServerProxy,
    signal
  );
  const latencyMs = Math.round(performance.now() - startedAt);

  if (!res.ok) {
    let errText = `HTTP ${res.status}`;
    try {
      const errJson = (await res.json()) as {
        error?: { message?: string } | string;
      };
      if (typeof errJson.error === "string") {
        errText = errJson.error;
      } else if (errJson.error?.message) {
        errText = errJson.error.message;
      }
    } catch {
      // ignore parse error
    }
    throw new Error(`OpenRouter 调用失败 (${res.status}): ${errText}`);
  }

  const data = (await res.json()) as {
    model?: string;
    choices?: Array<{ message?: { content?: string } }>;
    usage?: {
      prompt_tokens?: number;
      completion_tokens?: number;
      total_tokens?: number;
    };
  };

  const rawText = data.choices?.[0]?.message?.content ?? "";
  if (!rawText) {
    throw new Error("OpenRouter 返回了空内容，请检查模型是否可用。");
  }

  const action = extractJsonObject(rawText);

  return {
    action,
    rawText,
    model: data.model ?? model,
    latencyMs,
    promptTokens: data.usage?.prompt_tokens ?? 0,
    completionTokens: data.usage?.completion_tokens ?? 0,
    totalTokens: data.usage?.total_tokens ?? 0,
  };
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
