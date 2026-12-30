import { installGame } from "./runtime";

// Globals provided by the pinned classic scripts in the sandbox.
interface Card { id: string; name: string; rarity: string; desc: string }
declare const STATES: { TITLE: number; PLAYING: number; CARD_SELECT: number; GAME_OVER: number };
declare const canvas: HTMLCanvasElement;
declare const GameUI: { update(state: typeof game, force: boolean): void };
declare const game: {
  state: number; paused: boolean; helpOpen: boolean; totalTime: number;
  wave: number; kills: number; modules: Card[]; cardCandidates: Card[];
  enemies: { type: string; x: number; y: number; hp: number }[];
  tower: {
    level: number; x: number; y: number; currentHP: number; maxHP: number;
    attack: number; attackSpeed: number; attackRange: number; critRate: number;
    critDamage: number; hpRegen: number; elementType: string | null;
    multiShot: number; pierceCount: number; splitCount: number; lifeSteal: number;
  };
  reset(): void;
  selectCard(index: number): void;
};

const systemPrompt = `你负责《荒原哨站》无尽防御。单座哨塔会自动索敌、开火，升级时战斗暂停。
依据当前生命、已装配模块与三个候选效果，选择一张强化以尽量延长存活。可选 move，选卡后按一次方向键移动 8 像素，默认不动。坐标向右、向下增加。
只输出 JSON，例如 {"action":"PICK_CARD","cardIndex":0,"move":"stay","reasoning":"简短中文战术理由"}。
cardIndex 必须是 0、1、2 之一。move 可为 stay、left、right、up、down。`;
const moves = new Map([
  ["left", "ArrowLeft"], ["right", "ArrowRight"], ["up", "ArrowUp"], ["down", "ArrowDown"],
]);
const refresh = () => GameUI.update(game, true);
let lastPick = "";

const control = installGame({
  start() {
    if (game.helpOpen) document.getElementById("close-help-button")?.click();
    if (game.state === STATES.TITLE || game.state === STATES.GAME_OVER) {
      lastPick = "";
      document.getElementById("start-button")!.click();
    }
    game.paused = false;
    refresh();
  },
  pause() {
    if (game.state === STATES.PLAYING) game.paused = true;
    refresh();
  },
  reset() {
    lastPick = "";
    game.reset();
    game.state = STATES.TITLE;
    document.getElementById("reward-toast")!.hidden = true;
    refresh();
  },
  telemetry() {
    const { tower, state, kills, wave, totalTime } = game;
    const status = state === STATES.GAME_OVER ? "gameover" :
      state === STATES.TITLE ? "idle" : "running";
    const time = [Math.floor(totalTime / 60), Math.floor(totalTime % 60)]
      .map(n => String(n).padStart(2, "0")).join(":");
    const activeDirective = status === "idle" ? "启动后自动部署哨塔，升级时由 AI 选择强化。" :
      status === "gameover" ? `防线失守 · 坚守 ${time} · 击杀 ${kills}` :
      !control.isRunning() ? "托管已暂停，继续后保留当前进度。" :
      state === STATES.CARD_SELECT ? "升级暂停中 · 等待 AI 选择强化" :
      lastPick ? `已装配「${lastPick}」· 自动战斗中` : "哨塔自动战斗中 · 升级时请求 AI";
    return {
      status, wave: status === "idle" ? 0 : wave, maxWaves: null, score: null, kills,
      hp: Math.max(0, Math.ceil(tower.currentHP)), maxHp: tower.maxHP,
      resourceLabel: "哨塔等级", resourceValue: tower.level,
      secondaryLabel: "坚守时间", secondaryValue: time, activeDirective,
    };
  },
  decision() {
    if (game.state !== STATES.CARD_SELECT || game.helpOpen) return null;
    const t = game.tower;
    return {
      systemPrompt,
      fallback: {action:"PICK_CARD",cardIndex:0},
      state: {
        wave: game.wave, kills: game.kills, seconds: Math.floor(game.totalTime),
        tower: {
          x: t.x, y: t.y, hp: Math.ceil(t.currentHP), maxHp: t.maxHP, level: t.level,
          attack: t.attack, attackSpeed: t.attackSpeed, range: t.attackRange,
          critRate: t.critRate, critDamage: t.critDamage, hpRegen: t.hpRegen,
          element: t.elementType, multiShot: t.multiShot, pierceCount: t.pierceCount,
          splitCount: t.splitCount, lifeSteal: t.lifeSteal,
        },
        modules: game.modules.map(card => card.name),
        threats: game.enemies.filter(e => e.y >= 0).slice(0, 12)
          .map(e => ({ type: e.type, x: Math.round(e.x), y: Math.round(e.y), hp: Math.ceil(e.hp) })),
        cards: game.cardCandidates.map(({ id, name, rarity, desc }, cardIndex) =>
          ({ cardIndex, id, name, rarity, desc })),
      },
    };
  },
  snapshot: () => canvas.toDataURL("image/jpeg", 0.72),
  execute({ action, cardIndex, move = "stay" }) {
    if (game.state !== STATES.CARD_SELECT || action !== "PICK_CARD" ||
        typeof cardIndex !== "number" || !Number.isInteger(cardIndex) ||
        !game.cardCandidates[cardIndex] || typeof move !== "string" ||
        (move !== "stay" && !moves.has(move))) {
      return { ok: false, summary: "选卡指令无效，已保留候选卡。继续托管可重新决策。" };
    }
    lastPick = game.cardCandidates[cardIndex].name;
    game.selectCard(cardIndex);
    const key = moves.get(move);
    if (key) document.dispatchEvent(new KeyboardEvent("keydown", { key }));
    refresh();
    return { ok: true, summary: `第 ${game.tower.level} 级 · 已装配「${lastPick}」` };
  },
});

// Keep the native controls for lifecycle and help. Only the adapter plays the game.
document.addEventListener("click", event => {
  if (!event.isTrusted || !(event.target instanceof Element)) return;
  const target = event.target.closest("button, a");
  if (!target) return;
  if (target.id === "help-button") {
    if (control.isRunning()) control.toggle();
    return;
  }
  if (["close-help-button", "help-done-button"].includes(target.id)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (["start-button", "restart-button", "pause-button", "resume-button"].includes(target.id)) {
    control.toggle();
  }
}, true);

document.addEventListener("keydown", event => {
  if (!event.isTrusted || event.key === "Tab" || game.helpOpen) return;
  if (!/^(?:[123wasdWASD]|Arrow\w+|Escape|Enter| )$/.test(event.key)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (!event.repeat && (event.key === " " || event.key === "Escape" || event.key === "Enter")) {
    control.toggle();
  }
}, true);

// Upstream pauses on tab hide. Only resume if the operator still wants autopilot.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && control.isRunning() && game.state === STATES.PLAYING) {
    game.paused = false;
    refresh();
  }
});
