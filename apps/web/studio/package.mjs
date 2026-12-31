import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
import versus from "./versus.json" with { type: "json" };
import missions from "./missions.json" with { type: "json" };

export async function pack(out, duel) {
  const shell = duel
    ? `<!doctype html><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'"><style>*{margin:0}canvas{display:block;width:100vw;height:100vh}</style><canvas width="1200" height="700"></canvas><script>/* GAME */</script>`
    : (await readFile("games/shell.html", "utf8"))
        .replace("<footer>", '<div id="manual"></div><footer>')
        .replace(
          "</style>",
          "#manual{height:102px;padding:7px 12px;display:flex;flex-wrap:wrap;align-content:safe center;justify-content:center;gap:6px;overflow-y:auto}canvas{cursor:pointer}#manual button{min-width:38px;min-height:34px;padding:6px 9px;background:#162640;border:1px solid #586b87;color:white}#manual button:enabled:hover{background:var(--accent);color:#091732}#manual button:disabled{opacity:.4}#manual button:last-child{color:var(--accent)}#manual button:last-child:hover{color:#091732}#goal{max-height:48px;overflow:auto}header small{letter-spacing:0}header button{max-width:40%}</style>",
        );
  const path = duel ? "theater.js" : "missions.js";
  const bundle = await build({
    stdin: {
      contents: "import{launch}from './studio/" + path + "';launch('__ID__')",
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    format: "iife",
    target: "es2020",
    charset: "utf8",
    minify: true,
  });
  for (const id of Object.keys(duel ? versus : missions)) {
    const html = shell.replace("/* GAME */", () => bundle.outputFiles[0].text.replace("__ID__", id));
    await writeFile(
      out + "/" + (duel ? "duel-" : "") + id + ".json",
      JSON.stringify({ html, ref: "studio-v1" }),
    );
  }
}
