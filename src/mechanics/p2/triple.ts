/*
 * 三重暗之戰技（東西兩隻小王各自詠唱）
 * 時間點（相對 t0）：0 開始詠唱；詠唱中小王依序亮出三個球（第 k 個在 0.4 + k·show 秒，亮 showFor 秒），
 *   玩家要記住順序；詠唱結束後才依序放招：第 k 擊在 t0 + cast + k·gap 判定（放招時不會再亮球）。
 * 順序規則（攻略）：一定是「單手球 → 單手球／雙手球／黑霧 → 單手球／雙手球／黑霧」，3 次中一定有 2 次單手球。
 * 判定規則：
 *   單手球（L／R）：有球那側（小王的左／右）半場的半圓 halfR，能打到內場縱向格；
 *   雙手球（B）：離小王最近 3 人各一個 2 人分攤圓 pairR，人數不足或吃到 2 個都算失誤；
 *   黑霧（C）：離小王最近 6 人，從小王朝各自方向的直線，被別人的線打到算失誤。
 * 處理（イディル改，相對方向以場外為北）：分攤 MT＋H2（北）、D1＋D3（西）、D2＋D4（東），MT/D1/D2 站內側；
 *   散開 MT 北北西、H2 北北東、D1 西、D3 西北西、D2 東、D4 東北東，只在前側半場；
 *   內場 B 隊伍 H1/H2/D1/D2 站在格子內偏本體側。
 * 估計值：詠唱 5 秒、間隔 3 秒、半圓 13.5 m（蓋到直條一半）、分攤圓 2.2 m、直線寬 2 m（見 tuning.ts TRIPLE）。
 * TODO(確認): 兩隻小王的順序是否相同未知，目前各自隨機。
 */
import { TRIPLE, TELE_SHOW, HIT } from '../../core/tuning';
import { angOf, dist } from '../../core/geometry';
import { hitHalf, hitCircle, hitRect } from '../../core/hit';
import { rel, sbPos, sbFacing, zoneE, zoneOf, homeE, roleE, cellUnder, center, cornerOfCell, type Cell, type Side } from '../../core/p2';
import { roleType, type Role, type Vec } from '../../core/constants';
import { at, setCast, alertMsg, seqAdd, variant, type Entity, type Fix, type GameState } from '../../game/state';
import { good, hurtPlayer, botHit } from '../../game/results';
import { isBot } from '../../game/bots';
import type { TripleKind } from '../../game/p2state';
import { cornerMembers, rearrange, cellSafePoint } from '../../game/p3plan';
import { p2Goto } from '../../game/p2nav';
import { busy } from './common';

/** 潛地式跑一圈的綠圈（swap.ts 寫入；判定時不清） */
export const LANE_HINT = '靠王側';
const SAFE_IN = '單手球打不到的位置';
/** 玩家正在照潛地式的綠圈跑一圈 */
const runningHint = (G: GameState): boolean => G.hints.some((h) => h.label === LANE_HINT);
/** 單手球打小王那隻手那一半（小王面向場外：西平臺的小王左手是南、東平臺的小王左手是北） */
const halfNS = (side: Side, kind: 'L' | 'R'): string => ((kind === 'L') === (side < 0) ? '南' : '北');
const NAME = (kind: TripleKind, side: Side): string => (kind === 'L' || kind === 'R'
  ? `${kind === 'L' ? '左' : '右'}手單手球（小王的${kind === 'L' ? '左' : '右'}手邊＝${halfNS(side, kind)}半邊）`
  : { B: '雙手球（2 人分攤）', C: '黑霧（直線散開）' }[kind]);
/** 正確處理：單手球寫該躲到哪一半 */
const FIX_NAME = (kind: TripleKind, side: Side): string => (kind === 'L' || kind === 'R'
  ? `躲到小王的${kind === 'L' ? '右' : '左'}手邊（${halfNS(side, kind) === '南' ? '北' : '南'}半邊）` : NAME(kind, side));
