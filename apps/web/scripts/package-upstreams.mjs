import { readFile, writeFile } from "node:fs/promises";
import { build } from "esbuild";

// Only the pinned HTML, stylesheet and audited runtime scripts are bundled.
// Do not issue third party requests from a game or register its service worker.
const policy =
  "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; base-uri 'none'; form-action 'none'\">";

function inject(html, target, replacement) {
  if (!html.includes(target)) throw new Error("Missing integration point " + target);
  return html.replace(target, () => replacement);
}

function assemble(id, files, adapter) {
  let html = files["index.html"] ?? files["docs/index.html"];
  let css = Object.entries(files).find(([file]) => file.endsWith(".css"))?.[1] ?? "";
  let js;
  switch (id) {
    case "emoji-minesweeper": {
      // Use the game's own native emoji setting. No remote Twemoji CDN.
      const boot = html.match(/<script>(\s*var emojiset = [\s\S]*?)<\/script>/)[1];
      html = inject(html, 'id="twemoji" checked', 'id="twemoji" disabled');
      html = inject(html, 'id="emoji"', 'id="emoji" checked');
      css += "\n@media(max-width:330px){.cell{width:7.5vw;height:7.5vw;font-size:4vw}}";
      js = files["game.js"] + "\n" + boot;
      break;
    }
    case "sudokuflow": {
      css += `
        @media(max-width:850px){
          .sidebar{display:none}
          .sudoku-board{grid-template-columns:repeat(9,minmax(0,1fr));width:min(100%,540px)}
          .sudoku-cell{min-width:0;font-size:clamp(15px,5vw,28px)}
          .toolbar{padding:0 5px;gap:4px}.toolbar-left,.toolbar-right{gap:3px}
          .toolbar-btn{min-width:0;padding:5px}
          .number-grid{gap:3px}.num-btn{font-size:15px;min-width:0}
          .number-controls{flex-direction:row}.control-btn{padding:6px 2px;font-size:12px}
        }
      `;
      // Scope storage to this iframe's lifetime. No persistent access to the host.
      js = files["app.js"].replace(
        /\/\/ === SOUND ENGINE[\s\S]*?\/\/ === SAVE SYSTEM ===/,
        "function playSound() {} function getAudioContext() {}",
      );
      js = inject(
        js,
        "// Start the app",
        [
          "const memory = new Map();",
          "const localStorage = {getItem:k=>memory.get(k)??null,setItem:(k,v)=>memory.set(k,String(v)),removeItem:k=>memory.delete(k)};",
          "const setupAgent = () => { " + adapter + " };",
          "// Start the app",
        ].join("\n"),
      );
      js = inject(
        js,
        "document.addEventListener('DOMContentLoaded', init);",
        "document.addEventListener('DOMContentLoaded', () => { init(); setupAgent(); });",
      );
      js = inject(js, "        init();\n    }\n\n})();", "        init(); setupAgent();\n    }\n\n})();");
      adapter = "";
      break;
    }
    case "four-in-row":
      css += "\n@media(max-width:700px){.keyboard-friendly{display:none}}";
      js = ["vars", "functions", "accessibility", "main"]
        .map((name) => files["js/" + name + ".js"])
        .join("\n");
      html = inject(
        html,
        "img/arrow-keys.svg",
        "data:image/svg+xml;base64," + Buffer.from(files["img/arrow-keys.svg"]).toString("base64"),
      );
      break;
    case "classic-snake":
      css += "\ncanvas{max-width:100%;height:auto}";
      js = files["app.js"];
      adapter = "window.addEventListener('DOMContentLoaded', () => {" + adapter + "});";
      break;
    case "brick-breaker":
      js = files["docs/assets/js/main.js"];
      adapter +=
        ";const fit=()=>document.documentElement.style.setProperty('--fit',innerWidth/580); fit(); addEventListener('resize',fit);";
      // Keep physics and hitboxes at their upstream pixel sizes.
      css += "\n@media(max-width:575px){.grid{transform:scale(var(--fit))}}";
      break;
    default:
      throw new Error("Missing adapter: " + id);
  }
  html = html.replace(/<link\b[^>]*>/gi, "").replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "");
  html = inject(html, "<head>", "<head>" + policy);
  html = inject(html, "</head>", "<style>html{background:white}\n" + css + "</style></head>");
  const code = (js + "\n;\n" + adapter).replace(/<\/script/gi, "<\\/script");
  return inject(html, "</body>", "<script>" + code + "</script></body>");
}

export async function packageUpstreams(out, resolveFile) {
  const manifest = JSON.parse(await readFile("lib/upstreams.json", "utf8"));
  for (const [id, spec] of Object.entries(manifest)) {
    const files = Object.fromEntries(
      await Promise.all(
        Object.entries(spec.files).map(async ([file, hash]) => [file, await resolveFile(file, hash, spec)]),
      ),
    );
    const license = files.LICENSE;
    if (!license?.includes("MIT License")) throw new Error("License missing: " + id);
    const { outputFiles } = await build({
      entryPoints: ["bridge/upstream/" + id + ".ts"],
      bundle: true,
      write: false,
      format: "iife",
      target: "es2020",
      charset: "utf8",
    });
    const notice = "<!-- " + spec.repo + "@" + spec.ref + "\n" + license + " -->\n";
    const html = notice + assemble(id, files, outputFiles[0].text);
    await writeFile(out + "/" + id + ".json", JSON.stringify({ html, ref: spec.ref, repo: spec.repo }));
    await writeFile(out + "/" + id + ".LICENSE.txt", license);
  }
}
