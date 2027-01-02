// 暗之刃單手（2026-12-28 修正）：安全區是王放下的那隻手掌下，緊貼王身邊；舉刀那側會中招；綠圈整個在安全區裡。
// 依據：老闆實戰「放下的那隻手掌心下就是安全區」、cactbot 9DFC／9DFE「under front right／left」。雙手照舊（要離開）。
import { describe, it, expect } from 'vitest';
import { makeSession, runDemo, DT } from './helpers';
import { BOSS, type Vec } from '../src/core/constants';
import { BLADE, OPENER, GEM_CUT, HIT } from '../src/core/tuning';
import { POCKET } from '../src/core/positions';
import type { Check, Hint, GameState } from '../src/game/state';

/** 第一次單手暗之刃：開始詠唱時把玩家放到 spot(side)，回傳判定結果、當時的綠圈、這次安全的一側 */
function firstOneHand(drill: string, seed: number, spot: (side: number) => Vec): { check: Check; hint: Hint; side: number; G: GameState } | null {
  const s = makeSession(drill, 'A', 'D3');
  s.cfg.failMode = 'continue';
  const G = s.newGame(false, seed);
  s.start();
  let side = 0, hint: Hint | undefined;
  for (let i = 0; i < 40 / DT && G.state !== 'end'; i++) {
    s.step(DT);
    const a = G.extra.arms;
    if (!side && a && G.t < a.until) {
      if (a.mode === 'B') return null;
      side = a.mode === 'L' ? 1 : -1;
    }
    if (!side) continue;
    hint ??= G.hints.find((h) => h.label === '放下的那隻手底下');
    const p = spot(side);
    G.player.x = p.x; G.player.y = p.y;
    const check = G.checks.find((c) => c.tag === '暗之刃');
    if (check) return hint ? { check, hint, side, G } : null;
  }
  return null;
}

const FIELDS: [string, string][] = [['P1 開場（圓形場地）', 'opener'], ['魔法陣', 'blade']];

describe('暗之刃單手：安全區在王放下的那隻手掌下', () => {
  it('安全區緊貼王身邊：圓的邊緣離王的身體不到 1.5 m，中心在王前方（南）放下的手那側', () => {
    for (const side of [1, -1]) {
      const c = POCKET(side);
      expect(Math.sign(c.x)).toBe(side);
      expect(c.y).toBeGreaterThan(BOSS.y);
      expect(Math.hypot(c.x - BOSS.x, c.y - BOSS.y) - BLADE.pocketR).toBeLessThanOrEqual(4.2 + 1.5);
    }
  });

  for (const [name, drill] of FIELDS) {
    it(`${name}：站在放下的手掌下算對；站在舉刀那隻手底下會中招`, () => {
      let okSeen = 0, badSeen = 0;
      for (let seed = 1; seed <= 12 && (okSeen < 2 || badSeen < 2); seed++) {
        const ok = firstOneHand(drill, seed, (side) => POCKET(side));
        if (ok) {
          okSeen++;
          expect(ok.check.ok, `seed=${seed}：${ok.check.text}`).toBe(true);
          expect(ok.check.text).toContain(`${ok.side > 0 ? '東' : '西'}側放下的那隻手底下`);
        }
        const bad = firstOneHand(drill, seed, (side) => POCKET(-side));
        if (bad) {
          badSeen++;
          expect(bad.check.ok).toBe(false);
          expect(bad.check.text).toContain('不在放下的那隻手底下');
        }
      }
      expect(okSeen).toBeGreaterThan(0);
      expect(badSeen).toBeGreaterThan(0);
    });

    it(`${name}：綠圈和正確處理的圈整個在安全區裡，也整個在地板上`, () => {
      let seen = 0;
      for (let seed = 1; seed <= 12 && seen < 3; seed++) {
        const r = firstOneHand(drill, seed, (side) => POCKET(side));
        if (!r) continue;
        seen++;
        const pc = POCKET(r.side);
        for (const h of [r.hint, r.check.fix!]) {
          expect(Math.sign(h.x)).toBe(r.side);
          expect(Math.hypot(h.x - pc.x, h.y - pc.y) + h.r! + HIT).toBeLessThanOrEqual(BLADE.pocketR + 1e-9);
          if (drill === 'opener') expect(Math.hypot(h.x, h.y) + h.r!).toBeLessThanOrEqual(OPENER.roundR);
          else expect(h.y - h.r!).toBeGreaterThanOrEqual(GEM_CUT);
        }
      }
      expect(seen).toBeGreaterThan(0);
    });
  }
});

describe('暗之刃：示範時隊友和玩家都躲開（兩套打法）', () => {
  for (const pre of ['', 'zy:']) {
    for (const drill of ['opener', 'blade']) {
      it(`${pre}${drill}`, () => {
        for (let seed = 1; seed <= 10; seed++) {
          const r = runDemo(`${pre}${drill}`, 'B', 'H1', seed);
          expect(r.botFails.filter((f) => /暗之刃/.test(f.tag)), `seed=${seed}`).toEqual([]);
          expect(r.fails.filter((f) => f.startsWith('暗之刃')), `seed=${seed}`).toEqual([]);
        }
      });
    }
  }
});
