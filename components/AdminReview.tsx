"use client";

import { useCallback, useEffect, useState } from "react";
import { Logo } from "./Art";
import { DAY, PLAY, WX, yearsLabel } from "@/lib/labels";
import { placeNames } from "@/lib/placeStore";
import AdminImport from "./AdminImport";
import { LOGIN_PROVIDERS, PROVIDER_LABEL, supabase } from "@/lib/supabase";
import type { ProofStatus } from "@/lib/types";

interface Row {
  id: string;
  place_id: string;
  visit_date: string;
  day: keyof typeof DAY;
  wx: keyof typeof WX;
  years: number;
  play: keyof typeof PLAY;
  body: string;
  proof_path: string | null;
  proof_status: ProofStatus;
  proof_submitted_at: string | null;
}

type Tab = "pending" | "ok" | "no";
const TAB_LABEL: Record<Tab, string> = { pending: "확인 대기", ok: "승인함", no: "반려함" };

export default function AdminReview() {
  const sb = supabase();
  const [userId, setUserId] = useState<string | null | undefined>(undefined);
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [tab, setTab] = useState<Tab>("pending");
  const [rows, setRows] = useState<Row[]>([]);
  const [urls, setUrls] = useState<Record<string, string>>({});
  const [names, setNames] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    const { data } = sb.auth.onAuthStateChange((_e, s) => setUserId(s?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, [sb]);

  useEffect(() => {
    if (!sb || !userId) return setAdmin(null);
    sb.rpc("is_admin").then(({ data }) => setAdmin(data === true));
  }, [sb, userId]);

  const load = useCallback(async () => {
    if (!sb || !admin) return;
    setError("");
    const { data, error } = await sb
      .from("reviews")
      .select("id,place_id,visit_date,day,wx,years,play,body,proof_path,proof_status,proof_submitted_at")
      .eq("proof_status", tab)
      .order("proof_submitted_at", { ascending: tab === "pending" })
      .limit(100);
    if (error) return setError("목록을 불러오지 못했어요.");
    const list = (data ?? []) as Row[];
    setRows(list);
    placeNames([...new Set(list.map((r) => r.place_id))]).then(setNames).catch(() => {});
    const paths = list.map((r) => r.proof_path).filter((p): p is string => !!p);
    if (paths.length) {
      const { data: signed } = await sb.storage.from("proofs").createSignedUrls(paths, 600);
      const map: Record<string, string> = {};
      for (const s of signed ?? []) if (s.path && s.signedUrl) map[s.path] = s.signedUrl;
      setUrls(map);
    }
  }, [sb, admin, tab]);

  useEffect(() => {
    load();
  }, [load]);

  async function decide(id: string, status: "ok" | "no") {
    if (!sb) return;
    setBusy(id);
    const { error } = await sb.rpc("set_proof_status", { review_id: id, status });
    setBusy(null);
    if (error) return setError("저장하지 못했어요. 다시 시도해주세요.");
    setRows((rs) => rs.filter((r) => r.id !== id));
  }

  let content: React.ReactNode;
  if (!sb) content = <p className="note">로그인 기능(Supabase)이 아직 연결되지 않았어요.</p>;
  else if (userId === undefined) content = <p className="note">확인하는 중…</p>;
  else if (!userId)
    content = (
      <div className="seg">
        {LOGIN_PROVIDERS.map((p) => (
          <button
            key={p}
            className={`prov ${p}`}
            onClick={() => sb.auth.signInWithOAuth({ provider: p, options: { redirectTo: window.location.href } })}
          >
            {PROVIDER_LABEL[p]}
          </button>
        ))}
      </div>
    );
  else if (admin === null) content = <p className="note">확인하는 중…</p>;
  else if (!admin) content = <p className="note">운영자만 볼 수 있는 화면이에요.</p>;
  else
    content = (
      <>
        <div className="seg" role="tablist">
          {(Object.keys(TAB_LABEL) as Tab[]).map((t) => (
            <button key={t} role="tab" aria-selected={tab === t} className={`chip${tab === t ? " on" : ""}`} onClick={() => setTab(t)}>
              {TAB_LABEL[t]}
            </button>
          ))}
        </div>
        {error && <p className="err">{error}</p>}
        {rows.length === 0 ? (
          <p className="note">{tab === "pending" ? "확인할 사진이 없어요." : "아직 없어요."}</p>
        ) : (
          rows.map((r) => {
            const name = names[r.place_id] ?? r.place_id;
            const src = r.proof_path ? urls[r.proof_path] : undefined;
            return (
              <div className="pq" key={r.id}>
                {src ? (
                  <a href={src} target="_blank" rel="noopener noreferrer">
                    {/* 서명된 임시 주소라 next/image 최적화를 쓰지 않아요 */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={src} alt={`${name} 인증 사진`} />
                  </a>
                ) : (
                  <div className="noimg">사진 없음</div>
                )}
                <div>
                  <b>{name}</b>
                  <div className="meta">
                    리뷰의 방문일 {r.visit_date} ({DAY[r.day]}, {WX[r.wx]}) · {yearsLabel(r.years)} 아이 · {PLAY[r.play]}
                  </div>
                  {r.body && <p className="note">{r.body}</p>}
                  <p className="note">사진 속 장소 이름과 날짜가 리뷰와 맞는지 확인하세요.</p>
                  <div className="act">
                    {tab !== "ok" && (
                      <button className="yes" disabled={busy === r.id} onClick={() => decide(r.id, "ok")}>승인</button>
                    )}
                    {tab !== "no" && (
                      <button disabled={busy === r.id} onClick={() => decide(r.id, "no")}>반려</button>
                    )}
                  </div>
                </div>
              </div>
            );
          })
        )}
      </>
    );

  return (
    <main className="wrap admin">
      <nav>
        <a className="logo" href="/">
          <Logo />
          playmango
        </a>
      </nav>
      <h1>운영자 화면</h1>
      <h2>방문 인증 검토</h2>
      <p className="note">운영자만 볼 수 있어요. 사진 주소는 10분 동안만 열려요.</p>
      {content}
      {admin && <AdminImport />}
    </main>
  );
}
