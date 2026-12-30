import { fastRouterEffort, accountIssue, type Account } from "./platforms";
import { generate, ModelError } from "./generate";
import type { DataConnection } from "peerjs";
import { games, MATCH_MS, PLAN_MS, MAX_CALLS, STEP_MS, type GameID } from "./duel-catalog";
export { games, type GameID } from "./duel-catalog";
export type Mode = "local" | "host" | "guest";
export type Seat = Account;
export const sides = ["蓝方", "粉方"];
type Board = { turn: number; scores: number[]; hints: string[]; finished: boolean; winner: number };
type Pilot = {
  plan: number | null;
  calls: number;
  accepted: number;
  tokens: number;
  status: string;
  thinking: boolean;
};
type Measurement = { request: number; ms: number; tokens: number | null };
const pilot = (): Pilot => ({
  plan: null,
  calls: 0,
  accepted: 0,
  tokens: 0,
  status: "等待首条指令",
  thinking: false,
});
export type Report = {
  phase: "loading" | "idle" | "ready" | "opening" | "playing" | "done";
  connected: boolean;
  invite: string;
  opponentReady: boolean;
  offline: boolean;
  message: string;
  board?: Board;
  elapsed: number;
  pilots: Pilot[];
  log: { time: number; side: number; text: string; usage?: Measurement }[];
};
export const initial: Report = {
  phase: "loading",
  connected: false,
  invite: "",
  opponentReady: false,
  offline: false,
  message: "",
  elapsed: 0,
  pilots: [pilot(), pilot()],
  log: [],
};

export function checkSeats(seats: Seat[]) {
  if (seats.some((s) => !s.apiKey.trim() || !s.model.trim())) return "每位玩家都需要自己的密钥和模型";
  for (const seat of seats) {
    const issue = accountIssue(seat);
    if (issue) return issue;
  }
  if (seats.length === 2 && seats[0].apiKey.trim() === seats[1].apiKey.trim()) return "请使用两个不同的密钥";
  return "";
}

type Tick = { type: "tick"; n: number; plans: number[] };
type Wire = { type: "ready" | "stop" } | { type: "plan"; plan: number } | Tick;
const valid = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 0 && n < 4;

