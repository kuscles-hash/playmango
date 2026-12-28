"use client";

import { useEffect, useRef, useState } from "react";
import { Thumb } from "./Art";
import Photo from "./Photo";
import { loadInfo } from "@/lib/placeStore";
import { formatMinutes } from "@/lib/geo";
import { ACT, AGE, CROWD, DAY, FAC, IO, PLAY, WAIT, WX, WX_KEYS, ageGroupOf, feeLabel, yearsLabel } from "@/lib/labels";
import type { Place, PlaceInfo, Play, ProofStatus, Query, Review, ReviewInput, Wait, WxKey } from "@/lib/types";

interface Props {
  place: Place | null;
  query: Query;
  reviews: Review[];
  views: number;
  minutes: number | null;
  liveRoute: boolean;
  fromLabel: string;
  shared: boolean;
  signedIn: boolean;
  onLogin: () => void;
  onSave: (r: ReviewInput, photo: File | null) => Promise<void>;
  onClose: () => void;
}

const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function ProofBadge({ status, mine }: { status: ProofStatus; mine: boolean }) {
  if (status === "ok") return <span className="vb ok">✓ 방문 인증</span>;
  if (status === "pending") return <span className="vb wait">인증 확인 중</span>;
  if (status === "no" && mine) return <span className="vb no">인증 반려</span>;
  return null;
}

export default function PlaceDialog(props: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const { place, onClose } = props;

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
      {place && <Detail key={place.id} {...props} place={place} close={() => ref.current?.close()} />}
    </dialog>
  );
}

