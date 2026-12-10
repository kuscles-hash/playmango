import { NextResponse } from "next/server";
import { dataKey, keyShape } from "@/lib/dataKey";
import { REGION_LIST } from "@/lib/regions";
import { CONTENT_TYPES, applyDetail, infoFromList, placeFromList, type TourListItem } from "@/lib/tour";
import type { Place, PlaceInfo } from "@/lib/types";

/**
 * 한국관광공사 공공데이터에서 장소를 불러와요. 운영자만 쓸 수 있어요.
 *
 *   GET /api/tour?op=list&region=41            → 그 지역의 아이와 갈 만한 곳 목록
 *   POST /api/tour?op=detail  { items: [...] }  → 운영 시간, 요금, 주차, 유모차, 수유실을 덧붙여요 (한 번에 10곳)
 *
 * 공공데이터 개발 계정은 기능마다 하루 1,000번까지만 부를 수 있어요.
 * 그래서 목록은 한 번에 많이 받고, 상세 정보는 운영자가 나눠서 채워요.
 */

const KOR = "https://apis.data.go.kr/B551011/KorService2";
const WITH = "https://apis.data.go.kr/B551011/KorWithService2";
const PAGE = 100; // 공공데이터는 한 번에 받는 줄 수에 상한이 있을 수 있어 넉넉히 작게 받아요
const MAX_PAGES = 60;
const DETAIL_BATCH = 10;

class TourError extends Error {}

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

/** 공공데이터를 부르고 결과 칸(items.item)을 돌려줘요. 오류면 이유를 담아 TourError 를 던져요. */
async function call(base: string, op: string, params: Record<string, string>, key: string) {
  const api = new URL(`${base}/${op}`);
  api.search = new URLSearchParams({ serviceKey: key, MobileOS: "ETC", MobileApp: "playmango", _type: "json", ...params }).toString();
  const res = await fetch(api, { cache: "no-store", signal: AbortSignal.timeout(15000) });
  const text = await res.text();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let data: any = null;
  try {
    data = JSON.parse(text);
  } catch {
    // 키 오류는 XML 로 올 때가 있어요
  }
  const header = data?.response?.header;
  // 키 오류는 { OpenAPI_ServiceResponse: { cmmMsgHeader: { errMsg, returnAuthMsg } } } 모양으로 와요
  const gw = data?.OpenAPI_ServiceResponse?.cmmMsgHeader;
  const code = header?.resultCode ?? data?.resultCode ?? (gw ? gw.returnReasonCode ?? "gw" : undefined);
  if (!data || (code && code !== "0000" && code !== "00")) {
    const msg =
      (gw ? `${gw.errMsg ?? ""} ${gw.returnAuthMsg ?? ""}`.trim() : undefined) ??
      header?.resultMsg ??
      data?.resultMsg ??
      text.match(/<returnAuthMsg>([^<]*)</)?.[1] ??
      text.match(/<resultMsg>([^<]*)</)?.[1] ??
      text.replace(/\s+/g, " ").slice(0, 120);
    throw new TourError(`${op}: ${String(msg).split(key).join("***")} (키: ${keyShape(key, ["TOUR_API_KEY", "KMA_SERVICE_KEY"])})`);
  }
  const body = data.response?.body ?? {};
  const raw = body.items?.item ?? [];
  const items: Record<string, unknown>[] = Array.isArray(raw) ? raw : raw ? [raw] : [];
  // 결과가 비었을 때 원인을 볼 수 있게 응답 앞부분을 남겨요 (키는 가려요)
  const rawText = items.length ? "" : text.replace(/\s+/g, " ").slice(0, 400).split(key).join("***");
  return { items, total: Number(body.totalCount ?? items.length), raw: rawText };
}

/** 예전 지역 코드 (법정동 코드로 결과가 없을 때 한 번 더 물어봐요) */
const OLD_AREA: Record<string, string> = {
  "11": "1", "28": "2", "30": "3", "27": "4", "29": "5", "26": "6", "31": "7", "36": "8",
  "41": "31", "51": "32", "43": "33", "44": "34", "47": "35", "48": "36", "52": "37", "46": "38", "50": "39",
};

const debug: string[] = [];

async function listAll(base: string, params: Record<string, string>, key: string) {
  const out: Record<string, unknown>[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const { items, total, raw } = await call(base, "areaBasedList2", { ...params, numOfRows: String(PAGE), pageNo: String(page), arrange: "A" }, key);
    if (page === 1 && !items.length && raw) debug.push(`${base.split("/").pop()} ${JSON.stringify(params)} → ${raw}`);
    out.push(...items);
    if (!items.length || out.length >= total) break;
  }
  return out;
}

