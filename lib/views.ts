import { supabase } from "./supabase";

/**
 * 장소 조회수.
 * 장소 창을 열면 1 올라가요. 같은 브라우저가 같은 날 같은 장소를 다시 열면 세지 않아요 (서버에서 막아요).
 * 브라우저 구분용 값은 무작위 번호라 누가 봤는지는 알 수 없어요.
 */
const KEY = "pm-viewer";

function viewerId(): string {
  try {
    let v = localStorage.getItem(KEY);
    if (!v || !/^[0-9a-f-]{16,40}$/.test(v)) {
      v = crypto.randomUUID();
      localStorage.setItem(KEY, v);
    }
    return v;
  } catch {
    return crypto.randomUUID();
  }
}

export async function loadViews(): Promise<Record<string, number>> {
  const sb = supabase();
  const out: Record<string, number> = {};
  if (!sb) return out;
  for (let from = 0; from < 100_000; from += 1000) {
    const { data, error } = await sb.from("place_views").select("place_id,views").range(from, from + 999);
    if (error) break; // 아직 표를 만들지 않았으면 조용히 넘어가요
    for (const r of data ?? []) out[r.place_id] = r.views;
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** 조회를 기록하고 새 조회수를 돌려줘요. 실패하면 null */
export async function recordView(placeId: string): Promise<number | null> {
  const sb = supabase();
  if (!sb) return null;
  const { data, error } = await sb.rpc("view_place", { pid: placeId, viewer: viewerId() });
  return error || typeof data !== "number" ? null : data;
}
