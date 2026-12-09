import { WX_ICON, sceneSvg, thumbSvg } from "@/lib/art";
import type { Kind, WxKey } from "@/lib/types";

// 아래 SVG 문자열은 lib/art.ts 에서 만든 고정 그림이라 사용자 입력이 섞이지 않아요.

export function Scene({ wx }: { wx: WxKey }) {
  return (
    <svg
      className="scene"
      viewBox="0 0 1200 440"
      preserveAspectRatio="xMidYMax slice"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: sceneSvg(wx) }}
    />
  );
}

export function Thumb({ kind }: { kind: Kind }) {
  return (
    <svg
      viewBox="0 0 240 150"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: thumbSvg(kind) }}
    />
  );
}

export function WxIcon({ wx }: { wx: WxKey }) {
  return <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true" dangerouslySetInnerHTML={{ __html: WX_ICON[wx] }} />;
}

export function PinIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M9 1.5a5.5 5.5 0 0 1 5.5 5.5c0 4-5.5 9.5-5.5 9.5S3.5 11 3.5 7A5.5 5.5 0 0 1 9 1.5z" fill="#12a150" />
      <circle cx="9" cy="7" r="2" fill="#fff" />
    </svg>
  );
}

export function Logo() {
  return (
    <svg width="32" height="32" viewBox="0 0 32 32" aria-hidden="true">
      <path d="M16 5c7 0 12 5.5 12 12.5S22.5 29 15.5 29 4 24 4 17.5 9 5 16 5z" fill="#ffb020" />
      <path d="M16 5c7 0 12 5.5 12 12.5 0 2-.4 3.8-1.2 5.4C25 15 20 9.5 13 8.6 14 6.2 15 5 16 5z" fill="#ff8a1f" />
      <path d="M16 5c-.5-2 .8-3.6 3-4-.2 2.2-1.2 3.4-3 4z" fill="#12a150" />
      <circle cx="11" cy="14" r="2.2" fill="#fff" opacity=".7" />
    </svg>
  );
}