function Detail({ place: p, query: q, reviews, views, minutes, liveRoute, fromLabel, shared, signedIn, onLogin, onSave, close }: Props & { place: Place; close: () => void }) {
  const list = reviews
    .filter((r) => r.placeId === p.id)
    .sort(
      (a, b) =>
        Number(ageGroupOf(b.years) === q.age) - Number(ageGroupOf(a.years) === q.age) ||
        Number(b.proofStatus === "ok") - Number(a.proofStatus === "ok") ||
        Number(b.wx === q.wx) - Number(a.wx === q.wx) ||
        b.date.localeCompare(a.date),
    );
  const same = list.filter((r) => ageGroupOf(r.years) === q.age);
  const pct = (n: number) => (same.length ? `${Math.round((n / same.length) * 100)}%` : "–");
  const mine = list.find((r) => r.mine);
  const [info, setInfo] = useState<PlaceInfo | null>(null);
  useEffect(() => {
    if (p.origin) loadInfo(p.id).then(setInfo).catch(() => {});
  }, [p.id, p.origin]);
  const kto = p.origin === "kto";
  const pfc = p.origin === "pfc";

  return (
    <>
      <div className="dh">
        <div className="thumb">
          {p.image ? <Photo src={p.image} kind={p.kind} /> : <Thumb kind={p.kind} />}
        </div>
        <button className="x" onClick={close} aria-label="닫기">×</button>
      </div>
      <div className="db">
        <div>
          <h2 id="dTitle">{p.name}</h2>
          <div className="meta">
            {p.region} · {IO[p.io]}
            {views > 0 && ` · 조회 ${views.toLocaleString()}`}
            {kto ? <span className="src">관광공사</span> : pfc ? <span className="src">키즈카페</span> : !p.checked && <span className="est">추정 정보</span>}
          </div>
          <p className="tip">{p.tip}</p>
          {kto ? (
            <p className="note">
              주소·운영 시간·요금·편의시설은 한국관광공사 공공데이터예요{info?.updated && ` (${info.updated} 수정)`}. 나이·날씨 점수는 장소 종류로 어림하고, 리뷰가 쌓이면 바뀌어요.
            </p>
          ) : pfc ? (
            <p className="note">
              이름·주소는 행정안전부 어린이놀이시설 공공데이터예요 (놀이시설 안전검사를 받은 키즈카페). 운영 시간·요금·주차는 공공데이터에 없어요. 입장료는 공공·민간 여부로 어림한 값이니, 가기 전에 전화나 지도 앱으로 확인해주세요.
            </p>
          ) : (
            !p.checked && <p className="note">아래 정보는 아직 공식 출처로 확인하지 않은 어림값이에요. 가기 전에 시설 홈페이지를 확인해주세요.</p>
          )}
        </div>
        <div className="facts">
          {(Object.keys(FAC) as (keyof typeof FAC)[]).map((k) => (
            <div className="fact" key={k}>
              {FAC[k]}
              <b>{p.fac[k] === null ? "정보 없음" : p.fac[k] ? "가능" : "어려움"}</b>
            </div>
          ))}
          <div className="fact">입장료<b>{feeLabel(p.fee)}</b></div>
          <div className="fact">활동<b>{p.act.map((a) => ACT[a]).join(", ")}</b></div>
          <div className="fact">{DAY[q.day]} 혼잡도<b>{CROWD[p.crowd[q.day === "we" ? 1 : 0]]}</b></div>
          {minutes !== null && (
            <div className="fact">
              {fromLabel}에서 {liveRoute ? "(길찾기)" : "(어림)"}
              <b>{formatMinutes(minutes)}</b>
            </div>
          )}
        </div>
        {info && (info.addr || info.hours || info.closed || info.feeText || info.tel) && (
          <dl className="info">
            {info.addr && (<><dt>주소</dt><dd>{info.addr}</dd></>)}
            {info.hours && (<><dt>운영 시간</dt><dd>{info.hours}</dd></>)}
            {info.closed && (<><dt>쉬는 날</dt><dd>{info.closed}</dd></>)}
            {info.feeText && (<><dt>요금</dt><dd>{info.feeText}</dd></>)}
            {info.parkingText && (<><dt>주차</dt><dd>{info.parkingText}</dd></>)}
            {info.strollerText && (<><dt>유모차</dt><dd>{info.strollerText}</dd></>)}
            {info.nursingText && (<><dt>수유실</dt><dd>{info.nursingText}</dd></>)}
            {info.ageText && (<><dt>체험 나이</dt><dd>{info.ageText}</dd></>)}
            {info.tel && (<><dt>문의</dt><dd>{info.tel}</dd></>)}
          </dl>
        )}
        <div>
          <h3 className="h3">{AGE[q.age]} 아이 부모들의 실제 경험</h3>
          <div className="sum">
            <div>잘 놀았다<b>{pct(same.filter((r) => r.play === "good").length)}</b></div>
            <div>유모차 다닐 만했다<b>{pct(same.filter((r) => r.stroller).length)}</b></div>
            <div>리뷰 수 (인증)<b>{same.length}개 ({same.filter((r) => r.proofStatus === "ok").length})</b></div>
          </div>
        </div>
        <div>
          {list.length ? (
            list.map((r) => (
              <div className="rv" key={r.id ?? r.placeId + r.savedAt}>
                <div className="tags">
                  <ProofBadge status={r.proofStatus} mine={r.mine} />
                  <span>{yearsLabel(r.years)} 아이</span>
                  <span>{DAY[r.day]}</span>
                  <span>{WX[r.wx]}</span>
                  <span>{r.date} 방문</span>
                  <span>대기 {WAIT[r.wait]}</span>
                  {r.stroller && <span>유모차 OK</span>}
                  {r.nursing && <span>수유실 이용</span>}
                  {r.mine && <span className="me">내 리뷰</span>}
                </div>
                <p>
                  <b>{PLAY[r.play]}</b>
                  {r.body && ` · ${r.body}`}
                </p>
                {r.warn && <p className="warn">주의: {r.warn}</p>}
              </div>
            ))
          ) : (
            <p className="note">아직 리뷰가 없어요. 다녀오셨다면 첫 리뷰를 남겨주세요.</p>
          )}
        </div>
        {shared && !signedIn ? (
          <div className="rf">
            <h3 className="h3">다녀오셨나요?</h3>
            <p className="note">리뷰는 로그인한 분만 쓸 수 있어요. 한 사람이 장소마다 리뷰 하나만 남길 수 있어서 믿을 수 있는 리뷰가 쌓여요.</p>
            <button className="submit" type="button" onClick={onLogin}>로그인하고 리뷰 쓰기</button>
          </div>
        ) : (
          <ReviewForm placeId={p.id} defaultWx={q.wx} mine={mine} shared={shared} onSave={onSave} />
        )}
      </div>
    </>
  );
}