/** 법정동 코드로 먼저 찾고, 하나도 없으면 예전 지역 코드(areaCode)로 다시 찾아요 */
async function listRegion(base: string, regnCd: string, extra: Record<string, string>, key: string) {
  const first = await listAll(base, { lDongRegnCd: regnCd, ...extra }, key);
  if (first.length || !OLD_AREA[regnCd]) return { items: first, extraCalls: 0 };
  const second = await listAll(base, { areaCode: OLD_AREA[regnCd], ...extra }, key);
  return { items: second, extraCalls: 1 };
}

export async function GET(req: Request) {
  const key = dataKey("TOUR_API_KEY", "KMA_SERVICE_KEY");
  if (!key) return NextResponse.json({ error: "공공데이터 키가 없어요 (TOUR_API_KEY 또는 KMA_SERVICE_KEY)" }, { status: 503 });
  if (!(await isAdmin(req))) return NextResponse.json({ error: "운영자만 쓸 수 있어요" }, { status: 403 });

  const url = new URL(req.url);
  const region = REGION_LIST.find((r) => r.code === url.searchParams.get("region"));
  if (url.searchParams.get("op") !== "list" || !region) return NextResponse.json({ error: "op=list&region=코드 로 불러주세요" }, { status: 400 });

  debug.length = 0;
  try {
    let calls = 0;
    const found: { place: Place; info: PlaceInfo; type: string; modified: string }[] = [];
    let scanned = 0;
    for (const type of CONTENT_TYPES) {
      const got = await listRegion(KOR, region.code, { contentTypeId: type }, key);
      const items = got.items as unknown as TourListItem[];
      calls += Math.max(1, Math.ceil(items.length / PAGE)) + got.extraCalls;
      scanned += items.length;
      for (const it of items) {
        const place = placeFromList(it);
        if (place) found.push({ place, info: infoFromList(it), type: String(it.contenttypeid ?? type), modified: String(it.modifiedtime ?? "") });
      }
    }
    // 무장애 여행 정보에 있는 곳이면 수유실·유모차 정보를 더 받을 수 있어요
    let bfIds: string[] = [];
    try {
      const bf = await listRegion(WITH, region.code, {}, key);
      calls += Math.max(1, Math.ceil(bf.items.length / PAGE)) + bf.extraCalls;
      bfIds = bf.items.map((b) => String(b.contentid));
    } catch (e) {
      // 무장애 정보는 없어도 괜찮아요
      console.warn("bf list", e instanceof Error ? e.message : e);
    }
    const bfSet = new Set(bfIds);
    return NextResponse.json({
      region: region.name,
      scanned,
      calls,
      debug: scanned ? [] : debug.slice(0, 2),
      places: found.map((f) => ({ ...f, bf: bfSet.has(f.place.id.replace(/^kto-/, "")) })),
    });
  } catch (e) {
    const msg = e instanceof TourError ? e.message : e instanceof Error ? e.name : "error";
    return NextResponse.json({ error: msg }, { status: 502 });
  }
}

interface DetailIn {
  place: Place;
  info: PlaceInfo;
  type: string;
  bf: boolean;
}

export async function POST(req: Request) {
  const key = dataKey("TOUR_API_KEY", "KMA_SERVICE_KEY");
  if (!key) return NextResponse.json({ error: "공공데이터 키가 없어요" }, { status: 503 });
  if (!(await isAdmin(req))) return NextResponse.json({ error: "운영자만 쓸 수 있어요" }, { status: 403 });

  let items: DetailIn[];
  try {
    const body = await req.json();
    items = Array.isArray(body?.items) ? body.items.slice(0, DETAIL_BATCH) : [];
  } catch {
    return NextResponse.json({ error: "잘못된 요청이에요" }, { status: 400 });
  }

  const out: { id: string; place: Place; info: PlaceInfo; partial?: boolean }[] = [];
  const errors: string[] = [];
  let calls = 0;
  for (const it of items) {
    const contentId = String(it?.place?.id ?? "").replace(/^kto-/, "");
    if (!/^\d+$/.test(contentId)) continue;
    try {
      calls++;
      const intro = (await call(KOR, "detailIntro2", { contentId, contentTypeId: it.type }, key)).items[0] ?? null;
      let bf: Record<string, unknown> | null = null;
      let partial = false;
      if (it.bf) {
        calls++;
        try {
          bf = (await call(WITH, "detailWithTour2", { contentId }, key)).items[0] ?? null;
        } catch (e) {
          errors.push(e instanceof Error ? e.message : "bf");
          partial = true;
        }
      }
      const done = applyDetail(it.place, it.info ?? {}, intro, bf);
      out.push({ id: it.place.id, ...done, partial });
    } catch (e) {
      errors.push(e instanceof Error ? e.message : "detail");
      // 하루 한도를 넘었으면 더 부르지 않아요
      if (/LIMITED|EXCEED|한도/.test(String(e instanceof Error ? e.message : ""))) break;
    }
  }
  return NextResponse.json({ done: out, errors, calls });
}
