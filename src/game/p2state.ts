// P2 的狀態：格子（站立計時、擠人、消失與重生）、小王、塔、環狀地板出血
import { P2 } from '../core/tuning';
import { CELLS, cellsTouching, cellUnder, onPlatform, onRing, type Cell, type Side } from '../core/p2';
import type { Vec } from '../core/constants';
import type { Entity, GameState } from './state';

export interface CellState {
  /** 目前單獨站在格子上的人（G.ents 的索引，−1 沒人） */
  who: number;
  /** 這個人已經連續站了幾秒 */
  stand: number;
  /** 2 人以上：在這個時間消失（擠在一起的人在這之前散開就取消） */
  doomAt: number | null;
  /** 消失中：到這個時間重生 */
  goneUntil: number | null;
}

/** 三重暗之戰技的一擊：L/R 單手球（半場）、B 雙手球（分攤）、C 黑霧（直線散開） */
export type TripleKind = 'L' | 'R' | 'B' | 'C';

export interface SmallBoss {
  side: Side;
  /** 目前亮出的特效（判定前 tell 秒） */
  glow: TripleKind | null;
  /** 跳躍波動砲：跳到的位置（沒有就在平臺中央）與面向 */
  at?: Vec | null;
  atFace?: number;
}

/** 暗之荊棘：位置、佔用的格子（外場 −1）、種子主人（實體索引） */
export interface Thorn { x: number; y: number; cell: number; owner: number; since: number }
/** 連線：荊棘叢生（從荊棘到人）或內場兩人互連（a、b 實體索引） */
export interface Link { x?: number; y?: number; a: number; b?: number; until: number }

/**
 * 阿托莫斯（小怪）：外場環狀地板斜角；north＝北邊那隻；killer＝負責打的人（實體索引）；
 * left＝還要打幾秒；hitAt＝最後一次被打的時間（畫攻擊線）；tether＝沒打掉時連線的人（−1 沒有）；dead＝打掉了
 */
export interface Atomos { x: number; y: number; side: Side; north: boolean; born: number; killer: number; left: number; hitAt: number; tether: number; dead: boolean }
/** 阿托莫斯打掉後留下的傳送區；stepped＝已經踩過的人（實體索引，每人只記一次） */
export interface Pad { x: number; y: number; stepped: number[] }

/** 內場塔：cells 是格子索引；need = 需要的人數（單人 1、雙人 2，雙人塔橫跨 2 格） */
export interface InnerTower { cells: number[]; need: number }
/** 外場三人塔 */
export interface OuterTower { x: number; y: number; r: number; need: number; side: Side; group: 1 | 2 }

export interface P2State {
  cells: CellState[];
  sb: SmallBoss[];
  innerTowers: InnerTower[];
  outerTowers: OuterTower[];
  /** 環狀地板出血到這個時間 */
  bleedUntil: number;
  /** 進格子的預約（避免兩個 Bot 同時走進同一格）：格子索引 → 實體索引 */
  reserve: Map<number, number>;
  /** 這段時間內 Bot 不去刷新格子（機制進行中） */
  busyUntil: number;
  /** 潛地式被點的人大約跑完一圈的時間（三重暗之戰技在這之前打的話，內場不換格、只在格子裡站到打不到的位置） */
  chaseUntil: number;
  /** 三重暗之戰技最後一擊後 0.5 秒（期間潛地式不把內場搬回座位；換位後潛地式詠唱結束時還沒打完，被點的人改走直條靠王那一側） */
  tripleUntil: number;
  thorns: Thorn[];
  links: Link[];
  /** 恐懼之雲的特效（王身邊的環形／方形暗雲） */
  fear: { kind: 'ring' | 'cross'; until: number } | null;
  /** 王身上的預兆特效：凝聚式＝橙黃色蓄能、分散式＝紫黑色懸浮球、迴旋式＝面向與旋轉方向 */
  aura: { kind: 'charge' | 'spread' | 'spin'; face?: number; dir?: number; until: number } | null;
  /** 雲散：小王消失 */
  vanished: boolean;
  /** 內場各角落目前生效的換格規劃編號（新的規劃開始，舊的就停） */
  plan: number[];
  /** 阿托莫斯與傳送區 */
  atomos: Atomos[];
  pads: Pad[];
}

export function createP2(): P2State {
  return {
    cells: CELLS.map(() => ({ who: -1, stand: 0, doomAt: null, goneUntil: null })),
    sb: [{ side: -1, glow: null }, { side: 1, glow: null }],
    innerTowers: [], outerTowers: [], bleedUntil: 0, reserve: new Map(), busyUntil: 0, chaseUntil: 0, tripleUntil: 0,
    thorns: [], links: [], fear: null, aura: null, vanished: false, plan: [0, 0, 0, 0], atomos: [], pads: [],
  };
}

export const cellGone = (s: P2State, c: Cell): boolean => s.cells[c.idx].goneUntil !== null;
/** 格子被荊棘佔用 */
export const cellThorn = (s: P2State, c: Cell): boolean => s.thorns.some((t) => t.cell === c.idx);