const PAIR: Partial<Record<Role, Role>> = { H2: 'MT', D3: 'D1', D4: 'D2' };
/** 雙手球站位（相對 f, r） */
const PAIR_POS: Partial<Record<Role, [number, number]>> = { MT: [2.3, 0], H2: [4, 0], D1: [0, -2.3], D3: [0, -4], D2: [0, 2.3], D4: [0, 4] };
/** 黑霧站位：相對角度（0＝場外、正值往右） */
const SPREAD_A: Partial<Record<Role, number>> = { MT: -22.5, H2: 22.5, D1: -90, D3: -67.5, D2: 90, D4: 67.5 };
const SPREAD_R = 4.3;
/** 單手球：躲到沒球那半邊（r 乘上正負號） */
const SAFE_POS: Partial<Record<Role, [number, number]>> = { MT: [2.5, 2.2], H2: [2.5, 4], D1: [0, 2.2], D3: [0, 4], D2: [-2.5, 2.2], D4: [-2.5, 4] };

/**
 * 這一擊用哪個職能的站位。換位前＝座位的職能；混沌迫近換位後的外場照小抄的「換位後」站位（イディル改）：
 *   原本外場的 D2→外側西（＝D3 的位置）、D3→外側北（＝H2）、D4→外側東（＝D4）；
 *   從格子出來的坦克→內側北（＝MT）、補師→內側西（＝D1）、DPS→內側東（＝D2）。
 *   兩兩分攤：坦克＋原 D3、補師＋原 D2、DPS＋原 D4。
 */
export function tripleRole(e: Entity): Role {
  const swapped = !!e.seat && (e.seat.al !== e.al || e.seat.role !== e.role);
  if (!swapped || zoneE(e) === 'in') return roleE(e);
  if (zoneOf(e.al, e.role) !== 'in') return ({ D2: 'D3', D3: 'H2', D4: 'D4' } as Partial<Record<Role, Role>>)[e.role] ?? roleE(e);
  return ({ tank: 'MT', heal: 'D1', dps: 'D2' } as const)[roleType(e.role)];
}

/** 某座位在這一擊該站的位置（外場） */
export function tripleSpot(side: Side, role: Role, kind: TripleKind): Vec {
  if (kind === 'B') { const [f, r] = PAIR_POS[role]!; return rel(side, f, r); }
  if (kind === 'C') { const a = (SPREAD_A[role]! * Math.PI) / 180; return rel(side, SPREAD_R * Math.cos(a), SPREAD_R * Math.sin(a)); }
  const [f, r] = SAFE_POS[role]!;
  return rel(side, f, kind === 'L' ? r : -r);
}

/** 三擊的順序（符合攻略規則） */
function sequence(G: GameState, noSniper: boolean): TripleKind[] {
  const one = (): TripleKind => (G.rng.chance(0.5) ? 'L' : 'R');
  // 混沌迫近後（潛地式時）不會用狙擊式（黑霧），也不會出兩次分攤：單手球 2 次＋雙手球 1 次（第一擊一定是單手球）
  const other = noSniper ? 'B' : variant<TripleKind>(G, 'triple', G.rng.chance(0.5) ? 'B' : 'C');
  return G.rng.chance(0.5) ? [one(), one(), other] : [one(), other, one()];
}

/** 這一擊的攻擊範圍（給判定與預兆） */
interface Strike { kind: TripleKind; side: Side; targets: Entity[] }

const nearest = (G: GameState, p: Vec, n: number): Entity[] => G.ents.filter((e) => !e.dead).sort((a, b) => dist(a, p) - dist(b, p)).slice(0, n);
/** 半圓朝向：小王的左手邊或右手邊 */
export const halfDir = (side: Side, kind: TripleKind): number => sbFacing(side) + (kind === 'L' ? -Math.PI / 2 : Math.PI / 2);

/** 外場這一擊的站位（打法不同時可以換掉；預設照イディル改） */
export type TripleSpotFn = (e: Entity, side: Side, kind: TripleKind) => Vec;
const idyllSpot: TripleSpotFn = (e, side, kind) => tripleSpot(side, tripleRole(e), kind);

