import { NextResponse } from "next/server";
import { nowcastBase, toKmaGrid, toWxKey } from "@/lib/kma";

/**
 * GET /api/weather?lat=37.5&lng=127.0
 * 기상청 초단기실황으로 지금 기온과 비·눈 여부를 알려줘요.
 * 키(KMA_SERVICE_KEY)가 없거나 기상청이 응답하지 않으면 { available: false } 를 돌려줘요.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const lat = Number(url.searchParams.get("lat"));
  const lng = Number(url.searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < 32 || lat > 39.5 || lng < 124 || lng > 132) {
    return NextResponse.json({ available: false, reason: "한국 안의 위치만 알 수 있어요" }, { status: 400 });
  }

  const key = process.env.KMA_SERVICE_KEY;
  if (!key) return NextResponse.json({ available: false, reason: "not-configured" });

  const { nx, ny } = toKmaGrid(lat, lng);
  const { baseDate, baseTime } = nowcastBase();
  const api = new URL("https://apis.data.go.kr/1360000/VilageFcstInfoService_2.0/getUltraSrtNcst");
  api.search = new URLSearchParams({
    serviceKey: key,
    pageNo: "1",
    numOfRows: "20",
    dataType: "JSON",
    base_date: baseDate,
    base_time: baseTime,
    nx: String(nx),
    ny: String(ny),
  }).toString();

  try {
    // 같은 격자·같은 시각은 10분 동안 다시 묻지 않아요
    const res = await fetch(api, { next: { revalidate: 600 }, signal: AbortSignal.timeout(6000) });
    const data = await res.json();
    const items: { category: string; obsrValue: string }[] = data?.response?.body?.items?.item ?? [];
    const pick = (c: string) => Number(items.find((i) => i.category === c)?.obsrValue);
    const temp = pick("T1H");
    const pty = pick("PTY");
    if (!Number.isFinite(temp)) {
      return NextResponse.json({ available: false, reason: data?.response?.header?.resultMsg ?? "no-data" });
    }
    return NextResponse.json(
      { available: true, temp, pty: Number.isFinite(pty) ? pty : 0, wx: toWxKey(temp, Number.isFinite(pty) ? pty : 0), observedAt: `${baseDate}${baseTime}` },
      { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=600" } },
    );
  } catch {
    return NextResponse.json({ available: false, reason: "upstream-error" });
  }
}
