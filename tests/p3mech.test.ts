// P3 華容道機制修正（老闆實測回報）：荊棘叢生內場拉線分上下兩半（兩套打法）、換位前恐懼之雲環形／十字各一次、小王單手球只蓋直條一半
import { describe, it, expect } from 'vitest';
import { DT, makeSession, seatOf } from './helpers';
import { sbPos, cellAt, center, cellUnder, zoneE } from '../src/core/p2';
import { hitHalf, hitRing, hitLine } from '../src/core/hit';
import { TRIPLE, P3, HIT } from '../src/core/tuning';
import { BOSS3 } from '../src/mechanics/p2/common';
import { gazeSources } from '../src/mechanics/petrify';
import { BOSS } from '../src/core/constants';
import { cellSafePoint } from '../src/game/p3plan';
import { halfDir } from '../src/mechanics/p2/triple';
import type { GameState } from '../src/game/state';

/** 跑一局，記下每一條內場連線（兩人）在判定前一刻的位置 */
function innerTethers(key: string, i: number, seed: number): { ay: number; by: number }[] {
  const { al, role } = seatOf(i);
  const s = makeSession(key, al, role);
  const G: GameState = s.newGame(true, seed);
  let last: { ay: number; by: number }[] = [];
  let got: { ay: number; by: number }[] = [];
  for (let n = 0; n < 900 / DT && G.state !== 'end'; n++) {
    s.step(DT);
    const L = (G.p2?.links ?? []).filter((l) => l.b !== undefined);
    if (L.length) last = L.map((l) => ({ ay: G.ents[l.a].y, by: G.ents[l.b!].y }));
    else if (last.length) { got = last; break; }
  }
  return got;
}

describe('荊棘叢生：內場連線分上下兩半（兩套打法）', () => {
  const check = (key: string, n: number, step: number): void => {
    for (let k = 0; k < n; k++) {
      const seed = 5000 + k * step;
      const t = innerTethers(key, k, seed);
      expect(t.length, `${key} seed=${seed} 內場連線組數`).toBe(2);
      // 每組兩人都在同一半（北半 y<0 或南半 y>0），而且一組在北、一組在南
      t.forEach((p) => expect(Math.sign(p.ay), `${key} seed=${seed} 同一組要在同一半`).toBe(Math.sign(p.by)));
      expect(t.map((p) => Math.sign(p.ay)).sort(), `${key} seed=${seed} 一組北半、一組南半`).toEqual([-1, 1]);
    }
  };
  for (const pre of ['', 'zy:']) {
    it(`${pre}p3seed（20 局）`, () => check(`${pre}p3seed`, 20, 7));
    it(`${pre}run:one:p3（4 局）：種子彈後有人刷新格子、站到坦克要去的格子也一樣`, () => check(`${pre}run:one:p3`, 4, 7));
  }
});

describe('恐懼之雲：換位前兩次一定是環形、十字各一次', () => {
  const kinds = (key: string, i: number, seed: number): string[] => {
    const { al, role } = seatOf(i);
    const G = makeSession(key, al, role).newGame(true, seed);
    return G.seq.filter((q) => q.label.startsWith('恐懼之雲')).map((q) => q.label);
  };
  for (const key of ['run:one:p3', 'zy:run:one:p3']) {
    it(`${key}（60 個 seed）`, () => {
      const firsts = new Set<string>();
      for (let k = 0; k < 60; k++) {
        const f = kinds(key, k, 100 + k * 31);
        expect(f.length, `${key} seed=${100 + k * 31}`).toBe(3);
        expect([f[0], f[1]].sort(), `${key} seed=${100 + k * 31}`).toEqual(['恐懼之雲（十字）', '恐懼之雲（環形）']);
        firsts.add(f[0]);
      }
      // 順序由 seed 決定：兩種順序都出現過
      expect(firsts.size).toBe(2);
    });
  }
});

