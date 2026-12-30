import { NextRequest, NextResponse } from "next/server";
import { apiTarget, isProvider, newAccount } from "@/lib/platforms";

export const dynamic = "force-dynamic";
const error = (status: number, message: string) => NextResponse.json({ error: { message } }, { status });

async function forward(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const id = params.get("provider");
  if (!isProvider(id) || id === "custom") return error(400, "Unknown provider");
  const list = request.method === "GET";
  const account = newAccount(id);
  account.apiKey = request.headers.get("x-llm-key")?.trim() || "";
  if (!account.apiKey && !(list && id === "openrouter")) return error(400, "Missing API key");
  if (id === "google" && !list) {
    const model = params.get("model") || "";
    if (!/^[\w.-]{1,128}$/.test(model)) return error(400, "Invalid model");
    account.model = model;
  }
  try {
    const { url, headers } = apiTarget(account, list);
    const upstream = await fetch(url, {
      method: request.method,
      headers,
      body: list ? undefined : await request.text(),
      redirect: "error",
      cache: "no-store",
      signal: request.signal,
    });
    return NextResponse.json(await upstream.json(), {
      status: upstream.status,
      headers: { "Cache-Control": "no-store" },
    });
  } catch {
    return error(502, "无法连接模型平台");
  }
}
export { forward as GET, forward as POST };
