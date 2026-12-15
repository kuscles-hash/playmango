import { regionOf } from "./regions";
import type { Activity, FeeLevel, Fit, Kind, Place, PlaceInfo } from "./types";

/**
 * 한국관광공사 TourAPI(국문 관광정보 KorService2, 무장애 여행 정보 KorWithService2) 응답을
 * playmango 장소로 바꾸는 규칙이에요.
 *
 * 공공데이터에는 "몇 살에게 좋은지", "비 오는 날 어떤지" 같은 정보가 없어요.
 * 그래서 장소 종류(박물관, 공원 …)로 어림하고, 리뷰가 쌓이면 리뷰 쪽으로 점수가 움직여요.
 */

/** 관광지, 문화시설, 레포츠만 가져와요 (음식점·숙박·쇼핑 제외) */
export const CONTENT_TYPES = ["12", "14", "28"] as const;

/** 목록 응답의 한 줄 (필요한 칸만) */
export interface TourListItem {
  contentid: string;
  contenttypeid: string;
  title: string;
  addr1?: string;
  addr2?: string;
  mapx?: string;
  mapy?: string;
  firstimage?: string;
  tel?: string;
  modifiedtime?: string;
  lDongRegnCd?: string;
}

/** 이름에 이런 말이 있으면 아이와 가기 좋은 곳으로 보고 종류를 정해요. 위에서부터 먼저 맞는 것을 써요. */
const KIND_RULES: [Kind, RegExp][] = [
  ["water", /아쿠아리움|수족관|아쿠아플라넷|씨라이프|해양생물|해양박물관/],
  ["cave", /동굴/],
  ["beach", /해수욕장|해변/],
  ["museum", /어린이박물관|어린이과학관|과학관|박물관|천문대|천문과학|미술관|전시관|체험관|교육관|홍보관|어린이도서관|키즈뮤지엄|어린이회관|어린이미술관/],
  ["theme", /테마파크|놀이공원|워터파크|키즈파크|키즈카페|눈썰매|썰매장|어드벤처|레고랜드|에버랜드|롯데월드|서울랜드|이월드|경주월드|키즈랜드|플레이그라운드|실내놀이|트램폴린|점핑|볼풀/],
  ["farm", /동물원|농장|목장|체험마을|팜랜드|양떼|동물농장|곤충|나비/],
  ["park", /어린이대공원|어린이공원|생태공원|공원|수목원|식물원|자연휴양림|휴양림|숲체험|유아숲|놀이터|정원/],
];

/** 이름에 이런 말이 있으면 빼요 */
const EXCLUDE = /국립공원|도립공원|군립공원|묘지|묘원|추모|납골|봉안|공원묘|장례|골프|카지노|사격장|경마|경륜|요트|스쿠버|패러글라이딩|번지/;

export function kindOf(title: string): Kind | null {
  const t = title.replace(/\s+/g, "");
  if (EXCLUDE.test(t)) return null;
  for (const [kind, re] of KIND_RULES) if (re.test(t)) return kind;
  return null;
}

type W = [Fit, Fit, Fit, Fit, Fit];
type A = [Fit, Fit, Fit];
type C = [1 | 2 | 3, 1 | 2 | 3];

/** 종류별 기본값 (화창·추움·더움·비·눈 / 0~2·3~4·5~7살 / 평일·주말 혼잡) */
const DEFAULTS: Record<Kind, { io: Place["io"]; weather: W; age: A; crowd: C; act: Activity[]; tip: string }> = {
  museum: { io: "in", weather: [2, 3, 3, 3, 3], age: [1, 3, 3], crowd: [2, 3], act: ["see", "make"], tip: "실내라 날씨 걱정이 적어요." },
  water: { io: "in", weather: [2, 3, 3, 3, 3], age: [3, 3, 3], crowd: [2, 3], act: ["see"], tip: "실내라 날씨 걱정이 적어요." },
  cave: { io: "in", weather: [2, 1, 3, 2, 1], age: [0, 1, 3], crowd: [1, 2], act: ["see"], tip: "한여름에도 서늘해요. 계단이 있을 수 있어요." },
  beach: { io: "out", weather: [3, 0, 3, 0, 0], age: [1, 3, 3], crowd: [1, 3], act: ["run"], tip: "모래놀이 도구를 챙기세요." },
  theme: { io: "mix", weather: [3, 1, 1, 0, 1], age: [1, 2, 3], crowd: [2, 3], act: ["run", "see"], tip: "이용 나이·키 제한을 미리 확인하세요." },
  farm: { io: "out", weather: [3, 1, 1, 0, 1], age: [2, 3, 3], crowd: [1, 3], act: ["make", "run", "see"], tip: "동물 체험은 시간이 정해져 있을 수 있어요." },
  kids: { io: "in", weather: [2, 3, 3, 3, 3], age: [3, 3, 2], crowd: [2, 3], act: ["run"], tip: "실내라 날씨 걱정 없이 뛰어놀 수 있어요." },
  park: { io: "out", weather: [3, 1, 1, 0, 2], age: [3, 3, 2], crowd: [1, 3], act: ["run"], tip: "날씨 좋은 날 뛰어놀기 좋아요." },
};

