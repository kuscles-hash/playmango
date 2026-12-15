import type { Kind, WxKey } from "./types";

/*
 * 그림은 고정된 SVG 문자열로 만들어요 (사용자 입력이 들어가지 않아요).
 */

const SKY: Record<WxKey, [string, string]> = {
  sun: ["#4cb8f5", "#bfe8ff"],
  cold: ["#8fb3d1", "#e3eef6"],
  hot: ["#ff9f43", "#ffe08a"],
  rain: ["#5f7486", "#aab8c3"],
  snow: ["#9fb4c8", "#eef3f8"],
};
const GROUND: Record<WxKey, [string, string]> = {
  sun: ["#7fd36b", "#3faa52"],
  cold: ["#a8c79a", "#6f9a6a"],
  hot: ["#9bd35a", "#5aa53a"],
  rain: ["#6fa774", "#3f7a4c"],
  snow: ["#ffffff", "#dbe6ef"],
};

function seeded(seed = 1) {
  let s = seed;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

const cloud = (x: number, y: number, k: number, c: string) =>
  `<g transform="translate(${x} ${y}) scale(${k})" fill="${c}"><ellipse cx="0" cy="0" rx="60" ry="26"/><ellipse cx="-34" cy="8" rx="40" ry="20"/><ellipse cx="38" cy="8" rx="44" ry="20"/><ellipse cx="6" cy="-18" rx="34" ry="24"/></g>`;

/** 상단 놀이터 장면. 날씨에 따라 하늘, 땅, 구름, 비, 눈, 옷 색이 바뀌어요. */
export function sceneSvg(wx: WxKey): string {
  const rnd = seeded();
  const sky = SKY[wx];
  const ground = GROUND[wx];
  let fx = "";
  if (wx === "sun" || wx === "hot") {
    const r = wx === "hot" ? 70 : 56;
    fx += `<circle cx="960" cy="110" r="${r}" fill="${wx === "hot" ? "#ffdb4d" : "#ffe66d"}"/><circle cx="960" cy="110" r="${r * 1.55}" fill="#fff" opacity=".18"/>`;
  }
  if (wx === "cold") fx += `<circle cx="960" cy="110" r="44" fill="#fff6d6" opacity=".8"/>`;
  const wet = wx === "rain" || wx === "snow";
  const cc = wx === "rain" ? "#7d8d99" : "#ffffff";
  fx += cloud(780, 90, wet ? 1.5 : 1, cc) + cloud(1080, 60, 0.8, cc);
  if (wet) fx += cloud(560, 70, 1.2, cc) + cloud(1130, 120, 1.1, cc);
  if (wx === "rain") {
    let d = "";
    for (let i = 0; i < 70; i++) {
      const x = rnd() * 1200;
      const y = rnd() * 360;
      d += `<line x1="${x.toFixed(1)}" y1="${y.toFixed(1)}" x2="${(x - 6).toFixed(1)}" y2="${(y + 18).toFixed(1)}"/>`;
    }
    fx += `<g class="drop" stroke="#dfe9f1" stroke-width="2" stroke-linecap="round" opacity=".7">${d}</g>`;
  }
  if (wx === "snow") {
    let d = "";
    for (let i = 0; i < 80; i++) d += `<circle cx="${(rnd() * 1200).toFixed(1)}" cy="${(rnd() * 380).toFixed(1)}" r="${(2 + rnd() * 3).toFixed(1)}"/>`;
    fx += `<g class="drop slow" fill="#fff" opacity=".9">${d}</g>`;
  }
  let trees = "";
  for (let i = 0; i < 7; i++) {
    const x = 40 + i * 190 + rnd() * 60;
    const h = 70 + rnd() * 50;
    const c = wx === "snow" ? "#e9f0f5" : wx === "cold" ? "#7f9f86" : "#2f9a55";
    trees += `<g transform="translate(${x.toFixed(1)} ${(300 - h * 0.2).toFixed(1)})"><rect x="-5" y="-10" width="10" height="40" fill="#7a5233"/><ellipse cx="0" cy="${(-h * 0.5).toFixed(1)}" rx="${(h * 0.42).toFixed(1)}" ry="${(h * 0.55).toFixed(1)}" fill="${c}"/><ellipse cx="${(h * 0.12).toFixed(1)}" cy="${(-h * 0.5).toFixed(1)}" rx="${(h * 0.25).toFixed(1)}" ry="${(h * 0.48).toFixed(1)}" fill="#000" opacity=".08"/></g>`;
  }
  const coat = wx === "cold" || wx === "snow" ? "#ff6b4a" : "#ffc933";
  const umbrella =
    wx === "rain"
      ? `<path d="M760 262 a46 30 0 0 1 92 0 Z" fill="#ff6b4a"/><line x1="806" y1="262" x2="806" y2="300" stroke="#333" stroke-width="3"/>`
      : "";
  return `<defs><linearGradient id="sk" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient><linearGradient id="gr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${ground[0]}"/><stop offset="1" stop-color="${ground[1]}"/></linearGradient></defs>
<rect width="1200" height="440" fill="url(#sk)"/>${fx}
<path d="M0 290 Q200 220 420 270 T820 250 T1200 260 V440 H0Z" fill="${ground[1]}" opacity=".55"/>
${trees}
<path d="M0 320 Q300 280 600 310 T1200 300 V440 H0Z" fill="url(#gr)"/>
<g transform="translate(600 300)"><rect x="0" y="-80" width="70" height="80" fill="#ff6b4a"/><rect x="6" y="-74" width="58" height="10" fill="#fff" opacity=".35"/><path d="M0 -110 L35 -140 L70 -110Z" fill="#ffc933"/><rect x="0" y="-112" width="70" height="32" fill="#ffd95e"/><path d="M70 -60 Q150 -40 180 20 L160 20 Q130 -20 70 -36Z" fill="#12a150"/><rect x="-6" y="-112" width="8" height="112" fill="#555"/><rect x="68" y="-112" width="8" height="112" fill="#555"/></g>
<g transform="translate(300 300)" stroke="#555" stroke-width="7" fill="none"><path d="M0 0 L40 -120 L80 0 M160 0 L120 -120 L80 0"/><line x1="40" y1="-120" x2="120" y2="-120"/><g stroke-width="2"><line x1="70" y1="-120" x2="70" y2="-44"/><line x1="96" y1="-120" x2="96" y2="-44"/></g><rect x="64" y="-46" width="38" height="8" fill="#ff6b4a" stroke="none"/></g>
<g transform="translate(820 300)"><circle cx="0" cy="-118" r="16" fill="#f5c9a0"/><rect x="-16" y="-100" width="32" height="56" rx="12" fill="#2f6fd6"/><rect x="-14" y="-46" width="10" height="46" fill="#333"/><rect x="4" y="-46" width="10" height="46" fill="#333"/><line x1="14" y1="-90" x2="44" y2="-62" stroke="#f5c9a0" stroke-width="8" stroke-linecap="round"/>
<g transform="translate(52 0)"><circle cx="0" cy="-70" r="12" fill="#f5c9a0"/><rect x="-11" y="-58" width="22" height="34" rx="9" fill="${coat}"/><rect x="-9" y="-26" width="7" height="26" fill="#333"/><rect x="2" y="-26" width="7" height="26" fill="#333"/></g></g>
${umbrella}
<ellipse cx="860" cy="302" rx="70" ry="6" fill="#000" opacity=".12"/>`;
}

const KIND_COLORS: Record<Kind, [string, string]> = {
  park: ["#5cc27a", "#2f8f4e"],
  museum: ["#7aa7ff", "#3a5fd0"],
  water: ["#4fc3e8", "#1677b8"],
  theme: ["#ff9e6b", "#e0553a"],
  beach: ["#ffd77a", "#2aa3d6"],
  cave: ["#9b8bd6", "#4b3d8f"],
  farm: ["#b5d96b", "#6e9c2c"],
  kids: ["#ff8fb1", "#d9487a"],
};

/** 장소 종류별 카드 그림 */
export function thumbSvg(kind: Kind): string {
  const [a, b] = KIND_COLORS[kind];
  const icon: Record<Kind, string> = {
    park: `<circle cx="90" cy="70" r="26" fill="#fff" opacity=".9"/><rect x="86" y="88" width="8" height="30" fill="#fff" opacity=".9"/><circle cx="150" cy="80" r="18" fill="#fff" opacity=".6"/>`,
    museum: `<path d="M60 70 L120 40 L180 70Z" fill="#fff"/><g fill="#fff" opacity=".85"><rect x="70" y="74" width="12" height="40"/><rect x="100" y="74" width="12" height="40"/><rect x="128" y="74" width="12" height="40"/><rect x="156" y="74" width="12" height="40"/></g><rect x="60" y="114" width="120" height="8" fill="#fff"/>`,
    water: `<path d="M70 85 Q100 55 140 80 L165 65 L160 95 L140 85 Q100 110 70 85Z" fill="#fff"/><circle cx="88" cy="80" r="4" fill="${b}"/><circle cx="60" cy="60" r="6" fill="#fff" opacity=".5"/><circle cx="50" cy="44" r="4" fill="#fff" opacity=".5"/>`,
    theme: `<circle cx="120" cy="82" r="44" fill="none" stroke="#fff" stroke-width="6"/><g stroke="#fff" stroke-width="3"><line x1="120" y1="38" x2="120" y2="126"/><line x1="76" y1="82" x2="164" y2="82"/><line x1="89" y1="51" x2="151" y2="113"/><line x1="151" y1="51" x2="89" y2="113"/></g><path d="M100 140 L120 82 L140 140" stroke="#fff" stroke-width="6" fill="none"/>`,
    beach: `<rect x="0" y="95" width="240" height="55" fill="#f6dca0"/><path d="M0 95 Q60 85 120 95 T240 95 V80 H0Z" fill="${b}"/><path d="M150 100 a30 24 0 0 1 60 0Z" fill="#ff6b4a"/><line x1="180" y1="100" x2="180" y2="130" stroke="#fff" stroke-width="3"/><circle cx="60" cy="40" r="18" fill="#fff6c2"/>`,
    cave: `<path d="M40 140 Q50 40 120 36 Q190 40 200 140Z" fill="#2a2150"/><circle cx="120" cy="96" r="18" fill="#ffd95e" opacity=".9"/>`,
    kids: `<path d="M62 126 V70 L98 50 V126" fill="#fff" opacity=".9"/><path d="M98 64 Q150 70 168 126" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"/><g opacity=".9"><circle cx="150" cy="56" r="10" fill="#ffe066"/><circle cx="176" cy="74" r="8" fill="#7fd3ff"/><circle cx="190" cy="104" r="9" fill="#9be38a"/></g><g fill="${b}"><rect x="70" y="80" width="20" height="5"/><rect x="70" y="96" width="20" height="5"/><rect x="70" y="112" width="20" height="5"/></g>`,
    farm: `<rect x="80" y="70" width="70" height="50" fill="#e0553a"/><path d="M72 72 L115 40 L158 72Z" fill="#fff"/><rect x="105" y="92" width="20" height="28" fill="#fff"/><circle cx="185" cy="110" r="12" fill="#fff"/>`,
  };
  return `<rect width="240" height="150" fill="${a}"/><circle cx="210" cy="20" r="70" fill="${b}" opacity=".35"/><path d="M0 130 Q120 110 240 128 V150 H0Z" fill="${b}" opacity=".5"/>${icon[kind]}`;
}

/** 오른쪽 위 날씨 아이콘 (18x18) */
export const WX_ICON: Record<WxKey, string> = {
  sun: '<circle cx="9" cy="9" r="4" fill="#ffc933"/><g stroke="#ffc933" stroke-width="1.6"><line x1="9" y1="1" x2="9" y2="3"/><line x1="9" y1="15" x2="9" y2="17"/><line x1="1" y1="9" x2="3" y2="9"/><line x1="15" y1="9" x2="17" y2="9"/></g>',
  cold: '<g stroke="#4f8fd6" stroke-width="1.8" stroke-linecap="round"><line x1="9" y1="2" x2="9" y2="16"/><line x1="3" y1="5.5" x2="15" y2="12.5"/><line x1="3" y1="12.5" x2="15" y2="5.5"/></g>',
  hot: '<circle cx="9" cy="9" r="5.5" fill="#ff6b4a"/><circle cx="9" cy="9" r="8" fill="#ff6b4a" opacity=".25"/>',
  rain: '<ellipse cx="9" cy="7" rx="6.5" ry="4" fill="#8a9aa8"/><g stroke="#4f8fd6" stroke-width="1.6" stroke-linecap="round"><line x1="6" y1="12" x2="5" y2="15"/><line x1="10" y1="12" x2="9" y2="15"/><line x1="14" y1="12" x2="13" y2="15"/></g>',
  snow: '<ellipse cx="9" cy="7" rx="6.5" ry="4" fill="#b9c6d2"/><g fill="#4f8fd6"><circle cx="6" cy="14" r="1.4"/><circle cx="10" cy="15" r="1.4"/><circle cx="13" cy="13" r="1.4"/></g>',
};
