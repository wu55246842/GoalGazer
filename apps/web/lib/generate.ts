import type { LanguageModelV4, LanguageModelV4FilePart } from "@ai-sdk/provider";
import {
  protocolFor,
  accountIssue,
  endpoint,
  fastRouterEffort,
  presets,
  sendRequest,
  type Account,
} from "./platforms";

export class ModelError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
  }
}

// Totals include reasoning. Never infer a missing counter as a zero.
export type Receipt = {
  model?: string;
  total?: number;
  input?: number;
  output?: number;
  reasoning?: number;
};

function count(value: unknown) {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0 ? value : undefined;
}

export function readReceipt(
  model: unknown,
  usage: Record<string, unknown> | undefined,
  input?: number,
  output?: number,
): Receipt {
  const details = usage?.completion_tokens_details as { reasoning_tokens?: unknown } | undefined;
  input = count(usage?.prompt_tokens) ?? count(input);
  output = count(usage?.completion_tokens) ?? count(output);
  return {
    model: typeof model === "string" && /^[\w.~/:+-]{1,200}$/.test(model) ? model : undefined,
    input,
    output,
    reasoning: count(details?.reasoning_tokens ?? usage?.thoughtsTokenCount),
    total:
      count(usage?.total_tokens ?? usage?.totalTokenCount) ??
      (input !== undefined && output !== undefined ? input + output : undefined),
  };
}

type Generation = {
  onReceipt?: (receipt: Receipt) => void;
  beforeSend?: () => void;
  account: Account;
  system: string;
  text: string;
  image?: string | null;
  limit: number;
  fast?: boolean;
  routerFormat?: Record<string, import("@ai-sdk/provider").JSONValue>;
  routerReasoning?: { effort: string } | { max_tokens: number };
  temperature: number;
  jsonMode: boolean;
  proxy: boolean;
  directOnly?: boolean;
  signal?: AbortSignal;
};

async function adapter(account: Account, transport: typeof fetch): Promise<LanguageModelV4> {
  const options = { apiKey: account.apiKey.trim(), baseURL: endpoint(account), fetch: transport };
  const model = account.model.trim();
  switch (protocolFor(account)) {
    case "google": {
      const { createGoogleGenerativeAI } = await import("@ai-sdk/google");
      return createGoogleGenerativeAI(options).chat(model);
    }
    case "anthropic": {
      const { createAnthropic } = await import("@ai-sdk/anthropic");
      return createAnthropic(options).messages(model);
    }
    case "responses": {
      const { createOpenAI } = await import("@ai-sdk/openai");
      return createOpenAI(options).responses(model);
    }
    default: {
      const { createOpenAICompatible } = await import("@ai-sdk/openai-compatible");
      return createOpenAICompatible({ ...options, name: account.provider }).chatModel(model);
    }
  }
}

function screenshot(image: string): LanguageModelV4FilePart {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,/.exec(image);
  if (!match) throw new ModelError("截图格式无效");
  return { type: "file", mediaType: match[1], data: { type: "data", data: image.slice(match[0].length) } };
}

