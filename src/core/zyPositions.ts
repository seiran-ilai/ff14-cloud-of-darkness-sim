// 子言+MMW 打法的站位（bilibili BV1KMPVeSEbr 與 cycleapple 小抄「子言+MMW」資料，經 claude.ai 單檔版整理）。
// 座標是示意圖目測，屬估計。場地與機制尺寸和イディル改共用（core/p2.ts、tuning.ts）。
import type { Alliance, Role, Vec } from './constants';
import { ROLES, roleType } from './constants';
import { cellAt, center, rel, zoneOf, type Cell, type Seated, type Side } from './p2';
import { ZY, P2 } from './tuning';

const key = (al: Alliance, role: Role): string => `${al}-${role}`;

/** 火光：沒被點的人到王腳下的人群（依隊伍、職能稍微散開） */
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

/**
 * 恐懼之雲環形（甜甜圈）：外場站平臺靠內場那一側（環形內緣 17 m＋判定圈以內；平臺內緣 |x| 12.6 m），
 * 由北到南 MT、D1、D3、D2、H2、D4（子言單檔版的相對順序），間距照平臺南北寬度平均排開。
 */
const ZY_RING_ORDER: Role[] = ['MT', 'D1', 'D3', 'D2', 'H2', 'D4'];
export function zyFearRingSpot(side: Side, role: Role): Vec {
  const k = Math.max(0, ZY_RING_ORDER.indexOf(role));
  return { x: side * ZY.fearRingX, y: -ZY.fearRingY + (k * 2 * ZY.fearRingY) / (ZY_RING_ORDER.length - 1) };
}

/** 凝聚式：外場沿東西直線排在 MT 後面 */
export const zyChargeOut = (side: Side, role: Role): Vec => { const [f, r] = ZY.chargeOut[role] ?? [0, 0]; return rel(side, f, r); };

/**
 * 荊棘叢生：內場兩組「補師＋坦克」連線，補師不動、坦克沿橫條跑開（兩種組合隨機一種）。
 * [補師, 坦克, 坦克要跑到的格子]
 */
export const ZY_THORN_PAIRS: [string, string, [number, number]][][] = [
  [['C-H1', 'C-ST', [3, 1]], ['B-H1', 'B-MT', [4, 6]]],
  [['A-H1', 'A-ST', [4, 1]], ['B-H2', 'B-ST', [3, 6]]],
];

// ---------- 混沌迫近（換位）：子言+MMW，每個人都換到對面一側 ----------
/** 換位後外場的身分：原內 T／H／D（從格子出來的人）與原外 D2～D4 */
export type ZyOutLabel = 'iT' | 'iH' | 'iD' | 'D2' | 'D3' | 'D4';
export const ZY_OUT_LABEL_TEXT: Record<ZyOutLabel, string> = { iT: '原內 T', iH: '原內 H', iD: '原內 D', D2: '原外 D2', D3: '原外 D3', D4: '原外 D4' };

/** 內場四角（西北、東北、西南、東南）的座位：T＝坦克、V＝縱向凸出格、M＝十字路口直向往中間那格 */
export const ZY_CORNER_SEATS: { T: string; V: string; M: string }[] = [
  { T: 'A-ST', V: 'A-H1', M: 'B-D1' }, { T: 'C-ST', V: 'C-H1', M: 'B-D2' },
  { T: 'B-MT', V: 'B-D3', M: 'B-H1' }, { T: 'B-ST', V: 'B-D4', M: 'B-H2' },
];
/** 換位時外場 MT／H2／D1 換進對面一側的北角或南角 */
export type ZyEnd = 'north' | 'south';
const seatType = (k: string): 'T' | 'H' | 'D' => (/-(MT|ST)$/.test(k) ? 'T' : /-H/.test(k) ? 'H' : 'D');
/**
 * 換位的座位配對（座位對座位）。依 cycleapple 資料每個座位的三種落點（swapNote／anotherSwapNote／thirdSwapNote）反推，
 * 每個人都換到對面一側：
 * - 西平臺（A）MT／H2／D1 和東側一角互換（aEnd：東北或東南），東平臺（C）的和西側一角互換（cEnd：西北或西南），兩側各自決定；
 * - 被換出來的角落 3 人到對面平臺，照本人職能補 MT／H2／D1 的位置（zyOutRole）；
 * - 外場 D2～D4 和對面平臺的 D2～D4 互換（不進內場）；
 * - 剩下的兩角（一定一西一東）彼此互換，同一排或對角都有可能；同職能類型對換。
 * 進角落的人（小抄 postswap-tiles-northwest-wc／aoe-spread）：MT→坦克座位、H2→十字路口直向往中間那格、D1→縱向凸出格，
 * 所以不是同職能互換。換到外場的人站位照本人職能（zyOutRole），不照座位。
 */
