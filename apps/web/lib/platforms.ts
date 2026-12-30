import presets from "./providers.json";

export { presets };
export type Provider = keyof typeof presets;
export const protocols = {
  chat: "OpenAI Chat Completions",
  responses: "OpenAI Responses",
  anthropic: "Anthropic Messages",
  google: "Gemini generateContent",
};
export type Protocol = keyof typeof protocols;
export type Account = {
  customProtocol: Protocol;
  provider: Provider;
  apiKey: string;
  model: string;
  baseURL: string;
};
export type Model = { id: string; name: string; vision?: boolean; free?: boolean };

// Reuse public capabilities from the model picker. No discovery requests on the match clock.
const routerEfforts = new Map<string, string | null>();
const budgetModels = new Set<string>();

// Only request a numeric reasoning budget when the router explicitly advertises it.
// Mandatory effort-only models can reject 'none' or silently map a budget to a level.
export function geminiReasoning(account: Account) {
  const id = account.model.trim().toLowerCase();
  if (account.provider !== "openrouter" || !/^~?google\/gemini-/.test(id)) return;
  const effort = fastRouterEffort(id);
  if (effort === "none") return { effort } as const;
  if (budgetModels.has(id) || budgetModels.has(id.split(":")[0])) return { max_tokens: 64 } as const;
  if (effort) return { effort } as const;
}
export function fastRouterEffort(model: string) {
  const id = model.trim();
  if (routerEfforts.has(id)) return routerEfforts.get(id);
  // Saved seats and typed IDs skip model discovery. Mirror the lowest supported
  // effort for known text models, without guessing for new/unknown variants.
  const base = id.toLowerCase().split(":")[0];
  if (routerEfforts.has(base)) return routerEfforts.get(base);
  if (/^openai\/gpt-5\.4-mini(?:-\d{4}-?\d{2}-?\d{2})?$/.test(base)) return "none";
  if (/^deepseek\/deepseek-v4(?:[.-]|$)/.test(base)) return "none";
  const gemini = /^~?google\/gemini-(.+)$/.exec(base)?.[1];
  if (!gemini) return null;
  if (/^(3-flash-preview|3\.1-flash-lite(?:-\d{4}-?\d{2}-?\d{2})?)$/.test(gemini)) return "none";
  if (/^(3\.5-flash(-lite)?|3\.6-flash|flash-latest|helium(-latest)?)$/.test(gemini)) return "minimal";
  if (
    /^(3\.[78]-flash|3\.1-pro-preview(-customtools)?|4-(carbon|neon|argon|hydrogen)|(carbon|neon|pro)-latest)$/.test(
      gemini,
    )
  )
    return "low";
  return null;
}

export function isProvider(id: unknown): id is Provider {
  return typeof id === "string" && Object.prototype.hasOwnProperty.call(presets, id);
}

export function newAccount(provider: Provider): Account {
  return { provider, customProtocol: "chat", apiKey: "", model: presets[provider].model, baseURL: "" };
}

export function protocolFor(account: Account) {
  return account.provider === "custom" ? account.customProtocol : presets[account.provider].protocol;
}

export function endpoint(account: Account) {
  if (!isProvider(account.provider)) throw new Error("请选择平台");
  if (account.provider !== "custom") return presets[account.provider].baseURL;
  const invalid = new Error("请输入 HTTPS 接口根地址，本机服务可使用 HTTP");
  let url: URL;
  try {
    url = new URL(account.baseURL.trim());
  } catch {
    throw invalid;
  }
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    !(url.protocol === "https:" || (local && url.protocol === "http:"))
  )
    throw invalid;
  const base = url.href.replace(/\/+$/, "");
  const suffix = { chat: "/chat/completions", responses: "/responses", anthropic: "/messages", google: "" }[
    account.customProtocol
  ];
  return suffix && base.endsWith(suffix) ? base.slice(0, -suffix.length) : base;
}

