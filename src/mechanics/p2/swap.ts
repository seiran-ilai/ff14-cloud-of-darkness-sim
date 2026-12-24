/*
 * 混沌迫近（ルーミングカオス）、潛地式波動砲、磔殺、雲散（P3 華容道）
 *
 * 混沌迫近（王）：+cast 全員眩暈 2 秒並換位（同職能互換；內場格子的站立計時不重置）。
 *   換位規律（docs）：外場離王近的 3 人和另一側近的 3 人互換；外場遠的 3 人和內場「較遠一角」互換
 *   （北端或南端隨機）；沒和外場換的兩個內場角落彼此互換。
 *   模擬器（照小抄イディル改）：外場近 3 人＝D2、D3、D4（東西平臺互換），遠 3 人＝MT、H2、D1：
 *   A 隊進東北／東南角、C 隊進西北／西南角；西側角落的人到東平臺、東側角落的人到西平臺。
 *   換位後改坐對方的座位（之後所有站位都照新座位）；進格子的 MT 站角落格往中間 2 格（seatHome）。
 * 潛地式（王）：台詞「你逃得掉嗎？」。內場每個角落點 1 人，在他身後連放 16 次圓形（落在 lag 秒前的位置）。
 *   處理（攻略）：預兆一出來被點者就沿井字外圈順時針跑一圈回定點（16 發大約只追半圈）；其他人進凸出格讓路。
 * 磔殺（小王）：對外場 MT 的圓形死刑；其他人離開。
 * 雲散（小王）：小王消失（不判定）。
 * 估計值：見 tuning.ts P3.swap／P3.dive／P3.impale／P3.vanish。
 */
import { P3, TELE_SHOW, TRIPLE, HIT } from '../../core/tuning';
import { roleType, type Alliance, type Role, type Vec } from '../../core/constants';
import { cellAt, cellUnder, center, rel, sbPos, zoneE, roleE, homeE, seatOf, zoneOf, CORNERS, cornerOfCell, type Cell, type Side } from '../../core/p2';
import { dist } from '../../core/geometry';
import { hitCircle } from '../../core/hit';
import { at, setCast, alertMsg, say, seqAdd, variant, type Entity, type GameState } from '../../game/state';
import { good } from '../../game/results';
import { isBot } from '../../game/bots';
import { entIndex } from '../../game/p2state';
import { p2Goto } from '../../game/p2nav';
import { cornerMembers, rearrange, innerHome } from '../../game/p3plan';
import { failE, busy, outerSettle, outerGo, SIDES, outers } from './common';
import { LANE_HINT } from './triple';

type Seat = { al: Alliance; role: Role };
const seatKey = (s: Seat): string => `${s.al}-${s.role}`;
const ZONE_NAME = (s: Seat): string => { const z = zoneOf(s.al, s.role); return z === 'in' ? '內場' : z < 0 ? '西平臺' : '東平臺'; };

/** 內場角落的座位（依職能類型：坦克、補師、DPS） */
const CORNER_SEATS: Seat[][] = [
  [{ al: 'A', role: 'ST' }, { al: 'A', role: 'H1' }, { al: 'B', role: 'D1' }],
  [{ al: 'C', role: 'ST' }, { al: 'C', role: 'H1' }, { al: 'B', role: 'D2' }],
  [{ al: 'B', role: 'MT' }, { al: 'B', role: 'H1' }, { al: 'B', role: 'D3' }],
  [{ al: 'B', role: 'ST' }, { al: 'B', role: 'H2' }, { al: 'B', role: 'D4' }],
];
/** 換位提示用：內場寫出哪一角（角落換角落時「換到內場」不通順），平臺照 ZONE_NAME */
const CORNER_NAMES = ['西北角', '東北角', '西南角', '東南角'];
const PLACE_NAME = (s: Seat): string => {
  const k = CORNER_SEATS.findIndex((c) => c.some((x) => seatKey(x) === seatKey(s)));
  return k >= 0 ? `內場・${CORNER_NAMES[k]}` : ZONE_NAME(s);
};
const FAR: Role[] = ['MT', 'H2', 'D1'];
const NEAR: Role[] = ['D2', 'D3', 'D4'];
const byType = (seats: Seat[], r: Role): Seat => seats.find((s) => roleType(s.role) === roleType(r))!;

