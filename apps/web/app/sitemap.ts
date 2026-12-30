import type { MetadataRoute } from "next";
import { pages, absolute } from "@/lib/discovery";

export default function sitemap(): MetadataRoute.Sitemap {
  return pages.map((page) => ({ url: absolute(page.path) }));
}
