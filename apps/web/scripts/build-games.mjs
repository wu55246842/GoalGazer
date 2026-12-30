import { createHash } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";
import { dirname } from "node:path";
import { packageModels } from "./package-models.mjs";
import { packageDuels } from "./package-duels.mjs";
import { packageUpstreams } from "./package-upstreams.mjs";

// Upstream has no package.json. Resolve the runtime files as a pinned dependency.
const repo = "CNSleepybear/tower-defense-roguelike-afk";
const ref = "6466053dd32a56c5fb10bff5fe1e2baa5bae987e";
const hashes = {
  "index.html": "8a93831c6a2f99fe024c4e041615cad8e08239c1fa02a865f5b9818ffb48657a",
  "art.js": "7a26e9b2f7d64d2261b2b585e1f58f44df2e68e7dd442ceed51b75cb92ee1ca4",
  "styles.css": "c707ec371dbdb52a1a971e34f35f3626186bee7f502e2d0c73846cc75169b5b9",
  "ui.js": "077ac63e8432715a2f8a8c32aff191b18716e04b44e041f77997b51895a65bb2",
  "LICENSE": "367c735c40e71db74978ae76d0feec4ae896d0ecbc89b6339b38d74bdca5f0ab",
};
const cache = ".game-cache/" + ref;
const out = "public/arcade";
await mkdir(cache, { recursive: true });
await mkdir(out, { recursive: true });

async function resolveFile(name, digest, source = { repo, ref }) {
  const { repo, ref } = source;
  const file = ".game-cache/" + ref + "/" + name;
  await mkdir(dirname(file), { recursive: true });
  const valid = data => createHash("sha256").update(data).digest("hex") === digest;
  const binary = name.endsWith(".png");
  const local = await readFile(file, binary ? null : "utf8").catch(() => null);
  if (local && valid(local)) return local;
  for (const base of [
    "https://raw.githubusercontent.com/" + repo + "/" + ref,
    "https://cdn.jsdelivr.net/gh/" + repo + "@" + ref,
  ]) {
    try {
      const response = await fetch(base + "/" + name, { signal: AbortSignal.timeout(20000) });
      if (!response.ok) throw new Error("HTTP " + response.status);
      const data = binary ? Buffer.from(await response.arrayBuffer()) : await response.text();
      if (!valid(data)) throw new Error("SHA-256 mismatch");
      await writeFile(file, data);
      return data;
    } catch (error) {
      console.warn(base, name, error.message);
    }
  }
  throw new Error("Cannot verify " + repo + "@" + ref + "/" + name);
}

const files = Object.fromEntries(await Promise.all(
  Object.entries(hashes).map(async ([name, hash]) => [name, await resolveFile(name, hash)])
));
const { outputFiles } = await build({
  entryPoints: ["bridge/barrens-outpost.ts"],
  bundle: true, write: false, format: "iife", target: "es2020", charset: "utf8",
});

// Serve as data only. The arena loads it in an opaque-origin sandbox, never as a main-site page.
const html = files["index.html"]
  .replace('<link rel="icon" href="favicon.svg" type="image/svg+xml">',
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; script-src \'unsafe-inline\'; style-src \'unsafe-inline\'; img-src data:">')
  .replace('<link rel="stylesheet" href="styles.css">', () => "<style>" + files["styles.css"] + "</style>")
  .replace('<script src="art.js"></script>', () => "<script>" + files["art.js"] + "</script>")
  .replace('<script src="ui.js"></script>', () =>
    "<script>" + files["ui.js"] + "</script>\n<script>" + outputFiles[0].text + "</script>");
await writeFile(out + "/barrens-outpost.json", JSON.stringify({
  ref, html: "<!-- " + repo + "@" + ref + "\n" + files.LICENSE + " -->\n" + html,
}));
await writeFile(out + "/barrens-outpost.LICENSE.txt", files.LICENSE);

await packageUpstreams(out, resolveFile);
await packageDuels(out, resolveFile);
await packageModels(out);

const shell = await readFile("games/shell.html", "utf8");
for (const id of [
  "star-route", "glow-garden", "forge-duel",
  "wind-archer", "neon-sprint", "sunrise-bakery", "tide-grid", "rune-trials", "jade-lines",
]) {
  const bundle = await build({
    entryPoints: ["games/" + id + ".ts"], bundle: true, write: false,
    format: "iife", target: "es2020", charset: "utf8",
  });
  const html = shell.replace("/* GAME */", () => bundle.outputFiles[0].text);
  await writeFile(out + "/" + id + ".json", JSON.stringify({ html }));
}