/**
 * 換位的配對（座位對座位）。小抄（イディル改）：外場遠的 3 人換到「較遠一側」的角落——
 * A 隊（西平臺）的 MT／H2／D1 進東北或東南角，C 隊（東平臺）的進西北或西南角；
 * 被換出來的角落：西側角落的人到東平臺、東側角落的人到西平臺。
 */
function swapPairs(north: boolean): [Seat, Seat][] {
  const pairs: [Seat, Seat][] = NEAR.map((r) => [{ al: 'A', role: r }, { al: 'C', role: r }]);
  const wk = north ? 0 : 2, ek = north ? 1 : 3;
  FAR.forEach((r) => {
    pairs.push([{ al: 'A', role: r }, byType(CORNER_SEATS[ek], r)]);
    pairs.push([{ al: 'C', role: r }, byType(CORNER_SEATS[wk], r)]);
  });
  const [x, y] = north ? [2, 3] : [0, 1];
  CORNER_SEATS[x].forEach((s) => pairs.push([s, byType(CORNER_SEATS[y], s.role)]));
  return pairs;
}

/**
 * 換位的打法差異（打法不同時可以換掉）：
 * pairs：座位對座位（'A-MT' 形式；函式＝換位那一刻才決定，例如子言兩側各自抽北或南）；home：換位後的站位（回傳 undefined＝照座位）；tip：詠唱說明；
 * outerPre：詠唱時外場的誘導站位（例如子言：平臺外側 MT／H2／D1、內側 D2／D3／D4；沒有＝留在原地）。
 * innerPre：詠唱時內場的換線站位（回傳 undefined＝回自己的待機格；沒有這個選項＝留在原地）。
 */
export interface SwapOpts { pairs?: [string, string][] | ((G: GameState) => [string, string][]); home?: (e: Entity) => Vec | undefined; tip?: string; outerPre?: (e: Entity, side: -1 | 1) => Vec; innerPre?: (e: Entity) => Cell | undefined }

const parseSeat = (k: string): Seat => { const [al, role] = k.split('-'); return { al: al as Alliance, role: role as Role }; };

