import type { GameID } from "./duel-catalog";

export function isArena(id: GameID): id is "orbit" | "hockey" {
  return id === "orbit" || id === "hockey";
}

export const arenaPrompt = {
  orbit: "星舰PK，击毁敌舰。0环绕1突进快装2闪避慢装3拉距，A预瞄B速射C高速狙击。",
  hockey: "气垫球先得5分。0守门1迎击2拦截3压网，A打空当B上路折射C下路折射。",
};
export const orderFormat = "按战况选下6秒策略，劣势尝试变招。只回数字+字母。";

export function orderCode(plan: number) {
  return String(plan % 4) + "ABC"[Math.floor(plan / 4)];
}

export function arenaOrder(clean: string) {
  let value = clean;
  if (/^[{\["]/.test(clean)) {
    try {
      const data = JSON.parse(clean);
      if (typeof data === "string") value = data;
      else if (data && Object.keys(data).length === 1 && typeof data.plan === "string") value = data.plan;
      else if (
        Array.isArray(data) &&
        data.length === 2 &&
        (typeof data[0] === "string" || typeof data[0] === "number") &&
        /^[0-3]$/.test(String(data[0])) &&
        typeof data[1] === "string"
      )
        value = data.join("");
      else return null;
    } catch {
      return null;
    }
  }
  const result = /^([0-3])\s*[, +\-]?\s*([ABC])[.。]?$/i.exec(value.trim());
  return result ? Number(result[1]) + 4 * "ABC".indexOf(result[2].toUpperCase()) : null;
}

export function arenaSituation(
  game: "orbit" | "hockey",
  scores: number[],
  hints: string[],
  plans: (number | null)[],
  side: number,
  previous?: number[],
) {
  const pair = (values: number[]) => values[side] + ":" + values[1 - side];
  const me = plans[side],
    enemy = plans[1 - side];
  return (
    (game === "orbit" ? "血" : "分") +
    "我:敌 " +
    pair(scores) +
    " " +
    hints[side] +
    (me === null || enemy === null ? "" : " 我" + orderCode(me) + " 敌" + orderCode(enemy)) +
    (previous ? " 上次" + pair(previous) : "")
  );
}
