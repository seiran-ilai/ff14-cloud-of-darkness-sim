// 子言+MMW 打法：示範模式自動跑（Bot 不可以被打中），以及打法切換不影響イディル改
import { describe, it, expect } from 'vitest';
import { getDrill } from '../src/drills';
import { CATALOG } from '../src/drills/catalog';
import { mechInfo } from '../src/drills/mechinfo';
import { defaultConfig, setStrategy, syncStrategy } from '../src/core/config';
import { baseKey, keyFor, strategyFromUrl, strategyOfKey } from '../src/core/strategy';
import { makeSession, runDemo, runToEnd, seatOf } from './helpers';
import { ZY_CORNER_SEATS, zySwapPairs, zyFearRingSpot, zyPivotPlan, zySpreadOut, zySwapInCell, zySwapInPre } from '../src/core/zyPositions';
import { cellAt, cellUnder, center, onPlatform, rel, zoneE } from '../src/core/p2';
import { roleType } from '../src/core/constants';
import { zyOutLabel, zyOutRole, zySwapOutPre } from '../src/core/zyPositions';
import { zyChargeCell } from '../src/mechanics/zy/charge';
import { ZY_WAVE2 } from '../src/mechanics/zy/art';
import { WAVEBALL } from '../src/core/tuning';
import type { Entity, GameState } from '../src/game/state';
import { hitRing } from '../src/core/hit';
import { P3 } from '../src/core/tuning';
import { BOSS3 } from '../src/mechanics/p2/common';

const RAND_ALL = `rand:r:5:${CATALOG.map((m) => m.id).join(',')}`;


describe('子言+MMW 示範模式自動跑', () => {
  // 單一機制：華容道每個機制＋火光＋神聖，100% 成功、Bot 不被打中
  for (const id of [...CATALOG.filter((m) => m.phase === 'p3').map((m) => m.id), 'flareholy']) {
    const key = `zy:${id}`;
    it(`${getDrill(key).name}（6 次）`, () => {
      const fails: string[] = [], bots: string[] = [];
      for (let i = 0; i < 6; i++) {
        const { al, role } = seatOf(i * 5 + 1);
        const seed = 3000 + i * 7919;
        const r = runDemo(key, al, role, seed);
        expect(r.G.strategy).toBe('zy');
        if (!r.ok) fails.push(`seed=${seed} ${al}-${role}: ${r.fails.join(' / ')}`);
        r.botFails.forEach((b) => bots.push(`seed=${seed} ${b.t.toFixed(1)}s ${b.tag} ${b.who}：${b.why}`));
      }
      expect(fails).toEqual([]);
      expect(bots).toEqual([]);
    });
  }

  // 完整時間軸：連續從 P1 打到 P4、單一階段 P2／P3、隨機練習（全部機制）；種子和イディル改的測試相同
  for (const key of ['zy:run:cont:p1', 'zy:run:one:p2', 'zy:run:one:p3', `zy:${RAND_ALL}`]) {
    it(`${key.slice(0, 24)}（10 次）`, () => {
      let ok = 0;
      const fails: string[] = [], bots: string[] = [];
      for (let i = 0; i < 10; i++) {
        const { al, role } = seatOf(i * 5);
        const seed = 2000 + i * 104729;
        const r = runDemo(key, al, role, seed);
        if (r.ok) ok++;
        else fails.push(`seed=${seed} ${al}-${role}: ${r.fails.join(' / ')}`);
        r.botFails.forEach((b) => bots.push(`seed=${seed} ${b.t.toFixed(1)}s ${b.tag} ${b.who}：${b.why}`));
        expect(r.G.state).toBe('end');
      }
      console.log(`[zy autopilot] ${key.slice(0, 24)}: ${ok}/10${fails.length ? '\n  ' + fails.join('\n  ') : ''}${bots.length ? '\n  ' + bots.slice(0, 10).join('\n  ') : ''}`);
      expect(ok).toBeGreaterThanOrEqual(9);
      expect(bots).toEqual([]);
    });
  }
});