/** 回傳最後一擊的時間。spot：外場站位（子言+MMW 換位後用自己的分攤組合） */
export function triple(G: GameState, t0: number, noSniper = false, spot: TripleSpotFn = idyllSpot): number {
  const tag = '三重暗之戰技';
  seqAdd(G, t0, '三重暗之戰技（小王）');
  const seqs: Record<string, TripleKind[]> = { '-1': sequence(G, noSniper), '1': sequence(G, noSniper) };
  const P = G.player;
  // 換位後玩家的區域會變：判定時才讀
  const pzOf = (): ReturnType<typeof zoneE> => zoneE(P);
  at(G, t0, () => { G.p2!.tripleUntil = t0 + TRIPLE.cast + 2 * TRIPLE.gap + 0.5; });
  at(G, t0, () => { setCast(G, '三重暗之戰技', TRIPLE.cast, '記住小王依序亮的三個球！單手球→躲到沒球那半邊；雙手球→兩人分攤；黑霧→照相對方向散開'); });
  let last = t0;
  for (let k = 0; k < 3; k++) {
    const hit = t0 + TRIPLE.cast + k * TRIPLE.gap;
    last = hit;
    const strikes: Strike[] = [];
    // 詠唱中：依序亮出第 k 個球（要記住順序）
    const show = t0 + 0.4 + k * TRIPLE.show;
    at(G, show, () => ([-1, 1] as Side[]).forEach((side) => {
      const kind = seqs[side][k];
      G.p2!.sb[side < 0 ? 0 : 1].glow = kind;
      if (pzOf() === side) alertMsg(G, `第 ${k + 1} 個球：${NAME(kind, side)}（記住順序）`, TRIPLE.showFor, kind === 'B' || kind === 'C');
    }));
    at(G, show + TRIPLE.showFor, () => ([-1, 1] as Side[]).forEach((side) => { G.p2!.sb[side < 0 ? 0 : 1].glow = null; }));
    // 內場：靠這一側小王的兩個角落，換到單手球打不到的格子。球的順序詠唱中就看得到，
    // 所以第一擊在詠唱一開始、之後在上一擊一打完就開始換（一次只能走一格，3 秒常常不夠）
    const dodge = (): void => {
      // 內場這段時間不要去刷新格子（會走進半場範圍）
      busy(G, hit + 0.5);
      ([-1, 1] as Side[]).forEach((side) => {
        const kind = seqs[side][k];
        if (kind !== 'L' && kind !== 'R') return;
        const c = sbPos(side), a = halfDir(side, kind);
        const safe = (cell: Cell): boolean => !hitHalf(center(cell), c, TRIPLE.halfR, a, HIT + 0.3);
        (side < 0 ? [0, 2] : [1, 3]).forEach((corner) => {
          // 正在換格的人（例如詠唱前剛開始刷新格子）也要看他要走去的那格
          const ok = (c: Cell | undefined): boolean => !c || safe(c);
          if (cornerMembers(G, corner).every((e) => ok(cellUnder(e)) && (!e.mt || ok(cellUnder(e.mt))))) return;
          rearrange(G, corner, (_e, cell) => safe(cell), G.t, hit - 0.2);
        });
      });
    };
    // 換位後和潛地式重疊（被點的人還在跑一圈）：不換格（追擊會打到走上外圈的人），各自在格子裡站到單手球打不到的位置。
    // 單手球只蓋到直條外半邊：直條格站靠王那一側；橫向凸出格站靠外那一角（離角落格夠遠，經過角落格的追擊也打不到）
    const overlap = (): boolean => G.p2!.chaseUntil > hit - 0.5;
    const hz = (): { c: Vec; a: number }[] => ([-1, 1] as Side[]).filter((side) => seqs[side][k] === 'L' || seqs[side][k] === 'R').map((side) => ({ c: sbPos(side), a: halfDir(side, seqs[side][k]) }));
    const badAt = (p: Vec): boolean => hz().some((h) => hitHalf(p, h.c, TRIPLE.halfR, h.a, HIT + 0.3));
    /** 重疊時這個人在格子裡要站的點（不換格）；正在跑一圈的人回傳 null */
    const spotIn = (e: Entity): { p: Vec; cur: Vec } | null => {
      if (e.dead || zoneE(e) !== 'in' || e.p2direct || e.mark?.kind === 'dive' || (e === G.player && runningHint(G))) return null;
      // 正在走的人（例如補位到凸出格）看要去的那格
      const c = (isBot(G, e) && e.mt && cellUnder(e.mt)) || cellUnder(e);
      if (!c) return null;
      const cur: Vec = e.mt && cellUnder(e.mt) === c ? e.mt : { x: e.x, y: e.y };
      let p: Vec | null = (c.i === 0 || c.i === 7) ? { x: c.cx, y: c.cy + Math.sign(c.cy) * 1.5 } : cur;
      if (badAt(p)) p = cellSafePoint(c, badAt);
      return p ? { p, cur } : null;
    };
    const inCell = (): void => {
      busy(G, hit + 0.5);
      G.ents.forEach((e) => {
        const r = spotIn(e);
        if (!r) return;
        if (isBot(G, e)) { if (Math.hypot(r.p.x - r.cur.x, r.p.y - r.cur.y) > 0.05) p2Goto(G, e, r.p); }
        else if (badAt(e) && G.cfg.hint && !G.auto) G.hints = [{ ...r.p, r: 0.8, label: SAFE_IN }];
      });
    };
    at(G, k === 0 ? t0 + 0.6 : hit - TRIPLE.gap + 0.2, () => { if (overlap()) at(G, Math.max(G.t, hit - 1.5), inCell); else dodge(); });
    // 放招：不再亮球，照記住的順序處理（Bot 記得順序）
    at(G, hit - TRIPLE.tell, () => {
      // 和潛地式重疊：不換格。正在跑一圈的人照綠圈跑，不提醒；其他人站的位置會被打到就標出格子裡打不到的位置
      if (overlap()) {
        const P = G.player, r = spotIn(P);
        if (r && badAt(P)) {
          alertMsg(G, `第 ${k + 1} 擊會打到你站的位置：不要換格，在格子裡站到綠圈`, 2, true);
          if (G.cfg.hint && !G.auto) G.hints = [{ ...r.p, r: 0.8, label: SAFE_IN }];
        }
      } else ([-1, 1] as Side[]).forEach((side) => {
        const kind = seqs[side][k];
        if (kind !== 'L' && kind !== 'R') return;
        const c = sbPos(side), a = halfDir(side, kind);
        const P = G.player, pc = cellUnder(P);
        if (zoneE(P) === 'in' && pc && cornerOfCell(pc) === (side < 0 ? (pc.j <= 3 ? 0 : 2) : (pc.j <= 3 ? 1 : 3)) && hitHalf(center(pc), c, TRIPLE.halfR, a, HIT + 0.3)) alertMsg(G, `第 ${k + 1} 擊會打到你這格：換到打不到的格子`, 2, true);
      });
      ([-1, 1] as Side[]).forEach((side) => {
        const kind = seqs[side][k];
        if (pzOf() === side) alertMsg(G, `第 ${k + 1} 擊`, 1.5);
        G.ents.forEach((e) => { if (isBot(G, e) && !e.dead && zoneE(e) === side) e.mt = spot(e, side, kind); });
        if (pzOf() === side && G.cfg.hint && !G.auto) G.hints = [{ ...spot(P, side, kind), r: 1, label: `第 ${k + 1} 擊` }];
      });
    });
    at(G, hit - TELE_SHOW, () => ([-1, 1] as Side[]).forEach((side) => {
      const kind = seqs[side][k];
      if ((kind === 'L' || kind === 'R') && G.cfg.tele) { const c = sbPos(side); G.tele.push({ k: 'half', x: c.x, y: c.y, r: TRIPLE.halfR, a: halfDir(side, kind), until: hit }); }
    }));
    // 分攤與直線：判定前 1 秒鎖定目標並顯示預兆
    at(G, hit - 1, () => {
      strikes.length = 0;
      ([-1, 1] as Side[]).forEach((side) => {
        const kind = seqs[side][k], c = sbPos(side);
        const targets = kind === 'B' ? nearest(G, c, 3) : kind === 'C' ? nearest(G, c, 6) : [];
        strikes.push({ kind, side, targets });
        if (kind === 'B') targets.forEach((t) => G.tele.push({ k: 'circle', x: t.x, y: t.y, r: TRIPLE.pairR, until: hit }));
        if (kind === 'C') targets.forEach((t) => G.tele.push({ k: 'rect', O: c, H: angOf(t.x - c.x, t.y - c.y), len: TRIPLE.lineLen, w: TRIPLE.lineHalfW * 2, until: hit }));
      });
    });
    at(G, hit, () => {
      // 只清這一擊的提示；潛地式跑一圈的綠圈（靠王側）留著
      G.hints = G.hints.filter((h) => h.label === LANE_HINT);
      strikes.forEach((s) => {
        resolve(G, s, tag, k, pzOf() === s.side, spot);
      });
    });
  }
  return last;
}

