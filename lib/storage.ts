import type { Query, Review } from "./types";

/**
 * 첫 버전 저장소: 이 브라우저에만 저장돼요.
 * 다음 단계에서 Supabase(로그인 + 공유 리뷰 + 인증 사진)로 바꿀 자리예요.
 */
const QUERY_KEY = "playmango-query";
const REVIEW_KEY = "playmango-my-reviews";

function read<T>(key: string): T | null {
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function write(key: string, value: unknown) {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // 저장 공간이 없거나 막혀 있으면 조용히 넘어가요
  }
}

export const loadQuery = () => read<Partial<Query>>(QUERY_KEY);
export const saveQuery = (q: Query) => write(QUERY_KEY, q);

/** 장소 id -> 내 리뷰 (한 장소에 하나) */
export const loadMyReviews = () => read<Record<string, Review>>(REVIEW_KEY) ?? {};
export const saveMyReviews = (all: Record<string, Review>) => write(REVIEW_KEY, all);