describe('小王單手球：只蓋到正前方直條的一半', () => {
  // 直條（縱向格）在 |x| 8～12 m，中線 |x| = 10 m；靠平臺那一半會中、靠本體那一半安全
  for (const side of [-1, 1] as const) {
    for (const kind of ['L', 'R'] as const) {
      it(`${side < 0 ? '西' : '東'}側 ${kind}`, () => {
        const c = sbPos(side), a = halfDir(side, kind);
        // 打的那一半（南北）：用方向向量的 y 判斷
        const ys = Math.sign(Math.round(-Math.cos(a)));
        [1, 2, 3].forEach((dy) => {
          const y = ys * dy;
          expect(hitHalf({ x: side * 10.6, y }, c, TRIPLE.halfR, a), `中線靠平臺側 y=${y}`).toBe(true);
          expect(hitHalf({ x: side * 9.4, y }, c, TRIPLE.halfR, a), `中線靠本體側 y=${y}`).toBe(false);
        });
        // 另一半不會中
        expect(hitHalf({ x: side * 12, y: -ys * 2 }, c, TRIPLE.halfR, a)).toBe(false);
        // 畫面上的半圓邊緣剛好在直條中線（小王正前方）
        expect(Math.abs(c.x) - TRIPLE.halfR).toBeCloseTo(10, 5);
      });
    }
  }
});

describe('恐懼之雲環形：內緣照使用者截圖的紅圈縮小', () => {
  const ring = (p: { x: number; y: number }, hb = HIT): boolean => hitRing(p, BOSS3, P3.fear.r0, P3.fear.r1, hb);
  it('內緣 14 m：凸出格整格會被打到，十字路口格中心會被打到、靠王那一角安全', () => {
    expect(P3.fear.r0).toBe(14);
    // 凸出格（縱向、橫向各 4 格）：格子裡找不到任何安全站點（Bot 用的判定圈再加 0.2 m）
    [[1, 0], [6, 0], [1, 7], [6, 7], [0, 1], [7, 1], [0, 6], [7, 6]].forEach(([i, j]) => {
      expect(cellSafePoint(cellAt(i, j)!, (p) => ring(p, HIT + 0.2)), `凸出格 ${i},${j}`).toBeNull();
    });
    // 十字路口格：中心會被打到；Bot 找得到的安全站點在靠王那一角（比中心更靠近王）
    [[1, 1], [6, 1], [1, 6], [6, 6]].forEach(([i, j]) => {
      const c = cellAt(i, j)!;
      expect(ring(center(c)), `十字路口格 ${i},${j}`).toBe(true);
      const p = cellSafePoint(c, (q) => ring(q, HIT + 0.2));
      expect(p, `十字路口格 ${i},${j}`).not.toBeNull();
      expect(Math.abs(p!.x)).toBeLessThan(Math.abs(c.cx));
      expect(Math.abs(p!.y)).toBeLessThan(Math.abs(c.cy));
    });
  });
});

describe('恐懼之雲：回放的正確站位（fix）本身不會被打到', () => {
  const hitBy = (kind: 'ring' | 'cross', p: { x: number; y: number }): boolean => (kind === 'ring'
    ? hitRing(p, BOSS3, P3.fear.r0, P3.fear.r1)
    : hitLine(p, BOSS3, 0, P3.fear.crossHW) || hitLine(p, BOSS3, Math.PI / 2, P3.fear.crossHW));
  for (const pre of ['', 'zy:']) {
    for (const kind of ['ring', 'cross'] as const) {
      it(`${pre}p3fear ${kind}：24 個座位`, () => {
        const bad: string[] = [];
        for (let i = 0; i < 24; i++) {
          const { al, role } = seatOf(i);
          const s = makeSession(`${pre}p3fear`, al, role);
          s.pick = { fear: kind };
          const G = s.newGame(true, 7000 + i * 13);
          for (let n = 0; n < 900 / DT && G.state !== 'end'; n++) s.step(DT);
          const f = G.checks.find((c) => c.tag === '恐懼之雲')?.fix;
          if (!f) bad.push(`${al}-${role}: 沒有 fix`);
          else if (hitBy(kind, f)) bad.push(`${al}-${role}: fix (${f.x.toFixed(2)}, ${f.y.toFixed(2)}) 會被打到`);
        }
        expect(bad).toEqual([]);
      });
    }
  }
});

