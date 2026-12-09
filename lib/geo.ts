import type { Place } from "./types";

/** 출발 위치 (대략적인 중심 좌표) */
export const ORIGINS: Record<string, [number, number]> = {
  "서울 강북": [37.6, 127.02],
  "서울 강남": [37.5, 127.04],
  "서울 서부": [37.56, 126.9],
  인천: [37.46, 126.7],
  "고양·일산": [37.66, 126.77],
  수원: [37.27, 127.01],
  "성남·분당": [37.38, 127.12],
  용인: [37.24, 127.18],
  대전: [36.35, 127.38],
  대구: [35.87, 128.6],
  광주: [35.16, 126.85],
  부산: [35.17, 129.07],
  제주: [33.5, 126.53],
};

/** 날씨를 볼 때 쓰는 지역 중심 좌표 */
export const REGION_CENTER: Record<string, [number, number]> = {
  서울: [37.5665, 126.978],
  경기: [37.2636, 127.0286],
  인천: [37.4563, 126.7052],
  부산: [35.1796, 129.0756],
  제주: [33.4996, 126.5312],
};

export const HERE = "here";

/** 출발 위치 값("" · 이름 · "here")을 좌표로 바꿔요 */
export function originPoint(from: string, here: [number, number] | null): [number, number] | null {
  if (from === HERE) return here;
  return ORIGINS[from] ?? null;
}

const isJeju = (lat: number) => lat < 34;

/**
 * 차로 걸리는 시간 어림값(분).
 * 직선거리 x1.35를 도로 거리로 보고, 처음 15km는 시내 속도, 그 뒤는 고속도로 속도로 계산한 뒤 주차 10분을 더해요.
 * 카카오 길찾기 키가 없거나 응답이 없을 때 쓰는 값이에요.
 */
export function travelMinutes(o: [number, number] | null, place: Place): number | null {
  if (!o) return null;
  if (isJeju(o[0]) !== isJeju(place.ll[0])) return Infinity; // 제주 <-> 육지는 비행기나 배가 필요해요
  const R = 6371;
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(place.ll[0] - o[0]);
  const dLng = rad(place.ll[1] - o[1]);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(rad(o[0])) * Math.cos(rad(place.ll[0])) * Math.sin(dLng / 2) ** 2;
  const roadKm = 2 * R * Math.asin(Math.sqrt(a)) * 1.35;
  const driving = roadKm < 15 ? (roadKm / 28) * 60 : 30 + ((roadKm - 15) / 75) * 60;
  return Math.max(10, Math.round((driving + 10) / 5) * 5);
}

export function formatMinutes(m: number): string {
  if (m === Infinity) return "비행기·배 필요";
  if (m >= 60) {
    const rest = m % 60;
    return `차로 약 ${Math.floor(m / 60)}시간${rest ? ` ${rest}분` : ""}`;
  }
  return `차로 약 ${m}분`;
}
