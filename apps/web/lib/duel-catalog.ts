export const games = {
  bubble: {
    tactics: ["优先炸箱", "抢道具", "追击对手", "谨慎避险"],
    name: "泡泡竞技场",
    genre: "爆破生存",
    unit: "积分",
    goal: "炸开箱子、收集道具，让对手困在十字爆炸区。",
  },
  orbit: {
    tactics: ["环绕射击", "持续追瞄", "侧向闪避", "拉开距离"],
    name: "星舰交火",
    genre: ".io 射击",
    unit: "生命",
    goal: "转向即开火。选择固定航向躲避弹幕，或追瞄敌舰。",
  },
  hockey: {
    tactics: ["守门反击", "主动迎击", "预判拦截", "中线压迫"],
    name: "气垫球",
    genre: "双人体育",
    unit: "进球",
    goal: "蓝方守左，粉方守右。抓准反弹的时机，先得两分获胜。",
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
export const MATCH_MS = 36000;
export const PLAN_MS = 6000;
export const MAX_CALLS = MATCH_MS / PLAN_MS;
export const STEP_MS: Record<GameID, number> = { bubble: 200, orbit: 250, hockey: 200, trails: 250 };
export const duelIds = Object.keys(games) as GameID[];