describe('恐懼之雲環形：回放標籤照退路實際選到的格子', () => {
  for (const pre of ['', 'zy:']) {
    it(`${pre}p3fear 環形：fix 點在十字路口格 ⇔ 標籤寫「十字路口格靠王那一角」`, () => {
      const bad: string[] = [];
      for (let i = 0; i < 24; i++) {
        const { al, role } = seatOf(i);
        const s = makeSession(`${pre}p3fear`, al, role);
        s.pick = { fear: 'ring' };
        const G = s.newGame(true, 7100 + i * 13);
        if (zoneE(G.player) !== 'in') continue;
        for (let n = 0; n < 900 / DT && G.state !== 'end'; n++) s.step(DT);
        const f = G.checks.find((c) => c.tag === '恐懼之雲')?.fix;
        if (!f) { bad.push(`${al}-${role}: 沒有 fix`); continue; }
        const inCross = !!cellUnder(f)?.cross, says = f.label === '十字路口格靠王那一角';
        if (inCross !== says) bad.push(`${al}-${role}: fix 在${inCross ? '' : '非'}十字路口格，標籤「${f.label}」`);
      }
      expect(bad).toEqual([]);
    });
  }
  it('イディル改：座位在凸出格的人（A／C H1、B D3／D4）退到十字路口格靠王那一角', () => {
    (([['A', 'H1'], ['C', 'H1'], ['B', 'D3'], ['B', 'D4']]) as const).forEach(([al, role]) => {
      const s = makeSession('p3fear', al, role);
      s.pick = { fear: 'ring' };
      const G = s.newGame(true, 7300);
      for (let n = 0; n < 900 / DT && G.state !== 'end'; n++) s.step(DT);
      expect(G.checks.find((c) => c.tag === '恐懼之雲')?.fix?.label, `${al}-${role}`).toBe('十字路口格靠王那一角');
    });
  });
});

/** 跑到 untilT 為止，記下每次暗之刃詠唱開始時王舉的手（G.extra.arms 換新物件就是新的一次） */
function bladeModes(key: string, seed: number, untilT: number): { t: number; mode: string }[] {
  const s = makeSession(key, 'A', 'MT');
  const G = s.newGame(true, seed);
  const out: { t: number; mode: string }[] = [];
  let last: unknown = null;
  for (let n = 0; n < untilT / DT && G.state !== 'end'; n++) {
    s.step(DT);
    const a = G.extra.arms;
    if (a && a !== last) { out.push({ t: G.t, mode: a.mode }); last = a; }
  }
  return out;
}

describe('P1 開場：2 次暗之刃，左手、右手、雙手三選二', () => {
  for (const pre of ['', 'zy:']) {
    it(`${pre}opener（100 個 seed）`, () => {
      const bad: string[] = [];
      for (let k = 0; k < 100; k++) {
        const modes = bladeModes(`${pre}opener`, 9000 + k * 17, 900).map((x) => x.mode);
        if (modes.length !== 2 || new Set(modes).size !== 2) bad.push(`seed=${9000 + k * 17}: ${modes.join(',')}`);
      }
      expect(bad).toEqual([]);
    });
  }
});

describe('連續全程：第一個時間軸 1 不帶雲之魔刃的暗之刃，是 P1 沒出現的第三種', () => {
  for (const pre of ['', 'zy:']) {
    it(`${pre}run:cont:p1（60 個 seed，P2 是時間軸 1 或 2 都要涵蓋）`, () => {
      const bad: string[] = [];
      const tls = new Set<string>();
      for (let k = 0; k < 60; k++) {
        const seed = 9100 + k * 13;
        const s = makeSession(`${pre}run:cont:p1`, 'A', 'MT');
        const G = s.newGame(true, seed);
        // 時間軸是開局就排好的：找出不帶雲之魔刃的暗之刃（seq 標籤剛好是「暗之刃」）
        const plain = G.seq.filter((x) => x.label === '暗之刃').map((x) => x.t).sort((a, b) => a - b);
        tls.add(G.seq.find((x) => x.label.startsWith('【P2'))?.label ?? '?');
        if (plain.length !== 3) { bad.push(`seed=${seed}: 不帶雲之魔刃的暗之刃有 ${plain.length} 次`); continue; }
        const got: { t: number; mode: string }[] = [];
        let last: unknown = null;
        for (let n = 0; G.t < plain[2] + 3 && n < 900 / DT && G.state !== 'end'; n++) {
          s.step(DT);
          const a = G.extra.arms;
          if (a && a !== last) { got.push({ t: G.t, mode: a.mode }); last = a; }
        }
        const at3 = plain.map((t) => got.find((x) => Math.abs(x.t - t) < 0.2)?.mode);
        if (at3.some((m) => !m) || new Set(at3).size !== 3) bad.push(`seed=${seed}: ${at3.join(',')}`);
      }
      expect(bad).toEqual([]);
      expect(tls.size).toBe(2);
    });
  }
});

