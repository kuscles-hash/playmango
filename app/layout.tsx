import type { Metadata, Viewport } from "next";
import "./globals.css";

const DESCRIPTION =
  "날씨, 아이 나이(만 0~7살), 평일·주말, 지역을 고르면 아이와 놀기 좋은 곳을 찾아드려요. 비 오는 날 실내 놀이터부터 전국 관광지까지, 같은 나이 아이 부모들의 실제 리뷰를 함께 보여줘요.";

export const metadata: Metadata = {
  metadataBase: new URL("https://www.playmango.co.kr"),
  title: "플레이망고 playmango · 아이랑 어디 가지?",
  description: DESCRIPTION,
  keywords: ["아이랑 갈만한 곳", "아이와 가볼만한 곳", "비오는날 아이랑", "주말 아이랑", "키즈 나들이", "어린이 박물관", "플레이망고"],
  openGraph: {
    type: "website",
    locale: "ko_KR",
    url: "/",
    siteName: "플레이망고",
    title: "플레이망고 · 오늘은 여기 가볼까?",
    description: DESCRIPTION,
    images: [{ url: "/hero/sun.webp", width: 1920, height: 1080, alt: "호숫가 테라스 풍경" }],
  },
  // 네이버·구글 사이트 소유 확인 코드 (받으면 여기에 넣어요)
  verification: { other: { "naver-site-verification": "803be2edfa158faad1e83d63f9032a3f4b2498e9" } },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#12a150",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Jua&display=swap" />
        <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/pretendard@1.3.9/dist/web/static/pretendard.css" />
      </head>
      <body>{children}</body>
    </html>
  );
}
