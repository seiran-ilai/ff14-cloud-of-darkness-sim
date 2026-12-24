/*
 * 恐懼之雲（P3 華容道，王）
 * 時間點（相對 t0）：0 詠唱，王身邊出現紫色環形暗雲（→ 環形 AOE）或方形暗雲（→ 十字 AOE）；+cast 判定。
 * 判定規則：被打中＝恐怖 6 秒（不能動，格子照樣計時）。
 *   環形（月環）：r0～r1 之間，幾乎蓋滿整個外場；內場站到靠王的格子（最外圈的凸出格會被打到），
 *     外場到平臺緊貼華容道的那一小塊。
 *   十字：南北、東西兩條很寬的直線（玩家回饋：會吃掉內場格子的一半）；外場要到環狀地板斜角迴避；
 *     內場站在格子的外半邊（Bot 先換到有安全站點的格子，再站到格子裡的安全點）。
 * 估計值：詠唱 5 秒、環形 14～29.5 m（內緣照使用者截圖的紅圈；十字路口格只有靠王那一角安全）、十字半寬 10 m（見 tuning.ts P3.fear）。
 */
import { P3, HIT, TELE_SHOW } from '../../core/tuning';
import { cellUnder, cellPath, homeE, zoneE, roleE, rel, cornerOfCell, type Cell } from '../../core/p2';
import type { Vec } from '../../core/constants';
import { hitRing, hitLine } from '../../core/hit';
import { at, setCast, alertMsg, say, seqAdd, variant, type Entity, type Fix, type GameState } from '../../game/state';
import { good } from '../../game/results';
import { isBot } from '../../game/bots';
import { cornerMembers, curCorner, zoneCells, rearrange, cellSafePoint } from '../../game/p3plan';
import { failE, busy, allSettle, SIDES, outers, BOSS3, ringWalk, outerGo } from './common';

export type FearKind = 'ring' | 'cross';
const NAME: Record<FearKind, string> = { ring: '環形', cross: '十字' };

const hitBy = (kind: FearKind, p: Vec, hb = HIT): boolean => (kind === 'ring'
  ? hitRing(p, BOSS3, P3.fear.r0, P3.fear.r1, hb)
  : hitLine(p, BOSS3, 0, P3.fear.crossHW, hb) || hitLine(p, BOSS3, Math.PI / 2, P3.fear.crossHW, hb));

/** 把一個角落的人分到安全格：總路徑最短（玩家也算進來，只是不會被搬） */
function assignSafe(G: GameState, k: number, safe: (c: Cell) => boolean): Map<Entity, Cell> {
  const people = cornerMembers(G, k);
  const cells = zoneCells(G, k).filter(safe);
  const cur = (e: Entity): Cell => cellUnder(e) ?? cellUnder(homeE(e))!;
  // 已經站在安全格的人不動
  if (people.every((e) => safe(cur(e)))) return new Map(people.map((e) => [e, cur(e)]));
  let best: Cell[] = [], bestCost = Infinity;
  const pick = (i: number, acc: Cell[]): void => {
    if (i === people.length) {
      const cost = people.reduce((s, e, j) => s + (cellPath(cur(e), acc[j])?.length ?? 99), 0);
      if (cost < bestCost) { bestCost = cost; best = acc.slice(); }
      return;
    }
    cells.forEach((c) => { if (!acc.includes(c)) { acc.push(c); pick(i + 1, acc); acc.pop(); } });
  };
  pick(0, []);
  return new Map(people.map((e, j) => [e, best[j] ?? cur(e)]));
}

/** 環形（月環）時外場的閃避點：平臺緊貼華容道的那一小塊（相對 f 往內約 9.7 m） */
// 環形內緣 14 m（判定圈 0.5 m，離王要小於 13.5 m）：6 人都站 |x| 13.0 m（平臺內緣 12.6 m）、南北 ±2.5 m 內（離王最遠 13.24 m）
const ringSpot = (side: -1 | 1, i: number): Vec => rel(side, -10.5, [-2.5, -1.5, -0.5, 0.5, 1.5, 2.5][i % 6]);

/** 十字時外場的閃避點：環狀地板的斜角（北 3 人、南 3 人） */
function crossSpot(e: Entity, side: -1 | 1): Vec {
  const north = ['MT', 'D1', 'D3'].includes(roleE(e));
  const k = { MT: 0, H2: 0, D1: 1, D2: 1, D3: 2, D4: 2 }[roleE(e) as 'MT'] ?? 0;
  // 十字很寬（半寬 10 m）：斜角要離兩條線都超過 10.5 m
  const pts: [number, number][] = [[17.5, 17.5], [20, 14.5], [14.5, 20.3]];
  return { x: side * pts[k][0], y: (north ? -1 : 1) * pts[k][1] };
}