export function swap(G: GameState, t0: number, opts: SwapOpts = {}): number {
  const tag = '混沌迫近';
  seqAdd(G, t0, '混沌迫近（換位）');
  const tR = t0 + P3.swap.cast;
  const north = opts.pairs ? true : variant(G, 'swap', G.rng.chance(0.5) ? 'north' : 'south') === 'north';
  at(G, t0, () => {
    setCast(G, '混沌迫近', P3.swap.cast, opts.tip ?? `換位：外場 MT／H2／D1 換到另一側的${north ? '北' : '南'}端角落（A 隊→東、C 隊→西），那兩個角落的人換到另一側平臺；D2／D3／D4 東西互換；換位後坦克記得挑釁`);
    busy(G, tR + 3);
    if (opts.outerPre) {
      SIDES.forEach((side) => outers(G, side).forEach((e) => { if (isBot(G, e)) outerGo(G, e, opts.outerPre!(e, side)); }));
      const P = G.player, z = zoneE(P);
      if (z !== 'in' && G.cfg.hint && !G.auto) G.hints = [{ ...opts.outerPre(P, z), r: 1, label: '換位誘導站位' }];
    }
    if (opts.innerPre) {
      // 四個角落都站（實戰被換的角落依落點而定）；換位會把所有人直接送到新座位，所以詠唱結束前站好就好
      for (let k = 0; k < 4; k++) {
        const m = cornerMembers(G, k);
        if (!m.length) continue;
        const goals = new Map<Entity, Cell>(m.map((e) => [e, opts.innerPre!(e) ?? cellUnder(homeE(e))!]));
        rearrange(G, k, goals, G.t, tR);
        const P = G.player;
        if (G.cfg.hint && !G.auto && goals.has(P)) G.hints = [{ ...center(goals.get(P)!), r: 1.2, label: '換線站位' }];
      }
    }
  });
  at(G, tR, () => {
    if (opts.outerPre || opts.innerPre) G.hints = G.hints.filter((h) => h.label !== '換位誘導站位' && h.label !== '換線站位');
    const s = G.p2!;
    const holder = new Map<string, Entity>();
    G.ents.forEach((e) => holder.set(seatKey(seatOf(e)), e));
    const before = new Map(G.ents.map((e) => [e, seatOf(e)]));
    const pairs = typeof opts.pairs === 'function' ? opts.pairs(G) : opts.pairs;
    (pairs ? pairs.map(([a, b]): [Seat, Seat] => [parseSeat(a), parseSeat(b)]) : swapPairs(north)).forEach(([a, b]) => {
      const ea = holder.get(seatKey(a)), eb = holder.get(seatKey(b));
      if (!ea || !eb || ea.dead || eb.dead) return;
      ea.seat = b; eb.seat = a;
    });
    // 小抄：進格子的外場 MT 站「角落格往中間 2 格」（不是原本角落坦克的位置，角落格旁 1 格）
    if (opts.home) G.ents.forEach((e) => { if (!e.dead) { const h = opts.home!(e); if (h) e.seatHome = h; } });
    else G.ents.forEach((e) => {
      if (e.dead || e.role !== 'MT' || zoneOf(e.al, e.role) === 'in' || zoneE(e) !== 'in') return;
      const [ci, cj] = CORNERS[cornerOfCell(cellUnder(homeE(e))!)];
      e.seatHome = center(cellAt(ci === 1 ? 3 : 4, cj)!);
    });
    // 瞬間換位：站到新座位；內場格子的站立計時不重置（換成新的人繼續算）
    const stands = new Map<number, number>();
    G.ents.forEach((e) => { const c = cellUnder(e); if (c && !e.dead) stands.set(entIndex(G, e), s.cells[c.idx].stand); });
    G.ents.forEach((e) => {
      if (e.dead) return;
      const h = homeE(e);
      Object.assign(e, { x: h.x, y: h.y, px: h.x, py: h.y, mt: { ...h }, ov: null, nav: undefined, faceLock: null, forced: null });
      e.p2r = undefined;
      e.stun = G.t + P3.swap.stun; e.stunKind = 'stun';
    });
    G.ents.forEach((e) => {
      const c = cellUnder(e);
      if (!c || e.dead) return;
      const old = G.ents.find((o) => seatKey(before.get(o)!) === seatKey(seatOf(e)));
      const cs = s.cells[c.idx];
      cs.who = entIndex(G, e);
      cs.stand = old ? stands.get(entIndex(G, old)) ?? cs.stand : cs.stand;
    });
    G.fx.push({ k: 'flash', until: G.t + 0.4 });
    const P = G.player;
    const moved = seatKey(before.get(P)!) !== seatKey(seatOf(P));
    alertMsg(G, moved ? `換位：你被換到${PLACE_NAME(seatOf(P))}（${seatKey(seatOf(P))} 的位置）` : '換位：你留在原地', 3, true);
    if (!P.dead) good(G, tag, moved ? `換到${ZONE_NAME(seatOf(P))}` : '沒有換位');
  });
  return tR + P3.swap.stun;
}

/** 井字外圈的四個角落格，順時針（西北 → 東北 → 東南 → 西南） */
const LOOP = [0, 1, 3, 2];

/**
 * 打法掛勾（預設照イディル改：被點的人到角落格、其他人進兩個凸出格，跑完回角落格／定點）：
 * pre＝詠唱時每個人站的格子（k＝角落）；runEnd＝被點的人跑完一圈停的位置；
 * fill＝被點的人跑離角落後，誰補到哪一格（例如同角坦克補到被點的人原本的凸出格）；tip＝詠唱說明。
 */
