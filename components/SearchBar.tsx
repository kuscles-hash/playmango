"use client";

import { useEffect, useRef } from "react";
import { HERE, ORIGINS } from "@/lib/geo";
import { ACT, AGE, AGE_GROUPS, DAY, DIST_OPTIONS, FAC, FEE_OPTIONS, WX, WX_KEYS } from "@/lib/labels";
import { REGIONS } from "@/lib/regions";
import type { FacKey, Query } from "@/lib/types";

interface Props {
  draft: Query;
  onChange: (q: Query) => void;
  onSearch: () => void;
}

const FAC_KEYS = Object.keys(FAC) as FacKey[];

export default function SearchBar({ draft, onChange, onSearch }: Props) {
  const facRef = useRef<HTMLDetailsElement>(null);
  const set = <K extends keyof Query>(k: K, v: Query[K]) => onChange({ ...draft, [k]: v });

  // 편의시설 목록은 바깥을 누르거나 Esc 를 누르면 닫혀요
  useEffect(() => {
    const close = (e: Event) => {
      const el = facRef.current;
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

  const facSummary = draft.fac.length ? draft.fac.map((k) => FAC[k]).join(", ") : "상관없음";

  return (
    <form
      className="search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        if (facRef.current) facRef.current.open = false;
        onSearch();
      }}
    >
      <div className="f">
        <label htmlFor="qDay">언제</label>
        <select id="qDay" value={draft.day} onChange={(e) => set("day", e.target.value as Query["day"])}>
          {Object.entries(DAY).map(([k, t]) => (
            <option key={k} value={k}>{t}</option>
          ))}
        </select>
      </div>
      <div className="f">
        <label htmlFor="qWx">날씨</label>
        <select id="qWx" value={draft.wx} onChange={(e) => set("wx", e.target.value as Query["wx"])}>
          {WX_KEYS.map((k) => (
            <option key={k} value={k}>{WX[k]}</option>
          ))}
        </select>
      </div>
      <div className="f">
        <label htmlFor="qAge">아이 나이 (만)</label>
        <select id="qAge" value={draft.age} onChange={(e) => set("age", Number(e.target.value) as Query["age"])}>
          {AGE_GROUPS.map((g) => (
            <option key={g} value={g}>{AGE[g]}</option>
          ))}
        </select>
      </div>
      <div className="f">
        <label htmlFor="qReg">지역</label>
        <select id="qReg" value={draft.region} onChange={(e) => set("region", e.target.value)}>
          <option value="all">전체</option>
          {REGIONS.map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
      </div>
      <div className="f">
        <label htmlFor="qFrom">출발 위치</label>
        <select
          id="qFrom"
          value={draft.from}
          onChange={(e) => onChange({ ...draft, from: e.target.value, dist: e.target.value ? draft.dist : "all" })}
        >
          <option value="">선택 안 함</option>
          <option value={HERE}>현재 위치</option>
          {Object.keys(ORIGINS).map((o) => (
            <option key={o}>{o}</option>
          ))}
        </select>
      </div>
      <div className="f">
        <label htmlFor="qDist">이동 시간</label>
        <select
          id="qDist"
          value={draft.dist}
          disabled={!draft.from}
          title={draft.from ? undefined : "출발 위치를 먼저 골라주세요"}
          onChange={(e) => set("dist", e.target.value as Query["dist"])}
        >
          {DIST_OPTIONS.map(([v, t]) => (
            <option key={v} value={v}>{t}</option>
          ))}
        </select>
      </div>
      <div className="f">
        <label htmlFor="qFee">입장료</label>
        <select id="qFee" value={draft.fee} onChange={(e) => set("fee", e.target.value as Query["fee"])}>
          {FEE_OPTIONS.map(([v, t]) => (
            <option key={v} value={v}>{t}</option>
          ))}
        </select>
      </div>
      <div className="f">
        <label htmlFor="qAct">활동 성향</label>
        <select id="qAct" value={draft.act} onChange={(e) => set("act", e.target.value as Query["act"])}>
          <option value="all">상관없음</option>
          {Object.entries(ACT).map(([k, t]) => (
            <option key={k} value={k}>{t}</option>
          ))}
        </select>
      </div>
      <details className="f fac" ref={facRef}>
        <summary>
          <span className="lb">편의시설</span>
          <span className="val">{facSummary}</span>
        </summary>
        <div className="pop" role="group" aria-label="꼭 있어야 하는 편의시설">
          {FAC_KEYS.map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={draft.fac.includes(k)}
                onChange={(e) => set("fac", e.target.checked ? [...draft.fac, k] : draft.fac.filter((x) => x !== k))}
              />
              {FAC[k]}
            </label>
          ))}
        </div>
      </details>
      <button className="go" type="submit">찾기</button>
    </form>
  );
}
