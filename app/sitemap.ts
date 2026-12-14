import type { MetadataRoute } from "next";

const SITE = "https://www.playmango.co.kr";

/** 검색엔진에 알려줄 페이지 목록 (/sitemap.xml) */
export default function sitemap(): MetadataRoute.Sitemap {
  return [
    { url: `${SITE}/`, changeFrequency: "daily", priority: 1 },
    { url: `${SITE}/privacy`, changeFrequency: "yearly", priority: 0.2 },
  ];
}
