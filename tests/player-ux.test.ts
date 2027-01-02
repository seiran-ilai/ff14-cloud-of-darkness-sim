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

describe('P1／魔法陣說明卡：你這個座位', () => {
  it('P1 開場：魔法陣站位寫在座位那一行，暗之大氾濫要回哪裡', async () => {
    const { getDrill } = await import('../src/drills');
    const { renderCard } = await import('../src/ui/briefcard');
    const h = renderCard(getDrill('run:one:p1').card!, { al: 'A', role: 'D3', strategy: 'idyll' }, true);
    expect(h).toContain('魔法陣站位：<b>西側前排・MT 組</b>');
    expect(h).toContain('你這個座位');
    expect(h.replace(/<[^>]+>/g, '')).toContain('暗之大氾濫詠唱時：回到魔法陣站位（西側前排・MT 組）');
  });
  it('時間軸 1：火光、黑暗神聖、陰冷擁抱、超勁風、極死依座位與打法', async () => {
    const { getDrill } = await import('../src/drills');
    const { renderCard } = await import('../src/ui/briefcard');
    const txt = (key: string, al: 'A' | 'B' | 'C', role: 'MT' | 'D4' | 'H2', strategy: 'idyll' | 'zy'): string =>
      renderCard(getDrill(key).card!, { al, role, strategy }, true).replace(/<[^>]+>/g, '').replace(/（俗稱[^）]*）/g, '');
    const a = txt('tl1', 'C', 'D4', 'idyll');
    expect(a).toContain('火光：被點就去東邊角落；沒被點就到北邊王前集合');
    expect(a).toContain('黑暗神聖：進 C 隊後排・ST 組的分攤');
    expect(a).toContain('到 C 隊負責的東側外周處理');
    expect(a).toContain('超勁風：站藍圈外的正東');
    expect(a).toContain('極死：先到東端');
    expect(a).not.toContain('連射式波動砲：');
    const z = txt('zy:tl1', 'B', 'H2', 'zy');
    expect(z).toContain('沒被點就到王腳下集合');
    // B 隊火光的例外只對前排（MT 組）有意義：後排（ST 組）本來就進 B 隊後排，不寫
    expect(z).not.toContain('剛丟完');
    expect(txt('zy:tl1', 'B', 'MT', 'zy')).toContain('如果你剛丟完 B 隊火光，改進 B 隊後排');
    const t2 = txt('tl2', 'A', 'MT', 'idyll');
    expect(t2).toContain('連射式波動砲：進 A 隊的直線，坦克站最前面');
    expect(t2).not.toContain('黑暗神聖：');
    // P2／P4 階段卡兩套時間軸都列：標出只在哪一套
    const p2 = txt('run:one:p2', 'A', 'MT', 'idyll');
    expect(p2).toContain('時間軸 1・黑暗神聖');
    expect(p2).toContain('時間軸 2・連射式波動砲');
  });
  it('P3 和換位卡不變；連續練習的子卡收合', async () => {
    const { getDrill } = await import('../src/drills');
    const { renderCard } = await import('../src/ui/briefcard');
    const seat = { al: 'A' as const, role: 'D3' as const, strategy: 'idyll' as const };
    expect(renderCard(getDrill('run:one:p3').card!, seat, true)).not.toContain('bminebox');
    const cont = renderCard(getDrill('run:cont:p1').card!, seat, true);
    expect(cont).toContain('外場・西平臺'); // P3 的座位那一行照舊
    expect(cont.match(/<details class="bminebox">/g)?.length).toBe(3); // P1、P2、P4
  });
  it('超勁風寫的方向和實際（示範時角色）站的一側一致，24 個座位', async () => {
    const { runDemo } = await import('./helpers');
    const { dutyLine } = await import('../src/drills/seatduty');
    for (const al of ALS) for (const role of ROLES) {
      const r = runDemo('aero', al, role, 21);
      const good = r.G.checks.find((c) => c.tag === '超勁風' && c.ok);
      expect(good, `${al}-${role}`).toBeTruthy();
      const west = r.G.player.x < 0;
      expect(dutyLine('aero', al, role), `${al}-${role}`).toContain(west ? '正西' : '正東');
    }
  });
});

describe('失誤文字的方位有基準', () => {
  it('暗之刃：寫出這局刀舉在哪一側、安全在哪一側放下的手底下，和綠圈一致', () => {
    let seen = 0;
    for (let seed = 1; seed <= 12 && seen < 4; seed++) {
      const s = makeSession('blade', 'A', 'D3');
      s.cfg.failMode = 'stop';
      const G = s.newGame(false, seed);
      s.start();
      for (let i = 0; i < 30 / DT && G.state !== 'end'; i++) { s.step(DT); G.player.x = 0; G.player.y = 20; }
      const c = G.stopCheck;
      if (!c || c.tag !== '暗之刃' || !/手底下/.test(c.text) || /雙手/.test(c.text)) continue;
      seen++;
      const east = c.fix!.x > 0;
      expect(c.text).toContain(`這次王的刀舉在${east ? '西' : '東'}側 → 安全在${east ? '東' : '西'}側放下的那隻手底下`);
      expect(c.fix!.label).toBe(`${east ? '東' : '西'}側放下的那隻手底下（沒舉刀那側）`);
    }
    expect(seen).toBeGreaterThan(0);
  });
  it('三重暗之戰技：單手球寫小王的左右手邊是南半還是北半（西平臺、東平臺相反）', async () => {
    const { runDemo } = await import('./helpers');
    for (const [al, L, R] of [['A', '南', '北'], ['C', '北', '南']] as const) {
      const texts = [1, 2, 3, 4, 5].flatMap((seed) => runDemo('p2open', al, 'MT', seed).G.checks.filter((c) => c.tag === '三重暗之戰技').map((c) => c.text));
      const one = texts.filter((t) => t.includes('單手球'));
      expect(one.length).toBeGreaterThan(0);
      one.forEach((t) => expect(t, `${al}：${t}`).toMatch(new RegExp(`左手單手球（小王的左手邊＝${L}半邊）|右手單手球（小王的右手邊＝${R}半邊）`)));
    }
  });
  it('跳躍波動砲：被打中寫是小王正前方還是兩側，正確處理寫出東西南北', async () => {
    const { rel } = await import('../src/core/p2');
    const s = makeSession('p3spin', 'A', 'D3');
    s.cfg.failMode = 'continue';
    const G = s.newGame(false, 9);
    s.start();
    const p = rel(-1, 2, 0); // 西平臺小王的正前方（朝內場 2 m）
    for (let i = 0; i < 60 / DT && G.state !== 'end'; i++) { s.step(DT); if (G.state === 'run') { G.player.x = p.x; G.player.y = p.y; } }
    const c = G.checks.find((x) => x.tag === '跳躍波動砲' && !x.ok);
    expect(c, G.checks.map((x) => x.tag + x.text).join('\n')).toBeTruthy();
    expect(c!.text).toContain('被小王正前方的扇形打中（小王面向內場）');
    expect(c!.fix!.label).toBe('站小王兩側（小王的北邊或南邊）');
  });
  it('超石化：正確處理寫出背對哪一側的邪眼', () => {
    const s = makeSession('petrify', 'B', 'H1');
    s.cfg.failMode = 'continue';
    const G = s.newGame(false, 4);
    s.start();
    for (let i = 0; i < 30 / DT && G.state !== 'end'; i++) s.step(DT);
    const c = G.checks.find((x) => x.tag === '超石化')!;
    expect(c.fix!.label).toMatch(/^面向.+（背對王和(西|東)側的邪眼）$/);
  });
});
