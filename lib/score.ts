import { AGE, DAY, FAC, WX, WX_KEYS, ageGroupOf } from "./labels";
import type { Place, Query, Review } from "./types";

export interface Reason {
  text: string;
  warn?: boolean;
}

export interface Scored {
  place: Place;
  score: number;
  reasons: Reason[];
  minutes: number | null;
  /** 날씨나 나이에 전혀 맞지 않으면 false */
  fits: boolean;
  /** 추가 조건(이동 시간, 입장료, 활동, 편의시설)을 통과했는지 */
  passes: boolean;
}

const playValue = { good: 1, ok: 0.5, hard: 0 } as const;

/**
 * 장소 점수 (0~100).
 * 날씨 40 + 나이 40 + 혼잡도 10 + 유모차 10, 멀수록 조금 감점.
 * 같은 나이 구간의 실제 리뷰가 있으면 점수를 리뷰 쪽으로 끌어당겨요 (리뷰 5개면 50%까지).
 */
export function scorePlace(place: Place, q: Query, reviews: Review[], minutesOf: (p: Place) => number | null): Scored {
  const w = place.weather[WX_KEYS.indexOf(q.wx)];
  const a = place.age[q.age];
  const crowd = place.crowd[q.day === "we" ? 1 : 0];
  // 0~2살이면 유모차가 중요해요. 모르면(공공데이터에 없으면) 반만 줘요.
  const strollerOk = q.age !== 0 || place.fac.stroller !== false;
  const strollerPts = q.age !== 0 || place.fac.stroller === true ? 10 : place.fac.stroller === null ? 5 : 0;

  let score = (w / 3) * 40 + (a / 3) * 40 + ((3 - crowd) / 2) * 10 + strollerPts;

  const minutes = minutesOf(place);
  if (minutes !== null && minutes !== Infinity) score -= Math.max(0, Math.round((minutes - 30) / 15));

  const same = reviews.filter((r) => r.placeId === place.id && ageGroupOf(r.years) === q.age);
  if (same.length) {
    const avg = same.reduce((t, r) => t + playValue[r.play], 0) / same.length;
    const k = Math.min(same.length, 5) / 10;
    score = score * (1 - k) + avg * 100 * k;
  }

  const reasons: Reason[] = [];
  if (w >= 3) reasons.push({ text: `${WX[q.wx]}에 딱` });
  else if (w <= 1) reasons.push({ text: `${WX[q.wx]}엔 아쉬움`, warn: true });
  if (a >= 3) reasons.push({ text: `${AGE[q.age]} 놀기 좋음` });
  else if (a === 1) reasons.push({ text: `${AGE[q.age]}에겐 할 게 적음`, warn: true });
  if (crowd === 3) reasons.push({ text: `${DAY[q.day]} 붐빔`, warn: true });
  else if (crowd === 1) reasons.push({ text: `${DAY[q.day]} 한적` });
  if (!strollerOk) reasons.push({ text: "유모차 어려움", warn: true });
  if (same.length) reasons.push({ text: `같은 나이 리뷰 ${same.length}개` });

  // 공공데이터에 아직 없는 정보(입장료·편의시설)는 빼지 않고, 확인된 곳보다 아래로 보내요.
  const unknownFac = q.fac.filter((k) => place.fac[k] === null);
  const unknownFee = q.fee !== "all" && place.fee === null;
  for (const k of unknownFac) reasons.push({ text: `${FAC[k]} 정보 없음`, warn: true });
  if (unknownFee) reasons.push({ text: "입장료 정보 없음", warn: true });
  score -= (unknownFac.length + (unknownFee ? 1 : 0)) * 15;

  const passes =
    (q.dist === "all" || !q.from || (minutes !== null && minutes <= Number(q.dist))) &&
    (q.fee === "all" || place.fee === null || place.fee <= Number(q.fee)) &&
    (q.act === "all" || place.act.includes(q.act)) &&
    q.fac.every((k) => place.fac[k] !== false);

  return { place, score: Math.max(0, Math.round(score)), reasons, minutes, fits: a > 0 && w > 0, passes };
}

export function rank(places: Place[], q: Query, reviews: Review[], minutesOf: (p: Place) => number | null) {
  const inRegion = places.filter((p) => q.region === "all" || p.region === q.region).map((p) => scorePlace(p, q, reviews, minutesOf));
  const fitting = inRegion.filter((x) => x.fits);
  const shown = fitting
    .filter((x) => x.passes)
    .sort((a, b) => b.score - a.score || (a.minutes ?? 0) - (b.minutes ?? 0));
  return { shown, droppedFit: inRegion.length - fitting.length, droppedExtra: fitting.length - shown.length };
}
