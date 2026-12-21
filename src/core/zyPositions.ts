// 子言+MMW 打法的站位（bilibili BV1KMPVeSEbr 與 cycleapple 小抄「子言+MMW」資料，經 claude.ai 單檔版整理）。
// 座標是示意圖目測，屬估計。場地與機制尺寸和イディル改共用（core/p2.ts、tuning.ts）。
import type { Alliance, Role, Vec } from './constants';
import { ROLES } from './constants';
import { cellAt, center, rel, type Cell, type Side } from './p2';
import { ZY } from './tuning';

const key = (al: Alliance, role: Role): string => `${al}-${role}`;

/** 核爆：沒被點的人到王腳下的人群（依隊伍、職能稍微散開） */
export function zyCrowd(al: Alliance, role: Role): Vec {
  const i = ROLES.indexOf(role);
  return { x: ZY.crowd.x + { A: -2.4, B: 0, C: 2.4 }[al] + ((i % 4) - 1.5) * 0.8, y: ZY.crowd.y + (i >= 4 ? 1.3 : 0) };
}

/**
 * 恐懼之雲：內場要換格的人（其他人留在待機格）。
 * 甜甜圈（環形）：站在凸出格的 A/C H1、B D3/D4 退到十字路口格（角落格）。
 * 十字：B H1/H2/D1/D2 去橫向凸出格、四角坦克進十字路口格；A/C H1、B D3/D4 留在縱向凸出格。
 */
export const ZY_FEAR_IN: Record<'ring' | 'cross', Record<string, [number, number]>> = {
  ring: { 'A-H1': [1, 1], 'C-H1': [6, 1], 'B-D3': [1, 6], 'B-D4': [6, 6] },
  cross: { 'B-D1': [0, 1], 'A-ST': [1, 1], 'B-D2': [7, 1], 'C-ST': [6, 1], 'B-H1': [0, 6], 'B-MT': [1, 6], 'B-H2': [7, 6], 'B-ST': [6, 6] },
};
export const zyFearCell = (kind: 'ring' | 'cross', al: Alliance, role: Role): Cell | undefined => {
  const c = ZY_FEAR_IN[kind][key(al, role)];
  return c ? cellAt(c[0], c[1]) : undefined;
};

/** 恐懼之雲十字：外場沿環狀地板躲到斜角，MT/D1/D3 往北、H2/D2/D4 往南 */
export function zyFearCrossSpot(side: Side, role: Role): Vec {
  const north = ['MT', 'D1', 'D3'].includes(role);
  const n = (north ? ['MT', 'D1', 'D3'] : ['H2', 'D2', 'D4']).indexOf(role);
  const a = (ZY.fearCrossDeg[Math.max(0, n)] * Math.PI) / 180, R = 25;
  return { x: side * R * Math.cos(a), y: (north ? -1 : 1) * R * Math.sin(a) };
}

/** 凝縮式：四角坦克進十字路口格，同角另外 2 人留在待機格（站在斜對角線上，會進坦克的光束） */
export const ZY_CHARGE_TANK: Record<string, [number, number]> = { 'A-ST': [1, 1], 'C-ST': [6, 1], 'B-MT': [1, 6], 'B-ST': [6, 6] };
/** 凝縮式：外場沿東西直線排在 MT 後面 */
export const zyChargeOut = (side: Side, role: Role): Vec => { const [f, r] = ZY.chargeOut[role] ?? [0, 0]; return rel(side, f, r); };

/**
 * 荊棘叢生：內場兩組「補師＋坦克」連線，補師不動、坦克沿橫條跑開（兩種組合隨機一種）。
 * [補師, 坦克, 坦克要跑到的格子]
 */
export const ZY_THORN_PAIRS: [string, string, [number, number]][][] = [
  [['C-H1', 'C-ST', [3, 1]], ['B-H1', 'B-MT', [4, 6]]],
  [['A-H1', 'A-ST', [4, 1]], ['B-H2', 'B-ST', [3, 6]]],
];

// ---------- 混沌迫近（換位）：子言+MMW 固定換北側兩角 ----------

