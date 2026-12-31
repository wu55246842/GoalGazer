import { locales } from "@/lib/locale-path";
export const dynamicParams = false;
export function generateStaticParams() {
  return locales.filter((lang) => lang !== "en").map((lang) => ({ lang }));
}
import { reference } from "@/lib/references";
import type { Locale } from "@/lib/translate";
export const dynamic = "force-static";
export function GET(_: Request, { params }: { params: { lang: Locale } }) {
  return reference(params.lang, false);
}
