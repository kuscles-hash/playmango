import { PLACES } from "./places";
import { supabase } from "./supabase";
import { refine } from "./tour";
import type { Place, PlaceInfo } from "./types";

/**
 * 장소 목록.
 * 운영자가 공공데이터를 불러왔으면 Supabase 의 places 표를 쓰고,
 * 아직 비어 있거나 연결이 안 됐으면 첫 버전 예시 장소(lib/places.ts)를 써요.
 */
const PAGE = 1000; // Supabase 는 한 번에 1,000줄까지 돌려줘요

export async function loadPlaces(): Promise<{ places: Place[]; fromDb: boolean }> {
  const sb = supabase();
  if (!sb) return { places: PLACES, fromDb: false };
  const out: Place[] = [];
  for (let from = 0; from < 50_000; from += PAGE) {
    const { data, error } = await sb.from("places").select("data").order("id").range(from, from + PAGE - 1);
    if (error) throw error;
    for (const row of data ?? []) out.push(refine(row.data as Place));
    if (!data || data.length < PAGE) break;
  }
  return out.length ? { places: out, fromDb: true } : { places: PLACES, fromDb: false };
}

export async function loadInfo(id: string): Promise<PlaceInfo | null> {
  const sb = supabase();
  if (!sb || !/^(kto|pfc)-/.test(id)) return null;
  const { data } = await sb.from("places").select("info").eq("id", id).maybeSingle();
  return (data?.info as PlaceInfo) ?? null;
}

/** 이름만 필요할 때 (인증 검토 화면) */
export async function placeNames(ids: string[]): Promise<Record<string, string>> {
  const names: Record<string, string> = Object.fromEntries(PLACES.map((p) => [p.id, p.name]));
  const sb = supabase();
  const want = ids.filter((id) => /^(kto|pfc)-/.test(id));
  if (sb && want.length) {
    const { data } = await sb.from("places").select("id,data->>name").in("id", want);
    for (const row of (data ?? []) as unknown as { id: string; name: string }[]) names[row.id] = row.name;
  }
  return names;
}