export interface DiveOpts {
  pre?: (e: Entity, k: number) => Cell;
  runEnd?: (tg: Entity, k: number) => Vec;
  fill?: (tg: Entity, k: number, members: Entity[]) => { who: Entity; to: Cell } | null;
  tip?: string;
}
/** 預站位：已經在那格站超過幾秒的人先換一格再回來（子言版 D 的預站位就是自己的待機格，從前一招就站著，門檻放低） */
const DIVE_HOP = 3;
/** 被點的人離角落格中心多遠後補位的人才出發（追擊落在 lag 秒前的位置：約 1 秒的跑速＋圓形半徑） */
const FILL_CLEAR = 7.5;
/** 換位後直走（lanePath）不在格子中央停頓，跑得比較快：多等約 1 秒的跑速（追擊落在 1 秒前的位置） */
const FILL_CLEAR_LANE = 11;

/** 換位後追擊和三重暗之戰技重疊時，被點的人經過直條走這條線（|x|＝8.6 m）：單手球只蓋到直條外半邊（halfR 13.5 m，邊緣在直條中線） */
const LANE_X = 8.6;

/**
 * 換位後的跑法（和三重暗之戰技重疊）：照順時針的角落一路直走，經過直條時走靠王那一側（單手球打不到），
 * 終點在單手球範圍內就站同一格靠王那一側（戰技結束後回座位時再站回定點）。from＝起點（目前位置）。
 */
function lanePath(from: Vec, corners: Vec[], end: Vec): Vec[] {
  const sb = (x: number): Vec => sbPos(x < 0 ? -1 : 1);
  const danger = (p: Vec): boolean => dist(p, sb(p.x)) <= TRIPLE.halfR + HIT + 0.3;
  const out: Vec[] = [];
  const push = (p: Vec): void => { const q = out[out.length - 1] ?? from; if (dist(p, q) > 0.3) out.push(p); };
  let prev = corners[0];
  push(prev);
  const legs = [...corners.slice(1), end];
  legs.forEach((tgt, n) => {
    const last = n === legs.length - 1;
    const fin = last && danger(tgt) ? { x: Math.sign(tgt.x) * LANE_X, y: tgt.y } : tgt;
    // 直條：起點是角落格（|x|＝10），終點在同一條直條上（定點不一定在格子中央）
    if (Math.abs(Math.abs(prev.x) - 10) < 0.5 && Math.sign(prev.x) === Math.sign(tgt.x) && Math.abs(Math.abs(tgt.x) - 10) <= 2) {
      const xi = Math.sign(prev.x) * LANE_X, d = Math.sign(tgt.y - prev.y), span = Math.abs(tgt.y - prev.y);
      if (span > 4.5) push({ x: xi, y: prev.y + d * 4 });
      const y2 = Math.abs(Math.abs(tgt.y) - 10) < 0.5 ? tgt.y - d * 4 : tgt.y;
      if ((y2 - (prev.y + d * 4)) * d > 0) push({ x: xi, y: y2 });
    }
    push(fin);
    prev = tgt;
  });
  return out;
}

