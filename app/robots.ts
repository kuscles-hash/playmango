import type { MetadataRoute } from "next";

/** 검색엔진 안내 (/robots.txt): 운영자 화면과 API 는 빼요 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/api/"] },
    sitemap: "https://www.playmango.co.kr/sitemap.xml",
    host: "https://www.playmango.co.kr",
  };
}
