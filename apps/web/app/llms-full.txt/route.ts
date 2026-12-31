import {english} from "@/lib/english";
import { absolute, pages, guide, models, providers } from "@/lib/discovery";
import { answers, modelAnswers, tips } from "@/lib/answers";
import { protocols, type Protocol } from "@/lib/platforms";
export const dynamic = "force-static";

export function GET() {
  const lines: string[] = [];
  for (const p of pages) {
    lines.push((p.path === "/" ? "# " : "## ") + p.name, "", absolute(p.path), "", p.description, "");
    if (p.game) lines.push(tips[p.path.split("/").pop()!], "");
    if (p === models) {
      for (const [, platform] of providers)
        lines.push(
          "- " + platform.name + " · " + platform.model + " · " + protocols[platform.protocol as Protocol],
        );
      lines.push("");
    }
    for (const [q, a] of p === guide ? answers : p === models ? modelAnswers : [])
      lines.push("### " + q, "", a, "");
  }
  return new Response(lines.map(english).join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" },
  });
}
