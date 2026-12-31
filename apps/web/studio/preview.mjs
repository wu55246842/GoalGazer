import { chromium } from "@playwright/test";
import { writeFile, readFile } from "node:fs/promises";
import { build } from "esbuild";
import versus from "./versus.json" with { type: "json" };
import missions from "./missions.json" with { type: "json" };
const browser = await chromium.launch({ channel: process.env.PLAYWRIGHT_CHANNEL || undefined });
try {
  const p = await browser.newPage({ viewport: { width: 1200, height: 700 } });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  for (const duel of [true, false]) {
    if (process.argv[2] && process.argv[2] !== (duel ? "versus" : "missions")) continue;
    const canvas = duel
      ? '<canvas width="1200" height="700"></canvas>'
      : '<canvas width="1260" height="819"></canvas>';
    const code = duel
      ? `import en from './lib/locales/en.json';import{arena}from'./studio/arena.mjs';import{paint}from'./studio/theater.js';
 window.draw=(id,i)=>{const sim=arena(id);sim.start(0);for(let j=0;j<[204,230,460,313,70,218][sim.s.def.group];j++)sim.advance([(i+4)%12,(i+7)%12]);sim.s.preview=en;paint(sim.s,document.querySelector('canvas').getContext('2d'))}`
      : `import {create} from './studio/missions.js';window.draw=id=>{let ctx=document.querySelector("canvas").getContext('2d');ctx.setTransform(1.5,0,0,1.5,0,0);create(id).draw(ctx,2.3,1)}`;
    const { outputFiles } = await build({
      stdin: { contents: code, resolveDir: process.cwd() },
      bundle: true,
      write: false,
      format: "iife",
      charset: "utf8",
    });
    await p.setContent(canvas);
    await p.addScriptTag({ content: outputFiles[0].text });
    for (const [i, id] of Object.keys(duel ? versus : missions).entries()) {
      const uri = await p.evaluate(
        ([id, i, duel]) => {
          window.draw(id, i);
          return document.querySelector("canvas").toDataURL(duel ? "image/jpeg" : "image/webp", 0.91);
        },
        [id, i, duel],
      );
      await writeFile(
        "public/previews/" + id + (duel ? ".jpg" : ".webp"),
        Buffer.from(uri.split(",")[1], "base64"),
      );
    }
    await p.setViewportSize({ width: 1200, height: duel ? 840 : 936 });
    await p.setContent(
      "<style>*{margin:0}body{display:grid;grid-template-columns:repeat(5,1fr)}img{width:100%;display:block}</style>" +
        (
          await Promise.all(
            Object.keys(duel ? versus : missions).map(
              async (id) =>
                '<img src="data:image/' +
                (duel ? "jpeg" : "webp") +
                ";base64," +
                (await readFile("public/previews/" + id + (duel ? ".jpg" : ".webp"))).toString("base64") +
                '">',
            ),
          )
        ).join(""),
    );
    await p.screenshot({ path: ".game-cache/" + (duel ? "arena-review" : "solo-review") + ".jpg" });
  }
  if (errors.length) throw Error(errors.join("; "));
} finally {
  await browser.close();
}
