import { NextResponse } from "next/server";
import { dataKey, keyShape } from "@/lib/dataKey";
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

  const key = dataKey("KMA_SERVICE_KEY");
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
    // 실패한 응답이 캐시에 남지 않게, 기상청에는 매번 물어봐요.
    // 성공한 응답만 아래 Cache-Control 로 10분 동안 Vercel 이 기억해요.
    const res = await fetch(api, { cache: "no-store", signal: AbortSignal.timeout(6000) });
    const text = await res.text();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let data: any = null;
    try {
      data = JSON.parse(text);
    } catch {
      // 키 오류 등은 JSON 이 아니라 XML 이나 글자로 올 때가 있어요
    }
    const items: { category: string; obsrValue: string }[] = data?.response?.body?.items?.item ?? [];
    const pick = (c: string) => Number(items.find((i) => i.category === c)?.obsrValue);
    const temp = pick("T1H");
    const pty = pick("PTY");
    if (!Number.isFinite(temp)) {
      const msg =
        data?.response?.header?.resultMsg ??
        data?.resultMsg ??
        data?.message ??
        text.match(/<returnAuthMsg>([^<]*)</)?.[1] ??
        text.match(/<resultMsg>([^<]*)</)?.[1] ??
        text.replace(/\s+/g, " ").slice(0, 120);
      // 원인을 알 수 있게 돌려주되, 키 값은 절대 담지 않아요
      const reason = `http ${res.status}: ${String(msg).split(key).join("***")}`;
      return NextResponse.json({ available: false, reason, key: keyShape(key, ["KMA_SERVICE_KEY"]), base: `${baseDate} ${baseTime}`, grid: `${nx},${ny}` }, { headers: { "Cache-Control": "no-store" } });
    }
    return NextResponse.json(
      { available: true, temp, pty: Number.isFinite(pty) ? pty : 0, wx: toWxKey(temp, Number.isFinite(pty) ? pty : 0), observedAt: `${baseDate}${baseTime}` },
      { headers: { "Cache-Control": "public, s-maxage=600, stale-while-revalidate=600" } },
    );
  } catch (e) {
    const why = e instanceof Error ? e.name : "error";
    return NextResponse.json({ available: false, reason: `upstream-error: ${why}` }, { headers: { "Cache-Control": "no-store" } });
  }
}