/** HTML 태그와 &nbsp; 같은 것을 지우고 줄바꿈을 정리해요 */
export function clean(s: unknown): string {
  if (typeof s !== "string") return "";
  return s
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/[ \t]+/g, " ")
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .join("\n");
}

const NEGATIVE = ["불가", "미설치", "없습니다", "해당없음", "해당 없음", "어려움", "어렵", "미운영", "운영안함", "운영 안함"];
const POSITIVE = ["가능", "있음", "있어", "있는", "설치", "완비", "보유", "대여", "운영"];

/**
 * 시설 설명 글을 있음(true) / 없음(false) / 모름(null) 으로 바꿔요.
 * "단차가 없어 휠체어 접근 가능함"처럼 '없'이 들어간 긍정 문장을 부정으로 읽지 않게 순서를 지켜요.
 */
export function flag(text: unknown): boolean | null {
  const s = clean(text);
  if (!s) return null;
  if (NEGATIVE.some((n) => s.includes(n)) && !s.includes("가능")) return false;
  if (POSITIVE.some((p) => s.includes(p))) return true;
  if (s.includes("없")) return false;
  return true;
}

/** 요금 글을 무료(0) / 1만 원 이하(1) / 1만 원 넘음(2) 으로 바꿔요. 알 수 없으면 null */
export function feeLevel(text: unknown): FeeLevel | null {
  const s = clean(text).replace(/\s+/g, "");
  if (!s) return null;
  const amounts: number[] = [];
  // "1만5천원", "1만 원", "5천원", "10,000원" 을 모두 원 단위 숫자로 읽어요
  const rest = s.replace(/(\d+)만(?:(\d+)천)?원/g, (_m, man: string, cheon?: string) => {
    amounts.push(Number(man) * 10000 + (cheon ? Number(cheon) * 1000 : 0));
    return " ";
  });
  for (const m of rest.matchAll(/(\d[\d,]*)(천)?원/g)) {
    const n = Number(m[1].replace(/,/g, "")) * (m[2] ? 1000 : 1);
    if (Number.isFinite(n) && n > 0) amounts.push(n);
  }
  if (!amounts.length) return /무료|무료입장|무료관람/.test(s) ? 0 : null;
  const max = Math.max(...amounts);
  return max <= 10000 ? 1 : 2;
}

/** detailIntro2 는 종류마다 칸 이름 끝이 달라요 (usetime, usetimeculture, usetimeleports …). 앞부분으로 찾아요. */
export function pick(item: Record<string, unknown> | null | undefined, prefix: string, not?: RegExp): string {
  if (!item) return "";
  for (const [k, v] of Object.entries(item)) {
    if (k.startsWith(prefix) && !(not && not.test(k))) {
      const c = clean(v);
      if (c) return c;
    }
  }
  return "";
}

