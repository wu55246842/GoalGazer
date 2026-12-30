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

type Generation = {
  account: Account;
  system: string;
  text: string;
  image?: string | null;
  limit: number;
  fast?: boolean;
  tacticChoices?: number;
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
      return createOpenAICompatible({
        ...options,
        name: account.provider,
        supportsStructuredOutputs: account.provider === "openrouter",
      }).chatModel(model);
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
    let response: Response;
    try {
      response = await sendRequest(account, init.body, proxy, signal);
    } catch (e) {
      // Preserve the existing single-player OpenRouter fallback only.
      if (directOnly || proxy || signal?.aborted || account.provider !== "openrouter") throw e;
      response = await sendRequest(account, init.body, true, signal);
    }
    received = true;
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
          : effort
            ? { providerOptions: { openrouter: { reasoning: { effort } } } }
            : {}),
      ...(protocol === "chat" && !["moonshotai", "moonshotai-cn"].includes(account.provider)
        ? { temperature: options.temperature }
        : {}),
      ...(options.tacticChoices
        ? {
            responseFormat: {
              type: "json" as const,
              name: "tactics",
              schema: {
                type: "array" as const,
                items: {
                  type: "integer" as const,
                  enum: Array.from({ length: options.tacticChoices }, (_, i) => i),
                },
                minItems: 2,
                maxItems: 2,
              },
            },
          }
        : options.jsonMode && protocol !== "anthropic"
          ? { responseFormat: { type: "json" } }
          : {}),
    });
    if (failure) throw failure;
    const raw = result.response?.body as
      | { error?: unknown; choices?: { error?: unknown; message?: { refusal?: unknown } }[] }
      | undefined;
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