describe('子言版恐懼之雲・環形（甜甜圈）外場', () => {
  it('外場 6 人站平臺靠內場那一側，環形打不到，由北到南 MT、D1、D3、D2、H2、D4', () => {
    ([-1, 1] as const).forEach((side) => {
      const ys = (['MT', 'D1', 'D3', 'D2', 'H2', 'D4'] as const).map((r) => {
        const p = zyFearRingSpot(side, r);
        expect(onPlatform(p)).toBe(side);
        expect(hitRing(p, BOSS3, P3.fear.r0, P3.fear.r1)).toBe(false);
        return p.y;
      });
      // 安全帶很窄（內緣 14 m），6 人擠在平臺內緣中間，只要由北到南排
      ys.slice(1).forEach((y, i) => expect(y).toBeGreaterThan(ys[i]));
    });
  });

  it('環形範圍和使用者截圖的紅圈一致：內場凸出格在範圍內、十字路口格中心會被打到但靠王那一角安全、平臺內緣安全', () => {
    const hit = (i: number, j: number): boolean => hitRing(center(cellAt(i, j)!), BOSS3, P3.fear.r0, P3.fear.r1);
    [[1, 0], [0, 1], [6, 0], [7, 6], [1, 7]].forEach(([i, j]) => expect(hit(i, j)).toBe(true));
    [[1, 1], [6, 1], [1, 6], [6, 6]].forEach(([i, j]) => {
      const c = cellAt(i, j)!;
      expect(hit(i, j)).toBe(true);
      // 靠王那一角（離格子內角 0.7 m）
      const inner = { x: c.cx - Math.sign(c.cx) * 1.3, y: c.cy - Math.sign(c.cy) * 1.3 };
      expect(hitRing(inner, BOSS3, P3.fear.r0, P3.fear.r1)).toBe(false);
    });
    expect(hitRing({ x: -12.6, y: 2.5 }, BOSS3, P3.fear.r0, P3.fear.r1)).toBe(false);
  });

  it('指定環形：示範模式外場座位全部零失誤（Bot 也不被打中）', () => {
    const fails: string[] = [], bots: string[] = [];
    (['MT', 'H2', 'D1', 'D2', 'D3', 'D4'] as const).forEach((role, i) => {
      const al = i % 2 ? 'C' : 'A';
      const s = makeSession('zy:p3fear', al, role);
      s.pick = { fear: 'ring' };
      const G = s.newGame(true, 5100 + i * 31);
      runToEnd(s, G);
      if (!G.result?.ok) fails.push(`${al}-${role}: ${G.fails.join(' / ')}`);
      G.botFails.forEach((b) => bots.push(`${b.tag} ${b.who}：${b.why}`));
    });
    expect(fails).toEqual([]);
    expect(bots).toEqual([]);
  });
});

const SEAT_KEYS = (['A', 'B', 'C'] as const).flatMap((al) => (['MT', 'ST', 'H1', 'H2', 'D1', 'D2', 'D3', 'D4'] as const).map((r) => `${al}-${r}`));
/** 座位在哪一側：-1 西（西平臺、西北／西南角）、1 東 */
const sideOfSeat = (k: string): number => {
  const ci = ZY_CORNER_SEATS.findIndex((c) => [c.T, c.V, c.M].includes(k));
  if (ci >= 0) return ci % 2 === 0 ? -1 : 1;
  return k.startsWith('A-') ? -1 : 1;
};
/** 座位在哪一區：W／E＝平臺，NW／NE／SW／SE＝角落 */
const areaOfSeat = (k: string): string => {
  const ci = ZY_CORNER_SEATS.findIndex((c) => [c.T, c.V, c.M].includes(k));
  return ci >= 0 ? ['NW', 'NE', 'SW', 'SE'][ci] : k.startsWith('A-') ? 'W' : 'E';
};
/** 換位規則表（子言換位規則整理）：每個座位換位後可能的區 */
const ALLOWED = (k: string): string[] => {
  const a = areaOfSeat(k), far = /-(MT|H2|D1)$/.test(k);
  if (a === 'W') return far ? ['NE', 'SE'] : ['E'];
  if (a === 'E') return far ? ['NW', 'SW'] : ['W'];
  return a.endsWith('W') ? ['E', 'NE', 'SE'] : ['W', 'NW', 'SW'];
};

