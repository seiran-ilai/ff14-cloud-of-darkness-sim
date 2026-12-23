// @vitest-environment jsdom
// 混沌迫近：會換區的座位，說明卡分「換位前／換位後」兩段；不換區的座位加一句說明。換位瞬間的提示只看座位、不改狀態。
import { describe, it, expect, beforeEach } from 'vitest';
import { ALS, ROLES } from '../src/core/constants';
import { STRATEGIES, keyFor } from '../src/core/strategy';
import { getDrill } from '../src/drills';
import { swapBrief, swapKind, swapsZone } from '../src/drills/swapseat';
import { renderCard } from '../src/ui/briefcard';
import { swapNoteHtml, updSwapNote } from '../src/ui/swapnote';

const SEATS = ALS.flatMap((al) => ROLES.map((role) => ({ al, role })));
const strip = (s: string): string => s.replace(/<[^>]*>/g, '');

describe('換位座位分類', () => {
  it('外場 MT／H2／D1 一定進內場；內場 12 個角落座位可能換到外場；外場 D2～D4 不進內場', () => {
    for (const s of STRATEGIES) {
      const k = SEATS.map((x) => swapKind(s, x.al, x.role));
      expect(k.filter((x) => x === 'goIn').length).toBe(6);
      expect(k.filter((x) => x === 'maybeOut').length).toBe(12);
      expect(k.filter((x) => x === 'platform').length).toBe(6);
    }
  });
});

describe('說明卡：換位前／換位後', () => {
  for (const s of STRATEGIES) {
    for (const base of ['p3swap', 'run:one:p3']) {
      const card = getDrill(keyFor(s, base)).card!;
      it(`${s} ${base}：卡片有標 seatSwap`, () => expect(card.seatSwap).toBe(s));
      for (const seat of SEATS) {
        it(`${s} ${base} ${seat.al}-${seat.role}`, () => {
          const div = document.createElement('div');
          div.innerHTML = renderCard(card, seat, base.startsWith('run'), true);
          const parts = div.querySelectorAll('.bswp');
          if (swapsZone(s, seat.al, seat.role)) {
            expect(parts.length).toBe(2);
            const [pre, post] = [...parts].map((p) => p.querySelector('.blabel')!.textContent!);
            expect(pre).toMatch(/^先記住・換位前（.+）$/);
            expect(post).toMatch(/^先記住・換位後（.+）$/);
            // 換位前後在不同區
            expect(pre.includes('內場')).toBe(!post.includes('內場'));
            parts.forEach((p) => {
              const n = p.querySelectorAll('li').length;
              expect(n).toBeGreaterThan(0);
              expect(n).toBeLessThanOrEqual(3);
            });
            expect(div.querySelector('.bswapnote')).toBeNull();
            expect(div.querySelector('details.bswapmore')).not.toBeNull();
          } else {
            expect(parts.length).toBe(0);
            const note = div.querySelector('.bswapnote')!.textContent!;
            expect(note).toMatch(/^這個座位不會換到內場/);
            if (s === 'zy') expect(note).toContain('會換到對面平臺');
            expect(div.querySelectorAll('ol.bdo li').length).toBeLessThanOrEqual(3);
          }
        });
      }
    }
  }

  it('換位說明不能讀成預告：「這次換的是」一定是「如果這次換的是」，也不寫「沒換到」', () => {
    for (const s of STRATEGIES) for (const seat of SEATS) {
      const b = swapBrief(s, seat.al, seat.role);
      const texts = [...b.before.todo, ...(b.after?.todo ?? []), ...b.more, b.note ?? '', b.after?.zone ?? '', b.before.zone];
      for (const base of ['p3swap', 'run:one:p3']) {
        const div = document.createElement('div');
        div.innerHTML = renderCard(getDrill(keyFor(s, base)).card!, seat, false, true);
        texts.push(div.textContent!);
      }
      for (const t of texts.map(strip)) {
        expect(t, `${s} ${seat.al}-${seat.role}`).not.toMatch(/(^|[^果])這次換的是/);
        expect(t, `${s} ${seat.al}-${seat.role}`).not.toContain('沒換到');
      }
    }
    // 北側角落的條件寫南側、南側角落寫北側
    // 子言：內場一定會換，換位後列三種落點（對面平臺、對面北角、對面南角）
    expect(swapBrief('zy', 'B', 'D1').after!.todo.map(strip)).toEqual([
      '到東平臺：照本人職能補進 D1 的位置（原內組）。',
      '到東北角：站對方的待機格，潛地式時到縱向凸出格。',
      '到東南角：站法和東北角一樣。',
    ]);
    expect(swapBrief('zy', 'B', 'ST').after!.todo.map(strip)).toEqual([
      '到西平臺：坦克先挑釁小王，拉小王面向場外。',
      '到西北角：坦克先挑釁王，站路口旁那格（潛地式時換到角落格逆時針側那格）。',
      '到西南角：站法和西北角一樣。',
    ]);
    for (const seat of SEATS) {
      const t = [...swapBrief('zy', seat.al, seat.role).after?.todo ?? [], ...swapBrief('zy', seat.al, seat.role).more].join('');
      expect(t).not.toContain('留在原角落');
    }
    expect(strip(swapBrief('idyll', 'A', 'ST').after!.todo[2])).toBe('如果這次換的是另一端（南端兩角）：你換到同一排東側的角落，接手同職能的座位。');
  });

  it('沒有混沌迫近的卡不受影響', () => {
    const div = document.createElement('div');
    div.innerHTML = renderCard(getDrill('run:one:p1').card!, { al: 'A', role: 'MT' }, true);
    expect(div.querySelector('.bswp,.bswapnote')).toBeNull();
  });

  it('坦克換到另一區的第一步是挑釁', () => {
    for (const s of STRATEGIES) for (const seat of SEATS.filter((x) => (x.role === 'MT' || x.role === 'ST') && swapsZone(s, x.al, x.role))) {
      expect(strip(swapBrief(s, seat.al, seat.role).after!.todo[0])).toContain('挑釁');
    }
  });

  it('兩套打法都換到對面一側：A 隊進東側角落、C 隊進西側角落；西側角落到東平臺', () => {
    expect(swapBrief('zy', 'A', 'MT').after!.zone).toContain('東北角或東南角');
    expect(swapBrief('zy', 'C', 'H2').after!.zone).toContain('西北角或西南角');
    expect(swapBrief('idyll', 'A', 'MT').after!.zone).toContain('東北角或東南角');
    expect(swapBrief('zy', 'B', 'D1').after!.zone).toBe('東平臺、東北角或東南角');
    expect(strip(swapBrief('zy', 'A', 'D3').note!)).toContain('西平臺 → 東平臺');
    expect(swapBrief('idyll', 'B', 'D1').after!.zone).toContain('東平臺');
  });
});

