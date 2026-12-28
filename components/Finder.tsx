"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Logo, PinIcon, PhotoScene, WxIcon } from "./Art";
import PlaceCard from "./PlaceCard";
import PlaceDialog from "./PlaceDialog";
import SearchBar from "./SearchBar";
import { HERE, ORIGINS, REGION_CENTER, originPoint, travelMinutes } from "@/lib/geo";
import { ACT, AGE, DAY, DIST_OPTIONS, FAC, FEE_OPTIONS, WX, topic } from "@/lib/labels";
import { PLACES } from "@/lib/places";
import { loadPlaces } from "@/lib/placeStore";
import { loadViews, recordView } from "@/lib/views";
import { REGIONS } from "@/lib/regions";
import { isShared, listReviews, saveReview } from "@/lib/reviews";
import { rank, scorePlace } from "@/lib/score";
import { loadQuery, saveQuery } from "@/lib/storage";
import { LOGIN_PROVIDERS, PROVIDER_LABEL, supabase, type LoginProvider } from "@/lib/supabase";
import type { Place, Query, Review, ReviewInput, WxKey } from "@/lib/types";

const PAGE_SIZE = 30;
const nameKey = (s: string) => s.replace(/\s+/g, "").toLowerCase();
const ROUTE_BATCH = 30;

const BASE: Query = { day: "we", wx: "sun", age: 1, region: "all", from: "", dist: "all", fee: "all", act: "all", fac: [] };

/** 오늘 요일과 달로 평일/주말, 날씨 기본값을 정해요 (실시간 날씨가 오면 바뀌어요) */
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
  if (saved.from && (saved.from in ORIGINS || saved.from === HERE)) q.from = saved.from;
  if (q.from && DIST_OPTIONS.some(([v]) => v === saved.dist)) q.dist = saved.dist!;
  if (FEE_OPTIONS.some(([v]) => v === saved.fee)) q.fee = saved.fee!;
  if (saved.act === "all" || (saved.act && saved.act in ACT)) q.act = saved.act;
  if (Array.isArray(saved.fac)) q.fac = saved.fac.filter((k) => k in FAC);
  return q;
}

interface LiveWeather {
  temp: number;
  wx: WxKey;
  where: string;
}

const pointKey = (p: [number, number] | null) => (p ? `${p[0].toFixed(2)},${p[1].toFixed(2)}` : "");