/** 正在走進（或站在）荊棘格的人：荊棘格後面那一格（路徑上的下一格）；沒有就是 undefined */
export function thornExit(s: P2State, e: Entity): number | undefined {
  const n = e.nav;
  if (!n) return undefined;
  const th = n.next ?? cellUnder(e)?.idx;
  if (th === undefined || !cellThorn(s, CELLS[th])) return undefined;
  const i = n.path.indexOf(th);
  return i >= 0 ? n.path[i + 1] : undefined;
}
/** 荊棘偏離格子中央多少以上，另一側才留得出走道 */
const LANE_MIN_OFF = 1.2;
/** 走道離格子中央多遠（離格子邊 0.6 m，判定圈不會碰到格子外） */
const LANE_OFF = 1.4;
/**
 * 直條／橫條上的荊棘偏在格子一側時，另一側的走道點（快速穿過：離荊棘 2.8 m 不會被刺傷，
 * 和荊棘同格不到 1 秒也不會讓格子消失）；荊棘在格子中央或角落格、凸出格上就沒有走道（null）。
 */
export function thornLane(s: P2State, c: Cell): Vec | null {
  const t = s.thorns.find((x) => x.cell === c.idx);
  if (!t) return null;
  const vBar = (c.i === 1 || c.i === 6) && c.j >= 2 && c.j <= 5, hBar = (c.j === 1 || c.j === 6) && c.i >= 2 && c.i <= 5;
  if (vBar && Math.abs(t.x - c.cx) >= LANE_MIN_OFF) return { x: c.cx - Math.sign(t.x - c.cx) * LANE_OFF, y: c.cy };
  if (hBar && Math.abs(t.y - c.cy) >= LANE_MIN_OFF) return { x: c.cx, y: c.cy - Math.sign(t.y - c.cy) * LANE_OFF };
  return null;
}
/** 走路時擋住的格子：消失的格子、沒有走道的荊棘格 */
export const cellBlocked = (s: P2State, c: Cell): boolean => cellGone(s, c) || (cellThorn(s, c) && !thornLane(s, c));
export const cellRed = (s: P2State, c: Cell): boolean => { const cs = s.cells[c.idx]; return cs.doomAt !== null || cs.stand >= P2.standRed; };

/** P2 能站的地方：沒消失的格子、平臺、環狀地板（中心點判定） */
export function p2Walkable(s: P2State, p: Vec): boolean {
  const c = cellUnder(p);
  if (c) return !cellGone(s, c);
  return onPlatform(p) !== 0 || onRing(p);
}

/** 每步更新格子：誰站在上面、計時、變紅、消失、重生 */
export function updateGrid(G: GameState, dt: number): void {
  const s = G.p2!;
  const on: number[][] = CELLS.map(() => []);
  G.ents.forEach((e, k) => { if (!e.dead) cellsTouching(e).forEach((c) => on[c.idx].push(k)); });
  // 暗之荊棘佔用 1 格（算 1 人；放下後有一點寬限讓主人離開）
  s.thorns.forEach((t) => { if (t.cell >= 0 && G.t >= t.since) on[t.cell].push(-1); });
  CELLS.forEach((c) => {
    const cs = s.cells[c.idx];
    if (cs.goneUntil !== null) {
      if (G.t >= cs.goneUntil) Object.assign(cs, { who: -1, stand: 0, doomAt: null, goneUntil: null });
      return;
    }
    const who = on[c.idx];
    // 2 人以上：連續擠 crowdGone 秒才消失；稍微踩到 0.幾秒就離開，來得及修正（測試回饋）
    if (who.length >= 2) { if (cs.doomAt === null) cs.doomAt = G.t + P2.crowdGone; }
    else {
      cs.doomAt = null;
      // 只有荊棘：不計站立時間
      if (who.length === 1 && who[0] >= 0) { if (cs.who === who[0]) cs.stand += dt; else { cs.who = who[0]; cs.stand = dt; } }
      else { cs.who = -1; cs.stand = 0; }
    }
    if ((cs.doomAt !== null && G.t >= cs.doomAt) || cs.stand >= P2.standGone) {
      cs.goneUntil = G.t + P2.regen;
      cs.doomAt = null;
      G.fx.push({ k: 'hit', x: c.cx, y: c.cy, until: G.t + 0.8 });
    }
  });
  // 預約：預約者的中心已經進到格子裡（之後由「站在上面」接手），或已經不需要，就取消
  s.reserve.forEach((k, idx) => {
    const e = G.ents[k];
    // 穿過荊棘格的人連荊棘格後面那一格一起預約（p2nav.ts），走出荊棘格前都保留，避免停在荊棘格裡
    if (e.dead || cellUnder(e)?.idx === idx || (e.nav?.next !== idx && thornExit(s, e) !== idx)) s.reserve.delete(idx);
  });
}

/** 玩家目前站的格子已經連續站幾秒（HUD 用） */
export function playerCellTime(G: GameState): number | null {
  if (!G.p2) return null;
  const c = cellUnder(G.player);
  if (!c) return null;
  const cs = G.p2.cells[c.idx];
  return cs.who === G.ents.indexOf(G.player) ? cs.stand : 0;
}

export const entIndex = (G: GameState, e: Entity): number => G.ents.indexOf(e);
