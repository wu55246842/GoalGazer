import type { MetadataRoute } from "next";
import { pages, absolute } from "@/lib/discovery";
import { locales, localized, alternates } from "@/lib/locale-path";

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.flatMap((page) =>
    locales.map((locale) => ({
      url: absolute(localized(page.path, locale)),
      alternates: { languages: alternates(page.path, absolute) },
    })),
  );
}
