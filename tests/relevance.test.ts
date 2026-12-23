// @vitest-environment jsdom
// 「跟座位無關就變淡」要考慮混沌迫近（換位）：座位在 P3 可能待過的任何一區會碰到這個機制，就不變淡。
import { describe, it, expect } from 'vitest';
import { ALS, ROLES, roleType } from '../src/core/constants';
import { zoneOf } from '../src/core/p2';
import { STRATEGIES } from '../src/core/strategy';
import { swapKind } from '../src/drills/swapseat';
import { unrelated, p3Zones } from '../src/drills/relevance';
import { randPanelHtml } from '../src/ui/randpanel';
import { defaultConfig } from '../src/core/config';

const SEATS = ALS.flatMap((al) => ROLES.map((role) => ({ al, role })));
const KEYS = ['p3curse', 'p3impale', 'p3interrupt', 'p2grid'] as const;

/** 期望值：直接照 swapseat 的分類推 */
function expected(s: (typeof STRATEGIES)[number], al: (typeof ALS)[number], role: (typeof ROLES)[number]): Record<(typeof KEYS)[number], boolean> {
  const k = swapKind(s, al, role);
  const everInner = k === 'goIn' || k === 'maybeOut';
  const outerMT = k === 'maybeOut' ? roleType(role) === 'tank' : role === 'MT';
  // true＝變淡
  // 磔殺只在換位前一次：只有原本在外場的座位會遇到
  return { p3curse: false, p3impale: zoneOf(al, role) === 'in', p3interrupt: !outerMT, p2grid: !everInner };
}

describe('跟座位無關（考慮換位）', () => {
  for (const s of STRATEGIES) for (const { al, role } of SEATS) {
    it(`${s} ${al}-${role}（${swapKind(s, al, role)}）`, () => {
      const exp = expected(s, al, role);
      for (const key of KEYS) expect(!!unrelated(key, al, role, s), key).toBe(exp[key]);
    });
  }

  it('子言 B 隊 D4：內場角落，可能換到外場，所以波動的詛咒不變淡；磔殺在換位前、插言只有坦克，仍變淡', () => {
    expect(zoneOf('B', 'D4')).toBe('in');
    expect(swapKind('zy', 'B', 'D4')).toBe('maybeOut');
    expect(unrelated('p3curse', 'B', 'D4', 'zy')).toBeNull();
    expect(unrelated('p3impale', 'B', 'D4', 'zy')).toBe('磔殺在換位前，只有外場的人會遇到');
    expect(unrelated('p2grid', 'B', 'D4', 'zy')).toBeNull();
    expect(unrelated('p3interrupt', 'B', 'D4', 'zy')).toBe('只有外場的坦克（MT）要用插言打斷');
  });

  it('內場角落的坦克可能換出去當外場 MT：插言不變淡（兩套打法）', () => {
    for (const s of STRATEGIES) for (const [al, role] of [['A', 'ST'], ['C', 'ST'], ['B', 'MT'], ['B', 'ST']] as const) {
      expect(unrelated('p3interrupt', al, role, s), `${s} ${al}-${role}`).toBeNull();
    }
  });

  it('外場 MT／H2／D1 會進內場：格子不變淡；D2～D4 整場在外場：格子變淡', () => {
    for (const s of STRATEGIES) for (const al of ['A', 'C'] as const) {
      for (const role of ['MT', 'H2', 'D1'] as const) expect(unrelated('p2grid', al, role, s)).toBeNull();
      for (const role of ['D2', 'D3', 'D4'] as const) expect(unrelated('p2grid', al, role, s)).toMatch(/整場都在外場/);
    }
  });

  it('提示文字不再寫「你在內場／你在外場」', () => {
    for (const s of STRATEGIES) for (const { al, role } of SEATS) for (const key of KEYS) {
      expect(unrelated(key, al, role, s) ?? '').not.toMatch(/你在(內|外)場/);
    }
  });

  it('p3Zones：每個座位都可能到外場；只有一直在外場的 D2～D4 不會到內場', () => {
    for (const s of STRATEGIES) for (const { al, role } of SEATS) {
      const z = p3Zones(s, al, role);
      expect(z.outer).toBe(true);
      expect(z.inner).toBe(zoneOf(al, role) === 'in' || ['MT', 'H2', 'D1'].includes(role));
    }
  });

  it('隨機練習清單的變淡和按鈕列一致', () => {
    for (const s of STRATEGIES) for (const { al, role } of SEATS) {
      const cfg = { ...defaultConfig(), al, role, strategy: s };
      const div = document.createElement('div');
      div.innerHTML = randPanelHtml({ repeat: true, mins: 3, ids: [] }, cfg);
      for (const key of KEYS) {
        const box = div.querySelector(`input[data-id="${key}"]`);
        if (!box) continue;
        expect(box.parentElement!.classList.contains('dim'), `${s} ${al}-${role} ${key}`).toBe(!!unrelated(key, al, role, s));
      }
    }
  });
});
