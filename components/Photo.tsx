"use client";

import { useState } from "react";
import { Thumb } from "./Art";
import type { Kind } from "@/lib/types";

/** 관광공사 대표 사진. 불러오지 못하면 그림으로 바꿔요. */
export default function Photo({ src, kind }: { src: string; kind: Kind }) {
  const [failed, setFailed] = useState(false);
  if (failed) return <Thumb kind={kind} />;
  return (
    <>
      {/* 바깥 사진이라 next/image 최적화를 쓰지 않아요 */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img className="photo" src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    </>
  );
}
