import { absolute, home, pages } from "@/lib/discovery";
export const dynamic = "force-static";

export function GET() {
  const lines = ["# " + home.name, "", "> " + home.description];
  for (const group of [home, ...pages.filter((p) => pages.some((q) => q.parent === p))]) {
    lines.push("", "## " + (group === home ? "主要页面" : group.name), "");
    for (const p of pages.filter((p) => (group === home ? !p.parent : p.parent === group)))
      lines.push("- [" + p.name + "](" + absolute(p.path) + ") — " + p.description);
  }
  lines.push(
    "",
    "## Optional",
    "",
    "- [完整玩法与问答](" + absolute("/llms-full.txt") + ")",
    "- [XML 站点地图](" + absolute("/sitemap.xml") + ")",
    "- [项目源码](https://github.com/wu55246842/GoalGazer)",
    "",
  );
  return new Response(lines.join("\n"), {
    headers: { "Content-Type": "text/plain; charset=utf-8", "X-Robots-Tag": "noindex" },
  });
}
