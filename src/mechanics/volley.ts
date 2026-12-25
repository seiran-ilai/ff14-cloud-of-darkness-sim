/*
 * 齊射式波動砲
 * 時間點（相對 t0）：−0.5 提示「暗黑之破片雲出現了……」；四輪 glow 0／2／4.5／6.5 發光、fire 4／6／8／10 發射（每 2 秒一發，照 cactbot）。
 * 判定規則：兩組雲各負責一個方向（U：沿東南向的直行、V：沿東北向的直行），四輪交替，相鄰兩輪方向不同。
 *   每輪判定時判定圈碰到發射中的列／行即中彈（傷害降低，非致命）。
 * 處理（攻略）：站在第一批與第二批交會點旁（兩方向的第一批都不打的格子），各自炸完後踩進剛爆完的線。
 * 接暗之刃的那次（時間軸 2 的第二次齊射式，stack）：最後一格全員擠進同一個「最靠場中央」的安全格，
 *   從格子靠中央的那個角往外排成一直線（坦克在最前面），不要散到菱形尖端——暗之刃單手不管往哪邊都走得到。
 *   直線是整條場地寬的列，不會被前面的人擋，坦克站最前面只是排隊順序，不影響判定。
 *   其他幾次齊射式後面接火光（要分散到西／南／東角）或超勁風／極死，照原本各自就近的格子。
 * 估計值：時間、雲的方位（見 tuning.ts VOLLEY）。
 */
import { HIT, VOLLEY } from '../core/tuning';
import { HALF, CELL, LANES, roleType, type Vec } from '../core/constants';
import { toUV, fromUV, laneC, laneOf, voidDist } from '../core/geometry';
import { at, alertMsg, seqAdd, type Entity, type GameState, type LaneFam, type VolleyPlan, type VolleyRound } from '../game/state';
import { good, hurtPlayer, botHit } from '../game/results';
import { claim, npcSettle, npcs } from '../game/bots';

/** 判定圈是否碰到這一輪發射的直線 */
export function inLanes(p: Vec, r: Pick<VolleyRound, 'fam' | 'lanes'>): boolean {
  const uv = toUV(p);
  const c = r.fam === 'U' ? uv.u : uv.v;
  return r.lanes.some((i) => c >= -HALF + CELL * i - HIT && c <= -HALF + CELL * (i + 1) + HIT);
}

/** Bot 站格子時離格子中心的隨機偏移上限（離相鄰列至少 CELL/2 − 2.5 ≈ 3 m） */
const JITTER = 2.5;

/** 王底下沒有地板的那一格（北角） */
/**
 * 格子的站位點：一般是格子中心；被北邊切線切到的格子改站格子偏南的部分（往南角移 CELL/4）。
 * 移過去還是沒地板（北角那格）就不能站。
 */
export function cellStand(u: number, v: number): Vec {
  const c = fromUV(laneC(u), laneC(v));
  return voidDist(c.x, c.y) < 3 ? fromUV(laneC(u) + CELL / 4, laneC(v) - CELL / 4) : c;
}
const isVoidCell = (u: number, v: number): boolean => { const s = cellStand(u, v); return voidDist(s.x, s.y) < HIT + 1; };

/**
 * 走位計畫：先站「兩方向第一批都不打」的格子 (su,sv)，各方向第一批炸完後踩進打過的列 (fu,fv)。
 * 中途、最後的格子都不能是王底下沒地板的那一格。
 * 成本＝移動列數（第一批炸完後踩進去那一步加重）＋最後離中央的距離（攻略站交會點旁，結束時靠中央，下一個機制才跑得到）。
 */
