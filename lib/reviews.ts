import { supabase } from "./supabase";
import { loadMyReviews, saveMyReviews } from "./storage";
import type { ProofStatus, Review, ReviewInput } from "./types";

/**
 * 리뷰 저장소.
 * Supabase 가 연결돼 있으면 모두가 보는 공유 리뷰, 아니면 이 브라우저에만 저장해요.
 */

interface Row {
  id: string;
  place_id: string;
  user_id: string;
  visit_date: string;
  day: Review["day"];
  wx: Review["wx"];
  years: number;
  play: Review["play"];
  wait: Review["wait"];
  stroller: boolean;
  nursing: boolean;
  body: string;
  warn: string;
  proof_status: ProofStatus;
  updated_at: string;
}

const COLUMNS = "id,place_id,user_id,visit_date,day,wx,years,play,wait,stroller,nursing,body,warn,proof_status,updated_at";

const fromRow = (r: Row, me: string | null): Review => ({
  id: r.id,
  placeId: r.place_id,
  date: r.visit_date,
  day: r.day,
  wx: r.wx,
  years: r.years,
  play: r.play,
  wait: r.wait,
  stroller: r.stroller,
  nursing: r.nursing,
  body: r.body,
  warn: r.warn,
  proofStatus: r.proof_status,
  savedAt: Date.parse(r.updated_at),
  mine: !!me && r.user_id === me,
});

export const isShared = () => supabase() !== null;

export async function listReviews(me: string | null): Promise<Review[]> {
  const sb = supabase();
  if (!sb) return Object.values(loadMyReviews());
  const { data, error } = await sb.from("reviews").select(COLUMNS).order("updated_at", { ascending: false }).limit(2000);
  if (error) throw error;
  return (data as Row[]).map((r) => fromRow(r, me));
}

/** 사진을 긴 변 1600px JPEG 로 줄여요. 용량이 줄고, 사진 속 위치 정보(GPS)도 빠져요. */
export async function shrinkPhoto(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bmp.width * k);
  canvas.height = Math.round(bmp.height * k);
  canvas.getContext("2d")!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  bmp.close();
  return new Promise((ok, fail) => canvas.toBlob((b) => (b ? ok(b) : fail(new Error("사진을 줄이지 못했어요"))), "image/jpeg", 0.85));
}

export async function saveReview(input: ReviewInput, me: string | null, photo?: File | null): Promise<void> {
  const sb = supabase();
  if (!sb) {
    const all = loadMyReviews();
    all[input.placeId] = { ...input, savedAt: Date.now(), proofStatus: "none", mine: true };
    saveMyReviews(all);
    return;
  }
  if (!me) throw new Error("로그인이 필요해요");

  let proof_path: string | undefined;
  if (photo) {
    let blob: Blob;
    try {
      blob = await shrinkPhoto(photo);
    } catch {
      // 브라우저가 줄이지 못하는 형식이면, 올릴 수 있는 형식일 때만 원본을 그대로 올려요
      if (!/^image\/(jpeg|png|webp)$/.test(photo.type)) throw new Error("이 사진 형식은 올릴 수 없어요. JPG나 PNG로 다시 골라주세요");
      blob = photo;
    }
    proof_path = `${me}/${input.placeId}-${Date.now()}.jpg`;
    const { error } = await sb.storage.from("proofs").upload(proof_path, blob, { contentType: blob.type || "image/jpeg", upsert: false });
    if (error) throw error;
  }

  const row = {
    place_id: input.placeId,
    user_id: me,
    visit_date: input.date,
    day: input.day,
    wx: input.wx,
    years: input.years,
    play: input.play,
    wait: input.wait,
    stroller: input.stroller,
    nursing: input.nursing,
    body: input.body,
    warn: input.warn,
    ...(proof_path ? { proof_path } : {}),
  };
  const { error } = await sb.from("reviews").upsert(row, { onConflict: "place_id,user_id" });
  if (error) throw error;
}