const https = (u?: string) => (u ? u.replace(/^http:\/\//, "https://") : undefined);

/** 목록의 한 줄을 장소로 바꿔요. 아이와 갈 만한 곳이 아니거나 좌표가 없으면 null */
export function placeFromList(it: TourListItem): Place | null {
  const kind = kindOf(it.title ?? "");
  if (!kind) return null;
  const lat = Number(it.mapy);
  const lng = Number(it.mapx);
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 32 || lat > 39.5 || lng < 124 || lng > 132) return null;
  const region = regionOf(it.lDongRegnCd, it.addr1);
  if (!region) return null;
  const d = DEFAULTS[kind];
  const kidsName = /어린이|키즈|유아|아기/.test(it.title);
  return refine({
    id: `kto-${it.contentid}`,
    name: clean(it.title),
    region,
    kind,
    io: d.io,
    ll: [Math.round(lat * 1e5) / 1e5, Math.round(lng * 1e5) / 1e5],
    fee: null,
    act: d.act,
    weather: d.weather,
    age: kidsName ? [Math.max(d.age[0], 2) as Fit, 3, 3] : d.age,
    crowd: d.crowd,
    fac: { stroller: null, nursing: null, parking: null, food: null },
    tip: d.tip,
    checked: false,
    origin: "kto",
    image: https(it.firstimage) || undefined,
  });
}

/** 실내에서 뛰어놀 수 있는 곳 (키즈카페, 실내놀이터 …) */
const INDOOR_PLAY = /실내놀이|키즈카페|키즈파크|키즈랜드|트램폴린|점핑|볼풀|플레이그라운드|실내|돔/;
/** 몸으로 노는 공간이 있는 어린이 시설 */
const KIDS_ACTIVE = /어린이박물관|어린이회관|키즈뮤지엄|어린이과학관|어린이체험|유아체험|숲체험|유아숲/;

/**
 * 이름을 보고 기본값을 다듬어요. 이미 저장된 장소에도 불러올 때 다시 적용해요.
 * - 실내 놀이 시설은 비·눈 오는 날에도 갈 수 있는 실내로 봐요.
 * - 어린이박물관처럼 몸으로 노는 공간이 있는 곳은 '뛰어놀기'에도 넣어요.
 */
export function refine(p: Place): Place {
  if (p.origin !== "kto") return p;
  const t = p.name.replace(/\s+/g, "");
  let out = p;
  if (p.kind === "theme" && INDOOR_PLAY.test(t)) {
    out = { ...out, io: "in", weather: [2, 3, 3, 3, 3], tip: "실내라 날씨 걱정 없이 뛰어놀 수 있어요." };
  }
  if (KIDS_ACTIVE.test(t) && !out.act.includes("run")) {
    out = { ...out, act: [...out.act, "run"] };
  }
  return out;
}

export function infoFromList(it: TourListItem): PlaceInfo {
  const addr = [clean(it.addr1), clean(it.addr2)].filter(Boolean).join(" ");
  const m = it.modifiedtime ?? "";
  return {
    addr: addr || undefined,
    tel: clean(it.tel) || undefined,
    updated: m.length >= 8 ? `${m.slice(0, 4)}-${m.slice(4, 6)}-${m.slice(6, 8)}` : undefined,
  };
}

/**
 * 상세 정보(detailIntro2, 무장애 detailWithTour2)를 장소에 덧붙여요.
 * intro 나 bf 가 없으면 그 부분은 그대로 둬요.
 */
export function applyDetail(
  place: Place,
  info: PlaceInfo,
  intro: Record<string, unknown> | null,
  bf: Record<string, unknown> | null,
): { place: Place; info: PlaceInfo } {
  const p: Place = { ...place, fac: { ...place.fac } };
  const i: PlaceInfo = { ...info };

  if (intro) {
    const hours = pick(intro, "usetime");
    const closed = pick(intro, "restdate");
    const feeText = pick(intro, "usefee");
    const parkingText = pick(intro, "parking", /fee/);
    const strollerText = pick(intro, "chkbabycarriage");
    const ageText = pick(intro, "expagerange");
    const spend = pick(intro, "spendtime");
    const tel = pick(intro, "infocenter");
    if (hours) i.hours = hours;
    if (closed) i.closed = closed;
    if (feeText) i.feeText = feeText;
    if (parkingText) i.parkingText = parkingText;
    if (strollerText) i.strollerText = strollerText;
    if (ageText) i.ageText = ageText;
    if (tel && !i.tel) i.tel = tel;
    p.fee = feeText ? feeLevel(feeText) : p.fee;
    if (p.fee === null && /무료/.test(hours + closed)) p.fee = 0;
    p.fac.parking = flag(parkingText) ?? p.fac.parking;
    p.fac.stroller = flag(strollerText) ?? p.fac.stroller;
    const tips = [ageText && `체험 가능 나이: ${ageText}`, spend && `관람 시간: ${spend}`].filter(Boolean);
    if (tips.length) p.tip = tips.join(" · ").slice(0, 120);
  }

  if (bf) {
    const nursingText = clean(bf.lactationroom);
    const bfStroller = clean(bf.stroller);
    if (nursingText) i.nursingText = nursingText;
    if (bfStroller && !i.strollerText) i.strollerText = bfStroller;
    p.fac.nursing = flag(nursingText) ?? p.fac.nursing;
    p.fac.stroller = p.fac.stroller ?? flag(bfStroller);
    p.fac.parking = p.fac.parking ?? flag(bf.parking);
  }

  return { place: p, info: i };
}
