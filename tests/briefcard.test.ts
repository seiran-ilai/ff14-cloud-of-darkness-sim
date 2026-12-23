// @vitest-environment jsdom
// 說明卡版面規則（規格 5.1）：每個練習 × 兩套打法 × 內場／外場座位產生說明卡，檢查不會再被擠成一字一行、
// 內文沒有開發者用語、強調只有兩種，以及 CSS 沒把放文字的容器設成 flex／grid。
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DRILLS, getDrill } from '../src/drills';
import { CATALOG } from '../src/drills/catalog';
import { renderCard, todoOf } from '../src/ui/briefcard';
import { richText } from '../src/core/glossary';
import type { Alliance, Role } from '../src/core/constants';

const RUNS = ['cont', 'one'].flatMap((m) => ['p1', 'p2', 'p3', 'p4'].map((p) => `run:${m}:${p}`));
const KEYS = [...Object.keys(DRILLS), ...RUNS, 'weak:volley,embrace', `rand:r:5:${CATALOG.map((m) => m.id).join(',')}`];
const SEATS: { al: Alliance; role: Role }[] = [{ al: 'B', role: 'H1' }, { al: 'A', role: 'D3' }, { al: 'C', role: 'MT' }];
const DEV_WORDS = ['イディル改相同', '照イディル改', '模擬器', '估計', 'TODO', '子言未寫'];

function cases(): { name: string; el: HTMLElement }[] {
  const out: { name: string; el: HTMLElement }[] = [];
  for (const base of KEYS) for (const key of [base, `zy:${base}`]) {
    const D = getDrill(key);
    for (const seat of SEATS) {
      const el = document.createElement('div');
      el.className = 'btext';
      el.innerHTML = D.card ? renderCard(D.card, seat, !!D.tl) : '';
      out.push({ name: `${key} ${seat.al}-${seat.role}`, el });
    }
  }
  return out;
}

describe('說明卡', () => {
  const all = cases();

  it('每個練習（兩套打法）都有說明卡', () => {
    for (const base of KEYS) for (const key of [base, `zy:${base}`]) expect(getDrill(key).card, key).toBeTruthy();
  });

  it('.btext 的直接子節點只有區塊元素，沒有散落的文字或行內元素', () => {
    for (const { name, el } of all) {
      el.childNodes.forEach((n) => {
        if (n.nodeType === 3) expect(n.textContent!.trim(), name).toBe('');
        else expect(['P', 'UL', 'OL', 'DIV', 'DETAILS'], `${name} <${(n as Element).tagName}>`).toContain((n as Element).tagName);
      });
    }
  });

  it('流程、先記住的每一項只有一層行內內容', () => {
    for (const { name, el } of all) el.querySelectorAll('.flow li, .bdo li').forEach((li) => expect(li.querySelector('div, p, ul, ol'), name).toBeNull());
  });

  it('收合區以外不出現開發者用語', () => {
    for (const { name, el } of all) {
      const c = el.cloneNode(true) as HTMLElement;
      c.querySelectorAll('.bmore, .bsim').forEach((x) => x.remove());
      DEV_WORDS.forEach((w) => expect(c.textContent, `${name}：${w}`).not.toContain(w));
    }
  });

  it('先記住最多 3 條；每個區塊的重點最多 3 處', () => {
    for (const { name, el } of all) {
      el.querySelectorAll('.bdo').forEach((ol) => expect(ol.querySelectorAll('li').length, name).toBeLessThanOrEqual(3));
      [...el.children].forEach((b) => expect(b.querySelectorAll('b').length, name).toBeLessThanOrEqual(3));
    }
  });

  it('俗稱不和括號說明擠在一起；名詞標示不在重點裡、內文沒有圖示', () => {
    for (const { name, el } of all) {
      expect(el.textContent, name).not.toMatch(/（俗稱[^）]*；/);
      expect(el.querySelector('b .tm, strong .tm'), name).toBeNull();
      expect(el.querySelector('img'), name).toBeNull();
    }
  });

  it('俗稱括號是灰字，裡面不再標名詞', () => {
    const h = richText('火光之後');
    expect(h).toContain('<span class="tcom">（俗稱核爆）</span>');
    expect(h).not.toMatch(/class="tcom">[^<]*<span class="tm/);
  });

  it('子言 P3 華容道：內場、外場看到不同的「先記住」，都包含暗之大氾濫跑綠圈', () => {
    const c = getDrill('zy:run:one:p3').card!;
    const inner = todoOf(c, { al: 'B', role: 'H1' }), outer = todoOf(c, { al: 'A', role: 'D3' });
    expect(inner).not.toEqual(outer);
    [inner, outer].forEach((t) => { expect(t[0]).toContain('綠圈'); expect(t.length).toBeLessThanOrEqual(3); });
    expect(renderCard(c, { al: 'A', role: 'D3' }, true)).toContain('外場・西平臺');
    expect(renderCard(c, { al: 'C', role: 'D3' }, true)).toContain('外場・東平臺');
  });

  it('階段練習不列流程（右欄有時間軸）；單一機制列流程', () => {
    expect(renderCard(getDrill('run:one:p3').card!, SEATS[0], true)).not.toContain('class="flow"');
    expect(renderCard(getDrill('blade').card!, SEATS[0], false)).toContain('class="flow"');
  });
});

describe('版面 CSS', () => {
  it('.btext、.flow li 的規則沒有 display:flex／grid', () => {
    const css = readFileSync(resolve(__dirname, '../src/styles/layout.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    for (const m of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      const sels = m[1].split(',').map((s) => s.trim().replace(/\s+/g, ' '));
      if (sels.some((s) => /(^|\s)\.btext$/.test(s) || /(^|\s)\.flow li$/.test(s))) expect(m[2], m[1]).not.toMatch(/display:\s*(inline-)?(flex|grid)/);
    }
  });
});

describe('說明卡內容', () => {
  it('P4 的先記住和 P2 一致：陰冷擁抱、存的招、最後的暗之大氾濫', () => {
    const t = todoOf(getDrill('run:one:p4').card!, SEATS[1]);
    expect(t).toHaveLength(3);
    expect(t[0]).toContain('陰冷擁抱');
    expect(t[1]).toContain('超勁風還是極死');
    expect(t[2]).toContain('強制團滅');
  });
  it('子言凝聚式：內場先記住有坦克留在路口旁、B 隊 H／D 進十字路口格', () => {
    const t = todoOf(getDrill('zy:p3charge').card!, SEATS[0]);
    expect(t).toHaveLength(3);
    expect(t.join('')).toContain('十字路口格');
  });
});
