import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";

const sources = JSON.parse(await readFile("lib/duels.json", "utf8"));

function bubbleScene(files) {
  // Keep the upstream Phaser scene and atlas. Replace the original menus, clock and network inputs.
  let scene = files["dist/game.js"].split("\nfunction selectMode")[0];
  scene = scene
    .slice(0, scene.indexOf("\n", scene.indexOf("const game=new Phaser.Game")))
    .replace("Date.now()^this.round", "378^this.round")
    .replace("$('game').focus({preventScroll:true});", "")
    .replace("Phaser.AUTO", "Phaser.CANVAS")
    .replace("Phaser.Scale.FIT", "Phaser.Scale.NONE")
    .replace("audio:{noAudio:true}", "audio:{noAudio:true},banner:false");
  for (const file of ["atlas.png", "gas-trap.svg", "mine-trap.svg"]) {
    const mime = file.endsWith("png") ? "image/png" : "image/svg+xml";
    const encoded = Buffer.from(files["dist/assets/" + file]).toString("base64");
    scene = scene.replace("assets/" + file, "data:" + mime + ";base64," + encoded);
  }
  const hud = [...new Set([...scene.matchAll(/\$\('([-\w]+)'\)/g)].map((m) => m[1]))]
    .filter((id) => id !== "game")
    .map((id) => '<div id="' + id + '"></div>')
    .join("");
  return (
    '<div id="game"></div><div hidden>' + hud + "</div>" + script(files["dist/phaser.min.js"]) + script(scene)
  );
}

function script(js) {
  return "<script>" + js.replace(/<\/script/gi, "<\\/script") + "</script>";
}

export async function packageDuels(out, resolveFile) {
  for (const [name, source] of Object.entries(sources)) {
    if(source.studio)continue;
    const files = Object.fromEntries(
      await Promise.all(
        Object.entries(source.files).map(async ([path, hash]) => [
          path,
          await resolveFile(path, hash, source),
        ]),
      ),
    );
    const root = resolve(".game-cache", source.ref);
    const bundle = await build({
      entryPoints: ["duels/" + name + ".js"],
      bundle: true,
      write: false,
      format: "iife",
      target: "es2020",
      charset: "utf8",
      alias: { upstream: root + "/src/server" },
      plugins: [
        {
          name: "fixed-clock",
          setup(b) {
            if (name !== "orbit") return;
            b.onLoad({ filter: /server[\\/](game|bullet)\.js$/ }, ({ path }) => ({
              contents: files["src/server/" + path.split(/[\\/]/).pop()]
                .replace("setInterval(this.update.bind(this), 1000 / 60);", "")
                .replace("(now - this.lastUpdateTime) / 1000", "1 / 60")
                .replace("const shortid = require('shortid');", "let n=0; const shortid=()=>String(++n);"),
            }));
          },
        },
      ],
    });
    const backdrop = source.original
      ? '<img id="stage" hidden src="data:image/webp;base64,' +
        (await readFile("duels/" + name + ".webp")).toString("base64") +
        '">'
      : "";
    const license = source.original
      ? "GoalGazer original · " + name
      : [
          source.repo + "@" + source.ref,
          files.LICENSE,
          files["dist/PHASER-LICENSE.txt"],
          files["THIRD_PARTY_NOTICES.md"],
        ]
          .filter(Boolean)
          .join("\n\n");
    const html = `<!doctype html><meta charset="utf-8">
      <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:">
      <style>html,body,#game{width:100%;height:100%;overflow:hidden;margin:0}canvas{display:block;width:100%!important;height:100%!important;margin:0!important}</style>
      <body>${name === "bubble" ? bubbleScene(files) : '<canvas width="1200" height="700"></canvas>'}
      ${backdrop}${script(bundle.outputFiles[0].text)}</body>`;
    await writeFile(out + "/duel-" + name + ".json", JSON.stringify({ ref: source.ref, html, license }));
    if (!source.original) await writeFile(out + "/duel-" + name + ".LICENSE.txt", license);
  }
}
