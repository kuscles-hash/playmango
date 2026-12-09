"use client";

import { useEffect, useMemo, useState } from "react";
import { Logo, PinIcon, Scene, WxIcon } from "./Art";
import PlaceCard from "./PlaceCard";
import PlaceDialog from "./PlaceDialog";
import SearchBar from "./SearchBar";
import { ORIGINS } from "@/lib/geo";
import { ACT, AGE, DAY, DIST_OPTIONS, FAC, FEE_OPTIONS, WX } from "@/lib/labels";
import { PLACES, REGIONS } from "@/lib/places";
import { rank } from "@/lib/score";
import { loadMyReviews, loadQuery, saveMyReviews, saveQuery } from "@/lib/storage";
import type { Query, Review } from "@/lib/types";

const BASE: Query = { day: "we", wx: "sun", age: 1, region: "all", from: "", dist: "all", fee: "all", act: "all", fac: [] };

/** 오늘 요일과 달로 평일/주말, 날씨 기본값을 정해요 */
function todayDefaults(): Query {
  const now = new Date();
  const m = now.getMonth() + 1;
  return {
    ...BASE,
    day: [0, 6].includes(now.getDay()) ? "we" : "wd",
    wx: m === 12 || m <= 2 ? "cold" : m >= 7 && m <= 8 ? "hot" : "sun",
  };
}

/** 예전에 저장한 값 중 지금도 유효한 것만 받아들여요 */
function sanitize(saved: Partial<Query> | null, base: Query): Query {
  if (!saved) return base;
  const q = { ...base };
  if (saved.day === "wd" || saved.day === "we") q.day = saved.day;
  if (saved.wx && saved.wx in WX) q.wx = saved.wx;
  if (saved.age === 0 || saved.age === 1 || saved.age === 2) q.age = saved.age;
  if (saved.region && (saved.region === "all" || REGIONS.includes(saved.region))) q.region = saved.region;
  if (saved.from && saved.from in ORIGINS) q.from = saved.from;
  if (q.from && DIST_OPTIONS.some(([v]) => v === saved.dist)) q.dist = saved.dist!;
  if (FEE_OPTIONS.some(([v]) => v === saved.fee)) q.fee = saved.fee!;
  if (saved.act === "all" || (saved.act && saved.act in ACT)) q.act = saved.act;
  if (Array.isArray(saved.fac)) q.fac = saved.fac.filter((k) => k in FAC);
  return q;
}

