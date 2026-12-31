import {
  bubbleFormat,
  bubblePrompt,
  bubbleSequence,
  bubbleSituation,
  continuation,
  GeminiBudget,
} from "./bubble-plans";
import { fastRouterEffort, geminiReasoning, accountIssue, type Account } from "./platforms";
import { generate, ModelError, type Receipt } from "./generate";
import type { DataConnection } from "peerjs";
import { arenaOrder, arenaPrompt, arenaSituation, isArena, orderFormat } from "./arena-orders";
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
  stats?: string[];
  situation?: string;
  burning?: boolean;
  loot?: boolean[];
  finished: boolean;
  winner: number;
};
type Pilot = {
  requested?: string;
  reported?: string;
  missing: number;
  unexpectedReasoning?: boolean;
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
  model?: string;
  ms: number;
  tokens: number | null;
  tuning?: string;
  breakdown?: string;
};
const pilot = (): Pilot => ({
  plan: null,
  calls: 0,
  missing: 0,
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
  if (isArena(game)) {
    const order = arenaOrder(cleanAnswer(text));
    if (order !== null) return [order];
    // A legacy single digit selects the original movement and default attack.
    const legacy = parsePlan(text, tactics.slice(0, 4));
    return legacy === null ? null : [legacy];
  }
  const plan = parsePlan(text, tactics);
  return plan === null ? null : [plan];
}

// Dynamic router IDs select a pool by design. Fixed IDs must be confirmed
// by the provider, allowing routing modifiers and a resolved snapshot date.
export function modelIssue(requested: string, actual?: string) {
  const id = requested.trim().toLowerCase().split(":")[0];
  if (id.startsWith("~") || ["openrouter/free", "openrouter/auto"].includes(id)) return "";
  if (!actual) return "平台未回传型号";
  const resolved = actual.toLowerCase().split(":")[0];
  return id === resolved || id === resolved.replace(/-\d{4}-?\d{2}-?\d{2}$/, "") ? "" : "平台型号不匹配";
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
  private structured = [false, false];
  private recovery = [false, false];
  private budgets = [new GeminiBudget(), new GeminiBudget()];
  private recent: number[][] = [[], []];
  private shortTimer?: ReturnType<typeof setTimeout>;
  private shortUntil?: number;
  private followUps: (FollowUp | null)[] = [null, null];
  private lastRead: (number[] | undefined)[] = [];
  private readonly protocol: string;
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
    this.protocol = (isArena(game) ? "gg-rt6-" : "gg-rt4-") + game;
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
      const previous = this.view.board;
      this.update({ board: b, elapsed, phase: b.turn ? "playing" : "idle" });
      if (
        previous &&
        (this.game === "hockey" || this.game === "strike" || this.game === "apex" || this.game === "corsair")
      ) {
        const event = { hockey: "进球", strike: "击倒", apex: "完成圈数", corsair: "运宝到港" }[this.game];
        for (const scorer of [0, 1]) {
          if (b.scores[scorer] <= previous.scores[scorer]) continue;
          const plan = this.view.pilots[scorer].plan;
          this.change(
            scorer,
            {},
            event + " " + b.scores.join(" : ") + (plan === null ? "" : "　" + games[this.game].tactics[plan]),
          );
        }
      }
      if (!b.turn) return;
      if (b.finished) {
        if (b.winner !== 0 && b.winner !== 1) return this.end("游戏结算异常");
        return this.end("对局结束 · " + sides[b.winner] + "获胜", false);
      }
      if (this.mode === "host" && !this.view.offline && !this.channel?.open) return this.offline();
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
        if (this.mode !== "host" || c.label !== this.protocol) return c.close();
        bind(c);
      });
      peer.on("open", (id) => {
        if (this.mode === "host") {
          this.deadline(600000, "邀请已过期，请创建新房间");
          this.update({ invite: location.origin + location.pathname.split("/battle")[0] + "/battle#" + this.game + "/" + id });
        } else bind(peer.connect(room, { reliable: true, serialization: "json", label: this.protocol }));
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
    this.seats = seats.map((seat) => ({ ...seat, model: seat.model.trim() }));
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
    // Either renderer can finish first. Check the in-flight frame for a
    // winner before declaring the other player offline and cancelling usage.
    if (this.busy || (this.mode === "guest" && this.queue.length)) {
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
    if (this.queue.length <= 1 && (this.mode === "local" || this.channel?.open))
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
      model: this.view.pilots[side].reported,
      ms: Math.round(performance.now() - this.started[side]),
      tokens,
      breakdown,
      tuning,
    };
  }
  private cancelPending(reason: string) {
    this.requests.abort();
    this.view.pilots.forEach((p, side) => {
      if (p.thinking)
        this.change(side, { thinking: false, missing: p.missing + 1 }, reason, this.measurement(side, null));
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
    this.change(side, {
      requested: account.model,
      reported: undefined,
      thinking: true,
      calls: this.view.pilots[side].calls + 1,
    });
    const timeout = AbortSignal.timeout(5500);
    const signal = AbortSignal.any([this.requests.signal, timeout]);
    const meta = games[this.game];
    const bubble = this.game === "bubble";
    const arena = isArena(this.game) ? this.game : null;
    const reasoning = geminiReasoning(account);
    const effort = account.provider === "openrouter" && fastRouterEffort(account.model);
    const compact = account.provider === "deepseek" || effort === "none";
    const mini = account.provider === "openrouter" && /^openai\/gpt-5\.4-mini(?:$|:|-\d)/.test(account.model);
    const structured = mini && bubble && this.structured[side];
    const recovery = this.recovery[side];
    this.recovery[side] = false;
    const adaptive =
      reasoning && "effort" in reasoning && reasoning.effort !== "none" ? reasoning.effort : undefined;
    const budget = this.budgets[side];
    const limit = adaptive ? budget.limit(adaptive) : compact ? (recovery ? 32 : 16) : recovery ? 224 : 128;
    const tuning =
      reasoning || effort
        ? "请求推理 " + (reasoning?.effort ?? reasoning?.max_tokens ?? effort) + " · 输出上限 " + limit
        : undefined;
    const pilot = this.view.pilots[side];
    const stalled = !opening && board.scores[side] === this.previousScore[side];
    let breakdown: string | undefined;
    let used: number | null = null;
    let invalid = "";
    let retryOpening = false;
    let receipt: Receipt = {};
    let modelError = "";
    let sent = false;
    const record = () => {
      used = receipt.total ?? null;
      if (receipt.input !== undefined && receipt.output !== undefined)
        breakdown =
          "输入 " +
          receipt.input +
          " · 输出 " +
          receipt.output +
          (receipt.reasoning === undefined ? "" : "（含推理 " + receipt.reasoning + "）");
      this.change(side, {
        reported: receipt.model,
        tokens: pilot.tokens + (used ?? 0),
        missing: pilot.missing + Number(sent && used === null),
        ...(receipt.reasoning !== undefined ? { reasoning: (pilot.reasoning ?? 0) + receipt.reasoning } : {}),
        ...(receipt.reasoning && effort === "none" ? { unexpectedReasoning: true } : {}),
      });
    };
    const settle = () => {
      const status = !sent ? "未发出" : used === null ? "结算用量未回传" : "赛后补记用量";
      this.change(side, { thinking: false, status }, status, this.measurement(side, used, breakdown, tuning));
    };
    try {
      const answer = await generate({
        account,
        beforeSend: () => {
          this.abort.signal.throwIfAborted();
          if (this.shortUntil !== undefined && performance.now() >= this.shortUntil) throw Error();
          sent = true;
        },
        onReceipt: (value) => {
          receipt = value;
        },
        signal,
        fast: true,
        directOnly: true,
        proxy: false,
        jsonMode: false,
        temperature: bubble ? 0.55 : 0.25,
        limit,
        routerReasoning: reasoning ?? (mini && effort ? { effort } : undefined),
        routerFormat: structured ? bubbleFormat : undefined,
        system: bubble
          ? structured
            ? bubblePrompt + " in JSON field plan."
            : bubblePrompt
          : arena
            ? arenaPrompt[arena] + orderFormat + (retry ? "禁止解释。" : "")
            : meta.name +
              "。选取胜战术，只回一个数字。" +
              meta.tactics.map((label, i) => i + label).join(" ") +
              (retry ? " 严格仅输出0、1、2或3，不要解释。" : ""),
        text: bubble
          ? bubbleSituation(board.hints[side], this.recent[side], stalled)
          : arena
            ? arenaSituation(
                arena,
                board.scores,
                board.hints,
                this.view.pilots.map((p) => p.plan),
                side,
                this.lastRead[side],
              )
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
      if (account.provider === "openrouter") modelError = modelIssue(account.model, receipt.model);
      if (modelError) throw Error();
      const plans = parseCommands(answer.rawText, this.game, answer.truncated);
      if (!answer.refused && adaptive)
        budget.observe(
          limit,
          answer.completionTokens,
          answer.reasoningTokens,
          answer.truncated || !answer.rawText.trim(),
        );
      this.change(side, { clipped: pilot.clipped + Number(answer.truncated) });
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
      if (mini && bubble && !plans && !answer.refused) this.structured[side] = true;
      if (invalid || !plans) throw Error();
      record();
      if (this.abort.signal.aborted) return settle();
      if (arena) this.lastRead[side] = board.scores;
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
      record();
      if (this.abort.signal.aborted) return settle();
      const code = error instanceof ModelError ? error.status : undefined;
      const reason =
        modelError ||
        (timeout.aborted
          ? "响应超时"
          : code
            ? "HTTP " + code
            : invalid ||
              (error instanceof ModelError && error.message.includes("无法解析")
                ? "响应格式异常"
                : "请求失败"));
      const unsupported = structured && !!code && [400, 404, 422].includes(code);
      if (unsupported) this.structured[side] = false;
      const disable =
        !!modelError || (!unsupported && !!code && [400, 401, 402, 403, 404, 422].includes(code));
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
    // Stop the simulation and all new sends. Let in-flight requests finish
    // under their original deadline for usage only; never apply late orders.
    this.abort.abort();
    this.port?.close();
    this.seats = [];
    this.queue = [];
    this.update({
      phase: "done",
      message,
      connected: false,
      invite: "",
    });
  }
  leave() {
    this.cancelPending("离开取消");
    this.end("已离开对局");
  }
}
