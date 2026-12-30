import { accountIssue, type Account } from "./platforms";
import { localMove } from "./duel-moves";
import { Recovery, duelWait } from "./continuous";
import { ModelError } from "./generate";
import { DecisionError, DEFAULT_CONFIG, requestAIDecision } from "./ai";
import type { DataConnection } from "peerjs";

import { LIMIT, type GameID } from "./duel-catalog";
export { games, LIMIT, type GameID } from "./duel-catalog";
export type Mode = "local" | "host" | "guest";
export type Seat = Account;
export type Phase = "loading" | "idle" | "ready" | "playing" | "paused" | "done";
export type Board = {
  turn: number;
  rules: string;
  board: unknown;
  scores: number[];
  options: Record<number, string>[];
  finished: boolean;
  winner: number;
};
export const sides = ["蓝方", "粉方"];
export type Report = {
  phase: Phase;
  connected: boolean;
  invite: string;
  opponentReady: boolean;
  peerPaused: boolean;
  failures: { side: number; reason: string; truncated: boolean }[];
  board?: Board;
  message: string;
  tokens: number[];
  log: string[][];
  localCounts: number[];
  notices: string[];
};
export const initial: Report = {
  phase: "loading",
  connected: false,
  invite: "",
  opponentReady: false,
  peerPaused: false,
  failures: [],
  message: "",
  tokens: [0, 0],
  log: [],
  localCounts: [0, 0],
  notices: ["", ""],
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

type Wire =
  | { type: "ready" | "stop" }
  | { type: "hold"; turn: number }
  | { type: "lock"; turn: number; hash: string }
  | { type: "show"; turn: number; move: number; salt: string; local?: boolean };

function describeFailure(error: unknown) {
  if (error instanceof DecisionError) return error.message;
  if (!(error instanceof ModelError)) return "请求异常，请检查网络和模型设置。";
  const code = error.status;
  // HTTP error bodies can include the key or other private details.
  if (!code) return error.message;
  const hint =
    code === 401
      ? "密钥无效或已过期，请重新填写。"
      : code === 402
        ? "余额或可用额度不足，请检查账户。"
        : code === 403
          ? "平台拒绝访问，请检查密钥权限。"
          : code === 429
            ? "平台限流或额度不足，请稍后再试或检查余额。"
            : code === 408 || code === 504
              ? "平台响应超时，请稍后再试。"
              : code >= 500
                ? "平台暂时不可用，请稍后再试。"
                : "请检查接口地址、模型 ID 和模型权限。";
  return "HTTP " + code + " · " + hint;
}

function legal(board: Board, index: number, move: unknown): move is number {
  return (
    typeof move === "number" &&
    Number.isInteger(move) &&
    Object.prototype.hasOwnProperty.call(board.options[index], move)
  );
}

// Commit to both the move and the local board before revealing either move.
// A peer cannot change its choice after seeing ours, or send arbitrary prompt text.
async function digest(game: GameID, board: Board, side: number, move: number, salt: string) {
  const data = new TextEncoder().encode(JSON.stringify([game, board, side, move, salt]));
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256", data)), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

export class Match {
  private view = initial;
  private fast = true;
  private recovery = [new Recovery(), new Recovery()];
  private localReasons = ["", ""];
  private port?: MessagePort;
  private channel?: DataConnection;
  private abort = new AbortController();
  private timer?: ReturnType<typeof setTimeout>;
  private seats: Seat[] = [];
  private moves: number[] = [];
  private lock = "";
  private salt = "";
  private shown = false;
  private verifying = false;
  private advancing = false;
  private pending: Wire[] = [];
  private holdSent = false;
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

  private deadline(ms: number, message: string) {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.end(message), ms);
  }

  attach(port: MessagePort) {
    if (this.abort.signal.aborted || this.port) {
      port.close();
      return;
    }
    this.port = port;
    this.deadline(20000, "游戏初始化超时，请重新载入");
    port.onmessage = ({ data: board }) => {
      if (this.abort.signal.aborted) return;
      if (
        board?.turn !== (this.view.board?.turn ?? -1) + 1 ||
        !board.options?.length ||
        (board.turn && !this.advancing)
      )
        return this.end("游戏状态异常");
      this.advancing = false;
      clearTimeout(this.timer);
      this.update({ board, phase: board.turn ? "playing" : "idle" });
      if (board.finished || board.turn >= LIMIT) {
        const [a, b] = board.scores;
        const win = board.finished ? board.winner : a === b ? -1 : Number(a < b);
        return this.end(
          (board.finished ? "对局结束" : "达到回合上限") + " · " + (win < 0 ? "平局" : sides[win] + "获胜"),
          false,
        );
      }
      if (board.turn) {
        this.play();
        for (const packet of this.pending.splice(0)) void this.receive(packet);
      }
    };
  }

  async connect(room: string) {
    this.deadline(30000, "连接超时，请检查网络后重新邀请");
    const failed = () => this.end("联机失败或对方已离线，请重新邀请");
    try {
      const { Peer } = await import("peerjs");
      if (this.abort.signal.aborted) return;
      const peer = new Peer("gg-" + crypto.randomUUID(), { debug: 0 });
      peer.on("error", failed);
      peer.on("disconnected", () => {
        if (!this.view.connected) failed();
      });
      const bind = (channel: DataConnection) => {
        if (this.channel || this.abort.signal.aborted) return channel.close();
        this.channel = channel;
        this.deadline(30000, "无法建立 WebRTC 连接，请更换网络后重新邀请");
        channel.on("close", () => {
          // The other player can finish rendering the last turn a little earlier.
          if (!this.advancing) failed();
          else if (!this.abort.signal.aborted) this.channel = undefined;
        });
        channel.on("error", failed);
        channel.on("open", () => {
          if (this.abort.signal.aborted) return;
          clearTimeout(this.timer);
          this.update({ connected: true, invite: "" });
        });
        channel.on("data", (data) => void this.receive(data as Wire).catch(failed));
      };
      peer.on("connection", (c) => {
        if (this.mode !== "host" || c.label !== "gg-v1-" + this.game) return c.close();
        bind(c);
      });
      peer.on("open", (id) => {
        if (this.mode === "host") {
          this.deadline(600000, "邀请已过期，请创建新房间");
          this.update({ invite: location.origin + "/battle#" + this.game + "/" + id });
        } else bind(peer.connect(room, { reliable: true, serialization: "json", label: "gg-v1-" + this.game }));
      });
      this.abort.signal.addEventListener("abort", () => peer.destroy(), { once: true });
    } catch {
      failed();
    }
  }

  private send(packet: Wire) {
    if (this.mode === "local") return;
    try {
      if (!this.channel?.open) throw new Error();
      this.channel.send(packet);
    } catch {
      this.end("对方已离线", false);
    }
  }

  start(seats: Seat[], fast = true) {
    if (
      this.view.phase !== "idle" ||
      checkSeats(seats) ||
      seats.length !== (this.mode === "local" ? 2 : 1) ||
      (this.mode !== "local" && !this.view.connected)
    )
      return;
    this.fast = fast;
    this.seats = seats;
    this.update({ phase: "ready" });
    this.send({ type: "ready" });
    if (this.mode === "local" || this.view.opponentReady) this.play();
    else if (!this.abort.signal.aborted) this.deadline(120000, "等待对手准备超时");
  }

  private async receive(packet: Wire) {
    if (this.abort.signal.aborted) return;
    const invalid = () => this.end("双方指令或游戏版本不一致，对局已停止");
    if (!packet || typeof packet !== "object") return invalid();
    if (packet.type === "stop") return this.end("对方已结束对局", false);
    if (packet.type === "ready") {
      if (this.view.opponentReady) return invalid();
      this.update({ opponentReady: true });
      if (this.view.phase === "ready") this.play();
      return;
    }
    const board = this.view.board;
    if (!board || !["playing", "paused"].includes(this.view.phase) || !("turn" in packet)) return invalid();
    // The other tab may complete its fixed animation a few frames earlier.
    if (
      this.advancing &&
      this.pending.length < 2 &&
      (packet.type === "hold" || packet.type === "lock") &&
      packet.turn === board.turn + 1
    ) {
      this.pending.push(packet);
      return;
    }
    if (this.advancing || packet.turn !== board.turn) return invalid();
    if (packet.type === "hold") {
      // A peer may extend its waiting window once. Never trigger a model call on its behalf.
      if (this.lock || this.view.peerPaused) return invalid();
      this.update({ peerPaused: true });
      this.deadline(180000, "等待对方恢复超时，已结束对局");
      return;
    }
    if (
      packet.type === "lock" &&
      !this.lock &&
      typeof packet.hash === "string" &&
      /^[a-f0-9]{64}$/.test(packet.hash)
    ) {
      this.lock = packet.hash;
      if (this.view.peerPaused) this.update({ peerPaused: false });
      this.reveal(board);
    } else if (
      packet.type === "show" &&
      this.shown &&
      !this.verifying &&
      typeof packet.salt === "string" &&
      packet.salt.length === 36 &&
      legal(board, 1 - this.me, packet.move)
    ) {
      this.verifying = true;
      if (this.lock !== (await digest(this.game, board, 1 - this.me, packet.move, packet.salt)))
        return invalid();
      if (packet.local === true) this.localReasons[1 - this.me] = "对方本地决策";
      this.moves[1 - this.me] = packet.move;
      this.step(board);
    } else invalid();
  }

  private reveal(board: Board) {
    if (!this.lock || !this.salt || this.shown) return;
    this.shown = true;
    this.send({
      type: "show",
      turn: board.turn,
      move: this.moves[this.me],
      salt: this.salt,
      local: !!this.localReasons[this.me],
    });
  }

  private async decide(board: Board, index: number, seat: Seat, extendedRetry: boolean) {
    const options = board.options[index];
    const choices = Object.entries(options).map(([id, label]) => [Number(id), label] as const);
    const fallback = (reason: string) => {
      this.moves[index] = localMove(this.game, board, index);
      this.localReasons[index] = reason;
      return null;
    };
    const recovery = this.recovery[index];
    if (this.fast) {
      if (choices.length === 1) return fallback("唯一可选动作");
      const skip = recovery.next();
      if (skip) return fallback(skip);
    }
    const timeout = AbortSignal.timeout(this.fast ? duelWait : 60000);
    const signal = AbortSignal.any([this.abort.signal, timeout]);
    try {
      const { action } = await requestAIDecision({
        directOnly: true,
        config: { ...DEFAULT_CONFIG, ...seat },
        extendedRetry,
        fast: this.fast,
        duelMoves: choices.map(([id]) => id),
        signal,
        systemPrompt: this.fast ? board.rules : "你在进行双人竞技。根据局面选择一个合法操作。" + board.rules,
        statePrompt: this.fast
          ? "我方=" +
            index +
            "(0蓝1粉) 剩" +
            (LIMIT - board.turn) +
            "步 分值=" +
            board.scores.join(",") +
            "\n" +
            JSON.stringify(board.board) +
            "\n可选:" +
            choices.map(([id, label]) => id + label).join(" ")
          : JSON.stringify({
              我方索引: index,
              顺序: sides,
              剩余回合: LIMIT - board.turn,
              得分或生命: board.scores,
              局面: board.board,
              可选操作: choices,
            }),
        onUsage: (used) => {
          if (!signal.aborted && Number.isFinite(used)) {
            const tokens = [...this.view.tokens];
            tokens[index] += used;
            this.update({ tokens });
          }
        },
      });
      signal.throwIfAborted();
      if (action.action !== "PLAY" || !legal(board, index, action.move))
        throw new DecisionError("未选择有效操作。");
      recovery.success();
      this.moves[index] = action.move;
      return null;
    } catch (error) {
      if (this.abort.signal.aborted) return null;
      if (this.fast)
        return fallback(
          recovery.fail(
            error,
            timeout.aborted,
            error instanceof DecisionError && error.truncated ? "回复截断" : "无效动作",
          ),
        );
      return {
        side: index,
        truncated: error instanceof DecisionError && error.truncated,
        reason: timeout.aborted
          ? "模型在 60 秒内未完成决策，请稍后重试或换用更快的模型。"
          : describeFailure(error),
      };
    }
  }

  private play() {
    this.moves = [];
    this.localReasons = ["", ""];
    this.lock = this.salt = "";
    this.shown = this.verifying = this.holdSent = false;
    this.update({ peerPaused: false });
    void this.collectMoves();
  }

  retry(seats: Seat[], extendedSides: number[]) {
    if (this.view.phase !== "paused" || seats.length !== this.seats.length || checkSeats(seats)) return;
    this.seats = seats;
    void this.collectMoves(extendedSides);
  }

  private async collectMoves(extendedSides: number[] = []) {
    if (this.abort.signal.aborted) return;
    if (this.mode !== "local" && !this.channel?.open) return this.end("对方已离线", false);
    const board = this.view.board!;
    this.update({ phase: "playing", failures: [], message: "" });
    if (this.mode !== "local" && !this.holdSent && !this.view.peerPaused)
      this.deadline(90000, "等待对方操作超时");
    // Do not cancel a healthy seat on the first rejection. Reuse its move (including zero)
    // on every retry and never expose it to the other player before the commit handshake.
    const results = await Promise.all(
      this.seats.map((seat, i) => {
        const side = i + this.me;
        return this.moves[side] === undefined
          ? this.decide(board, side, seat, extendedSides.includes(side))
          : null;
      }),
    );
    if (this.abort.signal.aborted) return;
    const failures = results.filter((r): r is NonNullable<typeof r> => r !== null);
    if (failures.length) {
      this.update({
        phase: "paused",
        failures,
        message:
          "第 " +
          (board.turn + 1) +
          " 回合暂停 · " +
          failures.map((f) => sides[f.side]).join("、") +
          "调用失败",
      });
      if (this.mode !== "local" && !this.holdSent) {
        this.holdSent = true;
        this.send({ type: "hold", turn: board.turn });
        if (!this.abort.signal.aborted) this.deadline(180000, "恢复等待超时，已结束对局");
      }
      return;
    }
    if (this.mode === "local") return this.step(board);
    const salt = crypto.randomUUID();
    const hash = await digest(this.game, board, this.me, this.moves[this.me], salt);
    if (this.abort.signal.aborted) return;
    this.salt = salt;
    this.send({ type: "lock", turn: board.turn, hash });
    this.reveal(board);
  }

  private step(board: Board) {
    if (this.abort.signal.aborted) return;
    this.advancing = true;
    this.deadline(60000, "游戏画面更新超时，已结束对局");
    const log = [
      this.moves.map((m, i) => board.options[i][m] + (this.localReasons[i] ? " · 本地" : "")),
      ...this.view.log,
    ];
    const localCounts = this.view.localCounts.map((n, i) => n + Number(!!this.localReasons[i]));
    const notices = this.view.notices.map((msg, i) =>
      this.localReasons[i] ? "#" + (board.turn + 1) + " " + this.localReasons[i] : msg,
    );
    this.update({ log, localCounts, notices });
    this.port!.postMessage({ turn: board.turn, moves: this.moves });
  }

  end(message: string, notify = true) {
    if (this.abort.signal.aborted) return;
    clearTimeout(this.timer);
    if (notify && this.channel?.open) {
      try {
        this.channel.send({ type: "stop" });
      } catch {
        /* already closed */
      }
    }
    this.abort.abort();
    this.port?.close();
    this.seats = [];
    this.moves = [];
    this.update({ phase: "done", message, connected: false, invite: "", failures: [], peerPaused: false });
  }
}
