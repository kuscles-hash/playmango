import type { Activity, AgeGroup, DayKey, FacKey, FeeLevel, Play, Wait, WxKey } from "./types";

export const DAY: Record<DayKey, string> = { wd: "평일", we: "주말" };

export const WX: Record<WxKey, string> = {
  sun: "화창한 날",
  cold: "추운 날",
  hot: "더운 날",
  rain: "비 오는 날",
  snow: "눈 오는 날",
};
export const WX_KEYS = Object.keys(WX) as WxKey[];

export const AGE: Record<AgeGroup, string> = { 0: "0~2살", 1: "3~4살", 2: "5~7살" };
export const AGE_GROUPS: AgeGroup[] = [0, 1, 2];

/** 만 나이를 검색용 나이 구간으로 묶어요 */
export const ageGroupOf = (years: number): AgeGroup => (years <= 2 ? 0 : years <= 4 ? 1 : 2);
export const yearsLabel = (years: number) => (years === 0 ? "돌 전" : `${years}살`);

export const IO = { in: "실내", out: "야외", mix: "실내+야외" } as const;
export const FEE: Record<FeeLevel, string> = { 0: "무료", 1: "1만 원 이하", 2: "1만 원 넘음" };
export const feeLabel = (f: FeeLevel | null) => (f === null ? "요금 확인 필요" : FEE[f]);
export const ACT: Record<Activity, string> = { run: "뛰어놀기", see: "구경하기", make: "체험·만들기" };
export const FAC: Record<FacKey, string> = { parking: "주차", stroller: "유모차 이동", nursing: "수유실·기저귀대" };
export const CROWD = ["", "한적", "보통", "붐빔"] as const;

export const PLAY: Record<Play, string> = { good: "잘 놀았어요", ok: "그럭저럭", hard: "놀기 어려웠어요" };
export const WAIT: Record<Wait, string> = { "0": "대기 없음", "1": "10~30분", "2": "30분 이상" };

export const DIST_OPTIONS = [
  ["all", "상관없음"],
  ["30", "30분 이내"],
  ["60", "1시간 이내"],
  ["120", "2시간 이내"],
] as const;
export const FEE_OPTIONS = [
  ["all", "상관없음"],
  ["0", "무료"],
  ["1", "1만 원 이하"],
] as const;

/** 받침에 맞춰 은/는 을 붙여요 (예: 서울은, 현재 위치는) */
export function topic(word: string): string {
  const c = word.charCodeAt(word.length - 1);
  const hasFinal = c >= 0xac00 && c <= 0xd7a3 && (c - 0xac00) % 28 !== 0;
  return word + (hasFinal ? "은" : "는");
}