export default function Finder() {
  const [draft, setDraft] = useState<Query>(BASE);
  const [query, setQuery] = useState<Query>(BASE);
  const [today, setToday] = useState("");
  const [mine, setMine] = useState<Record<string, Review>>({});
  const [openId, setOpenId] = useState<string | null>(null);

  // 브라우저에서만 알 수 있는 값(오늘 날짜, 저장된 조건, 내 리뷰)은 화면이 뜬 뒤에 불러와요
  useEffect(() => {
    const q = sanitize(loadQuery(), todayDefaults());
    setDraft(q);
    setQuery(q);
    setMine(loadMyReviews());
    const d = new Date();
    setToday(`${d.getMonth() + 1}월 ${d.getDate()}일 (${"일월화수목금토"[d.getDay()]})`);
  }, []);

  const reviews = useMemo(() => Object.values(mine), [mine]);
  const { shown, droppedFit, droppedExtra } = useMemo(() => rank(PLACES, query, reviews), [query, reviews]);
  const openPlace = PLACES.find((p) => p.id === openId) ?? null;

  function search() {
    setQuery(draft);
    saveQuery(draft);
    document.getElementById("results")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  function resetExtra() {
    const q = { ...draft, from: "", dist: "all" as const, fee: "all" as const, act: "all" as const, fac: [] };
    setDraft(q);
    setQuery(q);
    saveQuery(q);
  }

  function saveReview(r: Review) {
    const next = { ...mine, [r.placeId]: r };
    setMine(next);
    saveMyReviews(next);
  }

  function focusField(id: string) {
    const el = document.getElementById(id) as HTMLSelectElement | null;
    if (!el) return;
    el.scrollIntoView({ block: "center" });
    el.focus();
    try {
      el.showPicker?.();
    } catch {
      // 일부 브라우저는 목록을 바로 열지 못해요
    }
  }

  const extras = [
    query.from && `${query.from} 출발`,
    query.from && query.dist !== "all" && DIST_OPTIONS.find(([v]) => v === query.dist)?.[1],
    query.fee !== "all" && `입장료 ${FEE_OPTIONS.find(([v]) => v === query.fee)?.[1]}`,
    query.act !== "all" && ACT[query.act],
    ...query.fac.map((k) => FAC[k]),
  ].filter(Boolean);

  return (
    <>
      <header className="wrap">
        <nav>
          <span className="logo">
            <Logo />
            playmango
          </span>
          <span className="sp" />
          <a href="#results">추천 장소</a>
          <a href="#how">리뷰 원칙</a>
          <div className="now" aria-label="오늘 정보">
            <span className="d">{today || " "}</span>
            <button type="button" onClick={() => focusField("qReg")} title="지역 바꾸기">
              <PinIcon />
              {draft.region === "all" ? "전국" : draft.region}
            </button>
            <button type="button" onClick={() => focusField("qWx")} title="날씨 바꾸기">
              <WxIcon wx={draft.wx} />
              {WX[draft.wx]}
            </button>
          </div>
        </nav>
      </header>

      <section className="hero" aria-label="장소 찾기">
        <Scene wx={draft.wx} />
        <div className="wrap">
          <h1>이번 주말, 우리 아이 나이에 딱 맞는 곳</h1>
          <p>날씨와 나이, 평일·주말을 고르면 놀기 좋은 곳부터 보여드려요.</p>
        </div>
        <div className="wrap">
          <SearchBar draft={draft} onChange={setDraft} onSearch={search} />
        </div>
      </section>

      <main className="wrap" id="results">
        <div className="head">
          <div>
            <h2>
              {query.region === "all" ? "전국" : query.region} · {DAY[query.day]} · {WX[query.wx]} · {AGE[query.age]}
            </h2>
            <p>
              {extras.length > 0 && `${extras.join(", ")} 조건으로 `}
              {shown.length}곳을 잘 맞는 순서로 보여드려요.
              {droppedFit > 0 && ` 날씨·나이에 맞지 않는 ${droppedFit}곳은 뺐어요.`}
              {droppedExtra > 0 && ` 추가 조건에 맞지 않는 ${droppedExtra}곳도 뺐어요.`}
            </p>
            {extras.length > 0 && (
              <button type="button" className="reset" onClick={resetExtra}>추가 조건 초기화</button>
            )}
          </div>
          <span className="sample">"추정" 표시는 아직 공식 출처로 확인하지 않은 정보예요. 이동 시간은 직선거리로 어림한 값이에요.</span>
        </div>
        <div className="grid">
          {shown.length ? (
            shown.map((x, i) => (
              <PlaceCard
                key={x.place.id}
                item={x}
                top={i === 0}
                age={query.age}
                reviewCount={reviews.filter((r) => r.placeId === x.place.id).length}
                onOpen={() => setOpenId(x.place.id)}
              />
            ))
          ) : (
            <div className="empty">조건에 맞는 곳이 없어요. 지역을 &quot;전체&quot;로 바꾸거나 이동 시간, 입장료 같은 추가 조건을 줄여보세요.</div>
          )}
        </div>
      </main>

      <section className="how" id="how">
        <div className="wrap">
          <div>
            <h3>나이와 날씨가 붙은 리뷰</h3>
            <p>리뷰마다 아이의 만 나이, 방문한 요일과 날씨가 함께 남아요. 같은 조건의 부모가 남긴 리뷰를 먼저 보여줘요.</p>
          </div>
          <div>
            <h3>별점 대신 &quot;놀 수 있었나&quot;</h3>
            <p>&quot;좋았어요&quot; 대신 우리 아이가 실제로 놀 수 있었는지, 유모차·수유실·대기 시간은 어땠는지 묻습니다.</p>
          </div>
          <div>
            <h3>사진으로 방문 인증</h3>
            <p>입장권이나 영수증 사진을 올리면 운영자가 확인한 뒤 &quot;방문 인증&quot; 표시가 붙어요. 로그인 기능과 함께 열릴 예정이에요.</p>
          </div>
        </div>
      </section>
      <footer className="wrap">playmango · 아이랑 어디 갈지 고민될 때</footer>

      <PlaceDialog
        place={openPlace}
        query={query}
        reviews={reviews}
        mine={openId ? mine[openId] : undefined}
        onSave={saveReview}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}
