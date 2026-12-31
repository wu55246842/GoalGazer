import { readFile } from "node:fs/promises";

// A public ownership proof, deliberately served from the site root.
// Only run manually once the corresponding production deployment is live.
const key = "606636395caca4c795bf80022d3e2a87";
const origin = "https://goalgazer.xyz";
const keyLocation = origin + "/" + key + ".txt";
async function get(url) {
  const res = await fetch(url, { redirect: "error", signal: AbortSignal.timeout(20000) });
  if (!res.ok) throw new Error(url + " returned HTTP " + res.status);
  return res.text();
}
const [proof, sitemap, local] = await Promise.all([
  get(keyLocation),
  get(origin + "/sitemap.xml"),
  readFile(".next/server/app/sitemap.xml.body", "utf8"),
]);
if (proof.trim() !== key) throw new Error("IndexNow proof is not live yet");
const locations = (xml) => Array.from(xml.matchAll(/<loc>([^<]+)<\/loc>/g), (match) => match[1]).sort();
const urlList = locations(sitemap);
if (
  !urlList.length ||
  new Set(urlList).size !== urlList.length ||
  JSON.stringify(urlList) !== JSON.stringify(locations(local))
)
  throw new Error("Build and production sitemaps do not match");
for (const url of urlList) {
  const u = new URL(url);
  if (
    u.origin !== origin ||
    url !== origin + u.pathname ||
    (!/^\/(?:zh|ja|ko|de|fr)?$/.test(u.pathname) &&
      !/^\/(?:(?:zh|ja|ko|de|fr)\/)?(?:guide|models|battle|(?:play|battle|category)\/[a-z0-9-]+)$/.test(
        u.pathname,
      ))
  )
    throw new Error("Unexpected URL in sitemap");
}
const response = await fetch("https://api.indexnow.org/indexnow", {
  method: "POST",
  redirect: "error",
  signal: AbortSignal.timeout(30000),
  headers: { "Content-Type": "application/json; charset=utf-8" },
  body: JSON.stringify({ host: new URL(origin).host, key, keyLocation, urlList }),
});
console.log("IndexNow", response.status, "for", urlList.length, "URLs");
if (!response.ok) throw new Error((await response.text()).slice(0, 300));
