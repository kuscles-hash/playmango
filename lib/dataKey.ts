/**
 * 공공데이터포털 키.
 * Vercel 에 붙여넣을 때 앞뒤 공백·줄바꿈·따옴표가 같이 들어가면 "등록되지 않은 서비스키" 오류가 나요.
 * 그래서 그런 글자를 지우고 써요.
 */
export function dataKey(...names: string[]): string {
  for (const n of names) {
    const v = (process.env[n] ?? "").replace(/[\s"'`]/g, "");
    if (v) return v;
  }
  return "";
}

/** 키 값은 드러내지 않고 모양만 알려줘요 (문제 찾기용) */
export function keyShape(key: string, names: string[]): string {
  const raw = names.map((n) => process.env[n] ?? "").find(Boolean) ?? "";
  const kind = /^[0-9a-f]{64}$/i.test(key) ? "64자리 영문·숫자" : /%[0-9A-F]{2}/.test(key) ? "인코딩된 키(%가 들어 있음)" : `${key.length}글자`;
  return `${kind}${raw.length !== key.length ? `, 앞뒤 공백 등 ${raw.length - key.length}글자 지움` : ""}`;
}