// Accept only a single unambiguous final answer, never numbers from reasoning or prose.
export function parsePlan(text: string, tactics: readonly string[]) {
  const clean = text
    .trim()
    .normalize("NFKC")
    .replace(/^```(?:json|text)?\s*([\s\S]*?)\s*```$/i, "$1")
    .replace(/^`([^`]+)`$/, "$1")
    .trim();
  const label = tactics.indexOf(clean);
  if (label >= 0) return label;
  const digit = /^(?:(?:plan|move|战术|选择)\s*[:=]?\s*)?([0-3])[。.]?$/i.exec(clean);
  if (digit) return Number(digit[1]);
  try {
    const data = JSON.parse(clean);
    const value =
      typeof data === "string"
        ? data
        : data && !Array.isArray(data) && Object.keys(data).length === 1
          ? (data.plan ?? data.move)
          : null;
    if (valid(value)) return value;
    if (typeof value === "string" && /^[0-3]$/.test(value)) return Number(value);
  } catch {}
  return null;
}

export class Match {
  private view = initial;
  private port?: MessagePort;
  private channel?: DataConnection;
  private abort = new AbortController();
  private requests = new AbortController();
  private timer?: ReturnType<typeof setTimeout>;
  private seats: Seat[] = [];
  private busy = false;
  private queue: Tick[] = [];
  private received = 0;
  private pendingPlans: (number | null)[] = [null, null];
  private started = [0, 0];
  private expandLimit = [false, false];
  private running = [false, false];
  private next = [0, 0];
  private failures = [0, 0];
  private readonly me: number;

  constructor(
    private game: GameID,
    private mode: Mode,
    private publish: (v: Report) => void,
  ) {
    this.me = Number(mode === "guest");
  }
  private update(part: Partial<Report>) {
    this.view = { ...this.view, ...part };
    this.publish(this.view);
  }
  private change(side: number, patch: Partial<Pilot>, event?: string, usage?: Measurement) {
    const pilots = this.view.pilots.slice();
    pilots[side] = { ...pilots[side], ...patch };
    const log = event
      ? [{ side, time: this.view.elapsed, text: event, usage }, ...this.view.log].slice(0, 12)
      : this.view.log;
    this.update({ pilots, log });
  }
  private deadline(ms: number, message: string) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.end(message), ms);
  }
  attach(port: MessagePort) {
    if (this.abort.signal.aborted || this.port) return port.close();
    this.port = port;
    this.deadline(20000, "游戏初始化超时，请重新载入");
    port.onmessage = ({ data: b }: { data: Board }) => {
      if (this.abort.signal.aborted) return;
      if (b?.turn !== (this.view.board?.turn ?? -1) + 1 || b.hints?.length !== 2 || (b.turn && !this.busy))
        return this.end("游戏状态异常");
      this.busy = false;
      clearTimeout(this.timer);
      const elapsed = b.turn * STEP_MS[this.game];
      this.update({ board: b, elapsed, phase: b.turn ? "playing" : "idle" });
      if (!b.turn) return;
      if (b.finished || elapsed >= MATCH_MS) {
        const [a, c] = b.scores;
        const win = b.finished ? b.winner : a === c ? -1 : Number(a < c);
        return this.end(
          (b.finished ? "对局结束" : "时间到") + " · " + (win < 0 ? "平局" : sides[win] + "获胜"),
          false,
        );
      }
      this.pump();
    };
  }
  async connect(room: string) {
    this.deadline(30000, "连接超时，请检查网络后重新邀请");
    const failed = () => this.offline();
    try {
      const { Peer } = await import("peerjs");
      if (this.abort.signal.aborted) return;
      const peer = new Peer("gg-" + crypto.randomUUID(), { debug: 0 });
      peer.on("error", failed);
      peer.on("disconnected", () => {
        if (!this.view.connected) failed();
      });
      const bind = (channel: DataConnection) => {
        if (this.channel || this.abort.signal.aborted || !["loading", "idle"].includes(this.view.phase))
          return channel.close();
        this.channel = channel;
        this.deadline(30000, "无法建立 WebRTC 连接，请更换网络后重新邀请");
        channel.on("close", failed);
        channel.on("error", failed);
        channel.on("open", () => {
          if (this.abort.signal.aborted) return;
          clearTimeout(this.timer);
          this.update({ connected: true, invite: "" });
        });
        channel.on("data", (data) => this.receive(data as Wire));
      };
      peer.on("connection", (c) => {
        if (this.mode !== "host" || c.label !== "gg-rt2-" + this.game) return c.close();
        bind(c);
      });
      peer.on("open", (id) => {
        if (this.mode === "host") {
          this.deadline(600000, "邀请已过期，请创建新房间");
          this.update({ invite: location.origin + "/battle#" + this.game + "/" + id });
        } else
          bind(peer.connect(room, { reliable: true, serialization: "json", label: "gg-rt2-" + this.game }));
      });
      this.abort.signal.addEventListener("abort", () => peer.destroy(), { once: true });
    } catch {
      failed();
    }
  }

  private send(packet: Wire) {
    if (this.mode === "local" || this.view.offline) return;
    try {
      if (!this.channel?.open) throw Error();
      this.channel.send(packet);
    } catch {
      this.offline();
    }
  }
  start(seats: Seat[]) {
    if (
      this.view.phase !== "idle" ||
      checkSeats(seats) ||
      seats.length !== (this.mode === "local" ? 2 : 1) ||
      (this.mode !== "local" && !this.view.connected)
    )
      return;
    this.seats = seats;
    this.update({ phase: "ready" });
    this.send({ type: "ready" });
    if (this.mode === "local" || this.view.opponentReady) this.begin();
    else if (!this.abort.signal.aborted) this.deadline(120000, "等待对手准备超时");
  }
  private begin() {
    if (this.abort.signal.aborted || this.view.phase !== "ready") return;
    clearTimeout(this.timer);
    this.update({ phase: "opening" });
    this.deadline(16000, "未开赛 · 首条战术等待超时");
    this.seats.forEach((seat, i) => void this.decide(this.me + i, seat, this.view.board!));
  }
  private launch() {
    if (this.view.phase !== "opening" || !this.pendingPlans.every(valid)) return;
    clearTimeout(this.timer);
    this.update({ phase: "playing" });
    this.pump();
  }
  private offline() {
    if (this.abort.signal.aborted || this.view.offline) return;
    if (this.view.phase !== "playing") return this.end("联机失败或对方已离线，请重新邀请", false);
    // The last step is already in flight when the faster renderer finishes normally.
    if (this.mode === "guest" && (this.busy || this.queue.length)) {
      this.channel = undefined;
      return;
    }
    this.cancelPending("离线取消");
    this.pendingPlans = this.view.pilots.map((p) => p.plan);
    this.seats = [];
    this.update({
      connected: false,
      offline: true,
      pilots: this.view.pilots.map((p) => ({ ...p, status: "离线续赛", thinking: false })),
    });
    if (!this.busy) this.pump();
  }
  private receive(packet: Wire) {
    if (this.abort.signal.aborted || this.view.offline || !packet || typeof packet !== "object") return;
    if (packet.type === "stop") return this.end("对方已结束对局", false);
    if (packet.type === "ready") {
      if (this.view.opponentReady || !["idle", "ready"].includes(this.view.phase)) return;
      this.update({ opponentReady: true });
      if (this.view.phase === "ready") this.begin();
      return;
    }
    if (this.view.phase !== "playing" && this.view.phase !== "opening") return;
    if (packet.type === "plan" && this.mode === "host" && valid(packet.plan)) {
      this.pendingPlans[1] = packet.plan;
      this.launch();
    }
    if (packet.type === "tick" && this.mode === "guest") {
      if (
        packet.n !== this.received ||
        !Array.isArray(packet.plans) ||
        packet.plans.length !== 2 ||
        !packet.plans.every(valid) ||
        this.queue.length >= MATCH_MS / STEP_MS[this.game]
      )
        return;
      this.received++;
      this.queue.push(packet);
      if (this.view.phase === "opening") {
        if (this.pendingPlans[1] !== packet.plans[1]) return this.end("未开赛 · 首条战术未同步");
        this.pendingPlans[0] = packet.plans[0];
        this.launch();
      } else this.pump();
    }
  }

  // One simulation clock. The host never waits for a peer decision or acknowledgement.
  // The guest replays only numeric tactics on its own copy of the deterministic engine.
  private pump() {
    if (this.busy || this.abort.signal.aborted) return;
    const board = this.view.board!;
    const guest = this.mode === "guest" && !this.view.offline;
    clearTimeout(this.timer);
    if (guest && !this.queue.length) {
      if (!this.channel?.open) return this.offline();
      this.timer = setTimeout(() => this.offline(), 1500);
      return;
    }
    this.busy = true;
    const plans = guest ? this.queue.shift()!.plans : [...this.pendingPlans];
    if (!plans.every(valid)) return this.end("缺少模型指令");
    for (const [side, plan] of plans.entries()) {
      if (plan !== this.view.pilots[side].plan) {
        const peer = this.mode !== "local" && side !== this.me;
        this.change(
          side,
          { plan, ...(peer ? { status: "好友战术" } : {}) },
          peer ? "好友采用" + games[this.game].tactics[plan] : undefined,
        );
      }
    }
    if (this.mode === "host") this.send({ type: "tick", n: board.turn, plans });
    this.port!.postMessage({ turn: board.turn, plans, catchUp: this.queue.length > 1 });
    // No model callback can advance the clock. Each side has a separate budget and abort deadline.
    if (this.queue.length <= 1 && (!guest || this.channel?.open))
      this.seats.forEach((seat, i) => {
        const side = this.me + i;
        if (
          !this.running[side] &&
          this.view.elapsed >= this.next[side] &&
          this.view.elapsed <= MATCH_MS - PLAN_MS &&
          this.view.pilots[side].calls < MAX_CALLS
        )
          void this.decide(side, seat, board);
      });
  }

  private measurement(side: number, tokens: number | null): Measurement {
    return {
      request: this.view.pilots[side].calls,
      ms: Math.round(performance.now() - this.started[side]),
      tokens,
    };
  }
  private cancelPending(reason: string) {
    this.requests.abort();
    this.view.pilots.forEach((p, side) => {
      if (p.thinking) this.change(side, { thinking: false }, reason, this.measurement(side, null));
    });
  }

  private async decide(side: number, account: Seat, board: Board, retry = false) {
    const opening = this.view.phase === "opening";
    this.running[side] = true;
    this.next[side] = this.view.elapsed + PLAN_MS;
    this.started[side] = performance.now();
    this.change(side, { thinking: true, calls: this.view.pilots[side].calls + 1 });
    const timeout = AbortSignal.timeout(5500);
    const signal = AbortSignal.any([this.requests.signal, timeout]);
    const meta = games[this.game];
    const compact =
      account.provider === "deepseek" ||
      (account.provider === "openrouter" && fastRouterEffort(account.model) === "none");
    let used: number | null = null;
    let invalid = "";
    let retryOpening = false;
    try {
      const answer = await generate({
        account,
        signal,
        fast: true,
        directOnly: true,
        proxy: false,
        jsonMode: false,
        temperature: 0.25,
        limit: this.expandLimit[side] ? (compact ? 128 : 256) : compact ? 16 : 128,
        system:
          meta.name +
          "。选取胜战术，只回一个数字。" +
          meta.tactics.map((label, i) => i + label).join(" ") +
          (retry ? " 严格仅输出0、1、2或3，不要解释。" : ""),
        text:
          "剩" +
          Math.ceil((MATCH_MS - this.view.elapsed) / 1000) +
          "秒 " +
          meta.unit +
          "我" +
          board.scores[side] +
          "敌" +
          board.scores[1 - side] +
          " " +
          board.hints[side] +
          (opening ? "" : " 当前战术" + this.view.pilots[side].plan),
      });
      signal.throwIfAborted();
      if (Number.isFinite(answer.totalTokens) && answer.totalTokens > 0) used = answer.totalTokens;
      // A truncated opening may otherwise repeat on every subsequent update.
      if (answer.truncated || !answer.rawText.trim()) this.expandLimit[side] = true;
      const plan = parsePlan(answer.rawText, meta.tactics);
      invalid = answer.refused
        ? "模型拒答"
        : answer.truncated
          ? "输出截断"
          : !answer.rawText.trim()
            ? "未返回正文"
            : plan === null
              ? "战术格式错误"
              : "";
      if (invalid || plan === null) throw Error();
      this.pendingPlans[side] = plan;
      this.failures[side] = 0;
      const pilot = this.view.pilots[side];
      this.change(
        side,
        {
          thinking: false,
          status: "模型指挥",
          accepted: pilot.accepted + 1,
          tokens: pilot.tokens + (used ?? 0),
          ...(opening ? { plan } : {}),
        },
        "采用" + meta.tactics[plan],
        this.measurement(side, used),
      );
      if (this.mode === "guest") this.send({ type: "plan", plan });
    } catch (error) {
      if (this.requests.signal.aborted) return;
      const code = error instanceof ModelError ? error.status : undefined;
      const reason = timeout.aborted
        ? "响应超时"
        : code
          ? "HTTP " + code
          : invalid ||
            (error instanceof ModelError && error.message.includes("无法解析") ? "响应格式异常" : "请求失败");
      const disable = !!code && [400, 401, 402, 403, 404, 422].includes(code);
      const count = ++this.failures[side];
      this.next[side] = disable
        ? Infinity
        : this.view.elapsed + PLAN_MS * (code === 429 ? 3 : Math.min(4, 2 ** (count - 1)));
      retryOpening =
        opening && !retry && !disable && code !== 429 && !timeout.aborted && invalid !== "模型拒答";
      const notice =
        reason +
        (opening
          ? retryOpening
            ? " · 重试首条"
            : " · 未就绪"
          : disable
            ? " · 停用接口，沿用指令"
            : " · 沿用指令");
      this.change(
        side,
        {
          thinking: false,
          status: notice,
          tokens: this.view.pilots[side].tokens + (used ?? 0),
        },
        notice,
        this.measurement(side, used),
      );
      if (opening && !retryOpening)
        return this.end("未开赛 · " + sides[side] + reason + "，请检查模型或密钥");
    } finally {
      this.running[side] = false;
    }
    if (this.requests.signal.aborted) return;
    if (retryOpening) return void this.decide(side, account, board, true);
    if (opening && this.mode !== "guest") this.launch();
  }

  end(message: string, notify = true) {
    if (this.abort.signal.aborted) return;
    clearTimeout(this.timer);
    if (notify && this.channel?.open) {
      try {
        this.channel.send({ type: "stop" });
      } catch {}
    }
    this.cancelPending("结束取消");
    this.abort.abort();
    this.port?.close();
    this.seats = [];
    this.queue = [];
    this.update({
      phase: "done",
      message,
      connected: false,
      invite: "",
      pilots: this.view.pilots.map((p) => ({ ...p, thinking: false })),
    });
  }
}
