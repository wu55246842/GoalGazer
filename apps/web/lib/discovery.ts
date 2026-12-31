import { english } from "./english";
export { english };
import type { Metadata } from "next";
import { CATEGORIES, GAMES, getGamesByCategory, type GameDefinition, type GameCategory } from "./catalog";
import { games, duelIds, type GameID } from "./duel-catalog";
import platforms from "./providers.json";

export const origin = "https://goalgazer.xyz";
export const brand = "GoalGazer AI Arcade";
export const absolute = (path: string) => new URL(path, origin).href;
export const providers = Object.entries(platforms).filter(([id]) => id !== "custom");
export const totalGames = GAMES.length + duelIds.length;

export interface PageInfo {
  path: string;
  title: string;
  name: string;
  description: string;
  section: string;
  parent?: PageInfo;
  game?: { genre: string; english?: string; players: 1 | 2 };
}

export const home: PageInfo = {
  path: "/",
  name: brand,
  title: brand + "｜大模型自动玩游戏与双人 AI 对战",
  section: "游戏大厅",
  description: `GoalGazer 是一个让大模型自动玩游戏的网页平台。用自己的 API Key 选择模型，观看 AI 挑战 ${GAMES.length} 款单人游戏，或邀请好友用不同模型在 ${duelIds.length} 款游戏里对战。`,
};
export const battle: PageInfo = {
  path: "/battle",
  name: "双人 AI 对战",
  title: "双人 AI 对战｜同屏比拼与 WebRTC 好友房",
  section: "双人竞技",
  description: `让两个大模型在${duelIds.map((id) => games[id].name).join("、")}里一对一较量。双方独立选择模型并填写密钥，支持同屏和好友实时竞赛，不限时、不限步数，直到分出胜负。`,
};
export const guide: PageInfo = {
  path: "/guide",
  name: "新手指南",
  title: "如何让 AI 自动玩游戏？配置、费用与对战指南",
  section: "使用指南",
  description:
    "从第一次填写 API Key 到邀请好友对战，了解如何选择游戏、查看模型决策和用量、暂停托管，以及在模型调用失败后继续原局。",
};
export const models: PageInfo = {
  path: "/models",
  name: "模型平台与接口",
  title: "AI 游戏支持哪些模型？平台列表与自定义接口",
  section: "模型设置",
  description: `查看 GoalGazer 的 ${providers.length} 个模型平台及区域入口，包括 OpenAI、Claude、Gemini、DeepSeek 和通义千问。了解模型 ID、API Key 和四种自定义接口的填写方法。`,
};
export const categoryPages = CATEGORIES.map(
  (category: GameCategory): PageInfo => ({
    path: "/category/" + category.slug,
    name: category.name,
    section: category.enName,
    title: category.name + "游戏｜" + category.tagline,
    description: `让 AI 挑战 ${getGamesByCategory(category.slug).length} 款${category.name}游戏。${category.description}`,
  }),
);
export const soloPages = GAMES.map((game: GameDefinition): PageInfo => {
  const parent = categoryPages.find((p) => p.path === "/category/" + game.category)!;
  return {
    path: "/play/" + game.id,
    name: game.cnName,
    section: parent.name,
    title: game.cnName + "｜AI 自动游玩与玩法攻略",
    description: game.description,
    parent,
    game: { genre: parent.name, english: game.name, players: 1 },
  };
});
export const versusPages = duelIds.map(
  (id: GameID): PageInfo => ({
    path: "/battle/" + id,
    name: games[id].name,
    section: games[id].genre,
    title: games[id].name + "｜" + games[id].genre + " · AI 对战",
    parent: battle,
    description: `${games[id].name}支持两款 AI 模型对战。${games[id].goal}双方可选择不同模型，通过同屏或好友房实时竞赛，不限时，直到分出胜负。`,
    game: { genre: games[id].genre, players: 2 },
  }),
);
export const pages = [home, guide, models, battle, ...categoryPages, ...soloPages, ...versusPages];
export const pageAt = (path: string) => pages.find((p) => p.path === path)!;
export const cardPath = (page: PageInfo) =>
  "/social/" + (page.path.slice(1).replaceAll("/", "-") || "home") + ".jpg";

export function pageMetadata(page: PageInfo): Metadata {
  const url = absolute(page.path);
  const description = english(page.description);
  const image = { url: absolute(cardPath(page)), width: 1200, height: 630, alt: english(page.title) };
  const title = english(page.title) + (page === home ? "" : " · GoalGazer");
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      title,
      description,
      siteName: brand,
      locale: "en_US",
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image] },
  };
}
