"use client";

import { useEffect, useRef, useState } from "react";
import { Thumb } from "./Art";
import { formatMinutes, travelMinutes } from "@/lib/geo";
import { ACT, AGE, CROWD, DAY, FAC, FEE, IO, PLAY, WAIT, WX, WX_KEYS, ageGroupOf, yearsLabel } from "@/lib/labels";
import type { Place, Play, Query, Review, Wait, WxKey } from "@/lib/types";

interface Props {
  place: Place | null;
  query: Query;
  reviews: Review[];
  mine: Review | undefined;
  onSave: (r: Review) => void;
  onClose: () => void;
}

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export default function PlaceDialog({ place, query, reviews, mine, onSave, onClose }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (place && !d.open) d.showModal();
    if (!place && d.open) d.close();
  }, [place]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="dTitle"
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) ref.current?.close();
      }}
    >
      {place && <Detail key={place.id} place={place} query={query} reviews={reviews} mine={mine} onSave={onSave} close={() => ref.current?.close()} />}
    </dialog>
  );
}

function Detail({ place: p, query: q, reviews, mine, onSave, close }: Omit<Props, "place" | "onClose"> & { place: Place; close: () => void }) {
  const list = reviews
    .filter((r) => r.placeId === p.id)
    .sort(
      (a, b) =>
        Number(ageGroupOf(b.years) === q.age) - Number(ageGroupOf(a.years) === q.age) ||
        Number(b.wx === q.wx) - Number(a.wx === q.wx) ||
        b.date.localeCompare(a.date),
    );
  const same = list.filter((r) => ageGroupOf(r.years) === q.age);
  const pct = (n: number) => (same.length ? `${Math.round((n / same.length) * 100)}%` : "–");
  const minutes = travelMinutes(q.from, p);

  return (
    <>
      <div className="dh">
        <div className="thumb">
          <Thumb kind={p.kind} />
        </div>
        <button className="x" onClick={close} aria-label="닫기">×</button>
      </div>
      <div className="db">
        <div>
          <h2 id="dTitle">{p.name}</h2>
          <div className="meta">
            {p.region} · {IO[p.io]}
            {!p.checked && <span className="est">추정 정보</span>}
          </div>
          <p className="tip">{p.tip}</p>
          {!p.checked && <p className="note">아래 정보는 아직 공식 출처로 확인하지 않은 어림값이에요. 가기 전에 시설 홈페이지를 확인해주세요.</p>}
        </div>
        <div className="facts">
          {(Object.keys(FAC) as (keyof typeof FAC)[]).map((k) => (
            <div className="fact" key={k}>
              {FAC[k]}
              <b>{p.fac[k] ? "가능" : "어려움"}</b>
            </div>
          ))}
          <div className="fact">입장료<b>{FEE[p.fee]}</b></div>
          <div className="fact">활동<b>{p.act.map((a) => ACT[a]).join(", ")}</b></div>
          <div className="fact">{DAY[q.day]} 혼잡도<b>{CROWD[p.crowd[q.day === "we" ? 1 : 0]]}</b></div>
          {minutes !== null && <div className="fact">{q.from}에서<b>{formatMinutes(minutes)}</b></div>}
        </div>
        <div>
          <h3 className="h3">{AGE[q.age]} 아이 부모들의 실제 경험</h3>
          <div className="sum">
            <div>잘 놀았다<b>{pct(same.filter((r) => r.play === "good").length)}</b></div>
            <div>유모차 다닐 만했다<b>{pct(same.filter((r) => r.stroller).length)}</b></div>
            <div>리뷰 수<b>{same.length}개</b></div>
          </div>
        </div>
        <div>
          {list.length ? (
            list.map((r) => (
              <div className="rv" key={r.placeId + r.savedAt}>
                <div className="tags">
                  <span>{yearsLabel(r.years)} 아이</span>
                  <span>{DAY[r.day]}</span>
                  <span>{WX[r.wx]}</span>
                  <span>{r.date} 방문</span>
                  <span>대기 {WAIT[r.wait]}</span>
                  {r.stroller && <span>유모차 OK</span>}
                  {r.nursing && <span>수유실 이용</span>}
                </div>
                <p>
                  <b>{PLAY[r.play]}</b>
                  {r.text && ` · ${r.text}`}
                </p>
                {r.warn && <p className="warn">주의: {r.warn}</p>}
              </div>
            ))
          ) : (
            <p className="note">아직 리뷰가 없어요. 다녀오셨다면 첫 리뷰를 남겨주세요.</p>
          )}
        </div>
        <ReviewForm placeId={p.id} defaults={{ wx: q.wx }} mine={mine} onSave={onSave} />
      </div>
    </>
  );
}

