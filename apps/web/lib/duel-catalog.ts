import versus from "../studio/versus.json";
// Each low pair of bits selects movement. The weapon or shot is the high part.
// Only these integers travel over WebRTC; the text of the prompt stays local.
function combinations(movement: string[], attack: string[]) {
  return attack.flatMap((shot) => movement.map((move) => move + " · " + shot));
}

type Extra = keyof typeof versus;
export const extras = Object.keys(versus) as Extra[];
function extra(id: Extra) {
  const { move, shot, name, genre, unit, goal } = versus[id];
  return { name, genre, unit, goal, tactics: combinations(move, shot) };
}
export const games = {
  ...(Object.fromEntries(extras.map((id) => [id, extra(id)])) as Record<Extra, ReturnType<typeof extra>>),
  apex: {
    tactics: combinations(
      ["内线抢弯", "漂移回能", "尾流超车", "抢加速带"],
      ["即刻喷射", "直道发力", "蓄力冲刺"],
    ),
    name: "云端竞速",
    genre: "赛道竞速",
    unit: "完成圈数",
    goal: "高架赛道跑满三圈，先冲线获胜。内线缩短路程，漂移和跟车补充氮气，金色箭头提供额外加速。",
  },
  corsair: {
    tactics: combinations(["全帆抢宝", "绕行借流", "远程拦截", "撞角突袭"], ["断帆弹", "重炮", "护盾炮"]),
    name: "夺宝海峡",
    genre: "海战夺旗",
    unit: "宝箱",
    goal: "抢到宝箱后运回己方港口。青色洋流加速，沉船掉宝，修复后重返战场。每次落水后宝箱会为护送船提供额外减伤，先运回三箱获胜。",
  },
  frontline: {
    tactics: combinations(["突击车", "重坦", "火箭炮", "扩建混编"], ["上路", "下路", "双线"]),
    name: "矿脉前线",
    genre: "即时战略",
    unit: "指挥部",
    goal: "采矿扩建，沿两路生产装甲部队。占领前哨可加速导弹充能，先摧毁敌方指挥部获胜。",
  },
  strike: {
    tactics: combinations(["近身连拳", "扫腿牵制", "格挡反击", "腾空突袭"], ["快攻", "重击", "聚气"]),
    name: "霓虹拳擂",
    genre: "街机格斗",
    unit: "胜局",
    goal: "连拳、扫腿、防反和腾空突袭互相制约。满能量可释放必杀技，击倒对手两次获胜。",
  },
  bubble: {
    tactics: ["优先炸箱", "抢道具", "追击对手", "谨慎避险", "卡位封路", "抢占中心"],
    name: "泡泡竞技场",
    genre: "爆破生存",
    unit: "积分",
    goal: "炸开箱子、收集道具，最后存活者获胜。僵持时火焰会从边缘向内蔓延。",
  },
  orbit: {
    tactics: combinations(["环绕", "突进", "闪避", "拉距"], ["预瞄", "速射", "狙击"]),
    name: "星舰交火",
    genre: ".io 射击",
    unit: "生命",
    goal: "每舰 200 生命，命中扣 10 点。移动与炮塔独立控制，战区逐渐收缩，击毁敌舰获胜。",
  },
  hockey: {
    tactics: combinations(["守门", "迎击", "拦截", "压网"], ["打空当", "上路折射", "下路折射"]),
    name: "气垫球",
    genre: "双人体育",
    unit: "进球",
    goal: "蓝方守左，粉方守右，先得五分获胜。长回合中球门逐渐加宽，球拍缩小，过中线时球会加速。",
  },
  trails: {
    tactics: ["争夺空间", "切断路线", "靠左巡航", "靠右巡航"],
    name: "光轨对决",
    genre: "围堵竞速",
    unit: "步数",
    goal: "每次前进一格，利用光轨封路。撞上边界、光轨或对手即出局。",
  },
};
export type GameID = keyof typeof games;
export const PLAN_MS = 6000;
export const STEP_MS: Record<GameID, number> = {
  ...(Object.fromEntries(extras.map((id) => [id, 200])) as Record<Extra, number>),
  apex: 200,
  corsair: 200,
  frontline: 200,
  strike: 200,
  bubble: 200,
  orbit: 250,
  hockey: 200,
  trails: 250,
};
export const duelIds = Object.keys(games) as GameID[];
