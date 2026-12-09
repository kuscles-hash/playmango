/**
 * 전국 17개 시·도.
 * code 는 한국관광공사 TourAPI 가 쓰는 법정동 시도 코드(lDongRegnCd)예요.
 * center 는 날씨를 볼 때 쓰는 대표 좌표(시·도청 근처)예요.
 */
export interface Region {
  name: string;
  code: string;
  center: [number, number];
  /** 주소 맨 앞에 올 수 있는 이름들 */
  prefixes: string[];
}

export const REGION_LIST: Region[] = [
  { name: "서울", code: "11", center: [37.5665, 126.978], prefixes: ["서울"] },
  { name: "부산", code: "26", center: [35.1796, 129.0756], prefixes: ["부산"] },
  { name: "대구", code: "27", center: [35.8714, 128.6014], prefixes: ["대구"] },
  { name: "인천", code: "28", center: [37.4563, 126.7052], prefixes: ["인천"] },
  { name: "광주", code: "29", center: [35.1595, 126.8526], prefixes: ["광주광역시", "광주 "] },
  { name: "대전", code: "30", center: [36.3504, 127.3845], prefixes: ["대전"] },
  { name: "울산", code: "31", center: [35.5384, 129.3114], prefixes: ["울산"] },
  { name: "세종", code: "36", center: [36.48, 127.289], prefixes: ["세종"] },
  { name: "경기", code: "41", center: [37.2636, 127.0286], prefixes: ["경기"] },
  { name: "강원", code: "51", center: [37.8813, 127.7298], prefixes: ["강원"] },
  { name: "충북", code: "43", center: [36.6424, 127.489], prefixes: ["충청북도", "충북"] },
  { name: "충남", code: "44", center: [36.6588, 126.6728], prefixes: ["충청남도", "충남"] },
  { name: "전북", code: "52", center: [35.8242, 127.148], prefixes: ["전북", "전라북도"] },
  { name: "전남", code: "46", center: [34.8161, 126.4629], prefixes: ["전라남도", "전남"] },
  { name: "경북", code: "47", center: [36.576, 128.5056], prefixes: ["경상북도", "경북"] },
  { name: "경남", code: "48", center: [35.2383, 128.6924], prefixes: ["경상남도", "경남"] },
  { name: "제주", code: "50", center: [33.4996, 126.5312], prefixes: ["제주"] },
];

export const REGIONS = REGION_LIST.map((r) => r.name);

export const REGION_CENTER: Record<string, [number, number]> = Object.fromEntries(REGION_LIST.map((r) => [r.name, r.center]));

/** 법정동 시도 코드나 주소로 지역 이름을 찾아요 */
const OLD_CODES: Record<string, string> = { "42": "51", "45": "52" }; // 강원·전북 특별자치도 이전 코드

export function regionOf(code: string | undefined, addr: string | undefined): string | null {
  const c = code ? (OLD_CODES[code] ?? code) : code;
  const byCode = REGION_LIST.find((r) => r.code === c);
  if (byCode) return byCode.name;
  const a = (addr ?? "").trim();
  return REGION_LIST.find((r) => r.prefixes.some((p) => a.startsWith(p)))?.name ?? null;
}