describe('子言換位（每個人都換到對面一側）', () => {
  it('200 個種子：內場 12 人每局都換、落點都在規則表內、會出現對角互換、Bot 沒有失誤', () => {
    const bots: string[] = [], bad: string[] = [];
    const combos = new Set<string>();
    let diag = 0;
    for (let i = 0; i < 200; i++) {
      const { al, role } = seatOf(i % 24);
      const seed = 9100 + i * 7919;
      const r = runDemo('zy:p3swap', al, role, seed);
      r.botFails.forEach((b) => bots.push(`seed=${seed} ${b.t.toFixed(1)}s ${b.tag} ${b.who}：${b.why}`));
      const to = new Map(r.G.ents.map((e) => [`${e.al}-${e.role}`, e.seat ? `${e.seat.al}-${e.seat.role}` : `${e.al}-${e.role}`]));
      for (const [k, s] of to) {
        if (s === k) bad.push(`seed=${seed} ${k} 沒換位`);
        else if (!ALLOWED(k).includes(areaOfSeat(s))) bad.push(`seed=${seed} ${k} → ${s}（${areaOfSeat(s)}）`);
      }
      // 同一角 3 人換到同一區
      ZY_CORNER_SEATS.forEach((c) => { const z = new Set([c.T, c.V, c.M].map((k) => areaOfSeat(to.get(k)!))); if (z.size !== 1) bad.push(`seed=${seed} ${c.T} 那一角分散`); });
      combos.add(`${areaOfSeat(to.get('A-MT')!)}/${areaOfSeat(to.get('C-MT')!)}`);
      if (areaOfSeat(to.get('A-ST')!) === 'SE' || areaOfSeat(to.get('B-MT')!) === 'NE') diag++;
    }
    expect(bad).toEqual([]);
    expect(bots).toEqual([]);
    // 兩側各自隨機：四種組合都會出現
    expect([...combos].sort()).toEqual(['NE/NW', 'NE/SW', 'SE/NW', 'SE/SW']);
    expect(diag).toBeGreaterThan(0);
  }, 300000);

  it('教學頁指定西平臺／東平臺各換哪一角：照指定換，Bot 沒有失誤', () => {
    for (const a of ['north', 'south']) for (const c of ['north', 'south']) {
      const s = makeSession('zy:p3swap', 'B', 'D1');
      s.pick = { swapA: a, swapC: c };
      const G = s.newGame(true, 77);
      runToEnd(s, G);
      expect(G.botFails).toEqual([]);
      const area = (k: string): string => { const e = G.ents.find((x) => `${x.al}-${x.role}` === k)!; return areaOfSeat(`${e.seat!.al}-${e.seat!.role}`); };
      expect(area('A-MT')).toBe(a === 'north' ? 'NE' : 'SE');
      expect(area('C-MT')).toBe(c === 'north' ? 'NW' : 'SW');
    }
  });

  it('同一個種子同一個換位結果', () => {
    const pick = (): string => runDemo('zy:p3swap', 'B', 'D1', 4321).G.ents.map((e) => `${e.al}-${e.role}>${e.seat?.al}-${e.seat?.role}`).join(',');
    expect(pick()).toBe(pick());
  });
});