/**
 * 打法不同時可以換掉的部分（預設照イディル改）：
 * inner＝內場這個人要換到的格子（沒有就自動找安全格）；outer＝外場閃避點（沒有就照イディル改）；tip＝詠唱提示。
 */
export interface FearOpts {
  inner?: (e: Entity, kind: FearKind) => Cell | undefined;
  outer?: (e: Entity, side: -1 | 1, kind: FearKind) => Vec | undefined;
  tip?: (kind: FearKind) => string;
}

export function fear(G: GameState, t0: number, forced?: FearKind, opts: FearOpts = {}): number {
  const tag = '恐懼之雲';
  const kind: FearKind = forced ?? variant<FearKind>(G, 'fear', G.rng.chance(0.5) ? 'ring' : 'cross');
  const tR = t0 + P3.fear.cast;
  seqAdd(G, t0, `恐懼之雲（${NAME[kind]}）`);
  // 格子裡的安全站點（十字＝格子外半邊、環形＝靠王那一側；十字路口格只剩靠王那一角）
  const safeIn = (c: Cell): Vec | null => cellSafePoint(c, (p) => hitBy(kind, p, HIT + 0.2));
  // イディル改外場環形：Bot 實際分到的站位（t0 + 0.8 排好，回放的正確位置也用它）
  const ringSlot = new Map<Entity, Vec>();
  /** 回放／提示的正確站位：點本身一定不會被打到 */
  const fixFor = (e: Entity): Fix => {
    if (zoneE(e) === 'in') {
      // 指定格（子言）或座位格；格子裡沒有安全點（例如環形時的凸出格）就改用同一角最近、有安全點的格子
      const c0 = opts.inner?.(e, kind) ?? cellUnder(homeE(e));
      let p = c0 && safeIn(c0), cell = c0;
      if (!p && c0) {
        const alt = zoneCells(G, cornerOfCell(c0)).map((c) => ({ c, q: safeIn(c) })).filter((x): x is { c: Cell; q: Vec } => !!x.q)
          .sort((a, b) => Math.hypot(a.q.x - c0.cx, a.q.y - c0.cy) - Math.hypot(b.q.x - c0.cx, b.q.y - c0.cy));
        p = alt[0]?.q ?? null;
        cell = alt[0]?.c;
      }
      // 標籤照退路實際選到的格子（例如凸出格的人退到十字路口格）
      return { ...(p ?? homeE(e)), r: 0.8, label: kind === 'ring' ? (p && cell?.cross ? '十字路口格靠王那一角' : '站到靠王的格子（各條中段）') : '離開中央十字線上的格子（站格子外半邊）' };
    }
    const side = zoneE(e) as -1 | 1;
    const o = opts.outer?.(e, side, kind);
    if (o) return { ...o, r: kind === 'ring' ? 0.5 : 1.5, label: kind === 'ring' ? '到平臺緊貼華容道的那一塊' : '到環狀地板斜角' };
    return kind === 'ring' ? { ...(ringSlot.get(e) ?? rel(side, -10.5, 0)), r: 0.6, label: '到平臺緊貼華容道的那一塊' } : { ...crossSpot(e, side), r: 1.5, label: '到環狀地板斜角' };
  };
  at(G, t0, () => {
    setCast(G, '恐懼之雲', P3.fear.cast, opts.tip ? opts.tip(kind) : kind === 'ring'
      ? '王身邊環形暗雲 → 月環幾乎蓋滿外場：內場站到靠王的格子，外場到平臺緊貼華容道的那一塊'
      : '王身邊方形暗雲 → 十字 AOE（很寬）：內場站格子外半邊，外場沿環狀地板到斜角');
    say(G, '暗雲帶來了恐懼……', 3);
    G.p2!.fear = { kind, until: tR };
    busy(G, tR + 1);
  });
  // Bot 反應後開始移動
  at(G, t0 + 0.8, () => {
    // 格子裡要有安全的站點（十字＝格子外半邊、環形＝靠王那一側；十字路口格只剩靠王那一角）
    const spot = safeIn;
    const safeCell = (c: Cell): boolean => !!spot(c);
    for (let k = 0; k < 4; k++) {
      // 站在這個角落、座位在別角落的人（例如種子彈補位到隔壁角、還沒回去）：座位那一角搬不到他，
      // 這一角要把他一起搬到安全格，不然他占著的格子會讓整角排不出來
      const members = cornerMembers(G, k);
      const guests = G.ents.filter((e) => !e.dead && isBot(G, e) && zoneE(e) === 'in' && cellUnder(e) && curCorner(e) === k && !members.includes(e));
      // Bot：任何有安全站點的格子都行（用最少步數），到了再站到格子裡的安全點；玩家的建議格用最短路徑分配
      // 打法指定了每個人的格子（而且都安全）：照指定換格；否則任何安全格都行
      const fixed = opts.inner ? new Map(cornerMembers(G, k).map((e) => [e, opts.inner!(e, kind) ?? cellUnder(homeE(e))!] as [Entity, Cell])) : null;
      // 指定格被同角落的別人佔著（例如刷新、躲戰技後站亂了）時來不及互換，改成任何安全格
      const taken = (e: Entity, c: Cell): boolean => cornerMembers(G, k).some((o) => o !== e && cellUnder(o) === c);
      // 指定格不在這個角落（被荊棘隔在別的角落的人）也改成任何安全格
      const useFixed = !!fixed && !guests.length && [...fixed.values()].every((c) => c && safeCell(c) && cornerOfCell(c) === k) && new Set([...fixed.values()].map((c) => c.idx)).size === fixed.size
        && [...fixed].every(([e, c]) => cellUnder(e) === c || !taken(e, c));
      const goals = useFixed ? fixed! : assignSafe(G, k, safeCell);
      rearrange(G, k, useFixed ? fixed! : (_e, c) => safeCell(c), G.t, tR - 0.2, () => [...cornerMembers(G, k), ...guests].forEach((e) => {
        const c = cellUnder(e), p = c && cornerOfCell(c) === k && spot(c);
        if (p && isBot(G, e) && !e.dead) e.mt = p;
      }), undefined, guests);
      const mine = goals.get(G.player), mp = mine && spot(mine);
      if (mp && G.cfg.hint && !G.auto) G.hints = [{ ...mp, r: 0.8, label: kind === 'cross' ? '格子外半邊' : mine.cross ? '十字路口格靠王那一角' : '格子靠王那一半' }];
    }
    // 外場：十字到環狀地板斜角；月環到平臺緊貼華容道的那一塊（安全區只有那裡）
    SIDES.forEach((side) => outers(G, side).forEach((e, i) => {
      if (kind === 'ring' && !opts.outer) ringSlot.set(e, ringSpot(side, i));
      if (!isBot(G, e)) return;
      const o = opts.outer?.(e, side, kind);
      if (kind === 'cross') ringWalk(G, e, o ?? crossSpot(e, side), G.t);
      else outerGo(G, e, o ?? ringSpot(side, i));
    }));
    if (kind === 'cross') {
      const P = G.player;
      if (zoneE(P) !== 'in' && G.cfg.hint && !G.auto) G.hints = [{ ...(opts.outer?.(P, zoneE(P) as -1 | 1, kind) ?? crossSpot(P, zoneE(P) as -1 | 1)), r: 1.5, label: '環狀地板斜角' }];
    } else if (zoneE(G.player) !== 'in' && G.cfg.hint && !G.auto) {
      // 環形：外場安全帶很窄，標出自己的站位
      const f = fixFor(G.player);
      G.hints = [{ x: f.x, y: f.y, r: f.r, label: '平臺最靠內場的邊緣' }];
    }
  });
  at(G, tR - TELE_SHOW, () => {
    if (!G.cfg.tele) return;
    if (kind === 'ring') G.tele.push({ k: 'ring', ...BOSS3, r0: P3.fear.r0, r1: P3.fear.r1, until: tR });
    else [0, Math.PI / 2].forEach((a) => G.tele.push({ k: 'line', ...BOSS3, a, hw: P3.fear.crossHW, until: tR }));
  });
  at(G, tR, () => {
    G.hints = [];
    G.p2!.fear = null;
    const P = G.player;
    let mine = false;
    G.ents.forEach((e) => {
      if (e.dead || !hitBy(kind, e)) return;
      if (e.isPlayer) mine = true;
      e.stun = G.t + P3.fear.stun; e.stunKind = 'stun';
      failE(G, e, tag, `被${NAME[kind]}恐懼之雲打中（恐怖 ${P3.fear.stun} 秒）`, fixFor(e));
    });
    if (!mine && !P.dead) good(G, tag, `躲開${NAME[kind]}恐懼之雲`, fixFor(P));
    if (mine) alertMsg(G, '恐怖：不能動', 2, true);
  });
  // 十字：外場在環狀地板斜角躲完，詛咒 5 秒內就結束的人先在原地放完（斜角彼此分得開，面向外不會打到人），
  // 不跟著走回平臺（回程沿平臺中線會擠成一串，怎麼轉都打到人；cactbot 換位前 33 秒那發在恐懼之雲後 4 秒）
  allSettle(G, tR + 0.4, kind === 'cross' ? (e) => !!e.curse && e.curse - G.t < 5 : undefined);
  return tR;
}

