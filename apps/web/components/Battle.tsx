"use client";
import versus from "@/studio/versus.json";

import { SiteLink, useFrameLanguage, useTranslation } from "@/components/Language";
import { useEffect, useRef, useState } from "react";
import {
  Flag,
  Sailboat,
  Factory,
  BicepsFlexed,
  Bomb,
  Crosshair,
  Disc3,
  ExternalLink,
  LockKeyhole,
  Swords,
  Waypoints,
} from "lucide-react";
import { games, GameID, initial, Match, Mode, Seat, sides, checkSeats } from "@/lib/duel";
import sources from "@/lib/duels.json";
import { ModelFields } from "@/components/ModelFields";
import { loadProfile, saveProfile, forgetProfile, type Profile } from "@/lib/duel-profiles";
import { isArena } from "@/lib/arena-orders";
import { PLAN_MS } from "@/lib/duel-catalog";
import { newAccount, geminiReasoning, fastRouterEffort } from "@/lib/platforms";

const icons: Partial<Record<GameID, typeof Flag>> = {
  apex: Flag,
  corsair: Sailboat,
  frontline: Factory,
  strike: BicepsFlexed,
  bubble: Bomb,
  orbit: Crosshair,
  hockey: Disc3,
  trails: Waypoints,
};
const colors = ["text-cyan-300", "text-pink-400"];
const button =
  "rounded-xl border border-slate-700 px-3 py-2 text-sm font-bold transition hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed";
const primary =
  "w-full rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-500 p-3 font-bold text-white hover:brightness-110 disabled:opacity-40 disabled:cursor-not-allowed";
const field =
  "mt-1 w-full min-w-0 rounded-lg border border-slate-700 bg-slate-950 p-2.5 font-mono text-sm text-white focus:border-sky-400";
const defaultSeat = newAccount("openrouter");

type Setup = { game: GameID; mode: Mode; room: string; connectedByUser: boolean };

