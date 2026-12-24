// 齊射式波動砲：接暗之刃那次全員擠到最靠中央的安全格排一直線（volley stack）
import { describe, it, expect } from 'vitest';
import { centralCell, inLanes, linePoint, cellBaseDist, TIP_STACK } from '../src/mechanics/volley';
import { LANES } from '../src/core/constants';
import { inArena } from '../src/core/geometry';

/** 所有「第一批」的組合（每方向 2 或 3 條線） */
function combos(): number[][] {
  const out: number[][] = [];
  for (let m = 0; m < 1 << LANES; m++) {
    const a = [...Array(LANES).keys()].filter((i) => m & (1 << i));
    if (a.length === 2 || a.length === 3) out.push(a);
  }
  return out;
}

describe('齊射式排一直線', () => {
  it('24 人的排隊點都在安全格裡：不碰其他列、在地板上', () => {
    let n = 0;
    for (const U of combos()) for (const V of combos()) {
      const c = centralCell({ U, V });
      if (!c) continue;
      for (let k = 0; k < 24; k++) {
        const p = linePoint(c.fu, c.fv, k, 24);
        const others = (fam: 'U' | 'V', own: number): boolean => [...Array(LANES).keys()].filter((i) => i !== own).some((i) => inLanes(p, { fam, lanes: [i] }));
        expect(others('U', c.fu)).toBe(false);
        expect(others('V', c.fv)).toBe(false);
        expect(inArena(p.x, p.y)).toBe(true);
        n++;
      }
    }
    expect(n).toBeGreaterThan(1000);
  });

  it('選的是最靠中央的格子：中間那條線在第一批裡就站中央附近', () => {
    const c = centralCell({ U: [2, 4], V: [0, 2] })!;
    expect(c).toEqual({ fu: 2, fv: 2 });
    const p = linePoint(c.fu, c.fv, 0, 24);
    expect(Math.hypot(p.x, p.y)).toBeLessThan(1);
  });
});

describe('接暗之刃的齊射：只剩尖端時改成各自到最近的尖端', () => {
  it('第一批兩方向都只打最外側 → 判定為只剩尖端；有中間的線就照舊擠同一格', () => {
    const c = centralCell({ U: [0, 4], V: [0, 4] })!;
    expect(cellBaseDist(c.fu, c.fv)).toBeGreaterThan(TIP_STACK);
    const d = centralCell({ U: [0, 2], V: [0, 4] })!;
    expect(cellBaseDist(d.fu, d.fv)).toBeLessThanOrEqual(TIP_STACK);
  });
});
