"use client";

import { useCallback, useEffect, useState } from "react";
import { REGION_LIST } from "@/lib/regions";
import { supabase } from "@/lib/supabase";
import type { Place, PlaceInfo } from "@/lib/types";

interface Found {
  place: Place;
  info: PlaceInfo;
  type: string;
  modified: string;
  bf: boolean;
}

const DETAIL_BATCH = 10;
const CHUNK = 500;

/**
 * 운영자용: 한국관광공사 공공데이터에서 장소를 불러와 places 표에 저장해요.
 * 1) 목록 불러오기: 지역별로 아이와 갈 만한 곳을 찾아 저장해요 (이미 있는 곳의 상세 정보는 지키고, 바뀐 곳만 다시 채워요).
 * 2) 상세 정보 채우기: 운영 시간·요금·주차·유모차·수유실을 하루 한도 안에서 나눠 채워요.
 */
export default function AdminImport() {
  const sb = supabase();
  const [region, setRegion] = useState("all");
  const [busy, setBusy] = useState(false);
  const [log, setLog] = useState<string[]>([]);
  const [stat, setStat] = useState<{ total: number; todo: number } | null>(null);
  const [detailN, setDetailN] = useState(300);

  const say = (line: string) => setLog((l) => [...l, line]);

  const refreshStat = useCallback(async () => {
    if (!sb) return;
    const total = await sb.from("places").select("id", { count: "exact", head: true });
    const todo = await sb.from("places").select("id", { count: "exact", head: true }).eq("has_detail", false);
    if (total.error) return say(`장소 표를 읽지 못했어요. supabase/schema.sql 을 다시 실행했는지 확인하세요. (${total.error.message})`);
    setStat({ total: total.count ?? 0, todo: todo.count ?? 0 });
  }, [sb]);

  useEffect(() => {
    refreshStat();
  }, [refreshStat]);

  async function token() {
    const { data } = await sb!.auth.getSession();
    return data.session?.access_token ?? "";
  }

  async function importRegion(code: string, name: string) {
    const res = await fetch(`/api/tour?op=list&region=${code}`, { headers: { Authorization: `Bearer ${await token()}` } });
    const d = await res.json().catch(() => null);
    if (!res.ok || !d?.places) throw new Error(d?.error ?? `HTTP ${res.status}`);
    const found = d.places as Found[];

    // 이미 있는 곳은 관광공사 수정 시각이 바뀐 경우에만 다시 써요 (상세 정보를 지키려고)
    const known = new Map<string, string>();
    for (let from = 0; ; from += 1000) {
      const { data, error } = await sb!.from("places").select("id,kto_modified").eq("region", name).range(from, from + 999);
      if (error) throw new Error(error.message);
      for (const r of data ?? []) known.set(r.id, r.kto_modified ?? "");
      if (!data || data.length < 1000) break;
    }
    const rows = found
      .filter((f) => !known.has(f.place.id) || known.get(f.place.id) !== f.modified)
      .map((f) => ({
        id: f.place.id,
        region: f.place.region,
        data: f.place,
        info: f.info,
        kto_type: f.type,
        kto_modified: f.modified,
        has_bf: f.bf,
        has_detail: false,
        updated_at: new Date().toISOString(),
      }));
    for (let i = 0; i < rows.length; i += CHUNK) {
      const { error } = await sb!.from("places").upsert(rows.slice(i, i + CHUNK));
      if (error) throw new Error(error.message);
    }
    const fresh = rows.filter((r) => !known.has(r.id)).length;
    say(`${name}: 관광지 ${d.scanned}곳 중 아이와 갈 만한 곳 ${found.length}곳 · 새로 ${fresh}곳, 바뀐 곳 ${rows.length - fresh}곳 (호출 ${d.calls}번)`);
    if (!d.scanned && Array.isArray(d.debug) && d.debug.length) {
      say(`${name}: 관광공사 응답이 비어 있어요. 아래 내용을 캡처해 보내주세요.`);
      for (const line of d.debug) say(`↳ ${line}`);
      throw new Error("관광공사가 0곳이라고 답해서 멈췄어요");
    }
  }

  async function runList() {
    if (!sb) return;
    setBusy(true);
    setLog([]);
    const targets = region === "all" ? REGION_LIST : REGION_LIST.filter((r) => r.code === region);
    for (const r of targets) {
      try {
        say(`${r.name}: 불러오는 중…`);
        await importRegion(r.code, r.name);
      } catch (e) {
        say(`${r.name}: 실패 — ${e instanceof Error ? e.message : e}`);
        if (/LIMITED|EXCEED|SERVICE_KEY|등록되지/.test(String(e))) break;
      }
    }
    await refreshStat();
    setBusy(false);
  }

  async function runDetail() {
    if (!sb) return;
    setBusy(true);
    setLog([]);
    let done = 0;
    let calls = 0;
    try {
      const { data, error } = await sb
        .from("places")
        .select("id,data,info,kto_type,has_bf")
        .eq("has_detail", false)
        .order("region")
        .limit(detailN);
      if (error) throw new Error(error.message);
      const todo = data ?? [];
      say(`상세 정보 채우기: ${todo.length}곳`);
      for (let i = 0; i < todo.length; i += DETAIL_BATCH) {
        const batch = todo.slice(i, i + DETAIL_BATCH).map((r) => ({ place: r.data, info: r.info, type: r.kto_type ?? "12", bf: r.has_bf }));
        const res = await fetch("/api/tour?op=detail", {
          method: "POST",
          headers: { Authorization: `Bearer ${await token()}`, "Content-Type": "application/json" },
          body: JSON.stringify({ items: batch }),
        });
        const d = await res.json().catch(() => null);
        if (!res.ok || !d) throw new Error(d?.error ?? `HTTP ${res.status}`);
        calls += d.calls ?? 0;
        const rows = (d.done as { id: string; place: Place; info: PlaceInfo; partial?: boolean }[]).map((x) => ({
          id: x.id,
          data: x.place,
          info: x.info,
          // 편의시설 정보를 못 받았으면 다음에 다시 채워요
          has_detail: !x.partial,
          updated_at: new Date().toISOString(),
        }));
        for (const row of rows) {
          const { error: e } = await sb.from("places").update(row).eq("id", row.id);
          if (e) throw new Error(e.message);
        }
        done += rows.length;
        setLog((l) => [...l.filter((x) => !x.startsWith("진행:")), `진행: ${done} / ${todo.length}곳 (호출 ${calls}번)`]);
        if (d.errors?.length) {
          say(`일부 실패: ${d.errors.slice(0, 2).join(" / ")}`);
          if (d.errors.some((m: string) => /LIMITED|EXCEED|한도/.test(m))) {
            say("오늘 공공데이터 호출 한도를 다 썼어요. 내일 이어서 채워주세요.");
            break;
          }
        }
      }
    } catch (e) {
      say(`실패 — ${e instanceof Error ? e.message : e}`);
    }
    await refreshStat();
    setBusy(false);
  }

  /** 행정안전부 어린이놀이시설 목록을 처음부터 끝까지 넘기며 키즈카페만 저장해요 (약 86번 호출) */
  async function runKids() {
    if (!sb) return;
    setBusy(true);
    setLog([]);
    try {
      const known = new Set<string>();
      for (let from = 0; ; from += 1000) {
        const { data, error } = await sb.from("places").select("id").like("id", "pfc-%").range(from, from + 999);
        if (error) throw new Error(error.message);
        for (const r of data ?? []) known.add(r.id);
        if (!data || data.length < 1000) break;
      }
      say(`이미 저장된 키즈카페 ${known.size.toLocaleString()}곳`);
      let found = 0;
      let added = 0;
      let pages = 1;
      for (let page = 1; page <= pages && page <= 200; page++) {
        let d: { places?: { place: Place; info: PlaceInfo }[]; pages?: number | null; rows?: number; raw?: string; error?: string } | null = null;
        for (let tryNo = 0; tryNo < 3; tryNo++) {
          const res = await fetch(`/api/play?page=${page}`, { headers: { Authorization: `Bearer ${await token()}` } });
          d = await res.json().catch(() => null);
          if (res.ok && d?.places) break;
          if (/LIMITED|EXCEED|SERVICE_KEY|등록되지|운영자/.test(String(d?.error))) break;
          await new Promise((r) => setTimeout(r, 1500));
        }
        if (!d?.places) throw new Error(`${page}쪽: ${d?.error ?? "응답이 없어요"}`);
        if (page === 1) {
          pages = d.pages ?? 1;
          if (!d.rows && d.raw) say(`↳ 응답이 비어 있어요: ${d.raw}`);
        }
        const fresh = d.places.filter((f) => !known.has(f.place.id));
        const rows = fresh.map((f) => ({
          id: f.place.id,
          region: f.place.region,
          data: f.place,
          info: f.info,
          kto_type: null,
          kto_modified: null,
          has_bf: false,
          has_detail: true,
          updated_at: new Date().toISOString(),
        }));
        if (rows.length) {
          const { error } = await sb.from("places").upsert(rows);
          if (error) throw new Error(error.message);
        }
        for (const r of rows) known.add(r.id);
        found += d.places.length;
        added += rows.length;
        if (page % 5 === 0 || page === pages) say(`${page} / ${pages}쪽 · 키즈카페 ${found.toLocaleString()}곳 찾음 · 새로 ${added.toLocaleString()}곳 저장`);
      }
      say(`끝났어요. 새로 저장한 키즈카페 ${added.toLocaleString()}곳. 메인 화면을 새로고침하면 보여요.`);
    } catch (e) {
      say(`실패 — ${e instanceof Error ? e.message : e}`);
    }
    await refreshStat();
    setBusy(false);
  }

  return (
    <section className="imp">
      <h2>장소 불러오기 (한국관광공사)</h2>
      <p className="note">
        {stat ? `저장된 장소 ${stat.total.toLocaleString()}곳 · 상세 정보 채울 곳 ${stat.todo.toLocaleString()}곳` : "장소 표를 확인하는 중…"}
        {stat?.total === 0 && " · 지금은 사이트에 예시 장소 16곳이 보여요. 불러오면 공공데이터 장소로 바뀌어요."}
      </p>
      <div className="row">
        <label>
          지역
          <select value={region} onChange={(e) => setRegion(e.target.value)} disabled={busy}>
            <option value="all">전국 (17개 시·도)</option>
            {REGION_LIST.map((r) => (
              <option key={r.code} value={r.code}>{r.name}</option>
            ))}
          </select>
        </label>
        <button className="go" disabled={busy} onClick={runList}>1. 목록 불러오기</button>
      </div>
      <div className="row">
        <label>
          한 번에
          <select value={detailN} onChange={(e) => setDetailN(Number(e.target.value))} disabled={busy}>
            <option value={50}>50곳</option>
            <option value={300}>300곳</option>
            <option value={900}>900곳 (하루 한도 근처)</option>
          </select>
        </label>
        <button className="go" disabled={busy || !stat?.todo} onClick={runDetail}>2. 상세 정보 채우기</button>
      </div>
      <div className="row">
        <button className="go" disabled={busy} onClick={runKids}>3. 키즈카페 불러오기 (행정안전부)</button>
      </div>
      <p className="note">
        키즈카페는 행정안전부 어린이놀이시설 정보에서 &lsquo;놀이제공영업소&rsquo;로 등록된 운영 중인 곳만 가져와요. 전국 목록을 1,000줄씩 약 86번 넘겨 봐서 몇 분 걸려요. 다시 눌러도 이미 있는 곳은 건너뛰어요.
      </p>
      <p className="note">
        공공데이터 개발 계정은 하루 1,000번까지 부를 수 있어요. 목록은 지역마다 몇 번이면 되고, 상세 정보는 한 곳에 1~2번이라 며칠에 나눠 채워요. 창을 닫지 말고 기다려주세요.
      </p>
      {log.length > 0 && (
        <ul className="log" aria-live="polite">
          {log.map((l, i) => (
            <li key={i}>{l}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