describe('換位瞬間的提示', () => {
  beforeEach(() => { document.body.innerHTML = '<div id="swapNote" hidden></div>'; });

  it('內容：你現在在哪一區＋接下來的第一步', () => {
    expect(strip(swapNoteHtml('zy', 'A', 'MT', 'in'))).toMatch(/^你現在在內場接下來：坦克先挑釁王/);
    expect(strip(swapNoteHtml('zy', 'B', 'H1', '1'))).toMatch(/^你現在在外場（東平臺）接下來：照本人職能補進 H2/);
    // 子言內場：換到對面角落（還在內場）時講角落的站法
    expect(strip(swapNoteHtml('zy', 'B', 'H1', 'in'))).toMatch(/^你現在在內場接下來：站對方的待機格，潛地式時到橫向凸出格/);
    expect(strip(swapNoteHtml('idyll', 'A', 'D3', '1'))).toContain('另一側平臺');
  });

  it('玩家所在的區改變時才跳出，不改遊戲狀態', () => {
    const player = { al: 'A', role: 'MT' } as Record<string, unknown>;
    const G = { p2: {}, player, state: 'run', t: 10 } as never as Parameters<typeof updSwapNote>[0] & { t: number };
    const snap = JSON.stringify(G);
    const el = document.getElementById('swapNote')!;
    updSwapNote(G, 'zy');
    expect(el.hidden).toBe(true);
    updSwapNote(G, 'zy');
    expect(el.hidden).toBe(true);
    // 換位：座位變成內場的 A-ST
    player.seat = { al: 'A', role: 'ST' };
    updSwapNote(G, 'zy');
    expect(el.hidden).toBe(false);
    expect(el.textContent).toContain('你現在在內場');
    expect(JSON.stringify({ ...G, player: { al: 'A', role: 'MT' } })).toBe(snap);
    G!.t = 19;
    updSwapNote(G, 'zy');
    expect(el.hidden).toBe(true);
  });
});
