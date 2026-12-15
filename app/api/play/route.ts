import { NextResponse } from "next/server";
import { dataKey, keyShape } from "@/lib/dataKey";
import { dedupe, isKidsCafe, placeFromPfc, type PfcItem } from "@/lib/play";

/**
 * 행정안전부 전국어린이놀이시설정보에서 키즈카페(놀이제공영업소)를 불러와요. 운영자만 쓸 수 있어요.
 *
 *   GET /api/play?page=1   → 1,000줄을 받아 그중 운영 중인 키즈카페만 돌려줘요
 *
 * 이 API는 지역이나 종류로 걸러 받을 수 없어서 전국 약 8만 5천 줄을 1,000줄씩(약 86번) 넘겨 봐요.
 */

const BASE = "https://apis.data.go.kr/1741000/pfc3/getPfctInfo3";
const ROWS = 1000;

async function isAdmin(req: Request): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const token = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  if (!url || !anon || !token) return false;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/is_admin`, {
      method: "POST",
      headers: { apikey: anon, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: "{}",
      cache: "no-store",
    });
    return res.ok && (await res.json()) === true;
  } catch {
    return false;
  }
}

export async function GET(req: Request) {
  const key = dataKey("PLAY_API_KEY", "TOUR_API_KEY", "KMA_SERVICE_KEY");
  if (!key) return NextResponse.json({ error: "공공데이터 키가 없어요 (TOUR_API_KEY)" }, { status: 503 });
  if (!(await isAdmin(req))) return NextResponse.json({ error: "운영자만 쓸 수 있어요" }, { status: 403 });

  const page = Math.max(1, Math.min(200, Number(new URL(req.url).searchParams.get("page")) || 1));
  const qs = new URLSearchParams({ type: "json", pageIndex: String(page), recordCountPerPage: String(ROWS) });
  const hide = (s: string) => s.split(key).join("***");

  let text = "";
  try {
    const res = await fetch(`${BASE}?serviceKey=${encodeURIComponent(key)}&${qs}`, { cache: "no-store", signal: AbortSignal.timeout(20000) });
    text = await res.text();
  } catch (e) {
    return NextResponse.json({ error: `놀이시설 정보에 연결하지 못했어요: ${hide(String(e))}` }, { status: 502 });
  }

  let data: Record<string, unknown> | null = null;
  try {
    data = JSON.parse(text);
  } catch {
    const msg = text.match(/<returnAuthMsg>([^<]*)</)?.[1] ?? text.match(/<resultMsg>([^<]*)</)?.[1] ?? text.replace(/\s+/g, " ").slice(0, 160);
    return NextResponse.json({ error: `${hide(msg)} (키: ${keyShape(key, ["TOUR_API_KEY"])})` }, { status: 502 });
  }

  const gw = (data?.OpenAPI_ServiceResponse as { cmmMsgHeader?: { errMsg?: string; returnAuthMsg?: string } } | undefined)?.cmmMsgHeader;
  if (gw) return NextResponse.json({ error: hide(`${gw.errMsg ?? ""} ${gw.returnAuthMsg ?? ""}`.trim()) }, { status: 502 });
  const response = (data?.response ?? data) as Record<string, unknown>;
  const header = (response?.header ?? {}) as { resultCode?: string; resultMsg?: string };
  const code = header.resultCode;
  if (code && !["00", "0", "0000", "INFO-0", "NORMAL_SERVICE"].includes(String(code))) {
    return NextResponse.json({ error: hide(`${code} ${header.resultMsg ?? ""}`.trim()) }, { status: 502 });
  }
  const body = (response?.body ?? {}) as Record<string, unknown>;
  const rawItems = body.items as unknown;
  const list = Array.isArray(rawItems)
    ? rawItems
    : rawItems && typeof rawItems === "object"
      ? (rawItems as { item?: unknown }).item
      : [];
  const items: PfcItem[] = Array.isArray(list) ? list : list ? [list as PfcItem] : [];
  const total = Number(body.totalCnt ?? body.totalCount ?? 0);

  const places = dedupe(
    items
      .filter(isKidsCafe)
      .map(placeFromPfc)
      .filter((x): x is NonNullable<typeof x> => x !== null),
  );

  return NextResponse.json({
    page,
    total,
    rows: items.length,
    pages: total ? Math.ceil(total / ROWS) : null,
    places,
    raw: items.length ? undefined : hide(text.replace(/\s+/g, " ").slice(0, 300)),
  });
}