export default function Finder() {
  const [draft, setDraft] = useState<Query>(BASE);
  const [query, setQuery] = useState<Query>(BASE);
  const [today, setToday] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  // 로그인과 리뷰
  const shared = isShared();
  const [userId, setUserId] = useState<string | null>(null);
  const [isAdmin, setIsAdmin] = useState(false);
  const [rawReviews, setReviews] = useState<Review[]>([]);
  const [notice, setNotice] = useState("");
  const loginRef = useRef<HTMLDetailsElement>(null);

  // 현재 위치, 실시간 날씨, 길찾기 시간
  const [here, setHere] = useState<[number, number] | null>(null);
  const [live, setLive] = useState<LiveWeather | null>(null);
  const wxTouched = useRef(false);
  // 길찾기 결과: 장소 id -> 분 (null 이면 물어봤지만 답이 없었던 곳)
  const [routes, setRoutes] = useState<{ key: string; minutes: Record<string, number | null> } | null>(null);

  // 장소: 공공데이터를 불러왔으면 그것, 아니면 예시 장소
  const [places, setPlaces] = useState<Place[]>(PLACES);
  const [fromDb, setFromDb] = useState(false);
  const [limit, setLimit] = useState(PAGE_SIZE);
  // 장소 이름으로 찾기
  const [nameQ, setNameQ] = useState("");
  // 장소 조회수
  const [views, setViews] = useState<Record<string, number>>({});

  // 예시 장소에 달린 리뷰는 같은 이름의 관광공사 장소로 옮겨서 보여줘요
  const reviews = useMemo(() => {
    if (!fromDb) return rawReviews;
    const byName = new Map(places.map((p) => [nameKey(p.name) + p.region, p.id]));
    const alias = new Map<string, string>();
    for (const s of PLACES) {
      const id = byName.get(nameKey(s.name) + s.region);
      if (id) alias.set(s.id, id);
    }
    return rawReviews.map((r) => (alias.has(r.placeId) ? { ...r, placeId: alias.get(r.placeId)! } : r));
  }, [rawReviews, places, fromDb]);
  useEffect(() => {
    loadPlaces()
      .then((r) => {
        setPlaces(r.places);
        setFromDb(r.fromDb);
      })
      .catch(() => setNotice("장소를 불러오지 못해 예시 장소를 보여드려요. 잠시 뒤 새로고침해주세요."));
    loadViews().then(setViews).catch(() => {});
  }, []);

  function openPlaceById(id: string) {
    setOpenId(id);
    recordView(id).then((n) => {
      if (n !== null) setViews((v) => ({ ...v, [id]: n }));
    });
  }

  // 브라우저에서만 알 수 있는 값은 화면이 뜬 뒤에 불러와요
  useEffect(() => {
    const q = sanitize(loadQuery(), todayDefaults());
    setDraft(q);
    setQuery(q);
    const d = new Date();
    setToday(`${d.getMonth() + 1}월 ${d.getDate()}일 (${"일월화수목금토"[d.getDay()]})`);
  }, []);

  // 로그인 목록은 바깥을 누르거나 Esc 를 누르면 닫혀요
  useEffect(() => {
    const close = (e: Event) => {
      const el = loginRef.current;
      if (!el?.open) return;
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !el.contains(e.target as Node)) el.open = false;
    };
    document.addEventListener("click", close);
    document.addEventListener("keydown", close);
    return () => {
      document.removeEventListener("click", close);
      document.removeEventListener("keydown", close);
    };
  }, []);

  // 로그인 상태
  useEffect(() => {
    const sb = supabase();
    if (!sb) return;
    sb.auth.getSession().then(({ data }) => setUserId(data.session?.user.id ?? null));
    const { data } = sb.auth.onAuthStateChange((_e, session) => setUserId(session?.user.id ?? null));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const sb = supabase();
    if (!sb || !userId) return setIsAdmin(false);
    sb.rpc("is_admin").then(({ data }) => setIsAdmin(data === true));
  }, [userId]);

  const refreshReviews = useCallback(async () => {
    try {
      setReviews(await listReviews(userId));
    } catch {
      setNotice("리뷰를 불러오지 못했어요. 잠시 뒤 새로고침해주세요.");
    }
  }, [userId]);

  useEffect(() => {
    refreshReviews();
  }, [refreshReviews]);

  // 출발 위치로 "현재 위치"를 고르면 위치 권한을 물어봐요
  useEffect(() => {
    if (draft.from !== HERE || here) return;
    if (!("geolocation" in navigator)) {
      setNotice("이 브라우저는 현재 위치를 알려주지 않아요. 출발 위치를 직접 골라주세요.");
      setDraft((q) => ({ ...q, from: "", dist: "all" }));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => setHere([pos.coords.latitude, pos.coords.longitude]),
      () => {
        setNotice("현재 위치를 알 수 없어요. 위치 권한을 허용하거나 출발 위치를 직접 골라주세요.");
        setDraft((q) => ({ ...q, from: "", dist: "all" }));
        setQuery((q) => (q.from === HERE ? { ...q, from: "", dist: "all" } : q));
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 10 * 60_000 },
    );
  }, [draft.from, here]);

  // 실시간 날씨: 현재 위치가 있으면 그곳, 아니면 고른 지역(전체면 서울)
  const weatherPoint: [number, number] = (draft.from === HERE && here) || REGION_CENTER[draft.region] || REGION_CENTER["서울"];
  const weatherWhere = draft.from === HERE && here ? "현재 위치" : draft.region in REGION_CENTER ? draft.region : "서울";
  const weatherKey = pointKey(weatherPoint);
  useEffect(() => {
    const [lat, lng] = weatherKey.split(",");
    const ctrl = new AbortController();
    fetch(`/api/weather?lat=${lat}&lng=${lng}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        if (!d?.available || !(d.wx in WX)) return setLive(null);
        setLive({ temp: Number(d.temp), wx: d.wx, where: weatherWhere });
        // 사용자가 날씨를 직접 바꾸기 전이면 실제 날씨로 맞춰요
        if (!wxTouched.current) {
          setDraft((q) => ({ ...q, wx: d.wx }));
          setQuery((q) => ({ ...q, wx: d.wx }));
        }
      })
      .catch(() => {});
    return () => ctrl.abort();
    // weatherWhere 는 weatherKey 와 함께 바뀌어요
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [weatherKey]);

  // 길찾기 시간: 검색한 출발 위치 기준. 화면에 보이는 장소만 카카오에 물어봐요.
  const origin = originPoint(query.from, here);
  const originKey = pointKey(origin);
  const liveMinutes = routes && routes.key === originKey ? routes.minutes : null;

  const estimateOf = useCallback(
    (p: Place) => (origin ? travelMinutes(origin, p) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [originKey],
  );
  const minutesOf = useCallback(
    (p: Place) => {
      if (!origin) return null;
      const m = liveMinutes?.[p.id];
      return typeof m === "number" ? m : travelMinutes(origin, p);
    },
    // origin 은 originKey 로 비교해요
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [originKey, liveMinutes],
  );

  // 어림값 순위로 물어볼 곳을 정해요 (길찾기 결과가 순위를 바꿔도 다시 묻지 않게)
  const askIds = useMemo(() => {
    if (!originKey) return [];
    return rank(places, query, reviews, estimateOf)
      .shown.slice(0, limit)
      .map((x) => x.place)
      .filter((p) => !liveMinutes || !(p.id in liveMinutes) )
      .filter((p) => travelMinutes(origin, p) !== Infinity)
      .slice(0, ROUTE_BATCH);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [places, query, reviews, estimateOf, limit, liveMinutes, originKey]);
  const askKey = originKey && askIds.length ? `${originKey}|${askIds.map((p) => p.id).join(",")}` : "";

  useEffect(() => {
    if (!askKey) return;
    const [lat, lng] = originKey.split(",");
    const to = askIds.map((p) => `${p.ll[0]},${p.ll[1]}`).join(";");
    const ids = askIds.map((p) => p.id);
    const ctrl = new AbortController();
    fetch(`/api/travel?lat=${lat}&lng=${lng}&to=${encodeURIComponent(to)}`, { signal: ctrl.signal })
      .then((r) => r.json())
      .then((d) => {
        if (!d?.available || !Array.isArray(d.minutes)) return;
        setRoutes((prev) => {
          const base = prev && prev.key === originKey ? prev.minutes : {};
          const add: Record<string, number | null> = {};
          ids.forEach((id, i) => (add[id] = typeof d.minutes[i] === "number" ? d.minutes[i] : null));
          return { key: originKey, minutes: { ...base, ...add } };
        });
      })
      .catch(() => {});
    return () => ctrl.abort();
    // askIds 는 askKey 로 비교해요
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [askKey]);
  const anyLive = !!liveMinutes && Object.values(liveMinutes).some((m) => typeof m === "number");

  const ranked = useMemo(() => rank(places, query, reviews, minutesOf), [places, query, reviews, minutesOf]);
  const { droppedFit, droppedExtra } = ranked;
  const nameKeyQ = nameKey(nameQ);
  // 이름으로 찾을 때는 조건과 상관없이 이름이 맞는 곳을 모두 보여줘요 (리뷰가 있는 곳 먼저)
  const shown = useMemo(() => {
    if (!nameKeyQ) return ranked.shown;
    const count = (id: string) => reviews.filter((r) => r.placeId === id).length;
    return places
      .filter((p) => nameKey(p.name).includes(nameKeyQ))
      .map((p) => scorePlace(p, query, reviews, minutesOf))
      .sort((a, b) => count(b.place.id) - count(a.place.id) || b.score - a.score);
  }, [nameKeyQ, ranked, places, query, reviews, minutesOf]);
  const openPlace = places.find((p) => p.id === openId) ?? null;
  const fromLabel = query.from === HERE ? "현재 위치" : query.from;

  function changeDraft(q: Query) {
    if (q.wx !== draft.wx) wxTouched.current = true;
    setDraft(q);
  }

  function search() {
    setQuery(draft);
    setLimit(PAGE_SIZE);
    saveQuery(draft);
    document.getElementById("results")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  function resetExtra() {
    const q = { ...draft, from: "", dist: "all" as const, fee: "all" as const, act: "all" as const, fac: [] };
    setDraft(q);
    setQuery(q);
    saveQuery(q);
  }

  async function login(provider: LoginProvider) {
    const sb = supabase();
    if (!sb) return;
    if (loginRef.current) loginRef.current.open = false;
    const { error } = await sb.auth.signInWithOAuth({ provider, options: { redirectTo: window.location.origin + window.location.pathname } });
    if (error) setNotice("로그인을 시작하지 못했어요. 잠시 뒤 다시 시도해주세요.");
  }

  async function logout() {
    await supabase()?.auth.signOut();
  }

  async function onSave(input: ReviewInput, photo: File | null) {
    await saveReview(input, userId, photo);
    await refreshReviews();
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
    query.from && `${fromLabel} 출발`,
    query.from && query.dist !== "all" && DIST_OPTIONS.find(([v]) => v === query.dist)?.[1],
    query.fee !== "all" && `입장료 ${FEE_OPTIONS.find(([v]) => v === query.fee)?.[1]}`,
    query.act !== "all" && ACT[query.act],
    ...query.fac.map((k) => FAC[k]),
  ].filter(Boolean);

  const showLive = live && live.wx === draft.wx;

  return (
    <>
      <header className="wrap">
        <nav>
          <a className="logo" href="/" aria-label="playmango 홈">
            <Logo />
            playmango
          </a>
          <span className="sp" />
          <a href="#results">추천 장소</a>
          <a href="#how">리뷰 원칙</a>
          {isAdmin && <a href="/admin" className="adm">인증 검토</a>}
          {shared &&
            (userId ? (
              <button type="button" className="auth" onClick={logout}>로그아웃</button>
            ) : LOGIN_PROVIDERS.length === 1 ? (
              <button type="button" className="auth" onClick={() => login(LOGIN_PROVIDERS[0])}>로그인</button>
            ) : (
              <details className="authmenu" ref={loginRef}>
                <summary className="auth">로그인</summary>
                <div className="pop">
                  {LOGIN_PROVIDERS.map((p) => (
                    <button key={p} type="button" className={`prov ${p}`} onClick={() => login(p)}>{PROVIDER_LABEL[p]}</button>
                  ))}
                </div>
              </details>
            ))}
          <div className="now" aria-label="오늘 정보">
            <span className="d">{today || " "}</span>
            <button type="button" onClick={() => focusField("qReg")} title="지역 바꾸기">
              <PinIcon />
              {draft.from === HERE && here ? "현재 위치" : draft.region === "all" ? "전국" : draft.region}
            </button>
            <button
              type="button"
              onClick={() => focusField("qWx")}
              title={showLive ? `기상청 실시간 관측 (${live.where})` : "날씨 바꾸기"}
            >
              <WxIcon wx={draft.wx} />
              {showLive ? `${Math.round(live.temp)}°C ${WX[draft.wx]}` : WX[draft.wx]}
            </button>
          </div>
        </nav>
        {notice && (
          <p className="notice" role="status">
            {notice}
            <button type="button" onClick={() => setNotice("")} aria-label="알림 닫기">×</button>
          </p>
        )}
      </header>

      <section className="hero" aria-label="장소 찾기">
        <PhotoScene wx={draft.wx} />
        <div className="wrap">
          <h1>오늘은<br />여기 가볼까?</h1>
          <p>
            {showLive ? (
              <>
                지금 {topic(live.where)} {Math.round(live.temp)}°C, {WX[draft.wx]}이에요.
                <br />
                나이와 평일·주말을 고르면 놀기 좋은 곳부터 보여드려요.
              </>
            ) : (
              "날씨와 나이, 평일·주말을 고르면 놀기 좋은 곳부터 보여드려요."
            )}
          </p>
        </div>
        <div className="wrap">
          <SearchBar draft={draft} onChange={changeDraft} onSearch={search} />
        </div>
      </section>

      <main className="wrap" id="results">
        <div className="head">
          <div>
            <div className="namesearch">
              <input
                type="search"
                value={nameQ}
                onChange={(e) => {
                  setNameQ(e.target.value);
                  setLimit(PAGE_SIZE);
                }}
                placeholder="장소 이름으로 찾기 (예: 어린이박물관)"
                aria-label="장소 이름으로 찾기"
              />
            </div>
            {nameKeyQ ? (
              <>
                <h2>&lsquo;{nameQ.trim()}&rsquo; 검색 결과</h2>
                <p>
                  이름에 &lsquo;{nameQ.trim()}&rsquo; 글자가 들어간 {shown.length}곳이에요. 검색 조건과 상관없이 모두 보여드리고, 리뷰가 있는 곳을 먼저 놓았어요.{" "}
                  <button type="button" className="reset" onClick={() => setNameQ("")}>이름 검색 지우기</button>
                </p>
              </>
            ) : (
            <>
            <h2>
              {query.region === "all" ? "전국" : query.region} · {DAY[query.day]} · {WX[query.wx]} · {AGE[query.age]}
            </h2>
            <p>
              {extras.length > 0 && `${extras.join(", ")} 조건으로 `}
              {shown.length}곳을 잘 맞는 순서로 보여드려요.
              {droppedFit > 0 && ` 날씨·나이에 맞지 않는 ${droppedFit}곳은 뺐어요.`}
              {droppedExtra > 0 && ` 추가 조건에 맞지 않는 ${droppedExtra}곳도 뺐어요.`}
            </p>
            {query.act === "run" && (query.wx === "rain" || query.wx === "snow") && shown.length < 5 && (
              <p className="hint">
                비·눈 오는 날엔 뛰어놀 곳이 대부분 야외라 많이 빠져요. 활동을 &lsquo;상관없음&rsquo;이나 &lsquo;체험·만들기&rsquo;로 바꾸면 실내 장소를 더 볼 수 있어요.
              </p>
            )}
            {extras.length > 0 && (
              <button type="button" className="reset" onClick={resetExtra}>추가 조건 초기화</button>
            )}
            </>
            )}
          </div>
          <span className="sample">
            {fromDb
              ? "장소 정보는 한국관광공사 공공데이터예요. 나이·날씨 점수는 장소 종류로 어림하고 리뷰가 쌓이면 바뀌어요."
              : "\"추정\" 표시는 아직 공식 출처로 확인하지 않은 정보예요."}
            {origin && (anyLive ? " 이동 시간은 카카오 길찾기 기준이에요." : " 이동 시간은 직선거리로 어림한 값이에요.")}
          </span>
        </div>
        <div className="grid">
          {shown.length ? (
            shown.slice(0, limit).map((x, i) => {
              const rs = reviews.filter((r) => r.placeId === x.place.id);
              return (
                <PlaceCard
                  key={x.place.id}
                  item={x}
                  top={!nameKeyQ && i === 0}
                  age={query.age}
                  reviewCount={rs.length}
                  verifiedCount={rs.filter((r) => r.proofStatus === "ok").length}
                  views={views[x.place.id] ?? 0}
                  onOpen={() => openPlaceById(x.place.id)}
                />
              );
            })
          ) : (
            <div className="empty">{nameKeyQ ? "이름이 맞는 곳이 없어요. 띄어쓰기 없이 짧게 써보세요." : <>조건에 맞는 곳이 없어요. 지역을 &quot;전체&quot;로 바꾸거나 이동 시간, 입장료 같은 추가 조건을 줄여보세요.</>}</div>
          )}
        </div>
        {shown.length > limit && (
          <button type="button" className="more" onClick={() => setLimit((n) => n + PAGE_SIZE)}>
            {shown.length - limit}곳 더 보기
          </button>
        )}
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
            <p>입장권이나 영수증 사진을 올리면 운영자가 확인한 뒤 &quot;방문 인증&quot; 표시가 붙어요. 사진은 운영자만 보고, 리뷰는 한 사람이 장소마다 하나만 쓸 수 있어요.</p>
          </div>
        </div>
      </section>
      <footer className="wrap">
        playmango · 아이랑 어디 갈지 고민될 때 · <a href="/privacy">개인정보 처리방침</a>
        {live && " · 날씨: 기상청"}
        {anyLive && " · 길찾기: 카카오모빌리티"}
        {fromDb && " · 장소: 한국관광공사"}
      </footer>

      <PlaceDialog
        place={openPlace}
        query={query}
        reviews={reviews}
        views={openPlace ? (views[openPlace.id] ?? 0) : 0}
        minutes={openPlace ? minutesOf(openPlace) : null}
        liveRoute={!!(openPlace && typeof liveMinutes?.[openPlace.id] === "number")}
        fromLabel={fromLabel}
        shared={shared}
        signedIn={!!userId}
        onLogin={() => (LOGIN_PROVIDERS.length === 1 ? login(LOGIN_PROVIDERS[0]) : (setOpenId(null), loginRef.current && (loginRef.current.open = true), window.scrollTo({ top: 0 })))}
        onSave={onSave}
        onClose={() => setOpenId(null)}
      />
    </>
  );
}