export function planCells(cu: number, cv: number, first: { U: number[]; V: number[] }, uFirst: boolean, fin?: { fu: number; fv: number }): { su: number; fu: number; sv: number; fv: number } | null {
  // 第一批炸完到下一輪只有 1.5～3.5 秒：踩進去的列盡量就在隔壁（5 列時跨好幾列會來不及）
  const axis = (cur: number, s: number, f: number): number => Math.abs(cur - s) * 2 + Math.abs(s - f) * 3 + Math.abs(f - (LANES - 1) / 2) * 0.9;
  let best: { su: number; fu: number; sv: number; fv: number } | null = null, bestCost = Infinity;
  for (let su = 0; su < LANES; su++) for (let sv = 0; sv < LANES; sv++) {
    if (first.U.includes(su) || first.V.includes(sv)) continue;
    for (const fu of first.U) for (const fv of first.V) {
      if (fin && (fu !== fin.fu || fv !== fin.fv)) continue;
      const mid = uFirst ? [fu, sv] : [su, fv];
      if (isVoidCell(su, sv) || isVoidCell(mid[0], mid[1]) || isVoidCell(fu, fv)) continue;
      const cost = axis(cu, su, fu) + axis(cv, sv, fv);
      if (cost < bestCost) { bestCost = cost; best = { su, fu, sv, fv }; }
    }
  }
  return best;
}

/** 排隊時離列邊的距離（判定圈 0.5 m＋0.5 m 餘裕） */
const LINE_M = HIT + 0.5;
/** 排隊間距上限 */
const LINE_GAP = 0.45;

/** 格子 (fu,fv) 裡最靠場中央的點（離列邊 LINE_M）與往格子外側排隊的方向（UV 座標） */
function lineBase(fu: number, fv: number): { u: number; v: number; du: number; dv: number; len: number } {
  const lo = (i: number): number => -HALF + CELL * i + LINE_M, hi = (i: number): number => -HALF + CELL * (i + 1) - LINE_M;
  const u = Math.max(lo(fu), Math.min(hi(fu), 0)), v = Math.max(lo(fv), Math.min(hi(fv), 0));
  // 往格子中心再往外；格子本身就在中央（u、v 都是 0）時往南排（遠離王底下）
  let du = laneC(fu) - u, dv = laneC(fv) - v;
  if (Math.hypot(du, dv) < 0.1) { du = 1; dv = -1; }
  const n = Math.hypot(du, dv);
  du /= n; dv /= n;
  // 沿這個方向走到格子另一邊（離邊 LINE_M）為止的長度
  const reach = (p: number, d: number, i: number): number => (Math.abs(d) < 1e-6 ? Infinity : d > 0 ? (hi(i) - p) / d : (lo(i) - p) / d);
  return { u, v, du, dv, len: Math.max(0, Math.min(reach(u, du, fu), reach(v, dv, fv))) };
}

/** 兩方向第一批的線交出的格子裡，最靠場中央的那一格（排隊的點離中央最近） */
export function centralCell(first: { U: number[]; V: number[] }): { fu: number; fv: number } | null {
  let best: { fu: number; fv: number } | null = null, bd = Infinity;
  for (const fu of first.U) for (const fv of first.V) {
    if (isVoidCell(fu, fv)) continue;
    const b = lineBase(fu, fv), p = fromUV(b.u, b.v);
    if (voidDist(p.x, p.y) < HIT + 0.5) continue;
    const d = Math.hypot(p.x, p.y);
    if (d < bd) { bd = d; best = { fu, fv }; }
  }
  return best;
}

/** 最靠中央的安全格離中央超過這個距離（第一批兩個方向都只打最外側的線，只剩菱形尖端）：不擠同一格，各自到最近的尖端擠緊 */
export const TIP_STACK = 15;
/** 尖端擠緊時的排隊間距 */
const TIP_GAP = 0.2;

/** 交會格的排隊點（離中央最近的那一點）離中央多遠 */
export function cellBaseDist(fu: number, fv: number): number {
  const b = lineBase(fu, fv), p = fromUV(b.u, b.v);
  return Math.hypot(p.x, p.y);
}

/** 排在第 k 個（共 n 人）的位置 */
export function linePoint(fu: number, fv: number, k: number, n: number, maxGap = LINE_GAP): Vec {
  const b = lineBase(fu, fv);
  const gap = n > 1 ? Math.min(maxGap, b.len / (n - 1)) : 0;
  const p = fromUV(b.u + b.du * gap * k, b.v + b.dv * gap * k);
  return voidDist(p.x, p.y) < HIT + 0.5 ? cellStand(fu, fv) : p;
}

const TYPE_ORDER: Record<string, number> = { tank: 0, heal: 1, dps: 2 };

