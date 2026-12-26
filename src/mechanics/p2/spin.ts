/*
 * 迴旋式波動砲（王）＋跳躍波動砲（小王）（P3 華容道）
 *
 * 迴旋式：台詞「一群螻蟻，把你們趕盡殺絕！」。王隨機面向東或西，順／逆時針旋轉；
 *   +cast 起每 gap 秒一擊、共 5 擊，每擊轉 step（共 90°），打前後的直線（長到外場平臺與環狀地板）。
 *   處理（攻略）：內場依序往前補 1 格躲開。模擬器：內場 Bot 先算好每一擊前要站的格子（一擊之間最多走一格、
 *   只走進上一擊時沒人的格子），再照表走。
 *   外場：躲完跳躍波動砲後一起躲迴旋式，避開黃色直線即可（王面向東或西，第一擊橫掃平臺中線，
 *   之後轉開就打不到平臺）：Bot 先站到平臺中線南北兩側，第一擊過後回原位。
 * 跳躍波動砲：小王跳到平臺外側、面向內場，正側＝先正面再兩側、側正＝先兩側再正面，扇形 90°。
 *   處理：先站在第一發打不到的區域，第一發後換到另一區。兩發打完後才是迴旋式的第一擊（JUMP_LEAD）。
 * 估計值：見 tuning.ts P3.spin／P3.jump。
 */
import { P2, P3 } from '../../core/tuning';
import { center, cellUnder, rel, sbFacing, zoneE, homeE, type Cell, type Side } from '../../core/p2';
import { hitRect, hitFan } from '../../core/hit';
import type { Vec } from '../../core/constants';
import { at, setCast, alertMsg, say, seqAdd, variant, type Entity, type GameState } from '../../game/state';
import { good } from '../../game/results';
import { isBot } from '../../game/bots';
import { dodge, rearrange, type Hazard } from '../../game/p3plan';
import { failE, busy, allSettle, SIDES, outers, BOSS3 } from './common';

/** 跳躍波動砲比迴旋式第一擊早幾秒開始：第一發（開始後 4 秒）在迴旋式第一擊前 5.2 秒（cactbot 776.1 → 781.3），兩發都在第一擊之前打完 */
const JUMP_LEAD = 9.2;
/** 和迴旋式一起出的跳躍波動砲的開始時間（迴旋式從 t0 開始詠唱） */
export const spinJumpAt = (t0: number): number => t0 + P3.spin.cast - JUMP_LEAD;

/** 直線（前後兩端，從王出發各 len 長）會不會打到 p */
const spinHit = (p: Vec, a: number, hb?: number): boolean =>
  hitRect(p, BOSS3, a, P3.spin.len, P3.spin.hw * 2, hb) || hitRect(p, BOSS3, a + Math.PI, P3.spin.len, P3.spin.hw * 2, hb);

/**
 * 打法掛勾：inner＝內場 Bot 的處理（取代預設的「每一擊前先算好格子」，從 t0 + 2.1 起；之前先刷新站太久的格子）；
 * outSide＝外場躲第一擊時站平臺中線的哪一側（-1 北、1 南；預設看自己現在在哪一側）；tip＝詠唱說明；
 * refreshOk＝詠唱一開始刷新格子時可以換到哪些格子（例如不要佔走別人等一下要去的格子）。
 */
export interface SpinOpts {
  refreshOk?: (dir: 1 | -1, e: Entity, c: Cell) => boolean;
  inner?: (G: GameState, t0: number, dir: 1 | -1, hits: { t: number; a: number }[]) => void;
  outSide?: (e: Entity) => -1 | 1;
  tip?: (dir: 1 | -1) => string;
}