export async function generate(options: Generation) {
  const { account, signal, system, text, image, directOnly } = options;
  const issue = accountIssue(account);
  if (issue) throw new ModelError(issue);
  const { name } = presets[account.provider];
  const protocol = protocolFor(account);
  const effort = options.fast && account.provider === "openrouter" && fastRouterEffort(account.model);
  const proxy = !directOnly && options.proxy;
  let failure: ModelError | undefined;
  let received = false;
  // Keep provider errors separate from SDK exceptions, which can include a request body.
  const transport: typeof fetch = async (_url, init) => {
    signal?.throwIfAborted();
    if (typeof init?.body !== "string") throw new ModelError("请求格式无效");
    if (directOnly && account.provider === "openrouter") {
      const body = JSON.parse(init.body);
      if (body.model !== account.model.trim() || body.models || body.route)
        throw new ModelError("请求模型不一致");
    }
    options.beforeSend?.();
    let response: Response;
    try {
      response = await sendRequest(account, init.body, proxy, signal);
    } catch (e) {
      // Preserve the existing single-player OpenRouter fallback only.
      if (directOnly || proxy || signal?.aborted || account.provider !== "openrouter") throw e;
      response = await sendRequest(account, init.body, true, signal);
    }
    received = true;
    // A billed response can fail SDK validation (e.g. missing choices).
    if (options.onReceipt && account.provider === "openrouter") {
      const data = await response
        .clone()
        .json()
        .catch(() => null);
      options.onReceipt(readReceipt(data?.model, data?.usage));
    }
    if (!response.ok) {
      const data = await response
        .clone()
        .json()
        .catch(() => null);
      const reason = data?.error?.message ?? data?.error;
      const detail =
        typeof reason === "string"
          ? reason.replaceAll(account.apiKey.trim(), "***").slice(0, 240)
          : "请检查密钥、模型权限或余额";
      failure = new ModelError(name + " 调用失败 (" + response.status + ") " + detail, response.status);
    }
    return response;
  };
  try {
    const model = await adapter(account, transport);
    signal?.throwIfAborted();
    const result = await model.doGenerate({
      prompt: [
        { role: "system", content: system },
        { role: "user", content: [{ type: "text", text }, ...(image ? [screenshot(image)] : [])] },
      ],
      abortSignal: signal,
      maxOutputTokens: options.limit,
      ...(protocol === "responses"
        ? { providerOptions: { openai: { store: false } } }
        : options.fast && account.provider === "deepseek"
          ? { providerOptions: { deepseek: { thinking: { type: "disabled" } } } }
          : options.routerReasoning && account.provider === "openrouter"
            ? {
                providerOptions: {
                  openrouter: {
                    reasoning: options.routerReasoning,
                    provider: { require_parameters: true },
                    ...(options.routerFormat ? { response_format: options.routerFormat } : {}),
                  },
                },
              }
            : effort
              ? { providerOptions: { openrouter: { reasoning: { effort } } } }
              : {}),
      ...(protocol === "chat" &&
      !(directOnly && account.provider === "openrouter" && /^openai\/gpt-5/.test(account.model.trim())) &&
      !["moonshotai", "moonshotai-cn"].includes(account.provider)
        ? { temperature: options.temperature }
        : {}),
      ...(options.jsonMode && protocol !== "anthropic" ? { responseFormat: { type: "json" } } : {}),
    });
    if (failure) throw failure;
    const raw = result.response?.body as
      | { error?: unknown; choices?: { error?: unknown; message?: { refusal?: unknown } }[] }
      | undefined;
    if (options.onReceipt && account.provider !== "openrouter")
      options.onReceipt(
        readReceipt(
          result.response?.modelId,
          result.usage.raw,
          result.usage.inputTokens.total,
          result.usage.outputTokens.total,
        ),
      );
    if (raw?.error || raw?.choices?.[0]?.error || result.finishReason.unified === "error")
      throw new ModelError(name + " 未返回可用结果");
    const promptTokens = result.usage.inputTokens.total ?? 0;
    const completionTokens = result.usage.outputTokens.total ?? 0;
    const details = result.usage.raw?.completion_tokens_details as { reasoning_tokens?: number } | undefined;
    const reasoning = details?.reasoning_tokens ?? result.usage.raw?.thoughtsTokenCount;
    const reported = result.usage.raw?.total_tokens ?? result.usage.raw?.totalTokenCount;
    return {
      model: result.response?.modelId || account.model,
      rawText: result.content.map((part) => (part.type === "text" ? part.text : "")).join(""),
      truncated: result.finishReason.unified === "length",
      refused: result.finishReason.unified === "content-filter" || !!raw?.choices?.[0]?.message?.refusal,
      promptTokens,
      completionTokens,
      reasoningTokens: typeof reasoning === "number" ? reasoning : undefined,
      totalTokens: typeof reported === "number" ? reported : promptTokens + completionTokens,
    };
  } catch (error) {
    signal?.throwIfAborted();
    if (failure) throw failure;
    if (error instanceof ModelError) throw error;
    if (received) throw new ModelError(name + " 返回了无法解析的响应，请确认模型与接口协议匹配");
    const hint =
      directOnly || account.provider === "custom"
        ? "请检查平台能否从浏览器直接访问"
        : "请检查模型和网络，或尝试站内代理";
    throw new ModelError(name + " 无法完成请求，" + hint);
  }
}
