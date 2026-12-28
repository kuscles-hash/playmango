import { Thumb } from "./Art";
import { formatMinutes } from "@/lib/geo";
import { AGE, AGE_GROUPS, IO, feeLabel } from "@/lib/labels";
import Photo from "./Photo";
import type { Scored } from "@/lib/score";
import type { AgeGroup } from "@/lib/types";

interface Props {
  item: Scored;
  top: boolean;
  age: AgeGroup;
  reviewCount: number;
  verifiedCount: number;
  views: number;
  onOpen: () => void;
}

export default function PlaceCard({ item, top, age, reviewCount, verifiedCount, views, onOpen }: Props) {
  const { place: p, score, reasons, minutes } = item;
  return (
    <button className="card" onClick={onOpen}>
      <div className="thumb">
        {p.image ? <Photo src={p.image} kind={p.kind} /> : <Thumb kind={p.kind} />}
        <span className={`badge${top ? " top" : ""}`}>{top ? `최고 추천 · ${score}점` : `${score}점`}</span>
        <span className="io">{IO[p.io]}</span>
      </div>
      <div className="body">
        <h3>{p.name}</h3>
        <div className="meta">
          {p.region} · {feeLabel(p.fee)}
          {minutes !== null && (
            <>
              {" · "}
              <b>{formatMinutes(minutes)}</b>
            </>
          )}
          {` · 리뷰 ${reviewCount}개`}
          {verifiedCount > 0 && ` (인증 ${verifiedCount})`}
          {views > 0 && ` · 조회 ${views.toLocaleString()}`}
          {p.origin === "kto" ? <span className="src">관광공사</span> : p.origin === "pfc" ? <span className="src">키즈카페</span> : !p.checked && <span className="est">추정</span>}
        </div>
        <div className="why">
          {reasons.map((r) => (
            <span key={r.text} className={r.warn ? "warn" : undefined}>{r.text}</span>
          ))}
        </div>
        <div className="ages">
          {AGE_GROUPS.map((g) => (
            <div key={g} className={`age${g === age ? " on" : ""}`}>
              {AGE[g]}
              <div className="bar">
                <i style={{ width: `${(p.age[g] / 3) * 100}%` }} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </button>
  );
}
