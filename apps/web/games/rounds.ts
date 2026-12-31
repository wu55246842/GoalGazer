import { display as ui, watchLanguage } from "../lib/frame-language";
import { installGame } from "../bridge/runtime";

type Move = { action: string; [key: string]: string };
export type Brush = CanvasRenderingContext2D;
export interface Challenge {
  title: string;
  english: string;
  accent: string;
  goal: string;
  rules: string;
  limit: number;
  stats(): [string, number, number, string, number];
  state(): object;
  choices(): Move[];
  label?(move: Move): string;
  pick?(x: number, y: number): Move | undefined;
  play(move: Move): string;
  won(): boolean;
  score(): number;
  draw(ctx: Brush, seconds: number, progress: number): void;
}

export function mount(create: () => Challenge) {
  const canvas = document.querySelector("canvas")!;
  const ctx = canvas.getContext("2d")!;
  ctx.scale(1.5, 1.5);
  const button = document.querySelector("button")!;
  const result = document.querySelector<HTMLElement>("#result")!;
  const section = document.querySelector("section")!;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let current = create();
  let turn = 0;
  const history: Move[] = [];
  let phase: "idle" | "running" | "victory" | "gameover" = "idle";
  let paused = false;
  let last = "等待 AI 开局";
  let rawResult = last;
  const controls = document.querySelector<HTMLElement>("#manual");
  let clock = 0,
    playedAt = -10;
  let frameTime = performance.now();
  const finished = () => phase === "gameover" || phase === "victory";
  function display() {
    const [resource, value, maximum, objective, count] = current.stats();
    section.replaceChildren();
    const metrics = {
      回合: turn + "/" + current.limit,
      [resource]: value + "/" + maximum,
      [objective]: count,
      得分: current.score(),
    };
    for (const [name, amount] of Object.entries(metrics)) {
      const item = document.createElement("div");
      const label = document.createElement("b");
      label.textContent = String(amount);
      item.append(ui(name), label);
      section.append(item);
    }
    if (controls && current.label) {
      controls.replaceChildren();
      const manualButton = (name: string, action: () => void) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.textContent = ui(name);
        btn.disabled = phase === "running" && !paused;
        btn.onclick = () => {
          if (bridge.isRunning()) return;
          action();
          bridge.report();
          render();
        };
        controls.append(btn);
      };
      if (!finished()) for (const m of current.choices()) manualButton(current.label(m), () => takeOver(m));
      if (history.length)
        manualButton("撤销一步", () => {
          const remaining = history.slice(0, -1);
          reset();
          for (const move of remaining) takeOver(move);
          playedAt = -10;
        });
      manualButton("重置对局", reset);
    }
    result.dataset.phase = phase;
    rawResult =
      (paused
        ? "已暂停 · "
        : phase === "victory"
          ? "挑战成功 · "
          : phase === "gameover"
            ? "挑战失败 · "
            : "") + last;
    result.textContent = ui(rawResult);
    button.textContent = ui(
      phase === "idle" ? "启动 AI" : finished() ? "再来一局" : paused ? "继续托管" : "暂停托管",
    );
  }
  function reset() {
    history.length = 0;
    current = create();
    turn = 0;
    phase = "idle";
    paused = false;
    clock = 0;
    playedAt = -10;
    last = "等待 AI 开局";
    display();
    render();
  }
  function takeOver(m: Move) {
    if (bridge.isRunning() || finished()) return;
    phase = "running";
    paused = true;
    applyMove(m);
  }
  if (controls) {
    canvas.onclick = (e) => {
      if (bridge.isRunning() || finished()) return;
      const r = canvas.getBoundingClientRect();
      const move = current.pick?.((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height);
      if (move) {
        takeOver(move);
        bridge.report();
      }
      render();
    };
    window.addEventListener("keydown", (e) => {
      if (e.repeat || bridge.isRunning() || finished()) return;
      const arrow = ["←", "→", "↑", "↓"][["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].indexOf(e.key)];
      const move = current.choices().find((m) => arrow && current.label?.(m) === arrow);
      if (move) {
        e.preventDefault();
        takeOver(move);
        bridge.report();
        render();
      }
    });
  }
  function applyMove(move: Move) {
    if (controls) history.push(move);
    last = current.play(move);
    playedAt = clock;
    turn++;
    if (current.won()) phase = "victory";
    else if (turn >= current.limit || !current.choices().length) phase = "gameover";
    if (finished()) paused = false;
    display();
    if (reducedMotion.matches) render();
  }
  const bridge = installGame({
    reset,
    start() {
      if (finished()) reset();
      if (phase === "idle") last = "AI 正在规划第一步";
      phase = "running";
      paused = false;
      display();
    },
    pause() {
      paused = phase === "running";
      display();
    },
    telemetry() {
      const [resource, value, maximum, objective, count] = current.stats();
      return {
        status: phase,
        wave: turn,
        maxWaves: current.limit,
        score: current.score(),
        kills: 0,
        hp: value,
        maxHp: maximum,
        resourceLabel: resource,
        resourceValue: value,
        secondaryLabel: objective,
        secondaryValue: String(count),
        activeDirective: rawResult,
      };
    },
    decision() {
      if (phase !== "running" || paused || clock - playedAt < 1.25) return null;
      const choices = current.choices();
      return {
        systemPrompt:
          current.rules +
          "\n仅从 legalMoves 中选一个动作，原样保留其字段与大小写，附加 reasoning 字段写一句简短中文战术理由。只返回一个 JSON 对象。",
        fallback: choices[turn % choices.length],
        state: { remainingTurns: current.limit - turn, ...current.state(), legalMoves: choices },
      };
    },
    execute(input) {
      const move = current
        .choices()
        .find((option) => Object.keys(option).every((k) => option[k] === input[k]));
      if (!move || phase !== "running" || paused)
        return { ok: false, summary: "动作不在可选列表中，继续托管可重新决策。" };
      applyMove(move);
      return { ok: true, summary: rawResult };
    },
    snapshot: () => canvas.toDataURL("image/jpeg", 0.78),
  });
  document.body.style.setProperty("--accent", current.accent);
  watchLanguage(() => {
    document.querySelector("h1")!.textContent = ui(current.title);
    document.querySelector("#goal")!.textContent = ui(current.goal);
    canvas.setAttribute("aria-label", ui(current.title + "对局"));
    display();
    render();
  });
  document.querySelector("small")!.textContent = current.english;
  document.querySelector("h1")!.textContent = current.title;
  document.querySelector("#goal")!.textContent = current.goal;
  canvas.setAttribute("aria-label", current.title + "对局");
  button.onclick = bridge.toggle;
  display();
  render();

  function frame(now: number) {
    requestAnimationFrame(frame);
    const delta = now - frameTime;
    if (delta < 30) return;
    frameTime = now;
    if ((paused && (!controls || clock - playedAt > 0.85)) || (finished() && clock - playedAt > 0.85)) return;
    clock += Math.min(delta / 1000, 0.1);
    if (!reducedMotion.matches || (finished() && clock - playedAt > 0.85)) render();
  }
  function render() {
    ctx.save();
    current.draw(
      ctx,
      reducedMotion.matches ? 0 : clock,
      reducedMotion.matches ? 1 : Math.min(1, (clock - playedAt) / 0.85),
    );
    if (finished() && (reducedMotion.matches || clock - playedAt > 0.85)) {
      ctx.fillStyle = "#040914bc";
      ctx.fillRect(0, 0, 840, 546);
      text(ctx, phase === "victory" ? "挑战成功" : "挑战失败", 420, 230, 48, current.accent);
      text(ctx, `第 ${turn} 回合   /   ${current.score()} 分`, 420, 302, 28, "#fff");
    }
    ctx.restore();
  }
  requestAnimationFrame(frame);
}

export function text(ctx: Brush, label: string, x: number, y: number, size: number, color: string) {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(ui(label), x, y, Math.max(94, ctx.measureText(label).width * 1.35));
}
export function dot(ctx: Brush, x: number, y: number, r: number, color: string | CanvasGradient) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
}
export function glow(ctx: Brush, x: number, y: number, r: number, color: string) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, r);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, "transparent");
  dot(ctx, x, y, r, gradient);
}
export function sky(ctx: Brush, top: string, bottom: string) {
  const gradient = ctx.createLinearGradient(0, 0, 0, 546);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, bottom);
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 840, 546);
}