export default function Battle({ gameId }: { gameId?: GameID }) {
  const t = useTranslation();
  const [setup, setSetup] = useState<Setup>({
    game: gameId ?? "bubble",
    mode: "local",
    room: "",
    connectedByUser: false,
  });
  const [filter, setFilter] = useState(-1);
  const [version, setVersion] = useState(0);
  const [locked, setLocked] = useState(false);
  useEffect(() => {
    if (gameId) return;
    const [game, room] = location.hash.slice(1).split("/");
    if (Object.prototype.hasOwnProperty.call(games, game) && /^gg-[a-f0-9-]{36}$/.test(room)) {
      setSetup({ game: game as GameID, mode: "guest", room, connectedByUser: false });
    }
  }, [gameId]);
  function change(game: GameID, mode: Mode = "local") {
    if (location.hash) history.replaceState(null, "", location.pathname);
    setSetup({ game, mode, room: "", connectedByUser: mode === "host" });
    setVersion((v) => v + 1);
    setLocked(false);
  }
  return (
    <div className="mx-auto max-w-7xl px-4 py-6 sm:px-7">
      <header className="mb-5 mt-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="flex items-center gap-3 text-2xl font-black text-white sm:text-3xl">
          <Swords className="text-cyan-300" />
          {t(gameId ? games[gameId].name + " · 双人 AI 对战" : "双人 AI 对战")}
        </h1>
        <p className="text-sm text-slate-400">{t("实时 1 V 1　·　双方独立决策")}</p>
      </header>
      {gameId ? (
        <p className="mb-5 text-sm text-slate-300">
          {t(games[gameId].goal)}{" "}
          <SiteLink className="ml-2 text-sky-300" href="/battle">
            {t("查看全部对战游戏")}
          </SiteLink>
        </p>
      ) : (
        <div className="mb-5">
          <div className="flex gap-2 flex-wrap mb-3">
            {["全部", "街机格斗", "卡牌策略", "据点战略", "弹道炮战", "空海追逐", "球场竞技"].map((f, j) => (
              <button
                key={f}
                aria-pressed={filter === j - 1}
                onClick={() => setFilter(j - 1)}
                className="rounded-full border border-slate-700 px-3 py-1.5 text-xs aria-[pressed=true]:bg-sky-500/25 aria-[pressed=true]:text-sky-200"
              >
                {t(f)}
              </button>
            ))}
          </div>
          <div
            key={filter}
            className="grid max-h-60 grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3 overflow-y-auto pr-2"
          >
            {(Object.keys(games) as GameID[]).map((id) => {
              const ext = versus[id as keyof typeof versus];
              const group =
                ext?.group ??
                ({ strike: 0, frontline: 2, orbit: 4, corsair: 4, hockey: 5 } as Record<string, number>)[id];
              if (filter !== -1 && group !== filter) return null;
              const Icon = icons[id] ?? Swords;
              return (
                <button
                  key={id}
                  disabled={locked || setup.mode === "guest" || setup.mode === "host"}
                  aria-pressed={setup.game === id}
                  onClick={() => change(id)}
                  className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-left text-sm font-bold aria-pressed:border-cyan-400 aria-pressed:bg-cyan-400/10 sm:p-4 sm:text-base"
                >
                  {ext ? (
                    <img
                      alt=""
                      width={75}
                      height={44}
                      src={"/previews/" + id + ".jpg"}
                      className="hidden lg:block w-[33%] aspect-video rounded-lg object-cover"
                      loading="lazy"
                    />
                  ) : (
                    <Icon size={23} className="shrink-0 text-cyan-300" />
                  )}
                  <span>
                    {t(games[id].name)}
                    <small className="block text-xs font-normal text-slate-400">{t(games[id].genre)}</small>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      <Arena
        key={setup.game + setup.mode + version}
        setup={setup}
        onLock={setLocked}
        join={() => setSetup({ ...setup, connectedByUser: true })}
        change={change}
      />
    </div>
  );
}

function ProfileControls({
  slot,
  seat,
  side,
  edit,
  short,
  onSearching,
}: {
  short: boolean;
  onSearching: (pending: boolean) => void;
  slot: Profile;
  seat: Seat;
  side: string;
  edit: (fields: Partial<Seat>) => void;
}) {
  const t = useTranslation();
  const [state, setState] = useState<"loading" | "saved" | "empty" | "changed" | "busy" | "error">("loading");
  const saved = useRef<Seat | null>(null);
  const latest = useRef({ seat, edit });
  latest.current = { seat, edit };
  useEffect(() => {
    let disposed = false;
    const original = latest.current.seat;
    loadProfile(slot)
      .then((account) => {
        if (disposed) return;
        if (!account) return setState("empty");
        // Never overwrite input already edited while storage was opening.
        if (latest.current.seat !== original) return setState("changed");
        saved.current = account;
        latest.current.edit(account);
        setState("saved");
      })
      .catch(() => {
        if (!disposed) setState("error");
      });
    return () => {
      disposed = true;
    };
  }, [slot]);
  useEffect(() => {
    if (state !== "saved" || short) return;
    let disposed = false;
    // Refresh a previously saved model when returning from a different tab.
    // Never replace a local edit or import a new secret on focus.
    const refresh = async () => {
      const original = latest.current.seat;
      try {
        const account = await loadProfile(slot);
        if (disposed || latest.current.seat !== original) return;
        if (!account || !sameCredentials(account)) {
          saved.current = null;
          latest.current.edit(defaultSeat);
          setState(account ? "changed" : "empty");
        } else if (account.model !== original.model) {
          saved.current = account;
          latest.current.edit({ model: account.model });
        }
      } catch {
        if (!disposed) setState("error");
      }
    };
    window.addEventListener("focus", refresh);
    return () => {
      disposed = true;
      window.removeEventListener("focus", refresh);
    };
  }, [slot, state, short]);
  const busy = state === "loading" || state === "busy";
  async function persist(remove: boolean, target = seat) {
    setState("busy");
    try {
      if (remove) {
        await forgetProfile(slot);
        saved.current = null;
        if (latest.current.seat === seat) edit(defaultSeat);
        setState("empty");
      } else {
        await saveProfile(slot, target);
        saved.current = target;
        setState(
          sameCredentials(latest.current.seat) && latest.current.seat.model === target.model
            ? "saved"
            : "changed",
        );
      }
    } catch {
      setState("error");
    }
  }
  function sameCredentials(value: Seat) {
    const original = saved.current;
    return (
      original &&
      original.provider === value.provider &&
      original.baseURL === value.baseURL &&
      original.customProtocol === value.customProtocol &&
      original.apiKey === value.apiKey
    );
  }
  function rememberModel(model: string) {
    // Only a model edit on an already opted-in account can be saved automatically.
    if (short || busy || !sameCredentials(seat) || !model.trim() || model === saved.current?.model) return;
    void persist(false, { ...seat, model });
  }
  function pick(model: string) {
    changeAccount({ model });
    rememberModel(model);
  }
  const lite = "google/gemini-3.1-flash-lite";
  const reasoning = geminiReasoning(seat);
  function changeAccount(fields: Partial<Seat>) {
    edit(fields);
    if (state === "saved") setState("changed");
  }
  const exists = state === "changed" || state === "saved" || state === "error";
  return (
    <>
      <ModelFields
        account={seat}
        side={side}
        onChange={changeAccount}
        onPick={pick}
        onSearching={onSearching}
        onCommitModel={() => rememberModel(seat.model)}
      />
      <p className="break-all text-xs text-sky-200">
        {t(side)} {t("将请求")} <code>{t(seat.model.trim() || "未选择")}</code>
      </p>
      {sameCredentials(seat) && (
        <p className="text-xs text-slate-400">
          {t(short ? "短测切换型号不自动保存。" : "新选择的型号会自动保存在本机。")}
        </p>
      )}
      {reasoning && (
        <div className="text-xs leading-5 text-slate-400">
          {reasoning.effort === "none" ? (
            t("对战时请求关闭推理。")
          ) : reasoning.max_tokens ? (
            t("对战时请求限制推理用量。")
          ) : (
            <>
              {t("当前请求最低推理档")} {reasoning.effort} {t("，推理仍计费。")}
              {fastRouterEffort(lite) === "none" && (
                <button
                  type="button"
                  className="text-sky-300 underline underline-offset-2"
                  onClick={() => pick(lite)}
                >
                  {t("改用 Gemini 3.1 Flash Lite 并请求关闭推理")}
                </button>
              )}
            </>
          )}
        </div>
      )}
      <div data-profile-action className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <button
          type="button"
          aria-label={t(side + "保存到本机")}
          disabled={busy || state === "saved" || !!checkSeats([seat])}
          className="rounded-lg border border-sky-400/30 px-3 py-2 text-sky-300 disabled:opacity-60"
          onClick={() => void persist(false)}
        >
          {t(state === "saved" ? "已保存到本机" : state === "changed" ? "更新本机配置" : "保存到本机")}
        </button>
        {exists && (
          <button
            type="button"
            disabled={busy}
            aria-label={t(side + "清除本机配置")}
            className="py-2 text-rose-300"
            onClick={() => void persist(true)}
          >
            {t("清除本机配置")}
          </button>
        )}
      </div>
      {state === "error" && (
        <p className="text-xs text-amber-300">{t("本机存储操作失败，请检查浏览器权限。仍可手动填写。")}</p>
      )}
    </>
  );
}

function Arena({
  setup,
  onLock,
  join,
  change,
}: {
  setup: Setup;
  onLock: (locked: boolean) => void;
  join: () => void;
  change: (game: GameID, mode?: Mode) => void;
}) {
  const t = useTranslation();
  const sendLanguage = useFrameLanguage();
  const { game, mode, room, connectedByUser } = setup;
  const meta = games[game],
    source = sources[game];
  const [view, setView] = useState(initial);
  const [html, setHtml] = useState("");
  const [firstSearch, setFirstSearch] = useState(false);
  const [secondSearch, setSecondSearch] = useState(false);
  const [short, setShort] = useState(false);
  const [copied, setCopied] = useState(false);
  const [seats, setSeats] = useState<Seat[]>(mode === "local" ? [defaultSeat, defaultSeat] : [defaultSeat]);
  const match = useRef<Match>();
  const arena = useRef<HTMLElement>(null);
  const { phase, board, connected, invite, opponentReady } = view;
  const done = phase === "done",
    active = phase === "ready" || phase === "opening" || phase === "playing";
  const elapsed = Math.floor(view.elapsed / 1000);
  const settling = done && view.pilots.some((p) => p.thinking);
  const error =
    firstSearch || secondSearch ? "请先选中搜索结果，或收起列表保留当前型号。" : checkSeats(seats);
  const waiting = mode !== "local" && !connected;
  const status = done
    ? view.message
    : phase === "loading"
      ? "正在加载游戏"
      : phase === "opening"
        ? "正在获取双方首条模型指令"
        : phase === "playing"
          ? view.offline
            ? "连接中断 · 本地续赛"
            : "实时竞赛中"
          : phase === "ready"
            ? "已就绪，等待对方确认"
            : opponentReady
              ? "对方已就绪"
              : connected
                ? "双方已连接"
                : mode === "local"
                  ? "等待开局"
                  : invite
                    ? "等待好友加入"
                    : connectedByUser
                      ? "正在连接房间"
                      : "收到对战邀请";

  useEffect(() => {
    let disposed = false;
    const session = (match.current = new Match(game, mode, (next) => {
      if (disposed) return;
      setView(next);
      if (next.phase === "done") {
        setSeats([]);

        onLock(next.pilots.some((p) => p.thinking));
      }
    }));
    const leave = () => session.leave();
    window.addEventListener("pagehide", leave);
    const load = new AbortController();
    const timeout = setTimeout(() => load.abort(), 20000);
    fetch("/arcade/duel-" + game + ".json?v=" + (isArena(game) ? "rt6-" : "rt5-") + source.ref, {
      signal: load.signal,
    })
      .then((res) => res.json())
      .then((file) => {
        if (file.ref !== source.ref || !file.html) throw new Error();
        if (!disposed) setHtml(file.html);
      })
      .catch(() => session.end("载入失败，请重新打开"))
      .finally(() => clearTimeout(timeout));
    return () => {
      disposed = true;
      load.abort();
      window.removeEventListener("pagehide", leave);
      leave();
    };
  }, [game, mode, onLock, source]);

  useEffect(() => {
    if (connectedByUser && phase === "idle" && !connected) void match.current?.connect(room);
  }, [connectedByUser, phase, connected, room]);

  function edit(i: number, fields: Partial<Seat>) {
    setSeats((old) => old.map((s, j) => (i === j ? { ...s, ...fields } : s)));
  }
  return (
    <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_350px]">
      <section
        ref={arena}
        className="scroll-mt-20 min-w-0 overflow-hidden rounded-2xl border border-slate-800 bg-[#0b1223]"
      >
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 px-4 py-4 font-bold sm:px-6">
          <span className={colors[0]}>
            {t("蓝方")}　{board?.scores[0] ?? "–"}
          </span>
          <div className="text-center font-mono text-xs text-slate-400">
            <span className="mr-2 text-xs">{t(meta.unit)}</span>
            <time className="font-mono text-base font-bold tabular-nums text-white">
              {String(Math.floor(elapsed / 60)).padStart(2, "0")}:{String(elapsed % 60).padStart(2, "0")}
            </time>
          </div>
          <span className={colors[1] + " text-right"}>
            {board?.scores[1] ?? "–"}　{t("粉方")}
          </span>
        </div>
        <div
          className="relative bg-slate-950"
          style={{ aspectRatio: game === "bubble" ? "832/616" : "1200/700" }}
        >
          {html && (
            <iframe
              title={t(meta.name)}
              sandbox="allow-scripts"
              srcDoc={html}
              className="absolute inset-0 h-full w-full border-none"
              onLoad={(event) => {
                const { port1, port2 } = new MessageChannel();
                match.current?.attach(port1);
                event.currentTarget.contentWindow?.postMessage("duel:init", "*", [port2]);
                sendLanguage(event.currentTarget);
              }}
            />
          )}
        </div>
        <div className="space-y-2 p-4 text-sm leading-relaxed text-slate-300">
          {board?.situation && (
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 font-mono text-xs tabular-nums">
              <span className={colors[0]}>
                {t("蓝方")}{" "}
                {t(view.pilots[0].plan === null ? board.stats?.[0] : meta.tactics[view.pilots[0].plan])}
              </span>
              <span className="text-slate-200">
                {t(done && board.finished ? sides[board.winner] + "获胜" : board.situation)}
              </span>
              <span className={colors[1]}>
                {t("粉方")}{" "}
                {t(view.pilots[1].plan === null ? board.stats?.[1] : meta.tactics[view.pilots[1].plan])}
              </span>
            </div>
          )}
          <p>
            {t(meta.goal)}{" "}
            {t(
              game === "corsair"
                ? "风向随航次变化。"
                : game === "apex"
                  ? "同时冲线则加赛。"
                  : game === "hockey"
                    ? "死球自动重发。"
                    : game === "strike"
                      ? "双倒重赛本局。"
                      : "同时出局自动加赛。",
            )}
          </p>
          <p className="flex flex-wrap gap-3 text-xs text-slate-400">
            {"original" in source ? (
              <a
                href={
                  "https://github.com/" +
                  source.repo +
                  "/tree/main/apps/web/" +
                  ("studio" in source ? "studio" : "duels")
                }
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 hover:text-sky-300"
              >
                <ExternalLink size={13} />
                {t("GoalGazer 原创 · 游戏源码")}
              </a>
            ) : (
              <>
                <a
                  className="inline-flex items-center gap-1 hover:text-sky-300"
                  href={"https://github.com/" + source.repo + "/tree/" + source.ref}
                  target="_blank"
                  rel="noreferrer"
                >
                  <ExternalLink size={13} />
                  {source.repo}
                </a>
                <a href={"/arcade/duel-" + game + ".LICENSE.txt"} target="_blank" rel="noreferrer">
                  {t("开源许可")}
                </a>
              </>
            )}
          </p>
        </div>
      </section>
      <aside
        data-nosnippet=""
        className="min-w-0 space-y-4 rounded-2xl border border-slate-800 bg-slate-900/85 p-4 sm:p-5"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold text-white">
            {t(mode === "local" ? "同屏对战" : mode === "host" ? "好友房 · 蓝方" : "好友房 · 粉方")}
          </h2>
          {!active && !done && (
            <button className={button} onClick={() => change(game, mode === "local" ? "host" : "local")}>
              {t(mode === "local" ? "创建好友房" : "返回同屏")}
            </button>
          )}
        </div>
        <p
          role="status"
          className={
            "rounded-lg border px-3 py-2 text-sm font-bold " +
            (view.offline
              ? "border-amber-400/30 bg-amber-400/10 text-amber-200"
              : "border-sky-400/20 bg-sky-500/10 text-sky-200")
          }
        >
          {t(status)}
        </p>
        {mode === "guest" && !connectedByUser && !done && (
          <button className={primary} onClick={join}>
            {t("加入好友房")}
          </button>
        )}
        {invite && (
          <div>
            <label className="text-xs text-slate-400">
              {t("邀请链接")}
              <input readOnly className={field} value={invite} onFocus={(e) => e.target.select()} />
            </label>
            <button
              className={button + " mt-2 w-full"}
              onClick={async (e) => {
                const target = e.currentTarget;
                try {
                  await navigator.clipboard.writeText(invite);
                  setCopied(true);
                } catch {
                  target.parentElement?.querySelector("input")?.select();
                }
              }}
            >
              {t(copied ? "链接已复制" : "复制邀请链接")}
            </button>
          </div>
        )}
        {!done && !active && mode !== "local" && (
          <p className="text-xs leading-5 text-slate-400">
            {t(
              "只与信任的好友联机。PeerJS 协助建立 WebRTC 连接，双方可能看到彼此的网络地址。双方点击准备后才会调用模型。",
            )}
          </p>
        )}
        {!active &&
          !done &&
          seats.map((seat, i) => {
            const side = i + Number(mode === "guest");
            return (
              <fieldset key={i} className="min-w-0 space-y-2 border-t border-slate-700 pt-2">
                <legend className={"pr-3 text-sm font-bold " + colors[side]}>{t(sides[side])}</legend>
                <ProfileControls
                  slot={mode === "local" ? (i === 0 ? "blue" : "pink") : "online"}
                  seat={seat}
                  side={sides[side]}
                  short={short}
                  onSearching={i === 0 ? setFirstSearch : setSecondSearch}
                  edit={(patch) => edit(i, patch)}
                />
              </fieldset>
            );
          })}
        {!active && !done && (
          <>
            <div className="rounded-xl border border-sky-400/20 bg-sky-500/5 p-3">
              <h3 className="font-bold text-sky-200 text-sm">
                {t(short ? "短测 · 有用量保护" : "实时竞赛 · 不限时、不限步数")}
              </h3>
              <p className="mt-1 text-xs leading-5 text-slate-300">
                {t("双方模型各自给出首条战术后开赛，由游戏执行走位和操作。每")} {PLAN_MS / 1000}{" "}
                {t("秒独立更新。")} {t(game in versus && versus[game as keyof typeof versus].tip)}{" "}
                {t(game === "bubble" && "模型一次最多安排三招，跳过重复或无法拾物的续招。")}
                {t(game === "apex" && "模型选择过弯、跟车或争抢加速带，以及氮气释放时机。")}
                {t(game === "corsair" && "模型选择航行策略和火力配置，船只自动追击、拾宝和返港。")}
                {t(game === "frontline" && "双方模型各自决定主力兵种、扩建时机与进攻路线。")}
                {t(game === "strike" && "双方模型各自决定招式和节奏，角色实时判断距离、格挡和连招。")}
                {t(game === "orbit" && "模型根据血量、弹道威胁和对方打法，组合 4 种走位与 3 种火力。")}
                {t(game === "hockey" && "模型根据比分、来球与对手站位，组合 4 种阵型与 3 条射门路线。")}{" "}
                {t("失败时沿用该方上次的模型指令。")}{" "}
                {t(short ? "达到上限前可手动结束。" : "一直玩到分出胜负，可随时手动结束。")}
              </p>
            </div>
            <p className="text-xs leading-5 text-slate-400">
              <LockKeyhole size={13} className="mr-1 inline text-emerald-300" />
              {t("仅在私人设备保存，使用同一浏览器配置的人可读取密钥。")}{" "}
              {t(mode === "local" ? "蓝粉双方分别保存。" : "好友房只保存自己的配置。")}{" "}
              {t("密钥直连所选平台。")}
            </p>
            <p className="text-xs leading-5 text-amber-300">
              {t(!short && "请求总数不限，长局会持续消耗 Token。")}{" "}
              {t("首条指令异常最多重试一次，已发出的请求可能计费。")}
            </p>
            {mode === "local" && game === "bubble" && (
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input type="checkbox" checked={short} onChange={(e) => setShort(e.target.checked)} />
                {t("短测 · 最多 35 秒，每方最多 2 次请求（含重试）")}
              </label>
            )}
            {error && seats.every((s) => s.apiKey.trim()) && (
              <p className="text-xs text-amber-300">{t(error)}</p>
            )}
            <button
              className={primary}
              disabled={!!error || waiting || phase !== "idle"}
              onClick={() => {
                onLock(true);
                arena.current?.scrollIntoView({ block: "start", behavior: "smooth" });
                match.current?.start(seats, short);
              }}
            >
              {t(mode === "local" ? "开始对战" : "确认准备")}
            </button>
          </>
        )}
        {active && (
          <button
            className={button + " w-full text-rose-300"}
            onClick={() => match.current?.end("已手动停止")}
          >
            {t("结束对局")}
          </button>
        )}
        {done && (
          <button
            disabled={settling}
            className={primary}
            onClick={() => change(game, mode === "host" ? "host" : "local")}
          >
            {t(settling ? "结算中 · 等待用量回执" : mode === "host" ? "创建新房间" : "返回同屏准备")}
          </button>
        )}
        {(phase === "opening" || phase === "playing" || done) && board && (
          <>
            <p className="text-xs text-slate-400">
              {t(
                board.round > 1
                  ? "同时出局 · 加赛第 " + (board.round - 1) + " 场"
                  : short
                    ? "短测 · 最多 35 秒"
                    : "不限时 · 不限步数",
              )}
              　{t("· 已进行")} {board.turn} {t("步")}
            </p>
            {view.offline && (
              <p className="text-xs leading-5 text-amber-300">
                {t("与好友失去同步，已停止模型请求。接下来的比分仅限本机。")}
              </p>
            )}
            {view.pilots.map((pilot, i) => {
              const mine = mode === "local" || i === Number(mode === "guest");
              return (
                <div
                  key={sides[i]}
                  className="rounded-xl border border-slate-700 bg-slate-950/50 p-3 text-xs"
                  aria-label={t(sides[i] + "指挥台")}
                >
                  <div className="flex items-center justify-between gap-2">
                    <strong className={colors[i]}>{t(sides[i])}</strong>
                    <span className="font-bold text-sm">
                      {t(pilot.plan === null ? "尚无指令" : meta.tactics[pilot.plan])}
                    </span>
                  </div>
                  {board.stats && (
                    <div className="mt-1 font-mono tabular-nums text-slate-300">{t(board.stats[i])}</div>
                  )}
                  {mine && pilot.requested && (
                    <div className="mt-2 space-y-1 break-all font-mono text-slate-300">
                      <div>
                        {t("请求")} {pilot.requested}
                      </div>
                      <div>
                        {pilot.reported
                          ? t("平台回传 ") + pilot.reported
                          : t(pilot.thinking ? "等待平台回执" : "平台未回传型号")}
                      </div>
                    </div>
                  )}
                  <div className="mt-2 flex flex-wrap justify-between gap-1 text-slate-300">
                    <span
                      className={
                        pilot.thinking ? "text-cyan-300" : pilot.status.includes("·") ? "text-amber-300" : ""
                      }
                    >
                      {t(
                        pilot.thinking
                          ? done
                            ? "结算中"
                            : phase === "opening"
                              ? "请求首条战术中"
                              : "分析中 · 持续行动"
                          : pilot.status,
                      )}
                    </span>
                    {mine && (
                      <span className="tabular-nums">
                        {pilot.calls} {t("次 · 有效")} {pilot.accepted} · {t(pilot.missing > 0 && "已确认 ")}
                        {pilot.tokens} tokens
                      </span>
                    )}
                  </div>
                  {mine && (
                    <div className="mt-1 text-slate-400">
                      {t(pilot.source && "指令来自 #" + pilot.source + " · ")} {t("触及上限")} {pilot.clipped}{" "}
                      {t("次")}
                      {t(pilot.reasoning !== undefined && " · 推理 " + pilot.reasoning)}
                      {pilot.missing > 0 && (
                        <div className="text-amber-300">
                          {t("用量未回传")} {pilot.missing} {t("笔，实际用量可能更高")}
                        </div>
                      )}
                      {pilot.unexpectedReasoning && (
                        <div className="text-amber-300">{t("已请求关闭推理，平台仍报告了推理 Token。")}</div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
            <div className="border-t border-slate-700 pt-3">
              <h3 className="mb-2 font-semibold text-sm">{t("战术动态")}</h3>
              <p className="mb-2 text-xs leading-5 text-slate-400">
                {t(mode === "local" ? "每次请求" : "仅本方请求")}{" "}
                {t("显示实测耗时和新增用量。未回传的用量不计入合计。")}
              </p>
              <div className="max-h-64 space-y-2 overflow-auto text-xs" aria-label={t("战术记录")}>
                {view.log.map((entry, i) => (
                  <div
                    key={view.log.length - i}
                    className="rounded-lg bg-slate-950/50 px-2.5 py-2 tabular-nums"
                  >
                    <div className="flex gap-2">
                      <span className="text-slate-400">
                        {t(entry.time ? (entry.time / 1000).toFixed(1) + "s" : "赛前")}
                      </span>
                      <span className={colors[entry.side]}>{t(sides[entry.side])}</span>
                      <span
                        className={
                          entry.text.includes("·") &&
                          !entry.text.startsWith("采用") &&
                          !entry.text.startsWith("好友采用")
                            ? "text-amber-300"
                            : "text-slate-100"
                        }
                      >
                        {t(entry.text)}
                      </span>
                    </div>
                    {entry.usage && (
                      <div className="mt-1 font-mono text-slate-400">
                        #{entry.usage.request} · {entry.usage.ms} ms ·{" "}
                        {t(entry.usage.tokens === null ? "用量未回传" : "+" + entry.usage.tokens + " tokens")}
                        {entry.usage.model && <div className="break-all">{entry.usage.model}</div>}
                        {entry.usage.tuning && <div>{t(entry.usage.tuning)}</div>}
                        {entry.usage.breakdown && <div>{t(entry.usage.breakdown)}</div>}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </aside>
    </div>
  );
}
