import { chromium } from "@playwright/test";
import { build } from "esbuild";
import { mkdir, readFile, writeFile } from "node:fs/promises";

// Regenerate when adding a page or changing its default title.
// Bundle only local catalog data. These previews never read the game or any user settings.
const bundle = await build({
  stdin: {
    contents:
      'export * from "./lib/discovery";export {translateFor} from "./lib/seo";export {locales} from "./lib/locale-path"',
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  write: false,
});
const { pages, cardPath, totalGames, translateFor, locales } = await import(
  "data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].contents).toString("base64")
);
const icon = await readFile("public/icon.svg", "utf8");
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
try {
  const tab = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await mkdir("public/social", { recursive: true });
  await tab.setContent(`<!doctype html><meta charset="utf-8"><style>
    *{box-sizing:border-box}
    body{margin:0;color:#ecf6ff;background:#071022;font:700 32px Arial,"Microsoft Yahei",sans-serif}
    main{position:relative;padding:67px 76px;width:1200px;height:630px;overflow:hidden;
      background:radial-gradient(ellipse at 88% 75%,#5b229655,transparent 55%),radial-gradient(ellipse at 93% 23%,#116ea966,transparent 55%),
        linear-gradient(#9cbaff0b 1px,transparent 1px),linear-gradient(90deg,#9cbaff0b 1px,transparent 1px);background-size:auto,auto,40px 40px,40px 40px}
    header,footer{display:flex;align-items:center;gap:20px}
    header svg{width:66px} header{font-size:37px;letter-spacing:-1px}
    small{font-size:22px;color:#a2b6db;letter-spacing:3px;font-weight:500;margin-left:auto}
    section{position:absolute;left:76px;top:170px;display:flex;height:276px;width:725px;flex-direction:column;justify-content:center}
    h1{margin:0 0 18px;line-height:1.27;letter-spacing:-2px;text-wrap:balance}
    p{color:var(--accent);font-size:31px;margin:0}
    footer{position:absolute;bottom:65px;left:76px;font-size:25px;color:#bccde6;letter-spacing:1px}
    i{display:inline-block;width:34px;height:4px;background:var(--accent)}
    aside{position:absolute;top:153px;right:72px;transform:rotate(8deg);filter:drop-shadow(0 0 45px #44b7ff42)}
    aside svg{width:318px}aside:after{content:"";position:absolute;inset:-21px;border:2px solid #70caff44;border-radius:104px}
    .glint{position:absolute;color:var(--accent);font-size:65px;right:424px;top:144px}.second{right:81px;top:470px;font-size:44px}
    </style><main><header>${icon} GoalGazer AI Arcade <small>GOALGAZER.XYZ</small></header>
    <aside>${icon.replaceAll("bg", "badge")}</aside><span class="glint">✦</span><span class="glint second">✦</span>
    <section><h1></h1><p></p></section>
    <footer><i></i> Choose a model　 /　 Watch AI play　 /　 Battle a friend</footer></main>`);
  const copy = {
    en: [
      "Watch AI play games",
      "games · Solo play and live duels",
      "Choose a model　 /　 Watch AI play　 /　 Battle a friend",
      "AI vs AI",
    ],
    zh: [
      "让大模型自动玩游戏",
      "款游戏 · 单人挑战与实时对战",
      "选择模型　 /　 观看 AI 游玩　 /　 与好友对战",
      "双人 AI 对战",
    ],
    ja: [
      "AIのプレイを観戦しよう",
      "作品 · ソロプレイとリアルタイム対戦",
      "モデルを選択　 /　 AIを観戦　 /　 フレンドと対戦",
      "AI同士の対戦",
    ],
    ko: [
      "AI 게임 관전",
      "개 게임 · 싱글 플레이와 실시간 대전",
      "모델 선택　 /　 AI 게임 관전　 /　 친구와 대전",
      "AI 대 AI",
    ],
    fr: [
      "Regardez l’IA jouer",
      "jeux · Solo et duels en direct",
      "Choisissez un modèle　 /　 Suivez l’IA　 /　 Défiez un ami",
      "IA contre IA",
    ],
    de: [
      "Sieh der KI beim Spielen zu",
      "Spiele · Solo und Live-Duelle",
      "Modell wählen　 /　 KI zuschauen　 /　 Freunde herausfordern",
      "KI gegen KI",
    ],
  };
  for (const locale of locales) {
    const t = translateFor(locale);
    await mkdir("public/social/" + (locale === "en" ? "" : locale), { recursive: true });
    for (const info of pages) {
      await tab.evaluate(
        ({ info, totalGames, labels, locale }) => {
          document.documentElement.lang = locale;
          document.querySelector("footer").lastChild.textContent = labels[2];
          const h = document.querySelector("h1");
          document
            .querySelector("main")
            .style.setProperty("--accent", info.path.startsWith("/battle") ? "#ff9fc7" : "#68ddff");
          const [name, qualifier] = info.name.split(" · ");
          h.textContent = info.path === "/" ? labels[0] : name;
          h.style.fontSize = "78px";
          while (h.offsetHeight > 200 || h.scrollWidth > 725)
            h.style.fontSize = parseInt(h.style.fontSize) - 3 + "px";
          document.querySelector("p").textContent =
            info.path === "/"
              ? totalGames + " " + labels[1]
              : info.game?.players === 2
                ? info.section + " · 1 V 1"
                : qualifier ||
                  (info.game ? info.section : info.path === "/battle" ? labels[3] : "GoalGazer AI Arcade");
        },
        {
          info: { path: info.path, name: t(info.name), section: t(info.section), game: info.game },
          totalGames,
          labels: copy[locale],
          locale,
        },
      );
      await tab.screenshot({ type: "jpeg", quality: 90, path: "public" + cardPath(info, locale) });
    }
  }
  await tab.setContent("<style>body{margin:0}svg{display:block;width:100vw}</style>" + icon);
  await tab.setViewportSize({ width: 180, height: 180 });
  await tab.screenshot({ path: "public/apple-touch-icon.png", omitBackground: true });
  await tab.setViewportSize({ width: 48, height: 48 });
  const bitmap = await tab.screenshot({ omitBackground: true });
  const ico = Buffer.from([0, 0, 1, 0, 1, 0, 48, 48, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 22, 0, 0, 0]);
  ico.writeUInt32LE(bitmap.length, 14);
  await writeFile("public/favicon.ico", Buffer.concat([ico, bitmap]));
  console.log("Rendered " + pages.length * locales.length + " page cards and icons");
} finally {
  await browser.close();
}