export function accountIssue(account: Account) {
  try {
    endpoint(account);
  } catch {
    return "请填写可信的 HTTPS 接口地址，本机可使用 HTTP";
  }
  if (!account.model.trim()) return "请选择模型或输入模型 ID";
  if (protocolFor(account) === "google" && !/^[\w.-]+$/.test(account.model.trim()))
    return "请填写 Gemini 模型 ID，不含 models/ 前缀";
  if (!account.apiKey.trim()) return "请填写 API Key";
  return "";
}

// The server uses only the local registry. A user-entered URL is always browser-only.
export function apiTarget(account: Account, list = false) {
  const { provider, model } = account;
  const protocol = protocolFor(account);
  const path = list
    ? "/models"
    : protocol === "google"
      ? "/models/" + model.trim() + ":generateContent"
      : protocol === "anthropic"
        ? "/messages"
        : protocol === "responses"
          ? "/responses"
          : "/chat/completions";
  const url = endpoint(account) + path;
  const headers = new Headers();
  if (!list) headers.set("Content-Type", "application/json");
  const key = account.apiKey.trim();
  if (protocol === "google") headers.set("x-goog-api-key", key);
  else if (protocol === "anthropic") {
    headers.set("x-api-key", key);
    headers.set("anthropic-version", "2023-06-01");
    if (typeof window !== "undefined") headers.set("anthropic-dangerous-direct-browser-access", "true");
  } else if (key) headers.set("Authorization", "Bearer " + key);
  return { url, headers };
}

export async function sendRequest(
  account: Account,
  body: string | undefined,
  proxy: boolean,
  signal?: AbortSignal,
) {
  const { provider, model } = account;
  const list = body === undefined;
  const { url, headers } = apiTarget(account, list);
  const init: RequestInit = {
    method: list ? "GET" : "POST",
    body,
    signal,
    redirect: "error",
    credentials: "omit",
    cache: "no-store",
    referrerPolicy: "no-referrer",
  };
  if (proxy && provider !== "custom") {
    if (provider === "openrouter" && !list)
      return fetch("/api/openrouter", {
        ...init,
        headers: { "Content-Type": "application/json", "x-openrouter-key": account.apiKey.trim() },
      });
    const params = new URLSearchParams({ provider });
    if (provider === "google" && !list) params.set("model", model.trim());
    return fetch("/api/llm?" + params, {
      ...init,
      headers: { "Content-Type": "application/json", "x-llm-key": account.apiKey.trim() },
    });
  }
  return fetch(url, { ...init, headers });
}

export async function listModels(account: Account, proxy: boolean, signal: AbortSignal): Promise<Model[]> {
  if (account.provider !== "openrouter" && !account.apiKey.trim())
    throw new Error("请先输入该平台的 API Key");
  const response = await sendRequest(account, undefined, proxy, signal);
  if (!response.ok) throw new Error("获取模型失败（HTTP " + response.status + "），可直接输入模型 ID");
  const json = await response.json();
  const rows = protocolFor(account) === "google" ? json.models : json.data;
  const models: Model[] = [];
  if (Array.isArray(rows))
    for (const row of rows) {
      if (row?.supportedGenerationMethods && !row.supportedGenerationMethods.includes("generateContent"))
        continue;
      const id = protocolFor(account) === "google" ? row?.name?.replace(/^models\//, "") : row?.id;
      if (typeof id !== "string" || !id || /:(batch|tee)$/.test(id)) continue;
      const name = row.displayName || row.display_name || row.name;
      if (account.provider === "openrouter" && row.reasoning) {
        const levels = row.reasoning.supported_efforts;
        const order = row.reasoning.mandatory ? ["minimal", "low"] : ["none", "minimal", "low"];
        if (row.reasoning.supports_max_tokens === true) budgetModels.add(id);
        else budgetModels.delete(id);
        if (levels === null || Array.isArray(levels))
          routerEfforts.set(id, order.find((level) => levels === null || levels.includes(level)) ?? null);
      }
      models.push({
        id,
        name: typeof name === "string" ? name : id,
        vision: row.architecture?.input_modalities?.includes("image"),
        free: id.endsWith(":free") || id === "openrouter/free" || row.pricing?.prompt === "0",
      });
    }
  if (!models.length) throw new Error("该接口未返回模型列表，可直接输入模型 ID");
  return models;
}