describe('時間軸 1 單獨練：暗之刃規則沿用原本（超賦後單手、和前一次不同手）', () => {
  it('run:one:p2 時間軸 1（60 個 seed）', () => {
    const bad: string[] = [];
    for (let k = 0; k < 60; k++) {
      const seed = 9200 + k * 11;
      const s = makeSession('run:one:p2', 'A', 'MT');
      const G = s.newGame(true, seed);
      if (!G.seq.some((x) => x.label.includes('時間軸 1'))) continue;
      const m = bladeModes('run:one:p2', seed, 200).map((x) => x.mode);
      if (m.length !== 2 || m[1] === 'B' || m[0] === m[1]) bad.push(`seed=${seed}: ${m.join(',')}`);
    }
    expect(bad).toEqual([]);
  });
});

describe('超石化：場外 2 個邪眼，同在東或西一側', () => {
  it('gazeSources＝王＋2 個邪眼', () => {
    for (const side of [-1, 1]) {
      const [boss, ...eyes] = gazeSources(side);
      expect(boss).toEqual(BOSS);
      expect(eyes).toHaveLength(2);
      eyes.forEach((e) => expect(Math.sign(e.x)).toBe(side));
    }
  });
});

describe('王的時間軸兩套打法相同（只比招式和時間；隨機的樣式不比）', () => {
  // 樣式（正側／側正、環形／十字、超勁風／極死、陰冷擁抱點到誰等）由亂數決定，兩套打法 Bot 用掉的亂數不同，所以不比
  const norm = (label: string): string => label.replace(/（[^）]*）/g, '').replace(/^(正側|側正)/, '').replace(/超勁風|極死/g, '超勁風／極死').replace(/← 你/, '');
  for (const key of ['run:one:p3', 'run:cont:p1']) {
    it(`${key}：イディル改與子言的招式序列相同（20 個 seed）`, () => {
      for (let k = 0; k < 20; k++) {
        const seed = 9300 + k * 7;
        const a = makeSession(key, 'A', 'MT').newGame(true, seed).seq.map((x) => `${x.t.toFixed(2)} ${norm(x.label)}`);
        const b = makeSession(`zy:${key}`, 'A', 'MT').newGame(true, seed).seq.map((x) => `${x.t.toFixed(2)} ${norm(x.label)}`);
        expect(b, `seed=${seed}`).toEqual(a);
      }
    });
  }
  it('華容道只有 2 次三重暗之戰技：開場、潛地式之後', () => {
    for (const pre of ['', 'zy:']) {
      const seq = makeSession(`${pre}run:one:p3`, 'A', 'MT').newGame(true, 1).seq;
      const tr = seq.filter((x) => x.label.startsWith('三重暗之戰技')).map((x) => x.t);
      const swap = seq.find((x) => x.label.startsWith('混沌迫近'))!.t, dive = seq.find((x) => x.label.startsWith('潛地式'))!.t;
      expect(tr.length, pre).toBe(2);
      expect(tr[0]).toBeLessThan(swap);
      expect(tr[1]).toBeGreaterThan(dive);
    }
  });
});

describe('換位後的深暗領域', () => {
  it('兩套打法：華容道 2 次深暗領域，第 2 次在換位後的波動球之後、潛地式之前（判定在潛地式詠唱前 7 秒：39.3 → 詠唱 46.3、第一發追擊 53.3）', () => {
    for (const pre of ['', 'zy:']) {
      const seq = makeSession(`${pre}run:one:p3`, 'A', 'MT').newGame(true, 1).seq;
      const dom = seq.filter((x) => x.label === '深暗領域').map((x) => x.t);
      const swap = seq.find((x) => x.label.startsWith('混沌迫近'))!.t, dive = seq.find((x) => x.label.startsWith('潛地式'))!.t;
      const ball2 = seq.filter((x) => x.label.startsWith('波動球')).map((x) => x.t)[1];
      expect(dom.length, pre).toBe(2);
      expect(dom[1]).toBeGreaterThan(Math.max(swap, ball2));
      expect(dive - (dom[1] + 4)).toBeCloseTo(7, 5);
    }
  });
});