export function dive(G: GameState, t0: number, opts: DiveOpts = {}): number {
  const tag = '潛地式波動砲';
  seqAdd(G, t0, '潛地式波動砲');
  const tS = t0 + P3.dive.cast;
  // 詠唱結束（腳下出預兆）就開始跑；第一發落在 lag 秒前的位置，16 發大約追半圈
  const fires = Array.from({ length: P3.dive.n }, (_, k) => tS + P3.dive.lag + k * P3.dive.gap);
  const end = fires[fires.length - 1];
  const targets: Entity[] = [];
  at(G, t0, () => {
    setCast(G, '潛地式波動砲', P3.dive.cast, opts.tip ?? '內場每角點 1 人：被點的人詠唱一結束就沿外圈順時針跑一圈回角落格（追擊約半圈就停）；其他人進凸出格讓路');
    say(G, '你逃得掉嗎？', 3);
    busy(G, tS + 13);
    // 被點的人大約跑完一圈的時間（之後的三重暗之戰技在這之前打的話，內場不換格、只在格子裡站到打不到的位置）
    G.p2!.chaseUntil = tS + 11;
  });
  const tgOf = new Map<number, Entity>();
  at(G, t0 + 0.5, () => {
    for (let k = 0; k < 4; k++) {
      const m = cornerMembers(G, k);
      if (!m.length) continue;
      const tg = G.rng.pickOne(m);
      targets.push(tg);
      tgOf.set(k, tg);
      tg.mark = { kind: 'dive', until: end };
      if (opts.pre) {
        const goals = new Map<Entity, Cell>(m.map((e) => [e, opts.pre!(e, k)]));
        // 已經站在預站位、而且站了一陣子的人：其他人先就位，他再換一格再回來（之後要一路站到潛地式後的三重暗之戰技，否則中途會被迫刷新）。
        // 先就位再換格：換格時其他人不動（當障礙物），不會把整角的人打亂
        const s = G.p2!, hop = new Map<Entity, number>();
        m.forEach((e) => { const c = cellUnder(e); if (c && c === goals.get(e) && s.cells[c.idx].stand >= DIVE_HOP) hop.set(e, c.idx); });
        const still = new Set(m.filter((e) => !hop.has(e)));
        if (hop.size) {
          rearrange(G, k, goals, G.t, tS, () => rearrange(G, k, (e, c) => !hop.has(e) || c.idx !== hop.get(e), G.t, Math.min(G.t + 2.5, tS), () => rearrange(G, k, goals, G.t, tS), still));
        } else rearrange(G, k, goals, G.t, tS);
        const P = G.player;
        if (G.cfg.hint && !G.auto && goals.has(P)) G.hints = [{ ...center(goals.get(P)!), r: 1.2, label: P === tg ? '詠唱結束就順時針跑' : '潛地式預站位' }];
        continue;
      }
      const [ci, cj] = CORNERS[k];
      const prot = [cellAt(ci, cj === 1 ? 0 : 7)!, cellAt(ci === 1 ? 0 : 7, cj)!];
      const others = m.filter((e) => e !== tg);
      // 讓路的人：分到兩個凸出格（離得近的先選）
      const goals = new Map<Entity, Cell>([[tg, cellAt(ci, cj)!]]);
      const d0 = (e: Entity, c: Cell): number => dist(e, center(c));
      if (others.length === 2 && d0(others[0], prot[0]) + d0(others[1], prot[1]) > d0(others[0], prot[1]) + d0(others[1], prot[0])) prot.reverse();
      others.forEach((e, i) => goals.set(e, prot[i]));
      rearrange(G, k, goals, G.t, tS);
      const P = G.player;
      if (G.cfg.hint && !G.auto && goals.has(P)) G.hints = [{ ...center(goals.get(P)!), r: 1.2, label: P === tg ? '到角落格，詠唱結束就跑' : '進凸出格讓路' }];
    }
    if (targets.includes(G.player)) alertMsg(G, '你被潛地式點名：詠唱結束就順時針跑，不要停', 2.5, true);
  });
  // 被點的人沿外圈順時針跑：到一個角落格就換下一個；最後一段（回到起點角落）攻略是「回定點」：
  // 自己的定點在最後一段路上（例如角落格南邊那格）就直接停在定點，不跑過頭再折返
  // 換位後（三重暗之戰技已經開始詠唱）：一路直走、經過直條走靠王那一側（lanePath），不經過格子中央
  at(G, tS, () => {
    G.hints = [];
    const lane = G.p2!.tripleUntil > G.t;
    targets.forEach((tg) => {
      const home = homeE(tg), homeCell = cellUnder(home)!;
      const k0 = LOOP.indexOf(cornerOfCell(homeCell));
      const cornerAt = (s: number): Cell => { const [i, j] = CORNERS[LOOP[(k0 + s) % 4]]; return cellAt(i, j)!; };
      // 最後一段：從前一個角落到起點角落，定點在這條路上（同一行／列、在兩個角落之間）
      const from = cornerAt(3), to = cornerAt(4);
      const between = (a: number, b: number, x: number): boolean => x >= Math.min(a, b) && x <= Math.max(a, b);
      const homeOnLast = (homeCell.i === to.i && from.i === to.i && between(from.j, to.j, homeCell.j))
        || (homeCell.j === to.j && from.j === to.j && between(from.i, to.i, homeCell.i));
      const target = (s: number): Vec => (s === 4 && opts.runEnd ? opts.runEnd(tg, cornerOfCell(homeCell)) : s === 4 && homeOnLast ? home : center(cornerAt(s)));
      if (lane) {
        const pts = lanePath(tg, [0, 1, 2, 3].map((s) => center(cornerAt(s))), target(4));
        if (tg === G.player && G.cfg.hint && !G.auto) {
          G.hints = pts.filter((p) => Math.abs(Math.abs(p.x) - LANE_X) < 0.01).map((p) => ({ ...p, r: 0.8, label: LANE_HINT }));
          // 跑完一圈（或時間到）就清掉綠圈
          const clear = (): void => { if (!G.p2) return; const last = pts[pts.length - 1]; if (G.t >= tS + 11 || tg.dead || dist(tg, last) < 1) G.hints = G.hints.filter((h) => h.label !== LANE_HINT); else at(G, G.t + 0.2, clear); };
          at(G, tS + 1, clear);
        }
        if (!isBot(G, tg)) return;
        let idx = 0, started = false;
        const run = (): void => {
          // 別人下了指令（p2Goto 會清掉直走）就不再跑
          if (tg.dead || !G.p2 || (started && !tg.p2direct)) return;
          // 改成自己操作（例如示範中按「改成自己練」）：不再替他跑
          if (!isBot(G, tg)) { tg.p2direct = false; return; }
          while (idx < pts.length && dist(tg, pts[idx]) < 0.3) idx++;
          if (idx >= pts.length) { tg.p2direct = false; return; }
          tg.p2direct = true;
          started = true;
          tg.mt = pts[idx];
          tg.buffs.sprint = G.t + 2;
          at(G, G.t + 0.1, run);
        };
        run();
        return;
      }
      if (!isBot(G, tg)) return;
      let step = 1, sent = 0;
      const go = (): void => {
        if (tg.dead || step > 4 || !G.p2) return;
        if (dist(tg, target(step)) < 0.3) step++;
        // 目標換了才重新下指令（每次下指令都會重算路，太頻繁會一直退回格子中央）
        if (step <= 4 && sent !== step) { p2Goto(G, tg, target(step)); sent = step; }
        tg.buffs.sprint = G.t + 2;
        at(G, G.t + 0.15, go);
      };
      go();
    });
    const P = G.player;
    if (targets.includes(P) && G.cfg.hint && !G.auto) alertMsg(G, lane ? '開始跑！順時針跑一圈；三重暗之戰技同時在打，經過直條走靠王那一側（綠圈）' : '開始跑！沿外圈順時針跑一圈', 2.5);
  });
  // 補位：被點的人經過自己的角落格、跑遠到追擊打不到角落格後才出發
  if (opts.fill) {
    const fill = opts.fill;
    at(G, tS, () => tgOf.forEach((tg, k) => {
      const f = fill(tg, k, cornerMembers(G, k));
      if (!f) return;
      const [ci, cj] = CORNERS[k], cc = cellAt(ci, cj)!;
      let passed = false;
      const clear = G.p2!.tripleUntil > G.t ? FILL_CLEAR_LANE : FILL_CLEAR;
      const poll = (): void => {
        if (!G.p2 || f.who.dead || G.t > tS + 9) return;
        if (cellUnder(tg) === cc) passed = true;
        if (tg.dead || (passed && dist(tg, center(cc)) > clear)) {
          if (isBot(G, f.who)) { f.who.buffs.sprint = G.t + 2; p2Goto(G, f.who, center(f.to)); }
          else if (G.cfg.hint && !G.auto) G.hints = [{ ...center(f.to), r: 1.2, label: '補位到凸出格' }];
          return;
        }
        at(G, G.t + 0.1, poll);
      };
      poll();
    }));
  }
  // 追擊：落在 lag 秒前的位置
  fires.forEach((tf, i) => {
    const spots = new Map<Entity, Vec>();
    at(G, tf - P3.dive.lag, () => targets.forEach((tg) => {
      if (tg.dead) return;
      spots.set(tg, { x: tg.x, y: tg.y });
      G.tele.push({ k: 'circle', x: tg.x, y: tg.y, r: P3.dive.r, until: tf });
    }));
    at(G, tf, () => spots.forEach((p) => G.ents.forEach((e) => {
      if (e.dead || !hitCircle(e, p, P3.dive.r)) return;
      failE(G, e, tag, `第 ${i + 1} 發追擊打中`, { ...homeE(e), r: 1, label: targets.includes(e) ? '預兆出來就跑，不要停' : '進凸出格讓路' });
    })));
  });
  at(G, end + 0.1, () => {
    targets.forEach((tg) => { tg.mark = undefined; });
    const P = G.player;
    if (zoneE(P) === 'in' && !P.dead && !G.fails.some((f) => f.startsWith(tag))) good(G, tag, targets.includes(P) ? '跑完一圈，追擊都沒打中' : '讓路成功，沒被追擊打中');
  });
  // 外場沒事：一開始就回待機位置；內場等被點的人跑完一圈（約 10 秒）回到角落格後才回座位
  outerSettle(G, t0 + 0.3);
  // 三重暗之戰技已經開始（換位後和追擊重疊）就不在這裡回座位：戰技的換格會被打斷，戰技結束後自己會回座位
  at(G, tS + 11.5, () => { if (G.p2!.tripleUntil <= G.t) innerHome(G, G.t, tS + 17.5); });
  return end;
}

