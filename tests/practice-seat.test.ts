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
      // 子言：東南角 → 東平臺（C 隊）；イディル改：東側角落 → 西平臺（A 隊）；DPS 坐 D1
      expect(`${G.player.al}-${G.player.role}`).toBe(s === 'zy' ? 'C-D1' : 'A-D1');
      expect(zoneE(G.player)).not.toBe('in');
      expect(G.practice!.note).toBe(`你這次以換位後的身分練習：外場・${s === 'zy' ? '東' : '西'}平臺（原本是內場・東南角）`);
      let cursed = false;
      for (let i = 0; i < 60 / DT && G.state !== 'end'; i++) { ss.step(DT); if (G.player.curse) cursed = true; }
      expect(cursed).toBe(true);
    });

    it(`${s}：外場 A 隊 MT 開格子刷新，開局在內場格子`, () => {
      const G = makeSession(keyFor(s, 'p2grid'), 'A', 'MT').newGame(true, 7);
      expect(`${G.player.al}-${G.player.role}`).toBe(s === 'zy' ? 'A-ST' : 'C-ST');
      expect(zoneE(G.player)).toBe('in');
      expect(G.practice!.example).toMatch(/以換位到(西北|東北)角為例/);
    });
  }

  it('不會換區、或本來就在那一區的座位不改；連續練習、階段練習不改', () => {
    for (const s of STRATEGIES) for (const { al, role } of SEATS) {
      const k = swapKind(s, al, role);
      for (const base of Object.keys(PRACTICE_ZONE)) {
        const p = practiceSeat(s, base, al, role);
        if (k === 'stayOut' || k === 'platform') expect(p, `${s} ${al}-${role} ${base}`).toBeNull();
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

  it('原本就和機制同一區的座位照原座位開局', () => {
    const G = makeSession('zy:p3curse', 'A', 'D3').newGame(true, 7);
    expect(`${G.player.al}-${G.player.role}`).toBe('A-D3');
    expect(G.practice).toBeUndefined();
  });
});