export function zySwapPairs(aEnd: ZyEnd, cEnd: ZyEnd): [string, string][] {
  const ek = aEnd === 'north' ? 1 : 3, wk = cEnd === 'north' ? 0 : 2;
  const into = (al: Alliance, k: number): [string, string][] => {
    const c = ZY_CORNER_SEATS[k];
    return [[key(al, 'MT'), c.T], [key(al, 'H2'), c.M], [key(al, 'D1'), c.V]];
  };
  const pairs: [string, string][] = (['D2', 'D3', 'D4'] as Role[]).map((r): [string, string] => [key('A', r), key('C', r)]);
  pairs.push(...into('A', ek), ...into('C', wk));
  const w = ZY_CORNER_SEATS[2 - wk], e = ZY_CORNER_SEATS[4 - ek];
  const es = [e.T, e.V, e.M];
  [w.T, w.V, w.M].forEach((k) => pairs.push([k, es.find((o) => seatType(o) === seatType(k))!]));
  return pairs;
}


/**
 * 外場站位用的職能：換位後從格子出來、坐在 MT／H2／D1 座位的人，照本人職能補進 MT（坦克）／H2（補師）／D1（DPS）的位置；
 * 其他人（含換位前）照座位。
 */
export function zyOutRole(e: Seated): Role {
  const s = e.seat ?? e;
  if (e.seat && zoneOf(e.al, e.role) === 'in' && (s.role === 'MT' || s.role === 'H2' || s.role === 'D1')) {
    return ({ tank: 'MT', heal: 'H2', dps: 'D1' } as const)[roleType(e.role)];
  }
  return s.role;
}
/**
 * 混沌迫近詠唱時內場的換線站位（cycleapple 小抄 tiles-*-swap）：站在縱向凸出格的人（A/C H1、B D3/D4）進十字路口格，
 * 坦克（十字路口旁橫向往中間 1 格）和 B 隊 H/D（直向往中間 1 格）留在待機格。四個角落都站。
 */
export const ZY_SWAP_IN: Record<string, [number, number]> = { 'A-H1': [1, 1], 'C-H1': [6, 1], 'B-D3': [1, 6], 'B-D4': [6, 6] };
export const zySwapInPre = (al: Alliance, role: Role): Cell | undefined => { const c = ZY_SWAP_IN[key(al, role)]; return c ? cellAt(c[0], c[1]) : undefined; };
/** 混沌迫近詠唱時外場的誘導站位：平臺外側 MT／H2／D1、內側 D2／D3／D4；南北是絕對方位（兩個平臺都是 D1／D2 在北），估計 */
export const zySwapOutPre = (side: Side, role: Role): Vec => { const [f, y] = ZY.swapOut[role] ?? [0, 0]; return { x: rel(side, f, 0).x, y }; };

/** 換位後外場：站位職能（zyOutRole）→ 身分 */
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
/** 換位後內場站位（潛地式的預站位）：T 站角落格逆時針側的直條格、H 站橫向凸出格、D 站縱向凸出格 */
const ARM: Record<number, { H: [number, number]; D: [number, number] }> = {
  0: { H: [0, 1], D: [1, 0] }, 1: { H: [7, 1], D: [6, 0] }, 2: { H: [0, 6], D: [1, 7] }, 3: { H: [7, 6], D: [6, 7] },
};
export function zySwapInCell(corner: number, type: 'T' | 'H' | 'D'): Cell {
  const c: [number, number] = type === 'T' ? ZY_LOOP[(CORNER_IDX[corner] + 19) % 20] : ARM[corner][type];
  return cellAt(c[0], c[1])!;
}
export const zySwapInHome = (corner: number, type: 'T' | 'H' | 'D'): Vec => center(zySwapInCell(corner, type));
/** 角落格逆時針側那格（坦克的預站位、潛地式被點的人跑完一圈停的格子） */
export const zyBehindCell = (corner: number): Cell => zySwapInCell(corner, 'T');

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

// ---------- 種子彈 ----------

/** 詠唱時的預站位：B 隊 D1／D2／H1／H2 讓到橫向凸出格（直條空出來） */
export const ZY_SEED_PRE: Record<string, [number, number]> = { 'B-D1': [0, 1], 'B-D2': [7, 1], 'B-H1': [0, 6], 'B-H2': [7, 6] };
/** 內場放置格（西北 0、東北 1、西南 2、東南 3）：面向平臺的直條中段 */
export const ZY_SEED_CELL: [number, number][] = [[1, 3], [6, 3], [1, 4], [6, 4]];

// ---------- 跳躍波動砲 ----------

