import { regionOf } from "./regions";
import type { Place, PlaceInfo } from "./types";

/**
 * 행정안전부 전국어린이놀이시설정보 (pfc3/getPfctInfo3) 한 줄.
 * 설치 장소가 "놀이제공영업소"(A013)인 곳이 키즈카페예요.
 */
export interface PfcItem {
  pfctSn?: string | number;
  pfctNm?: string;
  ronaAddr?: string;
  lotnoAddr?: string;
  latCrtsVl?: string | number;
  lotCrtsVl?: string | number;
  instlPlaceCd?: string;
  instlPlaceCdNm?: string;
  operYnCdNm?: string;
  idrodrCdNm?: string;
  prvtPblcYnCdNm?: string;
  rgnCd?: string | number;
  instlYmd?: string;
}

export const KIDS_CAFE_CODE = "A013";

/** "○○키즈카페 실내놀이시설" → "○○키즈카페" */
export function cleanName(raw: string): string {
  const s = raw.replace(/\s+/g, " ").trim();
  const cut = s.replace(/\s*\(?\s*(실내|실외)?\s*(어린이)?\s*놀이\s*(시설|기구|터)\s*\d*\s*\)?$/, "").trim();
  return cut.length >= 2 ? cut : s;
}

/** 공공데이터 주소는 시·도를 줄여 써요 ("경기 …"). 화면에는 그대로 보여줘요. */
const coord = (v: unknown) => {
  const n = Number(v);
  return Number.isFinite(n) && n !== 0 ? n : null;
};

export function isKidsCafe(x: PfcItem): boolean {
  return x.instlPlaceCd === KIDS_CAFE_CODE && (x.operYnCdNm ?? "운영") === "운영";
}

export function placeFromPfc(x: PfcItem): { place: Place; info: PlaceInfo } | null {
  const lat = coord(x.latCrtsVl);
  const lng = coord(x.lotCrtsVl);
  const id = String(x.pfctSn ?? "").trim();
  const name = cleanName(String(x.pfctNm ?? ""));
  if (!id || !name || lat === null || lng === null) return null;
  // 우리나라 범위를 벗어난 좌표는 버려요
  if (lat < 33 || lat > 39 || lng < 124 || lng > 132) return null;
  const addr = (x.ronaAddr || x.lotnoAddr || "").trim();
  const region = regionOf(String(x.rgnCd ?? "").slice(0, 2), addr);
  if (!region) return null;
  const outdoor = x.idrodrCdNm === "실외";
  const pub = x.prvtPblcYnCdNm === "공공";
  const place: Place = {
    id: `pfc-${id}`,
    name,
    region,
    kind: "kids",
    io: outdoor ? "mix" : "in",
    ll: [lat, lng],
    // 공공 키즈카페(시립·구립 실내놀이터)는 대개 1만 원 아래, 민간은 대개 그 위예요
    fee: pub ? 1 : 2,
    act: ["run"],
    weather: outdoor ? [3, 1, 2, 1, 1] : [2, 3, 3, 3, 3],
    age: [3, 3, 2],
    crowd: [2, 3],
    fac: { stroller: null, nursing: null, parking: null, food: pub ? null : true },
    tip: pub
      ? "공공 실내 놀이터라 예약제인 곳이 많아요. 방문 전에 예약 방법을 확인하세요. 미끄럼방지 양말을 챙기면 좋아요."
      : "운영 시간·요금은 곳마다 달라요. 방문 전에 전화로 확인하세요. 미끄럼방지 양말을 챙기면 좋아요.",
    checked: false,
    origin: "pfc",
  };
  return { place, info: { addr: addr || undefined } };
}

/** 같은 이름이 거의 같은 자리에 여러 번 있으면(놀이기구별 등록) 하나만 남겨요 */
export function dedupe<T extends { place: Place }>(rows: T[]): T[] {
  const seen = new Set<string>();
  return rows.filter(({ place: p }) => {
    const k = `${p.name.replace(/\s+/g, "")}|${p.ll[0].toFixed(3)}|${p.ll[1].toFixed(3)}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