export function spin(G: GameState, t0: number, opts: SpinOpts = {}): number {
  const tag = '迴旋式波動砲';
  seqAdd(G, t0, '迴旋式波動砲');
  const face = G.rng.chance(0.5) ? Math.PI / 2 : -Math.PI / 2, dir: 1 | -1 = variant(G, 'spinDir', G.rng.chance(0.5) ? 'cw' : 'ccw') === 'cw' ? 1 : -1;
  const hits = [0, 1, 2, 3, 4].map((k) => ({ t: t0 + P3.spin.cast + k * P3.spin.gap, a: face + dir * k * P3.spin.step }));
  const end = hits[4].t;
  at(G, t0, () => {
    setCast(G, '迴旋式波動砲', P3.spin.cast, `王面向${face > 0 ? '東' : '西'}、${dir > 0 ? '順' : '逆'}時針轉 90°：` + (opts.tip ? opts.tip(dir) : '內場跟著直線一格一格往前補；外場躲完跳躍波動砲後避開黃色直線'));
    say(G, '一群螻蟻，把你們趕盡殺絕！', 3);
    alertMsg(G, `迴旋式：${dir > 0 ? '順時針' : '逆時針'}`, 2.5);
    if (G.p2) G.p2.aura = { kind: 'spin', face, dir, until: end };
    busy(G, end + 2);
  });
  // Bot：先算好每一擊前要站的格子（有人還在移動、算不出來就再試，直到第一擊前 1 秒）
  // 詠唱很長：第一擊前先有幾個「不會被打」的步驟，讓 Bot 先就位（攻略：坦克先移到深處格）
  const pre: Hazard[] = [0.35, 0.55, 0.75].map((k) => ({ t: t0 + P3.spin.cast * k, hit: () => false }));
  const hz: Hazard[] = [...pre, ...hits.map((h) => ({ t: h.t, hit: (c: Cell) => spinHit(center(c), h.a, 0.6) }))];
  // 先刷新格子：五擊期間可能只往前補一兩格（上下孤島那格的人可能一直不動），站太久的人詠唱一開始就先換格
  const REFRESH = P2.standGone - (end + 2 - t0) - 6;
  at(G, t0 + 0.1, () => {
    const s = G.p2!, start = new Map<Entity, number>();
    G.ents.forEach((e) => {
      const c = cellUnder(e);
      if (!e.dead && zoneE(e) === 'in' && c && s.cells[c.idx].who === G.ents.indexOf(e) && s.cells[c.idx].stand >= REFRESH) start.set(e, c.idx);
    });
    if (start.has(G.player)) alertMsg(G, '先刷新格子：迴旋式期間可能沒機會換格', 3, true);
    for (let k = 0; k < 4; k++) rearrange(G, k, (e, c) => (!start.has(e) || c.idx !== start.get(e)) && (!opts.refreshOk || opts.refreshOk(dir, e, c)), G.t, t0 + 2);
  });
  if (opts.inner) opts.inner(G, t0, dir, hits);
  else for (let k = 0; k < 4; k++) {
    const tryPlan = (): void => { if (G.p2 && !dodge(G, k, hz.filter((h) => h.t > G.t + 0.3), G.t) && G.t + 0.4 < hits[0].t - 1) at(G, G.t + 0.4, tryPlan); };
    at(G, t0 + 2.1, tryPlan);
  }
  // 外場：跳躍波動砲打完後，留在平臺中線「自己現在這一側」躲第一擊（不要橫越中線），第一擊過後回原位
  const SAFE_Y = P3.spin.hw + 1.4;
  const outSpot = (e: Entity): Vec => {
    const s = opts.outSide ? opts.outSide(e) : (Math.sign(e.y) || 1);
    return Math.abs(e.y) >= SAFE_Y && Math.sign(e.y) === s ? { x: e.x, y: e.y } : { x: e.x, y: s * SAFE_Y };
  };
  at(G, hits[0].t - 0.9, () => {
    SIDES.forEach((side) => outers(G, side).forEach((e) => { if (isBot(G, e) && !e.dead) { e.mt = outSpot(e); e.buffs.sprint = G.t + 2; } }));
    const P = G.player;
    if (zoneE(P) !== 'in' && G.cfg.hint && !G.auto) G.hints = [{ ...outSpot(P), r: 1, label: '避開迴旋式直線' }];
  });
  at(G, hits[1].t, () => SIDES.forEach((side) => outers(G, side).forEach((e) => { if (isBot(G, e)) e.mt = homeE(e); })));
  hits.forEach((h, k) => {
    at(G, h.t - 1.1, () => { if (G.cfg.tele) G.tele.push({ k: 'line', ...BOSS3, a: h.a, hw: P3.spin.hw, len: P3.spin.len, until: h.t }); });
    at(G, h.t, () => {
      if (k === 0) G.hints = G.hints.filter((x) => x.label !== '避開迴旋式直線');
      G.ents.forEach((e) => {
        if (e.dead || !spinHit(e, h.a)) return;
        failE(G, e, tag, `第 ${k + 1} 擊被迴旋式直線打中`, zoneE(e) === 'in'
          ? { x: e.x, y: e.y, r: 1, label: '往直線已經掃過的格子補' }
          : { ...outSpot(e), r: 1, label: '避開黃色直線（平臺中線南北兩側）' });
      });
    });
  });
  at(G, end + 0.1, () => {
    const P = G.player;
    if (!P.dead && !G.fails.some((f) => f.startsWith(tag))) good(G, tag, '五擊全部躲開');
  });
  allSettle(G, end + 0.3);
  return end;
}

export type JumpOrder = 'frontFirst' | 'sideFirst';

/** 跳躍波動砲的兩個站位區：正面區、側面區（相對 f, r） */
// 小王在平臺外側（f = 4）面向內場：正面區在小王的內場側、側面區在小王兩旁
const FRONT: [number, number][] = [[-1, -1.2], [-1, 1.2], [-2.5, -1.2], [-2.5, 1.2], [-4, -1.2], [-4, 1.2]];
const SIDE: [number, number][] = [[3, -3.5], [3, 3.5], [1.5, -4], [1.5, 4], [0.5, -4.7], [0.5, 4.7]];