export function volley(G: GameState, t0: number, opts: { stack?: boolean } = {}): number {
  const { rng } = G;
  const me = claim(G, t0);
  const tag = '齊射式波動砲';
  seqAdd(G, t0, '齊射式波動砲');
  const f1: LaneFam = rng.chance(0.5) ? 'U' : 'V', f2: LaneFam = f1 === 'U' ? 'V' : 'U';
  const split = (): [number[], number[]] => {
    const n = rng.chance(0.5) ? 2 : 3, idx = rng.shuffle([...Array(LANES).keys()]);
    return [idx.slice(0, n).sort(), idx.slice(n).sort()];
  };
  // 只剩王底下那一格安全的組合不會出現（重抽）
  let [a1, a2] = split(), [b1, b2] = split();
  for (let i = 0; i < 30; i++) {
    const fU = f1 === 'U' ? a1 : b1, fV = f1 === 'V' ? a1 : b1;
    if (planCells(1.5, 1.5, { U: fU, V: fV }, f1 === 'U')) break;
    [a1, a2] = split(); [b1, b2] = split();
  }
  const g = VOLLEY.glow, f = VOLLEY.fire;
  const rounds: VolleyRound[] = [
    { fam: f1, lanes: a1, glow: t0 + g[0], fire: t0 + f[0] },
    { fam: f2, lanes: b1, glow: t0 + g[1], fire: t0 + f[1] },
    { fam: f1, lanes: a2, glow: t0 + g[2], fire: t0 + f[2] },
    { fam: f2, lanes: b2, glow: t0 + g[3], fire: t0 + f[3] },
  ];
  const first = { U: f1 === 'U' ? a1 : b1, V: f1 === 'V' ? a1 : b1 };
  // 最後全員擠進同一格（最靠中央）；走不到的人才照自己的最佳路線
  const c0 = opts.stack ? centralCell(first) ?? undefined : undefined;
  // 只剩尖端：全擠同一個尖端時隊伍尾巴離另一側的暗之刃安全區太遠；改成各自走最近的安全尖端、在尖端靠中央處擠緊
  const tips = !!c0 && cellBaseDist(c0.fu, c0.fv) > TIP_STACK;
  const fin = tips ? undefined : c0;
  const lineAt = new Map<Entity, Vec>();
  const tFirst = { U: f1 === 'U' ? t0 + f[0] : t0 + f[1], V: f1 === 'V' ? t0 + f[0] : t0 + f[1] };
  let hits = 0;
  at(G, t0 - 0.5, () => { alertMsg(G, opts.stack ? '暗黑之破片雲出現了：站交會點旁，炸完踩進去；最後全員擠到最靠中央的安全格，排在坦克後面' : '暗黑之破片雲出現了：站第一批與第二批交會點旁，炸完踩進去', 3); G.extra.clouds = { rounds, until: t0 + f[3] + 0.7 }; });

  // 被切線切到的格子不加隨機偏移（偏移會出列或踩空）
  const cellOf = (v: VolleyPlan): Vec => {
    const c = fromUV(laneC(v.iu), laneC(v.iv));
    return voidDist(c.x, c.y) < 3 ? cellStand(v.iu, v.iv) : fromUV(laneC(v.iu) + v.ju, laneC(v.iv) + v.jv);
  };
  const plan = (p: Vec, ju: number, jv: number): VolleyPlan => {
    const uv = toUV(p), c = planCells(laneOf(uv.u), laneOf(uv.v), first, f1 === 'U', fin) ?? planCells(laneOf(uv.u), laneOf(uv.v), first, f1 === 'U')!;
    const v: VolleyPlan = { iu: c.su, fu: c.fu, iv: c.sv, fv: c.fv, ju, jv };
    // 隨機偏移會踩進王底下沒地板處就不偏移
    const cells = [cellOf(v), cellOf({ ...v, iu: c.fu }), cellOf({ ...v, iv: c.fv }), cellOf({ ...v, iu: c.fu, iv: c.fv })];
    if (cells.some((q) => voidDist(q.x, q.y) < HIT + 0.5)) { v.ju = 0; v.jv = 0; }
    return v;
  };
  // 玩家的建議格（不加隨機偏移）：給提示與回放
  let pv: VolleyPlan | null = null;
  let playerLine: Vec | null = null;
  const playerFix = (label: string) => (pv ? { ...pvAt(), r: 1.6, label } : undefined);
  const pvAt = (): Vec => (pv && playerLine && pv.iu === pv.fu && pv.iv === pv.fv ? playerLine : cellOf(pv!));
  const showHint = (label: string): void => { if (G.cfg.hint && pv && !G.auto) G.hints = [{ ...pvAt(), r: 1.6, label }]; };

  at(G, t0 + 0.3, () => {
    npcs(G).forEach((e) => {
      e.buffs.sprint = G.t + 5;
      e.vol = plan(e, rng.rnd(-JITTER, JITTER), rng.rnd(-JITTER, JITTER));
      e.mt = cellOf(e.vol);
    });
    pv = plan(G.player, 0, 0);
    // 排隊順序：坦克 → 補師 → DPS（同職能照隊伍順序）
    const cells = fin ? [fin] : tips ? [...new Map(npcs(G).filter((e) => e.vol).map((e) => [`${e.vol!.fu},${e.vol!.fv}`, { fu: e.vol!.fu, fv: e.vol!.fv }])).values()] : [];
    cells.forEach((cc) => {
      const line = npcs(G).filter((e) => e.vol && e.vol.fu === cc.fu && e.vol.fv === cc.fv)
        .sort((a, b) => TYPE_ORDER[roleType(a.role)] - TYPE_ORDER[roleType(b.role)] || G.ents.indexOf(a) - G.ents.indexOf(b));
      const gap = tips ? TIP_GAP : LINE_GAP;
      line.forEach((e, k) => lineAt.set(e, linePoint(cc.fu, cc.fv, k, line.length, gap)));
      // 玩家：排在隊伍最後面
      if (pv && pv.fu === cc.fu && pv.fv === cc.fv) playerLine = linePoint(cc.fu, cc.fv, line.length, line.length + 1, gap);
    });
    showHint('交會點旁待命');
  });
  const stepIn = (fam: LaneFam): void => {
    const go = (v: VolleyPlan): void => { if (fam === 'U') v.iu = v.fu; else v.iv = v.fv; };
    const done = (v: VolleyPlan): boolean => v.iu === v.fu && v.iv === v.fv;
    npcs(G).forEach((e) => { if (!e.vol) return; go(e.vol); e.mt = (done(e.vol) && lineAt.get(e)) || cellOf(e.vol); });
    if (pv) go(pv);
    showHint(pv && done(pv) ? (tips ? '只剩尖端：在最近的尖端靠中央處擠緊' : '靠中央的安全格，排在坦克後面') : '踩進剛爆完的線');
  };
  at(G, tFirst.U + 0.05, () => stepIn('U'));
  at(G, tFirst.V + 0.05, () => stepIn('V'));
  rounds.forEach((r, k) => {
    at(G, r.fire - VOLLEY.teleLead, () => { if (G.cfg.tele) G.tele.push({ k: 'lane', fam: r.fam, lanes: r.lanes, until: r.fire }); });
    at(G, r.fire, () => {
      G.fx.push({ k: 'lane', fam: r.fam, lanes: r.lanes, until: G.t + 0.45 });
      const P = G.player;
      if (!P.dead && inLanes(P, r)) { hits++; hurtPlayer(G, tag, `第 ${k + 1} 輪吃到波動砲（傷害降低）`, false, playerFix(`第 ${k + 1} 輪該站的格子`)); }
      G.ents.forEach((e) => { if (!e.isPlayer && !e.dead && inLanes(e, r)) botHit(G, e, tag, `第 ${k + 1} 輪吃到波動砲`); });
    });
  });
  at(G, t0 + f[3] + 0.1, () => {
    if (!hits) good(G, tag, '四輪全部躲開', playerFix('最後站的格子'));
    G.hints = [];
    npcs(G).forEach((e: Entity) => { e.vol = null; });
  });
  npcSettle(G, t0 + f[3] + 0.2, me);
  return t0 + f[3] + 0.2;
}
