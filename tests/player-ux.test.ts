// 玩家角度改版（2026-12-27）：暗之大氾濫的綠圈與掉落的正確處理、結算的正確項目、第一次先看示範、
// 圖鑑新手名詞、P1／P2 說明卡的「你這個座位」、失誤方位的基準
import { describe, it, expect } from 'vitest';
import { makeSession, DT } from './helpers';
import { OPENER, GREAT_DELUGE } from '../src/core/tuning';
import { homePos } from '../src/core/positions';
import { inArena } from '../src/core/geometry';
import { GEM_SPOT } from '../src/drills/timelines';
import { fallFix } from '../src/game/simulation';
import { ALS, ROLES } from '../src/core/constants';

describe('暗之大氾濫（P1 → 魔法陣）的綠圈與失誤卡', () => {
  for (const drill of ['opener', 'zy:opener']) {
    it(`${drill}：詠唱時畫出自己的魔法陣站位，所有座位的綠圈都在鑽石形地板上`, () => {
      for (const al of ALS) for (const role of ROLES) {
        const s = makeSession(drill, al, role);
        s.cfg.failMode = 'continue';
        const G = s.newGame(false, 7);
        s.start();
        for (let i = 0; i < 60 / DT && G.t < OPENER.deluge + 1; i++) s.step(DT);
        const h = G.hints.find((x) => x.label === GEM_SPOT);
        expect(h, `${al}-${role}`).toBeTruthy();
        expect(h!.x).toBeCloseTo(homePos(al, role).x);
        expect(h!.y).toBeCloseTo(homePos(al, role).y);
        expect(inArena(h!.x, h!.y)).toBe(true);
      }
    });
  }
  it('停在會消失的外圍：失誤記在暗之大氾濫，寫出正確處理，不再多記一筆掉落', () => {
    for (const mode of ['stop', 'continue'] as const) {
      const s = makeSession('opener', 'A', 'D3');
      s.cfg.failMode = mode;
      const G = s.newGame(false, 7);
      s.start();
      const tF = OPENER.deluge + GREAT_DELUGE.cast;
      for (let i = 0; i < 60 / DT && G.state !== 'end' && G.t < tF - 0.2; i++) s.step(DT);
      // 失誤即停可能先被暗之刃停下來：那就重新從暗之大氾濫開始
      if (G.state === 'end') continue;
      G.player.x = G.player.px = 20; G.player.y = G.player.py = 20; // 大圓形內、鑽石形外
      const ended = (): boolean => (G.state as string) === 'end';
      for (let i = 0; i < 2 / DT && !ended(); i++) { s.step(DT); if (G.t < tF) { G.player.x = 20; G.player.y = 20; } }
      const c = G.checks.find((x) => x.tag === '暗之大氾濫');
      expect(c, mode).toBeTruthy();
      expect(c!.fix?.label).toBe(GEM_SPOT);
      expect(inArena(c!.fix!.x, c!.fix!.y)).toBe(true);
      expect(G.checks.filter((x) => x.tag === '掉落')).toEqual([]);
    }
  });
  it('從暗之大氾濫開始練：停在外圍會掉，失誤卡寫出鑽石形地板', () => {
    const s = makeSession('opener', 'B', 'H2');
    s.cfg.failMode = 'stop';
    const G = s.newGame(false, 11, OPENER.deluge);
    s.start();
    G.player.x = G.player.px = 20; G.player.y = G.player.py = 20; // 大圓形內、鑽石形外
    for (let i = 0; i < 20 / DT && G.state !== 'end'; i++) { s.step(DT); if (G.state === 'run' && G.t < OPENER.deluge + GREAT_DELUGE.cast) { G.player.x = 20; G.player.y = 20; } }
    expect(G.stopCheck?.tag).toBe('暗之大氾濫');
    expect(G.stopCheck?.fix?.label).toBe(GEM_SPOT);
  });
});

describe('掉落的正確處理', () => {
  it('P1／P2 走出場地：最近的場內位置', () => {
    const s = makeSession('tl1', 'A', 'D3');
    const G = s.newGame(false, 3);
    G.round = false;
    G.player.x = 0; G.player.y = 40;
    const f = fallFix(G);
    expect(inArena(f.x, f.y)).toBe(true);
    expect(f.label).toContain('鑽石形場地內');
  });
  it('超勁風擊退出場：用這招的正確處理', () => {
    const s = makeSession('tl1', 'A', 'D3');
    const G = s.newGame(false, 3);
    G.fallFix = { until: G.t + 1, fix: { x: 8, y: 0, r: 1.4, label: '藍圈外正東／正西' } };
    expect(fallFix(G).label).toBe('藍圈外正東／正西');
    G.t += 2;
    expect(fallFix(G).label).not.toBe('藍圈外正東／正西');
  });
  it('失誤即停走出 P1 場地：失誤卡有正確處理', () => {
    const s = makeSession('blade', 'C', 'MT');
    s.cfg.failMode = 'stop';
    const G = s.newGame(false, 5);
    s.start();
    for (let i = 0; i < 5 / DT && G.state !== 'run'; i++) s.step(DT);
    G.player.x = 0; G.player.y = 40;
    s.step(DT);
    expect(G.stopCheck?.tag).toBe('掉落');
    expect(G.stopCheck?.fix?.label).toBeTruthy();
  });
});

describe('圖鑑：新手名詞', () => {
  it('搜得到 P1～P4、時間軸 1／2、華容道、魔法陣、兩套打法、內場／外場、平臺', async () => {
    const { searchGlossary } = await import('../src/core/glossary');
    const want: Record<string, string> = {
      P1: 'P1 開場', P2: 'P2 第一次魔法陣', P3: 'P3 華容道', p4: 'P4 第二次魔法陣', 華容道: 'P3 華容道', 魔法陣: '魔法陣',
      '時間軸 1': '時間軸 1', 時間軸2: '時間軸 2', イディル改: 'イディル改', 子言: '子言+MMW', MMW: '子言+MMW', 內場: '內場', 外場: '外場', 平臺: '平臺',
    };
    for (const [q, name] of Object.entries(want)) expect(searchGlossary(q).map((g) => g.name), q).toContain(name);
  });
  it('新手名詞只給圖鑑搜尋，說明文字裡不加底線', async () => {
    const { markTerms, GLOSSARY } = await import('../src/core/glossary');
    expect(markTerms('P3 華容道的魔法陣，時間軸 1，イディル改')).not.toContain('class="tm');
    expect(GLOSSARY.filter((g) => g.catLabel === '新手名詞').length).toBe(9);
  });
});
