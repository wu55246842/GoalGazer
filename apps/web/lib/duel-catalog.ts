export const games = {
  bubble: {
    name: "泡泡竞技场",
    genre: "爆破生存",
    unit: "积分",
    goal: "炸开箱子、收集道具，让对手困在十字爆炸区。",
  },
  orbit: {
    name: "星舰交火",
    genre: ".io 射击",
    unit: "生命",
    goal: "转向即开火。选择固定航向躲避弹幕，或追瞄敌舰。",
  },
  hockey: {
    name: "气垫球",
    genre: "双人体育",
    unit: "进球",
    goal: "蓝方守左，粉方守右。抓准反弹的时机，先得两分获胜。",
  },
  trails: {
    name: "光轨对决",
    genre: "围堵竞速",
    unit: "步数",
    goal: "每次前进一格，利用光轨封路。撞上边界、光轨或对手即出局。",
  },
};
export type GameID = keyof typeof games;
export const LIMIT = 24;
export const duelIds = Object.keys(games) as GameID[];
