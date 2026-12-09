export type DayKey = "wd" | "we";
export type WxKey = "sun" | "cold" | "hot" | "rain" | "snow";
export type AgeGroup = 0 | 1 | 2;
export type Activity = "run" | "see" | "make";
export type FacKey = "parking" | "stroller" | "nursing";
export type Kind = "park" | "museum" | "water" | "theme" | "beach" | "cave" | "farm";

/** 0 = 무료, 1 = 1만 원 이하, 2 = 1만 원 넘음 */
export type FeeLevel = 0 | 1 | 2;

/** 0~3점. 0 = 맞지 않음, 3 = 아주 잘 맞음 */
export type Fit = 0 | 1 | 2 | 3;

export interface Place {
  id: string;
  name: string;
  region: string;
  kind: Kind;
  io: "in" | "out" | "mix";
  /** 위도, 경도 (이동 시간 어림용) */
  ll: [number, number];
  fee: FeeLevel;
  act: Activity[];
  /** 날씨별 점수: 화창, 추움, 더움, 비, 눈 순서 */
  weather: [Fit, Fit, Fit, Fit, Fit];
  /** 나이 구간별 점수: 0~2살, 3~4살, 5~7살 */
  age: [Fit, Fit, Fit];
  /** 혼잡도 (1 한적 ~ 3 붐빔): 평일, 주말 */
  crowd: [1 | 2 | 3, 1 | 2 | 3];
  fac: { stroller: boolean; nursing: boolean; parking: boolean; food: boolean };
  tip: string;
  /** 공식 출처로 확인했는지. false면 화면에 "추정"으로 표시 */
  checked: boolean;
  source?: { url: string; checkedOn: string };
}

export interface Query {
  day: DayKey;
  wx: WxKey;
  age: AgeGroup;
  region: string; // "all" 또는 지역 이름
  from: string; // "" · 출발 위치 이름 · "here"(현재 위치)
  dist: "all" | "30" | "60" | "120";
  fee: "all" | "0" | "1";
  act: "all" | Activity;
  fac: FacKey[];
}

export type Play = "good" | "ok" | "hard";
export type Wait = "0" | "1" | "2";

export type ProofStatus = "none" | "pending" | "ok" | "no";

export interface Review {
  /** 공유 저장소의 리뷰 id (브라우저 저장일 때는 없음) */
  id?: string;
  placeId: string;
  /** 방문 날짜 YYYY-MM-DD */
  date: string;
  day: DayKey;
  wx: WxKey;
  /** 만 나이 0~7 */
  years: number;
  play: Play;
  wait: Wait;
  stroller: boolean;
  nursing: boolean;
  body: string;
  warn: string;
  savedAt: number;
  proofStatus: ProofStatus;
  /** 지금 보고 있는 사람이 쓴 리뷰인지 */
  mine: boolean;
}

/** 리뷰 쓰기 화면에서 넘기는 값 */
export type ReviewInput = Omit<Review, "id" | "savedAt" | "proofStatus" | "mine">;