/** 打法掛勾：站位（zone＝這時要站的區：正面區或側面區）、詠唱說明 */
export interface JumpOpts { spot?: (e: Entity, side: Side, zone: 'front' | 'side') => Vec; tip?: string }

export function jump(G: GameState, t0: number, order?: JumpOrder, opts: JumpOpts = {}): number {
  const tag = '跳躍波動砲';
  const ord: JumpOrder = order ?? variant<JumpOrder>(G, 'jump', G.rng.chance(0.5) ? 'frontFirst' : 'sideFirst');
  seqAdd(G, t0, ord === 'frontFirst' ? '正側跳躍波動砲（小王）' : '側正跳躍波動砲（小王）');
  const t1 = t0 + 4, t2 = t1 + P3.jump.gap;
  const sbAt = (side: Side): Vec => rel(side, P3.jump.f, 0);
  // 面向內場（和平時面向場外相反）
  const faceIn = (side: Side): number => sbFacing(side) + Math.PI;
  const fans = (side: Side, which: 'front' | 'side'): number[] => (which === 'front' ? [faceIn(side)] : [faceIn(side) - Math.PI / 2, faceIn(side) + Math.PI / 2]);
  const first: 'front' | 'side' = ord === 'frontFirst' ? 'front' : 'side', second = first === 'front' ? 'side' : 'front';
  const spotOf = (e: Entity, side: Side, zone: 'front' | 'side', i: number): Vec => (opts.spot ? opts.spot(e, side, zone) : rel(side, ...(zone === 'front' ? FRONT : SIDE)[i % 6]));
  const idx = new Map<Entity, number>();
  at(G, t0, () => {
    setCast(G, ord === 'frontFirst' ? '正側跳躍波動砲' : '側正跳躍波動砲', t1 - t0, ord === 'frontFirst' ? '外場：先站兩側，第一發後進正面' : '外場：先站正面，第一發後到兩側');
    SIDES.forEach((side) => { const b = G.p2!.sb[side < 0 ? 0 : 1]; b.at = sbAt(side); b.atFace = faceIn(side); });
    const P = G.player;
    if (zoneE(P) !== 'in') alertMsg(G, (ord === 'frontFirst' ? '正側：先躲正面（站兩側），再進正面' : '側正：先躲兩側（站正面），再到兩側') + (opts.tip ?? ''), 2.5, true);
    SIDES.forEach((side) => outers(G, side).forEach((e, i) => {
      idx.set(e, i);
      if (isBot(G, e)) { e.mt = spotOf(e, side, second, i); e.buffs.sprint = G.t + 5; }
    }));
    if (zoneE(P) !== 'in' && G.cfg.hint && !G.auto) G.hints = [{ ...spotOf(P, zoneE(P) as Side, second, idx.get(P) ?? 0), r: 1, label: '先站這裡' }];
  });
  const fire = (t: number, which: 'front' | 'side', k: number): void => {
    at(G, t - 1, () => { if (G.cfg.tele) SIDES.forEach((side) => fans(side, which).forEach((a) => G.tele.push({ k: 'fan', ...sbAt(side), r: P3.jump.r, a, w: P3.jump.w, until: t }))); });
    at(G, t, () => {
      SIDES.forEach((side) => G.ents.forEach((e) => {
        if (e.dead || !fans(side, which).some((a) => hitFan(e, sbAt(side), P3.jump.r, a, P3.jump.w))) return;
        failE(G, e, tag, `第 ${k} 發被小王${which === 'front' ? '正前方' : '兩側'}的扇形打中（小王面向內場）`, { ...spotOf(e, side, which === 'front' ? 'side' : 'front', idx.get(e) ?? 0), r: 1, label: which === 'front' ? '站小王兩側（小王的北邊或南邊）' : `站小王正前方（朝內場那側，小王的${side < 0 ? '東' : '西'}邊）` });
      }));
      // 第一發後換區
      if (k === 1) {
        SIDES.forEach((side) => outers(G, side).forEach((e) => { if (isBot(G, e)) e.mt = spotOf(e, side, first, idx.get(e) ?? 0); }));
        const P = G.player;
        if (zoneE(P) !== 'in' && G.cfg.hint && !G.auto) G.hints = [{ ...spotOf(P, zoneE(P) as Side, first, idx.get(P) ?? 0), r: 1, label: '換區' }];
      }
    });
  };
  fire(t1, first, 1);
  fire(t2, second, 2);
  at(G, t2 + 0.1, () => {
    G.hints = [];
    SIDES.forEach((side) => { const b = G.p2!.sb[side < 0 ? 0 : 1]; b.at = null; b.atFace = undefined; });
    const P = G.player;
    if (zoneE(P) !== 'in' && !P.dead && !G.fails.some((f) => f.startsWith(tag))) good(G, tag, '兩發都躲開');
  });
  at(G, t2 + 0.3, () => SIDES.forEach((side) => outers(G, side).forEach((e) => { if (isBot(G, e)) e.mt = homeE(e); })));
  return t2;
}