describe('子言版站位表（對照 cycleapple 小抄）', () => {
  it('潛地式預站位：T 角落格逆時針側的直條格、H 橫向凸出格、D 縱向凸出格', () => {
    const at = (k: number, t: 'T' | 'H' | 'D'): string => { const c = zySwapInCell(k, t); return `${c.i},${c.j}`; };
    expect([at(0, 'T'), at(0, 'H'), at(0, 'D')]).toEqual(['1,2', '0,1', '1,0']);
    expect([at(3, 'T'), at(3, 'H'), at(3, 'D')]).toEqual(['6,5', '7,6', '6,7']);
  });
  it('換位配對：24 個座位各出現一次，每一對都換到對面一側；外場 D2～D4 東西平臺互換', () => {
    for (const a of ['north', 'south'] as const) for (const c of ['north', 'south'] as const) {
      const p = zySwapPairs(a, c);
      expect(p.flat().sort()).toEqual(SEAT_KEYS.slice().sort());
      p.forEach(([x, y]) => expect(sideOfSeat(x), `${a}/${c} ${x}↔${y}`).not.toBe(sideOfSeat(y)));
      for (const r of ['D2', 'D3', 'D4']) expect(p).toContainEqual([`A-${r}`, `C-${r}`]);
    }
  });
  it('分散式 D3 在東側（以場外為 12 點）、D4 在西側', () => {
    // 西平臺面向西時右手（相對東）是北：D3 在北、D4 在南
    expect(zySpreadOut(-1, 'D3').y).toBeLessThan(0);
    expect(zySpreadOut(-1, 'D4').y).toBeGreaterThan(0);
    expect(zySpreadOut(1, 'D3').y).toBeGreaterThan(0);
  });
  it('迴旋式領跑：順時針西南 B-H1／東北 B-D2，逆時針西北 B-D1／東南 B-H2，領跑到十字路口南北側再往前一格', () => {
    const lead = (dir: 1 | -1): string[] => zyPivotPlan(dir).filter((r) => r[3] === -1).map((r) => `${r[0]}:${r[1][0]},${r[1][1]}>${r[2][0]},${r[2][1]}`).sort();
    expect(lead(1)).toEqual(['B-D2:6,2>6,3', 'B-H1:1,5>1,4']);
    expect(lead(-1)).toEqual(['B-D1:1,2>1,3', 'B-H2:6,5>6,4']);
  });
  it('換位前外場誘導（platform-west-swap／east-swap，真北朝上）：外側 D1 北、MT 中、H2 南；內側 D2 北、D3 中、D4 南，兩平臺不鏡像', () => {
    ([-1, 1] as const).forEach((side) => {
      const p = (r: 'MT' | 'H2' | 'D1' | 'D2' | 'D3' | 'D4'): { x: number; y: number } => zySwapOutPre(side, r);
      expect(p('D1').y).toBeLessThan(p('MT').y);
      expect(p('MT').y).toBeLessThan(p('H2').y);
      expect(p('D2').y).toBeLessThan(p('D3').y);
      expect(p('D3').y).toBeLessThan(p('D4').y);
      expect(Math.abs(p('MT').x)).toBeGreaterThan(Math.abs(p('D3').x)); // 外側離場中心較遠
      expect(onPlatform(p('D1'))).toBe(side);
      expect(onPlatform(p('D4'))).toBe(side);
    });
  });
  it('換位前內場換線（tiles-*-swap）：縱向凸出格的人進十字路口格，其他人留在待機格', () => {
    const c = (al: 'A' | 'B' | 'C', role: 'ST' | 'MT' | 'H1' | 'H2' | 'D1' | 'D2' | 'D3' | 'D4'): string => { const x = zySwapInPre(al, role); return x ? `${x.i},${x.j}` : '-'; };
    expect([c('A', 'H1'), c('C', 'H1'), c('B', 'D3'), c('B', 'D4')]).toEqual(['1,1', '6,1', '1,6', '6,6']);
    expect([c('A', 'ST'), c('B', 'D1'), c('B', 'MT'), c('B', 'H1'), c('B', 'ST'), c('B', 'H2'), c('C', 'ST'), c('B', 'D2')]).toEqual(Array(8).fill('-'));
  });
  it('凝聚式內場（tiles-northwest-wc）：坦克留在路口旁的待機格，B 隊 H／D 進十字路口格，凸出格的人不動', () => {
    const c = (al: string, role: string): string => { const x = zyChargeCell({ al, role } as unknown as Entity); return `${x.i},${x.j}`; };
    expect([c('A', 'ST'), c('B', 'D1'), c('A', 'H1')]).toEqual(['2,1', '1,1', '1,0']);
    expect([c('C', 'ST'), c('B', 'D2'), c('C', 'H1')]).toEqual(['5,1', '6,1', '6,0']);
    expect([c('B', 'MT'), c('B', 'H1'), c('B', 'D3')]).toEqual(['2,6', '1,6', '1,7']);
    expect([c('B', 'ST'), c('B', 'H2'), c('B', 'D4')]).toEqual(['5,6', '6,6', '6,7']);
  });
  it('換位後西北角（postswap-tiles-northwest-wc／aoe-spread）：縱向凸出格 D、路口直向往中間那格 H、路口旁那格 T；外場照本人職能', () => {
    const s = makeSession('zy:p3swap', 'A', 'MT');
    // 兩側都換北角：東平臺（C）進西北角、西平臺（A）進東北角
    s.pick = { swapA: 'north', swapC: 'north' };
    const G = s.newGame(true, 7);
    G.state = 'run';
    while (G.t < 8.6 && G.state === 'run') s.step(1 / 120); // 換位在 6.5 秒、眩暈 2 秒
    const who = (i: number, j: number): string => {
      const e = G.ents.find((x) => !x.dead && cellUnder(x)?.i === i && cellUnder(x)?.j === j);
      return e ? `${e.al}-${e.role}:${roleType(e.role)}` : '-';
    };
    expect([who(1, 0), who(1, 2), who(2, 1)]).toEqual(['C-D1:dps', 'C-H2:heal', 'C-MT:tank']);
    expect([who(6, 0), who(6, 2), who(5, 1)]).toEqual(['A-D1:dps', 'A-H2:heal', 'A-MT:tank']);
    // 換到外場的原內場：坦克＝原內 T、補師＝原內 H、DPS＝原內 D（不照座位）
    const lab = (al: string, role: string): string => { const e = G.ents.find((x) => x.al === al && x.role === role)!; expect(zoneE(e)).not.toBe('in'); return zyOutLabel(zyOutRole(e)); };
    expect([lab('A', 'ST'), lab('A', 'H1'), lab('B', 'D1'), lab('C', 'ST'), lab('C', 'H1'), lab('B', 'D2')]).toEqual(['iT', 'iH', 'iD', 'iT', 'iH', 'iD']);
    expect(lab('A', 'D2')).toBe('D2');
    // 西北角到東平臺、東北角到西平臺；外場 D2～D4 換到對面平臺
    const zone = (al: string, role: string): unknown => zoneE(G.ents.find((x) => x.al === al && x.role === role)!);
    expect([zone('A', 'ST'), zone('C', 'ST'), zone('A', 'D2'), zone('C', 'D4')]).toEqual([1, -1, 1, -1]);
  });
  it('換位後外場踩塔（postswap-platform-towers）：原內組 12／9 點（西平臺＝西／南、東平臺＝東／北）', () => {
    const D = WAVEBALL.outerD;
    const G = (fb: boolean): GameState => ({ rng: { chance: () => fb } } as unknown as GameState);
    // 前後一對：原內組在場外側
    expect(ZY_WAVE2.outer!(G(true), -1)[0]).toEqual(rel(-1, D, 0));
    expect(ZY_WAVE2.outer!(G(true), -1)[0].x).toBeLessThan(ZY_WAVE2.outer!(G(true), -1)[1].x);
    expect(ZY_WAVE2.outer!(G(true), 1)[0].x).toBeGreaterThan(ZY_WAVE2.outer!(G(true), 1)[1].x);
    // 左右一對：西平臺原內組在南（y 大）、東平臺原內組在北（y 小）
    expect(ZY_WAVE2.outer!(G(false), -1)[0].y).toBeGreaterThan(0);
    expect(ZY_WAVE2.outer!(G(false), 1)[0].y).toBeLessThan(0);
  });
});