/** 磔殺：小王對外場 MT 的圓形死刑 */
export function impale(G: GameState, t0: number): number {
  const tag = '磔殺';
  seqAdd(G, t0, '磔殺（小王，坦克死刑）');
  const tR = t0 + P3.impale.cast;
  const tank = (side: Side): Entity | undefined => outers(G, side).find((e) => roleE(e) === 'MT');
  const BACK: [number, number][] = [[-2.5, -3], [-2.5, 0], [-2.5, 3], [-4, -1.5], [-4, 1.5]];
  at(G, t0, () => {
    setCast(G, '磔殺', P3.impale.cast, '外場 MT 到平臺前緣吃死刑，其他人往內側退開');
    SIDES.forEach((side) => {
      const tk = tank(side);
      outers(G, side).forEach((e) => {
        if (!isBot(G, e)) return;
        e.mt = e === tk ? rel(side, 4.2, 0) : rel(side, ...BACK[outers(G, side).filter((o) => o !== tk).indexOf(e) % 5]);
      });
      if (tk) tk.mark = { kind: 'impale', until: tR };
    });
  });
  at(G, tR - TELE_SHOW, () => SIDES.forEach((side) => { const tk = tank(side); if (tk && G.cfg.tele) G.tele.push({ k: 'circle', x: tk.x, y: tk.y, r: P3.impale.r, until: tR }); }));
  at(G, tR, () => {
    SIDES.forEach((side) => {
      const tk = tank(side);
      if (!tk || tk.dead) return;
      tk.mark = undefined;
      const p = { x: tk.x, y: tk.y };
      G.ents.forEach((e) => { if (e !== tk && !e.dead && hitCircle(e, p, P3.impale.r)) failE(G, e, tag, '被坦克死刑波及', { ...rel(side, -2.5, 0), r: 1.5, label: '往平臺內側退開' }); });
    });
    const P = G.player;
    if (zoneE(P) !== 'in' && !P.dead && !G.fails.some((f) => f.startsWith(tag))) good(G, tag, roleE(P) === 'MT' ? '吃下死刑，沒波及隊友' : '躲開坦克死刑');
  });
  at(G, tR + 0.3, () => SIDES.forEach((side) => outers(G, side).forEach((e) => { if (isBot(G, e)) e.mt = homeE(e); })));
  return tR;
}

/** 雲散：小王消失 */
export function vanish(G: GameState, t0: number): number {
  seqAdd(G, t0, '雲散（小王消失）');
  at(G, t0, () => setCast(G, '雲散', P3.vanish.cast, '小王消失，把受到的傷害轉給王；內外場結界消失'));
  at(G, t0 + P3.vanish.cast, () => { G.p2!.vanished = true; alertMsg(G, '小王消失了', 2); });
  return t0 + P3.vanish.cast;
}

