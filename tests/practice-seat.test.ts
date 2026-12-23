// 單練用換位後的身分開局：機制只在另一區發生、但座位換位後會到那裡時，玩家改操作換位後坐的角色（不動機制與 Bot）
import { describe, it, expect } from 'vitest';
import { ALS, ROLES } from '../src/core/constants';
import { zoneE } from '../src/core/p2';
import { STRATEGIES, keyFor } from '../src/core/strategy';
import { practiceSeat, PRACTICE_ZONE, swapKind } from '../src/drills/swapseat';
import { unrelated } from '../src/drills/relevance';
import { DT, makeSession } from './helpers';

const SEATS = ALS.flatMap((al) => ROLES.map((role) => ({ al, role })));

describe('單練用換位後的身分開局', () => {
  for (const s of STRATEGIES) {
    it(`${s}：B 隊 D4 開波動的詛咒，開局在外場，而且會被上詛咒`, () => {
      const ss = makeSession(keyFor(s, 'p3curse'), 'B', 'D4');
      const G = ss.newGame(true, 7);
      expect(G.player.isPlayer).toBe(true);
      expect(G.ents.filter((e) => e.isPlayer).length).toBe(1);
      // 兩套打法都是東側角落 → 西平臺（A 隊）；DPS 坐 D1
      expect(`${G.player.al}-${G.player.role}`).toBe('A-D1');
      expect(zoneE(G.player)).not.toBe('in');
      expect(G.practice!.note).toBe(`你這次以換位後的身分練習：外場・西平臺（原本是內場・東南角）`);
      let cursed = false;
      for (let i = 0; i < 60 / DT && G.state !== 'end'; i++) { ss.step(DT); if (G.player.curse) cursed = true; }
      expect(cursed).toBe(true);
    });

    it(`${s}：外場 A 隊 MT 開格子刷新，開局在內場格子`, () => {
      const G = makeSession(keyFor(s, 'p2grid'), 'A', 'MT').newGame(true, 7);
      expect(`${G.player.al}-${G.player.role}`).toMatch(s === 'zy' ? /^(C-ST|B-ST)$/ : /^C-ST$/);
      expect(zoneE(G.player)).toBe('in');
      expect(G.practice!.example).toMatch(s === 'zy' ? /這次以換到(東北|東南)角為例/ : /以換位到(西北|東北)角為例/);
    });
  }

  it('不會換區、或本來就在那一區的座位不改；連續練習、階段練習不改', () => {
    for (const s of STRATEGIES) for (const { al, role } of SEATS) {
      const k = swapKind(s, al, role);
      for (const base of Object.keys(PRACTICE_ZONE)) {
        const p = practiceSeat(s, base, al, role);
        if (k === 'platform') expect(p, `${s} ${al}-${role} ${base}`).toBeNull();
        // 換位後的身分一定跟這個練習有關
        if (p) expect(unrelated(base, p.al, p.role, s), `${s} ${al}-${role} ${base}`).toBeNull();
      }
      // 磔殺只在換位前一次，不用換位後的身分
      for (const key of ['run:one:p3', 'run:cont:p1', 'p3tower', 'p3swap', 'p3impale']) expect(practiceSeat(s, key, al, role)).toBeNull();
    }
  });

  it('插言：只有內場角落的坦克改成外場 MT；其他內場座位不改', () => {
    for (const s of STRATEGIES) {
      expect(practiceSeat(s, 'p3interrupt', 'B', 'MT')?.role).toBe('MT');
      expect(practiceSeat(s, 'p3interrupt', 'B', 'D4')).toBeNull();
      expect(practiceSeat(s, 'p3interrupt', 'A', 'MT')).toBeNull();
    }
  });

  it('子言：外場 MT／H2／D1 單練潛地式，種子決定以對面北角或南角為例，操作那一角同職能類型的人', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 40; seed++) {
      const p = practiceSeat('zy', 'p3dive', 'A', 'H2', seed)!;
      expect(['C-H1', 'B-H2']).toContain(`${p.al}-${p.role}`);
      expect(p.example).toContain(p.role === 'H1' ? '東北角' : '東南角');
      // 同一個種子同一個結果
      expect(practiceSeat('zy', 'p3dive', 'A', 'H2', seed)).toEqual(p);
      seen.add(`${p.al}-${p.role}`);
    }
    expect(seen.size).toBe(2);
    const c = practiceSeat('zy', 'p3dive', 'C', 'D1', 3)!;
    expect(['B-D1', 'B-D3']).toContain(`${c.al}-${c.role}`);
  });

  it('原本就和機制同一區的座位照原座位開局', () => {
    const G = makeSession('zy:p3curse', 'A', 'D3').newGame(true, 7);
    expect(`${G.player.al}-${G.player.role}`).toBe('A-D3');
    expect(G.practice).toBeUndefined();
  });
});