describe('打法切換', () => {
  it('練習項目 key 的打法前綴', () => {
    expect(strategyOfKey('zy:run:one:p3')).toBe('zy');
    expect(strategyOfKey('run:one:p3')).toBe('idyll');
    expect(baseKey('zy:p3fear')).toBe('p3fear');
    expect(keyFor('zy', 'zy:p3fear')).toBe('zy:p3fear');
    expect(keyFor('idyll', 'zy:p3fear')).toBe('p3fear');
    expect(strategyFromUrl('?strategy=zy')).toBe('zy');
    expect(strategyFromUrl('?strategy=idyll')).toBe('idyll');
    expect(strategyFromUrl('?drill=tl1')).toBeNull();
  });

  it('子言版練習項目帶打法、イディル改不帶', () => {
    expect(getDrill('zy:run:one:p3').strategy).toBe('zy');
    expect(getDrill('run:one:p3').strategy).toBeUndefined();
    expect(getDrill('zy:run:one:p3').name).toBe(getDrill('run:one:p3').name);
    expect(JSON.stringify(getDrill('zy:run:one:p3').card)).toContain('補師不動，坦克沿橫條跑開');
    expect(JSON.stringify(getDrill('run:one:p3').card)).not.toContain('子言');
  });

  it('設定：切換打法時練習項目跟著換，舊設定視為イディル改', () => {
    const cfg = defaultConfig();
    cfg.drill = 'run:one:p3';
    setStrategy(cfg, 'zy', () => true);
    expect(cfg).toMatchObject({ strategy: 'zy', drill: 'zy:run:one:p3' });
    setStrategy(cfg, 'idyll', () => true);
    expect(cfg).toMatchObject({ strategy: 'idyll', drill: 'run:one:p3' });
    const old = { ...defaultConfig(), drill: 'zy:p3fear', strategy: undefined as unknown as 'idyll' };
    syncStrategy(old);
    expect(old).toMatchObject({ strategy: 'idyll', drill: 'p3fear' });
  });

  it('機制說明：子言只換「應對」，イディル改不變', () => {
    expect(mechInfo('火光', 'zy')!.how).toContain('王腳下');
    expect(mechInfo('火光', 'idyll')!.how).toContain('北邊');
    expect(mechInfo('火光', 'zy')!.effect).toBe(mechInfo('火光', 'idyll')!.effect);
    expect(mechInfo('雲散', 'zy')).toEqual(mechInfo('雲散', 'idyll'));
  });

  it('同一個種子：イディル改的結果不受子言版影響', () => {
    const a = runDemo('run:one:p3', 'B', 'D1', 4242);
    runDemo('zy:run:one:p3', 'B', 'D1', 4242);
    const b = runDemo('run:one:p3', 'B', 'D1', 4242);
    expect(b.checks).toEqual(a.checks);
    expect(a.G.strategy).toBe('idyll');
  });
});