/** 換位後外場的身分：原內 T／H／D（從格子出來的人）與原外 D2～D4 */
export type ZyOutLabel = 'iT' | 'iH' | 'iD' | 'D2' | 'D3' | 'D4';
export const ZY_OUT_LABEL_TEXT: Record<ZyOutLabel, string> = { iT: '原內 T', iH: '原內 H', iD: '原內 D', D2: '原外 D2', D3: '原外 D3', D4: '原外 D4' };

/**
 * 換位的座位配對（座位對座位）：A 隊 MT／H2／D1 和西北角（A ST／H1、B D1）互換，C 隊 MT／H2／D1 和東北角（C ST／H1、B D2）互換；
 * 南側兩角與外場 D2～D4 不動。換位後外場的人坐「原外的座位」：原內 T＝MT、原內 H＝H2、原內 D＝D1。
 */
export const ZY_SWAP_PAIRS: [string, string][] = [
  ['A-MT', 'A-ST'], ['A-H2', 'A-H1'], ['A-D1', 'B-D1'],
  ['C-MT', 'C-ST'], ['C-H2', 'C-H1'], ['C-D1', 'B-D2'],
];
/** 換位後外場：座位職能 → 身分 */
export const zyOutLabel = (seatRole: Role): ZyOutLabel => (({ MT: 'iT', H2: 'iH', D1: 'iD', D2: 'D2', D3: 'D3', D4: 'D4' } as Record<string, ZyOutLabel>)[seatRole] ?? 'D2');

/** 井字外圈（順時針，從西北角落格開始） */
export const ZY_LOOP: [number, number][] = (() => {
  const a: [number, number][] = [];
  for (let i = 1; i <= 6; i++) a.push([i, 1]);
  for (let j = 2; j <= 6; j++) a.push([6, j]);
  for (let i = 5; i >= 1; i--) a.push([i, 6]);
  for (let j = 5; j >= 2; j--) a.push([1, j]);
  return a;
})();
const CORNER_IDX = [0, 5, 15, 10];
/** 換位後內場站位（潛地式的預站位）：T 站角落格逆時針側的路口格、H 站縱向凸出格、D 站橫向凸出格 */
const ARM: Record<number, { H: [number, number]; D: [number, number] }> = {
  0: { H: [1, 0], D: [0, 1] }, 1: { H: [6, 0], D: [7, 1] }, 2: { H: [1, 7], D: [0, 6] }, 3: { H: [6, 7], D: [7, 6] },
};
export function zySwapInHome(corner: number, type: 'T' | 'H' | 'D'): Vec {
  const c: [number, number] = type === 'T' ? ZY_LOOP[(CORNER_IDX[corner] + 19) % 20] : ARM[corner][type];
  return center(cellAt(c[0], c[1])!);
}

// ---------- 換位後的三重暗之戰技（外場 6 人） ----------

/** 雙手球分攤：原外 D3＋原內 T（場外側）、原外 D2＋原內 H（左）、原內 D＋原外 D4（右），原內組站圈內 */
const ART_B: Record<ZyOutLabel, [number, number]> = { iT: [2.4, 0], D3: [4.3, 0], iH: [0, -2.4], D2: [0, -4.3], iD: [0, 2.4], D4: [0, 4.3] };
/** 黑霧：往場外半邊扇形散開（相對角度，0＝場外） */
const ART_C: Record<ZyOutLabel, number> = { D2: -78, iH: -50, iT: -18, D3: 18, iD: 50, D4: 78 };
/** 單手球：全員到沒球那半邊 */
const ART_HALF: Record<ZyOutLabel, [number, number]> = { iT: [2.6, 2.4], iH: [0, 2.4], iD: [-2.6, 2.4], D3: [2.6, 4.2], D2: [0, 4.2], D4: [-2.6, 4.2] };

export function zyArtSpot(side: Side, lab: ZyOutLabel, kind: 'L' | 'R' | 'B' | 'C'): Vec {
  if (kind === 'B') return rel(side, ...ART_B[lab]);
  if (kind === 'C') { const a = (ART_C[lab] * Math.PI) / 180; return rel(side, 4.3 * Math.cos(a), 4.3 * Math.sin(a)); }
  const [f, r] = ART_HALF[lab];
  return rel(side, f, kind === 'L' ? r : -r);
}
