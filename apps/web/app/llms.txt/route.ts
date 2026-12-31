import {english} from "@/lib/english";
import { absolute, home, pages } from "@/lib/discovery";
export const dynamic = "force-static";

export function GET() {
  const lines = ["# " + home.name, "", "> " + home.description];
  for (const group of [home, ...pages.filter((p) => pages.some((q) => q.parent === p))]) {
    lines.push("", "## " + (group === home ? "Main pages" : group.name), "");
    for (const p of pages.filter((p) => (group === home ? !p.parent : p.parent === group)))
      lines.push("- [" + p.name + "](" + absolute(p.path) + ") — " + p.description);
  }
  lines.push(
    "",
    "## Optional",
    "",
    "- [Game rules and FAQ](" + absolute("/llms-full.txt") + ")",
    "- [XML sitemap](" + absolute("/sitemap.xml") + ")",
    "- [Source code](https://github.com/wu55246842/GoalGazer)",
    "",
  );
  return new Response(lines.map(english).join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" },
  });
}
