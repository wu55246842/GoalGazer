import { bubblePrompt, bubbleSequence, bubbleSituation, continuation, GeminiBudget } from "./bubble-plans";
import { fastRouterEffort, geminiReasoning, accountIssue, type Account } from "./platforms";
import { generate, ModelError } from "./generate";
import type { DataConnection } from "peerjs";
import { games, PLAN_MS, STEP_MS, type GameID } from "./duel-catalog";
export { games, type GameID } from "./duel-catalog";
export type Mode = "local" | "host" | "guest";
export type Seat = Account;
export const sides = ["蓝方", "粉方"];
type Board = {
  turn: number;
  round: number;
  scores: number[];
  hints: string[];
  burning?: boolean;
  loot?: boolean[];
  finished: boolean;
  winner: number;
};
type Pilot = {
  plan: number | null;
  calls: number;
  accepted: number;
  source?: number;
  reasoning?: number;
  clipped: number;
  tokens: number;
  status: string;
  thinking: boolean;
};
type Measurement = {
  request: number;
  ms: number;
  tokens: number | null;
  tuning?: string;
  breakdown?: string;
};
const pilot = (): Pilot => ({
  plan: null,
  calls: 0,
  accepted: 0,
  clipped: 0,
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

type Tick = { type: "tick"; n: number; plans: number[]; opener: number };
type Wire = { type: "ready" | "stop" } | { type: "plan"; plan: number } | Tick;
const valid = (n: unknown, count: number): n is number =>
  typeof n === "number" && Number.isInteger(n) && n >= 0 && n < count;

// Accept only a single unambiguous final answer, never numbers from reasoning or prose.
function cleanAnswer(text: string) {
  return text
    .trim()
    .normalize("NFKC")
    .replace(/^```(?:json|text)?\s*([\s\S]*?)\s*```$/i, "$1")
    .replace(/^`([^`]+)`$/, "$1")
    .trim();
}

export function parsePlan(text: string, tactics: readonly string[]) {
  const clean = cleanAnswer(text);
  const label = tactics.indexOf(clean);
  if (label >= 0) return label;
  const digit = /^(?:(?:plan|move|战术|选择)\s*[:=]?\s*)?([0-9])[。.]?$/i.exec(clean);
  if (digit && valid(Number(digit[1]), tactics.length)) return Number(digit[1]);
  try {
    const data = JSON.parse(clean);
    const value =
      typeof data === "string"
        ? data
        : data && !Array.isArray(data) && Object.keys(data).length === 1
          ? (data.plan ?? data.move)
          : null;
    if (valid(value, tactics.length)) return value;
    if (typeof value === "string" && /^\d$/.test(value) && valid(Number(value), tactics.length))
      return Number(value);
  } catch {}
  return null;
}

export function parseCommands(text: string, game: GameID, truncated = false) {
  const tactics = games[game].tactics;
  if (game === "bubble") {
    const plans = bubbleSequence(cleanAnswer(text));
    if (plans) return plans;
  }
  if (truncated) return null;
  const plan = parsePlan(text, tactics);
  return plan === null ? null : [plan];
}

type FollowUp = { plans: number[]; round: number; request: number; burning: boolean };

export class Match {
  private validPlan = (n: unknown): n is number => valid(n, games[this.game].tactics.length);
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
  private opener = Math.floor(Math.random() * 2);
  private pendingPlans: (number | null)[] = [null, null];
  private started = [0, 0];
  private recovery = [false, false];
  private budgets = [new GeminiBudget(), new GeminiBudget()];
  private recent: number[][] = [[], []];
  private shortTimer?: ReturnType<typeof setTimeout>;
  private shortUntil?: number;
  private followUps: (FollowUp | null)[] = [null, null];
  private previousScore = [0, 0];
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
      if (b.finished) {
        if (b.winner !== 0 && b.winner !== 1) return this.end("游戏结算异常");
        return this.end("对局结束 · " + sides[b.winner] + "获胜", false);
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
        if (this.mode !== "host" || c.label !== "gg-rt4-" + this.game) return c.close();
        bind(c);
      });
      peer.on("open", (id) => {
        if (this.mode === "host") {
          this.deadline(600000, "邀请已过期，请创建新房间");
          this.update({ invite: location.origin + "/battle#" + this.game + "/" + id });
        } else
          bind(peer.connect(room, { reliable: true, serialization: "json", label: "gg-rt4-" + this.game }));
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
  start(seats: Seat[], short = false) {
    if (
      this.view.phase !== "idle" ||
      checkSeats(seats) ||
      seats.length !== (this.mode === "local" ? 2 : 1) ||
      (this.mode !== "local" && !this.view.connected)
    )
      return;
    if (short && this.mode === "local") {
      this.shortUntil = performance.now() + 35000;
      this.shortTimer = setTimeout(() => this.end("短测结束 · 达到时间上限"), 35000);
    }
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
    if (this.view.phase !== "opening" || !this.pendingPlans.every(this.validPlan)) return;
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
    if (packet.type === "plan" && this.mode === "host" && this.validPlan(packet.plan)) {
      this.pendingPlans[1] = packet.plan;
      this.launch();
    }
    if (packet.type === "tick" && this.mode === "guest") {
      if (
        packet.n !== this.received ||
        (packet.opener !== 0 && packet.opener !== 1) ||
        !Array.isArray(packet.plans) ||
        packet.plans.length !== 2 ||
        !packet.plans.every(this.validPlan) ||
        this.queue.length >= 256 // Bounded network backlog, independent of match duration.
      )
        return;
      this.opener = packet.opener;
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
    if (!plans.every(this.validPlan)) return this.end("缺少模型指令");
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
    if (this.mode === "host") this.send({ type: "tick", n: board.turn, plans, opener: this.opener });
    this.port!.postMessage({ turn: board.turn, plans, opener: this.opener, catchUp: this.queue.length > 1 });
    // No model callback can advance the clock. Each side has an independent cadence and abort deadline.
    if (this.queue.length <= 1 && (!guest || this.channel?.open))
      this.seats.forEach((seat, i) => {
        const side = this.me + i;
        if (this.abort.signal.aborted || this.running[side] || this.view.elapsed < this.next[side]) return;
        const next = this.followUps[side];
        this.followUps[side] = null;
        const [follow, ...rest] =
          next && next.round === board.round && (next.burning || !board.burning)
            ? continuation(next.plans, this.view.pilots[side].plan, !!board.loot?.[side])
            : [];
        if (next && follow !== undefined) {
          this.previousScore[side] = board.scores[side];
          if (rest.length) this.followUps[side] = { ...next, plans: rest };
          this.pendingPlans[side] = follow;
          this.recordOrder(side, follow);
          this.next[side] = this.view.elapsed + PLAN_MS;
          this.change(
            side,
            { status: "模型续招" },
            "执行" +
              games[this.game].tactics[follow] +
              "（来自 #" +
              next.request +
              "）" +
              (next.plans.length > 1 + rest.length ? "，已跳过重复或不可达指令" : ""),
          );
          if (guest) this.send({ type: "plan", plan: follow });
        } else void this.decide(side, seat, board);
      });
  }

  private recordOrder(side: number, plan: number) {
    this.recent[side] = [...this.recent[side].slice(-4), plan];
  }
  private measurement(side: number, tokens: number | null, breakdown?: string, tuning?: string): Measurement {
    return {
      request: this.view.pilots[side].calls,
      ms: Math.round(performance.now() - this.started[side]),
      tokens,
      breakdown,
      tuning,
    };
  }
  private cancelPending(reason: string) {
    this.requests.abort();
    this.view.pilots.forEach((p, side) => {
      if (p.thinking) this.change(side, { thinking: false }, reason, this.measurement(side, null));
    });
  }

  private async decide(side: number, account: Seat, board: Board, retry = false) {
    if (this.abort.signal.aborted) return;
    if (
      this.shortUntil !== undefined &&
      (performance.now() >= this.shortUntil || this.view.pilots[side].calls >= 2)
    )
      return this.end("短测结束 · 达到测试上限");
    const opening = this.view.phase === "opening";
    this.running[side] = true;
    this.next[side] = this.view.elapsed + PLAN_MS;
    this.started[side] = performance.now();
    this.change(side, { thinking: true, calls: this.view.pilots[side].calls + 1 });
    const timeout = AbortSignal.timeout(5500);
    const signal = AbortSignal.any([this.requests.signal, timeout]);
    const meta = games[this.game];
    const bubble = this.game === "bubble";
    const reasoning = geminiReasoning(account);
    const effort = account.provider === "openrouter" && fastRouterEffort(account.model);
    const compact = account.provider === "deepseek" || effort === "none";
    const recovery = this.recovery[side];
    this.recovery[side] = false;
    const adaptive =
      reasoning && "effort" in reasoning && reasoning.effort !== "none" ? reasoning.effort : undefined;
    const budget = this.budgets[side];
    const limit = adaptive ? budget.limit(adaptive) : compact ? (recovery ? 32 : 16) : recovery ? 224 : 128;
    const tuning = reasoning
      ? "请求推理 " + (reasoning.effort ?? reasoning.max_tokens) + " · 输出上限 " + limit
      : undefined;
    const pilot = this.view.pilots[side];
    const stalled = !opening && board.scores[side] === this.previousScore[side];
    let breakdown: string | undefined;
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
        temperature: bubble ? 0.55 : 0.25,
        limit,
        routerReasoning: reasoning,
        system: bubble
          ? bubblePrompt
          : meta.name +
            "。选取胜战术，只回一个数字。" +
            meta.tactics.map((label, i) => i + label).join(" ") +
            (retry ? " 严格仅输出0、1、2或3，不要解释。" : ""),
        text: bubble
          ? bubbleSituation(board.hints[side], this.recent[side], stalled)
          : (board.round > 1 ? "加赛" + (board.round - 1) + " " : "") +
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
      if (answer.promptTokens || answer.completionTokens)
        breakdown =
          "输入 " +
          answer.promptTokens +
          " · 输出 " +
          answer.completionTokens +
          (answer.reasoningTokens === undefined ? "" : "（含推理 " + answer.reasoningTokens + "）");
      const plans = parseCommands(answer.rawText, this.game, answer.truncated);
      if (!answer.refused && adaptive)
        budget.observe(
          limit,
          answer.completionTokens,
          answer.reasoningTokens,
          answer.truncated || !answer.rawText.trim(),
        );
      this.change(side, {
        clipped: pilot.clipped + Number(answer.truncated),
        ...(answer.reasoningTokens !== undefined
          ? { reasoning: (pilot.reasoning ?? 0) + answer.reasoningTokens }
          : {}),
      });
      if (!adaptive && !plans && !answer.refused && !recovery && (answer.truncated || !answer.rawText.trim()))
        this.recovery[side] = true;
      invalid = answer.refused
        ? "模型拒答"
        : answer.truncated && !plans
          ? "输出截断"
          : !answer.rawText.trim()
            ? "未返回正文"
            : !plans
              ? "战术格式错误"
              : "";
      if (invalid || !plans) throw Error();
      const [plan, ...follow] = plans;
      this.recordOrder(side, plan);
      this.followUps[side] = !follow.length
        ? null
        : {
            plans: follow,
            round: board.round,
            request: this.view.pilots[side].calls,
            burning: !!board.burning,
          };
      this.previousScore[side] = board.scores[side];
      this.pendingPlans[side] = plan;
      this.failures[side] = 0;
      this.change(
        side,
        {
          thinking: false,
          status: "模型指挥",
          accepted: pilot.accepted + 1,
          source: pilot.calls,
          tokens: pilot.tokens + (used ?? 0),
          ...(opening ? { plan } : {}),
        },
        "采用" +
          plans.map((p) => meta.tactics[p]).join(" → ") +
          (answer.truncated ? "（触及上限，指令完整）" : ""),
        this.measurement(side, used, breakdown, tuning),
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
        this.measurement(side, used, breakdown, tuning),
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
    clearTimeout(this.shortTimer);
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