function ReviewForm({ placeId, defaults, mine, onSave }: { placeId: string; defaults: { wx: WxKey }; mine?: Review; onSave: (r: Review) => void }) {
  const [date, setDate] = useState(mine?.date ?? "");
  const [wx, setWx] = useState<WxKey>(mine?.wx ?? defaults.wx);
  const [years, setYears] = useState(mine ? String(mine.years) : "");
  const [play, setPlay] = useState<Play | "">(mine?.play ?? "");
  const [wait, setWait] = useState<Wait | "">(mine?.wait ?? "");
  const [stroller, setStroller] = useState(mine?.stroller ?? false);
  const [nursing, setNursing] = useState(mine?.nursing ?? false);
  const [text, setText] = useState(mine?.text ?? "");
  const [warn, setWarn] = useState(mine?.warn ?? "");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const today = localToday();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaved(false);
    if (!date || !years || !play || !wait) return setError("방문한 날, 아이 나이, 놀 수 있었는지, 대기 시간을 골라주세요.");
    if (date > today) return setError("오늘 이후 날짜는 고를 수 없어요.");
    const visited = new Date(`${date}T00:00`);
    if (Date.now() - visited.getTime() > 365 * 864e5) return setError("1년 안에 다녀온 곳만 리뷰할 수 있어요.");
    setError("");
    onSave({
      placeId,
      date,
      day: [0, 6].includes(visited.getDay()) ? "we" : "wd",
      wx,
      years: Number(years),
      play,
      wait,
      stroller,
      nursing,
      text: text.trim(),
      warn: warn.trim(),
      savedAt: Date.now(),
    });
    setSaved(true);
  }

  return (
    <form className="rf" onSubmit={submit}>
      <h3 className="h3">{mine ? "내 리뷰 고치기" : "다녀오셨나요? 리뷰 남기기"}</h3>
      <div className="row">
        <label className="fld">
          방문한 날
          <input type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} required />
        </label>
        <label className="fld">
          그날 날씨
          <select value={wx} onChange={(e) => setWx(e.target.value as WxKey)}>
            {WX_KEYS.map((k) => (
              <option key={k} value={k}>{WX[k]}</option>
            ))}
          </select>
        </label>
        <label className="fld">
          아이 나이 (만 나이)
          <select value={years} onChange={(e) => setYears(e.target.value)} required>
            <option value="">골라주세요</option>
            {[0, 1, 2, 3, 4, 5, 6, 7].map((y) => (
              <option key={y} value={y}>{y === 0 ? "돌 전 (0살)" : `${y}살`}</option>
            ))}
          </select>
        </label>
      </div>
      <fieldset className="fld">
        <legend>우리 아이가 실제로 놀 수 있었나요?</legend>
        <div className="seg">
          {(Object.keys(PLAY) as Play[]).map((k) => (
            <label key={k}>
              <input type="radio" name="play" value={k} checked={play === k} onChange={() => setPlay(k)} />
              {PLAY[k]}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset className="fld">
        <legend>입장·놀이기구 대기</legend>
        <div className="seg">
          {(Object.keys(WAIT) as Wait[]).map((k) => (
            <label key={k}>
              <input type="radio" name="wait" value={k} checked={wait === k} onChange={() => setWait(k)} />
              {WAIT[k]}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="seg">
        <label>
          <input type="checkbox" checked={stroller} onChange={(e) => setStroller(e.target.checked)} />
          유모차 다닐 만했어요
        </label>
        <label>
          <input type="checkbox" checked={nursing} onChange={(e) => setNursing(e.target.checked)} />
          수유실·기저귀대 있었어요
        </label>
      </div>
      <label className="fld">
        한 줄 후기
        <input maxLength={120} value={text} onChange={(e) => setText(e.target.value)} placeholder="예: 모래놀이장이 넓고 그늘이 많았어요" />
      </label>
      <label className="fld">
        다른 부모가 꼭 알아야 할 점
        <input maxLength={120} value={warn} onChange={(e) => setWarn(e.target.value)} placeholder="예: 키 100cm 미만은 탈 게 거의 없어요" />
      </label>
      <div className="proof">
        <span>방문 인증 사진 (입장권·영수증)</span>
        <span className="note">로그인 기능과 함께 다음 단계에서 열려요. 사진은 운영자만 확인하게 될 거예요.</span>
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      {saved && !error && <p className="ok" role="status">저장했어요.</p>}
      <button className="submit" type="submit">{mine ? "리뷰 고치기" : "리뷰 올리기"}</button>
      <p className="note">첫 버전에서는 리뷰가 이 브라우저에만 저장돼요. 다음 단계에서 로그인과 함께 모두가 보는 리뷰로 바뀌어요.</p>
    </form>
  );
}