describe('換位後的順序和時間照 cactbot（相對混沌迫近判定，誤差 ±1.5 秒）', () => {
  // cactbot 時間軸（混沌迫近 808.2）的判定／生效時間；時間軸清單記的是詠唱開始，加上模擬器的詠唱秒數＝判定（多段的招取第一段）
  // 潛地式：詠唱 6 秒＋1 秒後第一發追擊（cactbot 861.5）；三重暗之戰技：詠唱 5 秒後第一擊（cactbot 864.4）
  const CACTBOT: [string, number, number][] = [
    ['波動的詛咒', 4, 11.9], ['波動球', 10, 22.0], ['正側跳躍波動砲|側正跳躍波動砲', 4, 25.0], ['深暗領域', 4, 39.3],
    ['詛咒式波動砲（25', 0, 37.1], ['潛地式波動砲', 7, 53.3], ['三重暗之戰技', 5, 56.2],
    ['詛咒式波動砲（56', 0, 68.0], ['恐懼之雲', 5, 82.9], ['分散式波動砲|凝聚式波動砲', 5, 101.6], ['雲散', 5, 119.2],
    ['詛咒式波動砲（104', 0, 116.1], ['暗之氾濫（階段結束', 4, 127.0],
  ];
  for (const pre of ['', 'zy:']) {
    it(`${pre || 'イディル改：'}換位後每一招都在 cactbot 時間 ±1.5 秒內，順序相同`, () => {
      const seq = makeSession(`${pre}run:one:p3`, 'A', 'MT').newGame(true, 1).seq;
      const S = seq.find((x) => x.label.startsWith('混沌迫近'))!.t + P3.swap.cast;
      const after = seq.filter((x) => x.t > S - P3.swap.cast);
      for (const [names, off, want] of CACTBOT) {
        const hits = after.filter((x) => names.split('|').some((n) => x.label.startsWith(n)));
        // 同名的招（跳躍波動砲、詛咒式）取換位後的第一次；第二次跳躍波動砲另外檢查
        const t = hits[0]!.t + off - S;
        expect(Math.abs(t - want), `${names} ${t.toFixed(1)} vs ${want}`).toBeLessThanOrEqual(1.5);
      }
      const jumps = after.filter((x) => /跳躍波動砲/.test(x.label));
      expect(jumps).toHaveLength(2);
      expect(Math.abs(jumps[1].t + 4 - S - 94.0)).toBeLessThanOrEqual(1.5);
      // 塔的判定（cactbot 841.5）：實際跑一局，量換位後的塔消失（判定）的時間
      const s2 = makeSession(`${pre}run:one:p3`, 'A', 'MT'); const G2 = s2.newGame(true, 1);
      let had = false, tRes = -1;
      while (G2.t < S + 40 && G2.state !== 'end') {
        s2.step(DT);
        if (G2.t < S || !G2.p2) continue;
        const n = G2.p2.innerTowers.length + G2.p2.outerTowers.length;
        if (n > 0) had = true; else if (had) { tRes = G2.t - S; break; }
      }
      expect(Math.abs(tRes - 33.3), `tower ${tRes.toFixed(2)}`).toBeLessThanOrEqual(1.5);
      // 三擊都在 cactbot 的 7 秒內（864.4～871.4）
      const tr = after.find((x) => x.label.startsWith('三重暗之戰技'))!.t - S;
      expect(tr + TRIPLE.cast + 2 * TRIPLE.gap).toBeLessThanOrEqual(56.2 + 7 + 0.01);
      // 順序：詛咒 → 波動球 → 跳躍 → 深暗領域 → 潛地式 → 三重 → 恐懼 → 跳躍 → 凝聚／分散 → 小王暗之氾濫 → 雲散 → 暗之氾濫
      const order = ['波動的詛咒', '波動球', '跳躍波動砲', '深暗領域', '潛地式波動砲', '三重暗之戰技', '恐懼之雲', '跳躍波動砲', '波動砲', '暗之氾濫（小王', '雲散', '暗之氾濫（階段結束'];
      // 阿托莫斯（小怪出現，不是招式）另見 tests/atomos.test.ts
      const names = after.filter((x) => !x.label.startsWith('混沌迫近') && !x.label.startsWith('詛咒式') && !x.label.startsWith('阿托莫斯')).map((x) => x.label);
      expect(names.length).toBe(order.length);
      names.forEach((n, i) => expect(n.includes(order[i]) || n.startsWith(order[i]), `${i} ${n}`).toBe(true));
    });
  }
});