function ReviewForm({ placeId, defaultWx, mine, shared, onSave }: { placeId: string; defaultWx: WxKey; mine?: Review; shared: boolean; onSave: Props["onSave"] }) {
  const [date, setDate] = useState(mine?.date ?? "");
  const [wx, setWx] = useState<WxKey>(mine?.wx ?? defaultWx);
  const [years, setYears] = useState(mine ? String(mine.years) : "");
  const [play, setPlay] = useState<Play | "">(mine?.play ?? "");
  const [wait, setWait] = useState<Wait | "">(mine?.wait ?? "");
  const [stroller, setStroller] = useState(mine?.stroller ?? false);
  const [nursing, setNursing] = useState(mine?.nursing ?? false);
  const [body, setBody] = useState(mine?.body ?? "");
  const [warn, setWarn] = useState(mine?.warn ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [sentPhoto, setSentPhoto] = useState(false);
  const today = localToday();

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!date || !years || !play || !wait) return setError("방문한 날, 아이 나이, 놀 수 있었는지, 대기 시간을 골라주세요.");
    if (date > today) return setError("오늘 이후 날짜는 고를 수 없어요.");
    const visited = new Date(`${date}T00:00`);
    if (Date.now() - visited.getTime() > 365 * 864e5) return setError("1년 안에 다녀온 곳만 리뷰할 수 있어요.");
    if (photo && !/^image\/(jpeg|png|webp|heic|heif)$/.test(photo.type)) return setError("사진 파일(JPG, PNG)만 올릴 수 있어요.");
    setError("");
    setState("saving");
    try {
      await onSave(
        { placeId, date, day: [0, 6].includes(visited.getDay()) ? "we" : "wd", wx, years: Number(years), play, wait, stroller, nursing, body: body.trim(), warn: warn.trim() },
        photo,
      );
      setSentPhoto(!!photo);
      setPhoto(null);
      setState("saved");
    } catch (err) {
      setState("idle");
      setError(err instanceof Error && err.message ? `저장하지 못했어요: ${err.message}` : "저장하지 못했어요. 잠시 뒤 다시 시도해주세요.");
    }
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
        <input maxLength={120} value={body} onChange={(e) => setBody(e.target.value)} placeholder="예: 모래놀이장이 넓고 그늘이 많았어요" />
      </label>
      <label className="fld">
        다른 부모가 꼭 알아야 할 점
        <input maxLength={120} value={warn} onChange={(e) => setWarn(e.target.value)} placeholder="예: 키 100cm 미만은 탈 게 거의 없어요" />
      </label>
      <div className="proof">
        <label htmlFor="proofFile">
          방문 인증 사진 (입장권·영수증){mine && <> <ProofBadge status={mine.proofStatus} mine /></>}
        </label>
        {shared ? (
          <>
            <input id="proofFile" type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)} />
            <span className="note">
              사진은 운영자만 확인하고 다른 사람에게는 보이지 않아요. 카드번호와 이름은 가리고 찍어주세요.
              {mine && mine.proofStatus !== "none" && " 새 사진을 올리면 다시 확인해요."}
            </span>
          </>
        ) : (
          <span className="note">로그인 기능이 켜지면 사진을 올릴 수 있어요.</span>
        )}
      </div>
      {error && <p className="err" role="alert">{error}</p>}
      {state === "saved" && !error && <p className="ok" role="status">저장했어요.{sentPhoto ? " 운영자가 사진을 확인하면 인증 표시가 붙어요." : ""}</p>}
      <button className="submit" type="submit" disabled={state === "saving"}>
        {state === "saving" ? "저장하는 중…" : mine ? "리뷰 고치기" : "리뷰 올리기"}
      </button>
      {!shared && <p className="note">지금은 리뷰가 이 브라우저에만 저장돼요.</p>}
    </form>
  );
}
