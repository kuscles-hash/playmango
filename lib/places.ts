import type { Place } from "./types";

/**
 * 첫 버전 예시 장소.
 *
 * 이름과 지역은 실제 장소지만, 점수·입장료·편의시설·혼잡도는 일반적인 정보로 어림한 값이에요.
 * 공식 출처로 확인하면 checked: true 와 source 를 채워주세요. 그 전까지 화면에는 "추정"으로 표시돼요.
 *
 * weather: 화창, 추움, 더움, 비, 눈 (0~3)
 * age:     0~2살, 3~4살, 5~7살 (0~3)
 * crowd:   평일, 주말 (1 한적 ~ 3 붐빔)
 */
export const PLACES: Place[] = [
  { id: "cgp", name: "서울어린이대공원", region: "서울", kind: "park", io: "out", ll: [37.548, 127.074], fee: 0, act: ["run", "see"], weather: [3, 1, 1, 0, 2], age: [2, 3, 3], crowd: [1, 3], fac: { stroller: true, nursing: true, parking: true, food: true }, tip: "넓은 잔디와 동물원, 놀이터가 함께 있어요.", checked: false },
  { id: "nmk", name: "국립중앙박물관 어린이박물관", region: "서울", kind: "museum", io: "in", ll: [37.524, 126.98], fee: 0, act: ["make", "see"], weather: [2, 3, 3, 3, 3], age: [1, 3, 3], crowd: [2, 3], fac: { stroller: true, nursing: true, parking: true, food: true }, tip: "회차별 예약제라 미리 예약이 필요할 수 있어요.", checked: false },
  { id: "ssf", name: "서울숲", region: "서울", kind: "park", io: "out", ll: [37.544, 127.037], fee: 0, act: ["run"], weather: [3, 1, 1, 0, 2], age: [3, 3, 2], crowd: [1, 3], fac: { stroller: true, nursing: false, parking: true, food: true }, tip: "유모차 산책하기 좋은 평평한 길이 많아요.", checked: false },
  { id: "nsc", name: "국립어린이과학관", region: "서울", kind: "museum", io: "in", ll: [37.584, 126.999], fee: 1, act: ["make"], weather: [2, 3, 3, 3, 3], age: [0, 2, 3], crowd: [2, 3], fac: { stroller: true, nursing: true, parking: true, food: false }, tip: "체험 전시가 많아 5살 이상이 더 즐겨요.", checked: false },
  { id: "evl", name: "에버랜드", region: "경기", kind: "theme", io: "mix", ll: [37.294, 127.202], fee: 2, act: ["run", "see"], weather: [3, 1, 1, 0, 1], age: [1, 2, 3], crowd: [2, 3], fac: { stroller: true, nursing: true, parking: true, food: true }, tip: "키 제한 놀이기구가 많아요. 주말엔 대기가 길어요.", checked: false },
  { id: "gcm", name: "경기도어린이박물관", region: "경기", kind: "museum", io: "in", ll: [37.284, 127.106], fee: 1, act: ["make", "run"], weather: [2, 3, 3, 3, 3], age: [2, 3, 3], crowd: [2, 3], fac: { stroller: true, nursing: true, parking: true, food: true }, tip: "영유아 전용 놀이 공간이 따로 있어요.", checked: false },
  { id: "gmc", name: "광명동굴", region: "경기", kind: "cave", io: "in", ll: [37.426, 126.866], fee: 1, act: ["see"], weather: [2, 1, 3, 2, 1], age: [0, 1, 3], crowd: [1, 2], fac: { stroller: false, nursing: false, parking: true, food: true }, tip: "계단과 경사가 있어 유모차는 어려워요. 한여름에도 서늘해요.", checked: false },
  { id: "shf", name: "안성팜랜드", region: "경기", kind: "farm", io: "out", ll: [37.004, 127.2], fee: 2, act: ["make", "run", "see"], weather: [3, 1, 1, 0, 1], age: [2, 3, 3], crowd: [1, 3], fac: { stroller: true, nursing: true, parking: true, food: true }, tip: "동물 먹이 주기 체험을 아이들이 좋아해요.", checked: false },
  { id: "isc", name: "인천어린이과학관", region: "인천", kind: "museum", io: "in", ll: [37.552, 126.738], fee: 1, act: ["make"], weather: [2, 3, 3, 3, 3], age: [1, 3, 3], crowd: [2, 3], fac: { stroller: true, nursing: true, parking: true, food: true }, tip: "비 오는 날 인기가 많아 일찍 가는 게 좋아요.", checked: false },
  { id: "scp", name: "송도센트럴파크", region: "인천", kind: "park", io: "out", ll: [37.392, 126.639], fee: 0, act: ["run"], weather: [3, 1, 1, 0, 1], age: [3, 3, 2], crowd: [1, 2], fac: { stroller: true, nursing: false, parking: true, food: true }, tip: "수상택시와 넓은 산책로가 있어요.", checked: false },
  { id: "ewb", name: "을왕리해수욕장", region: "인천", kind: "beach", io: "out", ll: [37.447, 126.372], fee: 0, act: ["run"], weather: [2, 0, 3, 0, 0], age: [1, 3, 3], crowd: [1, 3], fac: { stroller: false, nursing: false, parking: true, food: true }, tip: "모래놀이 도구를 챙기세요. 유모차는 모래에서 힘들어요.", checked: false },
  { id: "bsm", name: "국립부산과학관", region: "부산", kind: "museum", io: "in", ll: [35.205, 129.212], fee: 1, act: ["make", "see"], weather: [2, 3, 3, 3, 3], age: [1, 2, 3], crowd: [1, 3], fac: { stroller: true, nursing: true, parking: true, food: true }, tip: "새싹 체험관은 어린 아이 위주예요.", checked: false },
  { id: "hud", name: "해운대해수욕장", region: "부산", kind: "beach", io: "out", ll: [35.159, 129.16], fee: 0, act: ["run"], weather: [3, 1, 3, 0, 0], age: [1, 3, 3], crowd: [2, 3], fac: { stroller: false, nursing: false, parking: false, food: true }, tip: "여름 주말엔 매우 붐비고 주차가 어려워요.", checked: false },
  { id: "bsa", name: "부산 아쿠아리움", region: "부산", kind: "water", io: "in", ll: [35.159, 129.161], fee: 2, act: ["see"], weather: [2, 3, 3, 3, 3], age: [3, 3, 3], crowd: [2, 3], fac: { stroller: true, nursing: true, parking: true, food: true }, tip: "어두운 구간이 있어 겁 많은 아이는 안아주세요.", checked: false },
  { id: "jap", name: "아쿠아플라넷 제주", region: "제주", kind: "water", io: "in", ll: [33.433, 126.927], fee: 2, act: ["see"], weather: [2, 3, 3, 3, 3], age: [3, 3, 3], crowd: [2, 3], fac: { stroller: true, nursing: true, parking: true, food: true }, tip: "공연 시간표를 미리 확인하면 좋아요.", checked: false },
  { id: "jec", name: "제주 에코랜드", region: "제주", kind: "park", io: "out", ll: [33.454, 126.666], fee: 2, act: ["see", "run"], weather: [3, 1, 1, 0, 2], age: [2, 3, 3], crowd: [1, 2], fac: { stroller: true, nursing: true, parking: true, food: true }, tip: "기차를 타고 숲을 도는 코스라 걷는 양이 적어요.", checked: false },
];

export const REGIONS = [...new Set(PLACES.map((p) => p.region))];
