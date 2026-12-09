import { createClient, type SupabaseClient } from "@supabase/supabase-js";

/**
 * Supabase 연결. 두 값이 모두 있을 때만 켜져요.
 * NEXT_PUBLIC_ 으로 시작하는 값은 브라우저에 보여도 괜찮은 공개 키예요.
 * 데이터 보호는 supabase/schema.sql 의 접근 규칙(RLS)이 맡아요.
 */
const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null = null;

export function supabase(): SupabaseClient | null {
  if (!url || !anonKey) return null;
  if (!client) client = createClient(url, anonKey, { auth: { persistSession: true, detectSessionInUrl: true, flowType: "pkce" } });
  return client;
}

export type LoginProvider = "kakao" | "google";

/** 로그인 버튼에 보여줄 방법. 기본은 카카오와 구글 */
export const LOGIN_PROVIDERS: LoginProvider[] = (process.env.NEXT_PUBLIC_LOGIN_PROVIDERS ?? "kakao,google")
  .split(",")
  .map((s) => s.trim())
  .filter((s): s is LoginProvider => s === "kakao" || s === "google");

export const PROVIDER_LABEL: Record<LoginProvider, string> = { kakao: "카카오로 로그인", google: "구글로 로그인" };
