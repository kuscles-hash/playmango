import { NextResponse } from "next/server";
import { PLACES } from "@/lib/places";

/**
 * GET /api/travel?lat=37.5&lng=127.0
 * 출발 위치에서 각 장소까지 자동차 길찾기 시간(분)을 카카오모빌리티로 계산해요.
 * 키(KAKAO_REST_API_KEY)가 없으면 { available: false } 를 돌려주고, 화면은 직선거리 어림값을 써요.
 */
const MAX_STRAIGHT_KM = 250; // 이보다 먼 곳은 묻지 않아요 (호출 수 절약)

function straightKm(a: [number, number], b: [number, number]) {
  const rad = (x: number) => (x * Math.PI) / 180;
  const dLat = rad(b[0] - a[0]);
  const dLng = rad(b[1] - a[1]);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a[0])) * Math.cos(rad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

async function drive(key: string, from: [number, number], to: [number, number]): Promise<number | null> {
  const api = new URL("https://apis-navi.kakaomobility.com/v1/directions");
  api.search = new URLSearchParams({
    origin: `${from[1]},${from[0]}`,
    destination: `${to[1]},${to[0]}`,
    priority: "RECOMMEND",
    summary: "true",
  }).toString();
  try {
    const res = await fetch(api, {
      headers: { Authorization: `KakaoAK ${key}` },
      next: { revalidate: 1800 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const sec = data?.routes?.[0]?.summary?.duration;
    return typeof sec === "number" ? Math.max(5, Math.round(sec / 60 / 5) * 5) + 10 : null; // 주차 10분 포함
  } catch {
    return null;
  }
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  // 같은 동네(약 1km)는 같은 결과를 쓰도록 소수점 둘째 자리까지만 써요
  const lat = Math.round(Number(url.searchParams.get("lat")) * 100) / 100;
  const lng = Math.round(Number(url.searchParams.get("lng")) * 100) / 100;
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 32 || lat > 39.5 || lng < 124 || lng > 132) {
    return NextResponse.json({ available: false, reason: "한국 안의 위치만 계산할 수 있어요" }, { status: 400 });
  }
  const key = process.env.KAKAO_REST_API_KEY;
  if (!key) return NextResponse.json({ available: false, reason: "not-configured" });

  const from: [number, number] = [lat, lng];
  const near = PLACES.filter((p) => (p.ll[0] < 34) === (lat < 34) && straightKm(from, p.ll) <= MAX_STRAIGHT_KM);
  const results = await Promise.all(near.map(async (p) => [p.id, await drive(key, from, p.ll)] as const));
  const minutes: Record<string, number> = {};
  for (const [id, m] of results) if (m !== null) minutes[id] = m;

  return NextResponse.json(
    { available: Object.keys(minutes).length > 0, minutes },
    { headers: { "Cache-Control": "public, s-maxage=1800, stale-while-revalidate=1800" } },
  );
}
