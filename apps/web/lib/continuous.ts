import { ModelError } from "./generate";

// Per player, per match. Avoid repeatedly billing a failing model or hammering a rate-limited API.
export class Recovery {
  private failures = 0;
  private skip = 0;
  private reason = "";

  next() {
    if (!this.skip) return "";
    this.skip--;
    return this.reason;
  }
  success() {
    this.failures = this.skip = 0;
    this.reason = "";
  }
  fail(error: unknown, timeout: boolean, invalid: string) {
    const code = error instanceof ModelError ? error.status : undefined;
    this.failures++;
    if (code && [401, 402, 403, 404].includes(code)) {
      this.skip = Infinity;
      return (this.reason = "HTTP " + code + " · 本局停用该接口");
    }
    this.skip = code === 429 ? 5 : this.failures >= 2 ? Math.min(8, 2 ** (this.failures - 1)) : 0;
    this.reason = "接口冷却";
    return timeout ? "超时" : code ? "HTTP " + code : error instanceof ModelError ? "请求失败" : invalid;
  }
}
export const duelWait = 5000;