function resolve(G: GameState, s: Strike, tag: string, k: number, mineSide: boolean, spot: TripleSpotFn): void {
  const c = sbPos(s.side), P = G.player;
  const fixFor = (e: Entity): Fix => (zoneE(e) === s.side
    ? { ...spot(e, s.side, s.kind), r: 1, label: FIX_NAME(s.kind, s.side) }
    : { ...homeE(e), r: 0.8, label: '格子內偏本體側' });
  const fail = (e: Entity, why: string): void => {
    if (e.isPlayer) hurtPlayer(G, tag, `第 ${k + 1} 擊 ${why}`, false, fixFor(e));
    else botHit(G, e, tag, `第 ${k + 1} 擊 ${why}`);
  };
  const failed = new Set<Entity>();
  const half = s.kind === 'L' || s.kind === 'R';
  if (half) {
    const a = halfDir(s.side, s.kind);
    G.ents.forEach((e) => { if (!e.dead && hitHalf(e, c, TRIPLE.halfR, a)) { failed.add(e); fail(e, `被${NAME(s.kind, s.side)}打中`); } });
  } else if (s.kind === 'B') {
    const circles = s.targets.map((t) => ({ t, x: t.x, y: t.y }));
    circles.forEach((ci) => G.fx.push({ k: 'stack', x: ci.x, y: ci.y, r: TRIPLE.pairR, until: G.t + 0.6 }));
    G.ents.forEach((e) => {
      if (e.dead) return;
      const n = circles.filter((ci) => hitCircle(e, ci, TRIPLE.pairR)).length;
      if (n >= 2) { failed.add(e); fail(e, '吃到兩個分攤'); }
    });
    circles.forEach((ci) => {
      const inside = G.ents.filter((e) => !e.dead && hitCircle(e, ci, TRIPLE.pairR));
      if (inside.length >= 2 || failed.has(ci.t)) return;
      // 分攤人數不足：算在「該來分攤卻沒來的人」身上；找不到就算目標自己
      // 分攤夥伴：站位離目標最近、還沒在圈裡的同側外場
      const partner = spot === idyllSpot
        ? G.ents.find((e) => PAIR[tripleRole(e)] === tripleRole(ci.t) && zoneE(e) === s.side)
        : G.ents.filter((e) => e !== ci.t && !e.dead && zoneE(e) === s.side && !inside.includes(e))
          .sort((a, b) => dist(spot(a, s.side, 'B'), spot(ci.t, s.side, 'B')) - dist(spot(b, s.side, 'B'), spot(ci.t, s.side, 'B')))[0];
      const who = partner && !partner.dead ? partner : ci.t;
      failed.add(who);
      fail(who, who === ci.t ? '分攤人數不足' : '沒進分攤');
    });
  } else {
    const lines = s.targets.map((t) => ({ t, H: angOf(t.x - c.x, t.y - c.y) }));
    G.ents.forEach((e) => {
      if (e.dead) return;
      const n = lines.filter((l) => l.t !== e && hitRect(e, c, l.H, TRIPLE.lineLen, TRIPLE.lineHalfW * 2)).length;
      if (n) { failed.add(e); fail(e, '被別人的黑霧直線打到'); }
    });
  }
  if (mineSide && !P.dead && !failed.has(P)) good(G, tag, `第 ${k + 1} 擊 ${NAME(s.kind, s.side)}：處理正確`, fixFor(P));
  // 內場玩家在單手球那一側附近（半圓外 3 m 內）沒被打到：給一個成功紀錄
  if (half && !mineSide && zoneE(P) === 'in' && !P.dead && !failed.has(P)
    && hitHalf(P, c, TRIPLE.halfR + 3, halfDir(s.side, s.kind), 0)) {
    good(G, tag, `第 ${k + 1} 擊 ${s.side < 0 ? '西' : '東'}側單手球：站在格子內偏本體側，沒被打到`);
  }
}
