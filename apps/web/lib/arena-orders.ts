import versus from "../studio/versus.json";
import { games, type GameID } from "./duel-catalog";

type Arena = keyof typeof arenaPrompt;
export function isArena(id: GameID): id is Arena {
  return Object.hasOwn(arenaPrompt, id);
}

const bonus = Object.fromEntries(
  Object.entries(versus).map(([id, v]) => [
    id,
    v.goal + v.move.map((x, i) => i + x).join("") + "。" + v.shot.map((x, i) => "ABC"[i] + x).join("") + "。",
  ]),
) as Record<keyof typeof versus, string>;
export const arenaPrompt = {
  ...bonus,
  apex: "赛车先跑3圈。0抄内线1漂移回能2尾流超车3抢加速带。A有氮就喷B直道喷C蓄力冲刺。",
  corsair: "夺宝运回港先3箱。0全帆1绕行借洋流2远射3撞船。A断帆减速B重炮C开盾轻炮。击沉掉宝。",
  frontline: "摧毁敌基地。0快车克炮、1坦克克车、2炮克坦、3扩建混编。A上路B下路C双线费矿。占哨加速导弹。",
  strike: "格斗先胜2局。0连拳1扫腿2防反3跳击破防。A快攻B重击C聚气必杀。",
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
  game: Arena,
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
    games[game].unit +
    "我:敌 " +
    pair(scores) +
    " " +
    hints[side] +
    (me === null || enemy === null ? "" : " 我" + orderCode(me) + " 敌" + orderCode(enemy)) +
    (previous ? " 上次" + pair(previous) : "")
  );
}