/** 外場南北分組：MT／D1／D3 往北、H2／D2／D4 往南（組內順序決定前後） */
export const ZY_NORTH = ['MT', 'D1', 'D3'] as const;
export const ZY_SOUTH = ['H2', 'D2', 'D4'] as const;
/**
 * 跳躍波動砲站位（小王在平臺外側 f = P3.jump.f、面向內場）。單檔版：兩側區＝小王往內 2.3±0.8 m、南北 3.9 m；
 * 正面區＝小王往內 4（北組）／5（南組）m、南北 0.8 m 一格。專案的扇形是 ±45°（單檔版正面 ±40°），
 * 兩側區的南北距離放寬到 4.4 m（平臺邊緣 5 m 內），才離正面扇形邊界 0.4 m 以上。
 */
export function zyJumpSpot(side: Side, role: Role, zone: 'front' | 'side', sbF: number): Vec {
  const north = (ZY_NORTH as readonly string[]).includes(role);
  const n = Math.max(0, ((north ? ZY_NORTH : ZY_SOUTH) as readonly string[]).indexOf(role));
  const ns = north ? -1 : 1;
  if (zone === 'side') return { x: side * (P2.sbX + sbF - (1.5 + n * 0.8)), y: ns * 4.4 };
  return { x: side * (P2.sbX + sbF - (north ? 4 : 5)), y: (n - 1) * 0.8 };
}

// ---------- 分散式波動砲 ----------

/**
 * 分散式外場（相對 f, r）。單檔版是平臺上 2×3 排開：MT／H2 內側、D1／D2 外側、D3／D4 中間，間距約 4 m。
 * 專案的外場圓形半徑 5 m（加判定圈要相距 5.5 m 以上），平臺（南北 ±5 m）放不下中間那排，
 * 所以 D3／D4 照同樣的相對位置（平臺中線南北）往外推到環狀地板上（r ±9.5）。
 */
export const ZY_SPREAD_OUT: Record<string, [number, number]> = { MT: [-4, 4], H2: [-4, -4], D1: [4, 4], D2: [4, -4], D3: [0, 9.5], D4: [0, -9.5] };
export const zySpreadOut = (side: Side, role: Role): Vec => rel(side, ...(ZY_SPREAD_OUT[role] ?? [0, 0]));

// ---------- 迴旋式波動砲 ----------

/**
 * 迴旋式（順時針）：[座位, 光束前的格子 [i, j, 格內東西偏移], 第一擊後往前補的格子, 移動順序]。
 * 順序：0＝坦克先到橫向凸出格、1／2／3＝危險區 T → H → D 沿橫條排隊、-1＝安全區站在直條上那格的人（補師或 DPS）第一擊後領跑、-2＝不動。
 * 順時針時西北、東南角是危險區；逆時針左右鏡像（i → 7 − i）並換成對稱的座位（ZY_MIRROR）。
 */
export type ZyPivotRow = [string, [number, number, number?], [number, number, number?], number];
export const ZY_PIVOT_CW: ZyPivotRow[] = [
  ['C-ST', [7, 1], [7, 1], 0], ['A-ST', [6, 1], [6, 2], 1], ['A-H1', [5, 1, 1.2], [6, 1], 2], ['B-D1', [4, 1], [5, 1, 1.2], 3], ['B-D2', [6, 2], [6, 3], -1], ['C-H1', [6, 0], [6, 0], -2],
  ['B-MT', [0, 6], [0, 6], 0], ['B-ST', [1, 6], [1, 5], 1], ['B-H2', [2, 6, -1.2], [1, 6], 2], ['B-D4', [3, 6], [2, 6, -1.2], 3], ['B-H1', [1, 5], [1, 4], -1], ['B-D3', [1, 7], [1, 7], -2],
];
/** 左右對稱的座位 */
export const ZY_MIRROR: Record<string, string> = {
  'A-ST': 'C-ST', 'C-ST': 'A-ST', 'A-H1': 'C-H1', 'C-H1': 'A-H1', 'B-D1': 'B-D2', 'B-D2': 'B-D1',
  'B-MT': 'B-ST', 'B-ST': 'B-MT', 'B-H1': 'B-H2', 'B-H2': 'B-H1', 'B-D3': 'B-D4', 'B-D4': 'B-D3',
};
export function zyPivotPlan(dir: 1 | -1): ZyPivotRow[] {
  if (dir > 0) return ZY_PIVOT_CW;
  const m = (c: [number, number, number?]): [number, number, number?] => [7 - c[0], c[1], -(c[2] ?? 0)];
  return ZY_PIVOT_CW.map(([k, a, b, o]) => [ZY_MIRROR[k], m(a), m(b), o]);
}
export const zyPivotPt = (c: [number, number, number?]): Vec => { const p = center(cellAt(c[0], c[1])!); return { x: p.x + (c[2] ?? 0), y: p.y }; };
