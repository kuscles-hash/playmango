import type { WxKey } from "./types";

/**
 * 위도·경도를 기상청 동네예보 격자(nx, ny)로 바꿔요.
 * 기상청이 공개한 람베르트 정각원추도법(LCC) 변환식을 그대로 옮겼어요.
 */
export function toKmaGrid(lat: number, lng: number): { nx: number; ny: number } {
  const RE = 6371.00877; // 지구 반경 (km)
  const GRID = 5.0; // 격자 간격 (km)
  const SLAT1 = 30.0;
  const SLAT2 = 60.0;
  const OLON = 126.0;
  const OLAT = 38.0;
  const XO = 43;
  const YO = 136;
  const DEGRAD = Math.PI / 180.0;

  const re = RE / GRID;
  const slat1 = SLAT1 * DEGRAD;
  const slat2 = SLAT2 * DEGRAD;
  const olon = OLON * DEGRAD;
  const olat = OLAT * DEGRAD;

  let sn = Math.tan(Math.PI * 0.25 + slat2 * 0.5) / Math.tan(Math.PI * 0.25 + slat1 * 0.5);
  sn = Math.log(Math.cos(slat1) / Math.cos(slat2)) / Math.log(sn);
  let sf = Math.tan(Math.PI * 0.25 + slat1 * 0.5);
  sf = (Math.pow(sf, sn) * Math.cos(slat1)) / sn;
  let ro = Math.tan(Math.PI * 0.25 + olat * 0.5);
  ro = (re * sf) / Math.pow(ro, sn);

  let ra = Math.tan(Math.PI * 0.25 + lat * DEGRAD * 0.5);
  ra = (re * sf) / Math.pow(ra, sn);
  let theta = lng * DEGRAD - olon;
  if (theta > Math.PI) theta -= 2.0 * Math.PI;
  if (theta < -Math.PI) theta += 2.0 * Math.PI;
  theta *= sn;

  return {
    nx: Math.floor(ra * Math.sin(theta) + XO + 0.5),
    ny: Math.floor(ro - ra * Math.cos(theta) + YO + 0.5),
  };
}

/**
 * 초단기실황 발표 시각. 매시 정각 자료가 약 40분 뒤에 나와서, 지금부터 45분 전 시각의 정각을 써요.
 * 서버가 어느 나라에 있든 한국 시간(UTC+9)으로 계산해요.
 */
export function nowcastBase(now = new Date()): { baseDate: string; baseTime: string } {
  const kst = new Date(now.getTime() + 9 * 3600_000 - 45 * 60_000);
  const y = kst.getUTCFullYear();
  const m = String(kst.getUTCMonth() + 1).padStart(2, "0");
  const d = String(kst.getUTCDate()).padStart(2, "0");
  const h = String(kst.getUTCHours()).padStart(2, "0");
  return { baseDate: `${y}${m}${d}`, baseTime: `${h}00` };
}

/**
 * 기온과 강수 형태로 사이트의 날씨 다섯 가지 중 하나를 골라요.
 * PTY: 0 없음, 1 비, 2 비/눈, 3 눈, 5 빗방울, 6 빗방울눈날림, 7 눈날림
 */
export function toWxKey(tempC: number, pty: number): WxKey {
  if (pty === 3 || pty === 7) return "snow";
  if (pty === 1 || pty === 2 || pty === 5 || pty === 6) return "rain";
  if (tempC <= 5) return "cold";
  if (tempC >= 28) return "hot";
  return "sun";
}
