"use client";

import { useEffect, useRef, useState } from "react";
import { Bomb, Crosshair, Disc3, ExternalLink, LockKeyhole, Swords, Waypoints } from "lucide-react";
import { games, GameID, initial, Match, Mode, Seat, sides, LIMIT, checkSeats } from "@/lib/duel";
import sources from "@/lib/duels.json";
import { ModelFields } from "@/components/ModelFields";
import { newAccount, presets } from "@/lib/platforms";

const icons = { bubble: Bomb, orbit: Crosshair, hockey: Disc3, trails: Waypoints };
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
  const [setup, setSetup] = useState<Setup>({
    game: gameId ?? "bubble",
    mode: "local",
    room: "",
    connectedByUser: false,
  });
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
          {gameId ? games[gameId].name + " · 双人 AI 对战" : "双人 AI 对战"}
        </h1>
        <p className="text-sm text-slate-400">1 V 1　·　双方独立选择平台、模型和密钥</p>
      </header>
      {gameId ? (
        <p className="mb-5 text-sm text-slate-300">
          {games[gameId].goal}{" "}
          <a className="ml-2 text-sky-300" href="/battle">
            查看全部对战游戏
          </a>
        </p>
      ) : (
        <div className="mb-5 grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-4">
          {(Object.keys(games) as GameID[]).map((id) => {
            const Icon = icons[id];
            return (
              <button
                key={id}
                disabled={locked || setup.mode === "guest" || setup.mode === "host"}
                aria-pressed={setup.game === id}
                onClick={() => change(id)}
                className="flex items-center gap-3 rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-left text-sm font-bold aria-pressed:border-cyan-400 aria-pressed:bg-cyan-400/10 sm:p-4 sm:text-base"
              >
                <Icon size={23} className="shrink-0 text-cyan-300" />
                <span>
                  {games[id].name}
                  <small className="block text-xs font-normal text-slate-400">{games[id].genre}</small>
                </span>
              </button>
            );
          })}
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
  const { game, mode, room, connectedByUser } = setup;
  const meta = games[game],
    source = sources[game];
  const [view, setView] = useState(initial);
  const [html, setHtml] = useState("");
  const [copied, setCopied] = useState(false);
  const [seats, setSeats] = useState<Seat[]>(mode === "local" ? [defaultSeat, defaultSeat] : [defaultSeat]);
  const [fast, setFast] = useState(true);
  const [extended, setExtended] = useState<number[]>([]);
  const [replacements, setReplacements] = useState<Record<number, Seat>>({});
  const match = useRef<Match>();
  const arena = useRef<HTMLElement>(null);
  const { phase, board, connected, invite, opponentReady } = view;
  const done = phase === "done",
    paused = phase === "paused",
    active = phase === "ready" || phase === "playing" || paused;
  const retrySeats = seats.map((seat, i) => replacements[i] ?? seat);
  const retryError = checkSeats(retrySeats);
  const error = checkSeats(seats);
  const waiting = mode !== "local" && !connected;
  const status =
    done || paused
      ? view.message
      : phase === "loading"
        ? "正在加载游戏"
        : phase === "playing"
          ? view.peerPaused
            ? "对方正在处理调用失败，等待恢复"
            : "双方 AI 对战中"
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
        setReplacements({});
        onLock(false);
      }
    }));
    const leave = () => session.end("已离开对局");
    window.addEventListener("pagehide", leave);
    const load = new AbortController();
    const timeout = setTimeout(() => load.abort(), 20000);
    fetch("/arcade/duel-" + game + ".json?v=" + source.ref, { signal: load.signal })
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
          <span className={colors[0]}>蓝方　{board?.scores[0] ?? "–"}</span>
          <div className="text-center font-mono text-xs text-slate-400">
            {meta.unit} · 回合 {board?.turn ?? 0}/{LIMIT}
          </div>
          <span className={colors[1] + " text-right"}>{board?.scores[1] ?? "–"}　粉方</span>
        </div>
        <div
          className="relative bg-slate-950"
          style={{ aspectRatio: game === "bubble" ? "832/616" : "1200/700" }}
        >
          {html && (
            <iframe
              title={meta.name}
              sandbox="allow-scripts"
              srcDoc={html}
              className="absolute inset-0 h-full w-full border-none"
              onLoad={(event) => {
                const { port1, port2 } = new MessageChannel();
                match.current?.attach(port1);
                event.currentTarget.contentWindow?.postMessage("duel:init", "*", [port2]);
              }}
            />
          )}
        </div>
        <div className="space-y-2 p-4 text-sm leading-relaxed text-slate-300">
          <p>
            {meta.goal} 回合用完后比较{meta.unit}，相同则平局。
          </p>
          <p className="flex flex-wrap gap-3 text-xs text-slate-400">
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
              开源许可
            </a>
          </p>
        </div>
      </section>
      <aside
        data-nosnippet=""
        className="min-w-0 space-y-4 rounded-2xl border border-slate-800 bg-slate-900/85 p-4 sm:p-5"
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold text-white">
            {mode === "local" ? "同屏对战" : mode === "host" ? "好友房 · 蓝方" : "好友房 · 粉方"}
          </h2>
          {!active && !done && (
            <button className={button} onClick={() => change(game, mode === "local" ? "host" : "local")}>
              {mode === "local" ? "创建好友房" : "返回同屏"}
            </button>
          )}
        </div>
        <p
          role="status"
          className={
            "rounded-lg border px-3 py-2 text-sm font-bold " +
            (paused
              ? "border-amber-400/30 bg-amber-400/10 text-amber-200"
              : "border-sky-400/20 bg-sky-500/10 text-sky-200")
          }
        >
          {status}
        </p>
        {paused && (
          <>
            {view.failures.map(({ side, reason, truncated }) => {
              const i = side - Number(mode === "guest");
              const seat = seats[i];
              const draft = replacements[i];
              return (
                <div key={side} className="space-y-2 rounded-xl border border-slate-700 bg-slate-950/40 p-3">
                  <div className={"break-all text-xs font-semibold " + colors[side]}>
                    {sides[side]} · {presets[seat.provider].name} · {seat.model}
                  </div>
                  <p className="text-sm leading-5 text-slate-200">{reason}</p>
                  {truncated && !draft && (
                    <label className="flex items-start gap-2 text-xs leading-5 text-slate-300">
                      <input
                        type="checkbox"
                        className="mt-1 accent-sky-400"
                        checked={extended.includes(side)}
                        onChange={(e) =>
                          setExtended(
                            e.target.checked ? [...extended, side] : extended.filter((v) => v !== side),
                          )
                        }
                      />
                      仅这次提高输出上限至 4096 tokens，可能增加费用
                    </label>
                  )}
                  <button
                    type="button"
                    className="text-xs font-semibold text-sky-300"
                    onClick={() => {
                      setExtended((prev) => prev.filter((v) => v !== side));
                      setReplacements((prev) => {
                        const next = { ...prev };
                        if (draft) delete next[i];
                        else next[i] = { ...seat, apiKey: "" };
                        return next;
                      });
                    }}
                  >
                    {draft ? "取消修改，沿用原配置" : "修改" + sides[side] + "配置"}
                  </button>
                  {draft && (
                    <>
                      <p className="text-xs text-slate-400">修改时请重新填写密钥，原密钥不会显示。</p>
                      <ModelFields
                        account={draft}
                        side={sides[side]}
                        onChange={(patch) =>
                          setReplacements((prev) => ({ ...prev, [i]: { ...prev[i], ...patch } }))
                        }
                      />
                    </>
                  )}
                </div>
              );
            })}
            <p className="text-xs leading-5 text-slate-300">
              本回合还未执行。
              {mode === "local" && view.failures.length === 1 ? "另一方的操作已保留，无需再次调用。" : ""}
              {mode !== "local" ? "请在 3 分钟内恢复，好友房将保留本回合。" : ""}重试可能产生额外费用。
            </p>
            {retryError && <p className="text-xs text-amber-300">{retryError}</p>}
            <button
              type="button"
              className={primary}
              disabled={!!retryError}
              onClick={() => {
                setSeats(retrySeats);
                setReplacements({});
                match.current?.retry(retrySeats, extended);
                setExtended([]);
              }}
            >
              重试{view.failures.length === 1 ? sides[view.failures[0].side] : "双方"}并继续
            </button>
          </>
        )}
        {mode === "guest" && !connectedByUser && !done && (
          <button className={primary} onClick={join}>
            加入好友房
          </button>
        )}
        {invite && (
          <div>
            <label className="text-xs text-slate-400">
              邀请链接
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
              {copied ? "链接已复制" : "复制邀请链接"}
            </button>
          </div>
        )}
        {!done && !active && mode !== "local" && (
          <p className="text-xs leading-5 text-slate-400">
            只与信任的好友联机。PeerJS 协助建立 WebRTC
            连接，双方可能看到彼此的网络地址。双方点击准备后才会调用模型。
          </p>
        )}
        {!active &&
          !done &&
          seats.map((seat, i) => {
            const side = i + Number(mode === "guest");
            return (
              <fieldset key={i} className="min-w-0 space-y-2 border-t border-slate-700 pt-2">
                <legend className={"pr-3 text-sm font-bold " + colors[side]}>{sides[side]}</legend>
                <ModelFields account={seat} side={sides[side]} onChange={(patch) => edit(i, patch)} />
              </fieldset>
            );
          })}
        {!active && !done && (
          <>
            <div className="rounded-xl border border-sky-400/20 bg-sky-500/5 p-3">
              <label className="flex cursor-pointer items-center gap-2 text-sm font-bold text-sky-200">
                <input
                  type="checkbox"
                  className="accent-sky-400"
                  checked={fast}
                  onChange={(e) => setFast(e.target.checked)}
                />
                连续托管
              </label>
              <p className="mt-1 text-xs leading-5 text-slate-300">
                {fast
                  ? "每步最多等 5 秒。超时、截断或无效操作由本地策略接手，记录标注「本地」。连续失败会减少请求，密钥或权限错误时本局停用该接口。DeepSeek 直连关闭深度思考。"
                  : "仅用模型决策。异常回复自动重试一次，仍失败将暂停等待处理。"}
              </p>
            </div>
            <p className="text-xs leading-5 text-slate-400">
              <LockKeyhole size={13} className="mr-1 inline text-emerald-300" />
              密钥仅在本页内存中使用，直连所选平台。{mode === "local"
                ? "同屏仅适合可信设备。"
                : ""}每局最多 {LIMIT} 回合。已发出的请求可能计费，超时用量可能未回传。
            </p>
            {error && seats.every((s) => s.apiKey.trim()) && <p className="text-xs text-amber-300">{error}</p>}
            <button
              className={primary}
              disabled={!!error || waiting || phase !== "idle"}
              onClick={() => {
                onLock(true);
                arena.current?.scrollIntoView({ block: "start", behavior: "smooth" });
                match.current?.start(seats, fast);
              }}
            >
              {mode === "local" ? "开始对战" : "确认准备"}
            </button>
          </>
        )}
        {active && (
          <button className={button + " w-full text-rose-300"} onClick={() => match.current?.end("已手动停止")}>
            结束对局
          </button>
        )}
        {done && (
          <button className={primary} onClick={() => change(game, mode === "host" ? "host" : "local")}>
            {mode === "host" ? "创建新房间" : "返回同屏准备"}
          </button>
        )}
        {(active || done) && (
          <div className="flex justify-between text-xs">
            {sides.map((name, i) =>
              mode === "local" || i === Number(mode === "guest") ? (
                <span className={colors[i]} key={name}>
                  {name} · {view.tokens[i]} tokens
                </span>
              ) : null,
            )}
          </div>
        )}
        {(active || done) && view.localCounts.some(Boolean) && (
          <div className="space-y-1 rounded-lg bg-amber-400/10 p-2 text-xs leading-5 text-amber-200">
            {sides.map(
              (name, i) =>
                view.localCounts[i] > 0 && (
                  <p key={name}>
                    {name}本地决策 {view.localCounts[i]} 次 · 最近 {view.notices[i]}
                  </p>
                ),
            )}
          </div>
        )}
        {!!view.log.length && (
          <div className="border-t border-slate-700 pt-4 text-sm">
            <h3 className="mb-2 font-bold">回合记录</h3>
            <div className="max-h-60 space-y-2 overflow-auto">
              {view.log.map(([a, b], i) => (
                <div className="flex justify-between gap-2 text-xs" key={view.log.length - i}>
                  <span className={colors[0]}>{a}</span>
                  <span className="text-slate-500">#{view.log.length - i}</span>
                  <span className={colors[1]}>{b}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
