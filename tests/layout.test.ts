// @vitest-environment jsdom
// 全站防止一字一行（規格 2.5）：載入真正的 CSS 和 index.html，把說明卡、機制提示卡、失誤卡、圖鑑、教學頁的內容
// 放進各自的容器，檢查每個名詞標示 .tm 的父元素不是 flex／grid（否則標示和前後文字會被拆成不同欄，擠成一字一行）。
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DRILLS, getDrill } from '../src/drills';
import { renderCard } from '../src/ui/briefcard';
import { MECH_INFO, mechDl, mechInfoHtml, setInfoStrategy } from '../src/drills/mechinfo';
import { richText } from '../src/core/glossary';
import { openGlossary } from '../src/ui/glossary';

const CSS = ['tokens', 'layout', 'hud', 'glossary', 'settings', 'guide'];
const SPLIT = new Set(['flex', 'inline-flex', 'grid', 'inline-grid']);
const seat = { al: 'B' as const, role: 'H1' as const };
const names = Object.keys(MECH_INFO);

function stubCtx(): unknown {
  const fn: unknown = new Proxy(function () { /* noop */ }, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : fn), apply: () => fn, set: () => true });
  return fn;
}

/** 回傳被拆開的名詞標示：父元素是 flex／grid，或外層行內元素和裸文字並排在 flex／grid 裡 */
function broken(root: ParentNode): string[] {
  const bad: string[] = [];
  for (const tm of root.querySelectorAll<HTMLElement>('.tm')) {
    let el: HTMLElement = tm;
    for (;;) {
      const p = el.parentElement;
      if (!p) break;
      const d = getComputedStyle(p).display;
      if (SPLIT.has(d)) {
        const loose = [...p.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim());
        if (el === tm || loose) bad.push(`${p.tagName.toLowerCase()}.${p.className}：${tm.textContent}`);
        break;
      }
      if (d !== 'inline') break;
      el = p;
    }
  }
  return bad;
}

beforeAll(async () => {
  for (const f of CSS) {
    const s = document.createElement('style');
    s.textContent = readFileSync(resolve(__dirname, `../src/styles/${f}.css`), 'utf8');
    document.head.appendChild(s);
  }
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script type="module"'));
  HTMLCanvasElement.prototype.getContext = (() => stubCtx()) as never;
  window.requestAnimationFrame = () => 1;
  await import('../src/main');
});

describe('全站名詞標示不被拆成一字一行', () => {
  it('CSS 真的有載入（jsdom 算得出 display）', () => {
    expect(getComputedStyle(document.getElementById('brief')!).display).toBe('flex');
  });

  for (const mobile of [false, true]) describe(mobile ? '手機版' : '桌面版', () => {
    beforeAll(() => { document.body.classList.toggle('mobile', mobile); });

    it('說明卡（每個練習、兩套打法）＋機制說明', () => {
      const brief = document.getElementById('brief')!, bad: string[] = [];
      for (const base of Object.keys(DRILLS)) for (const key of [base, `zy:${base}`]) {
        const D = getDrill(key);
        brief.innerHTML = `<h2>目前練習</h2><h3>${D.name}</h3>${D.card ? `<div class="btext">${renderCard(D.card, seat, !!D.tl)}</div>` : ''}`
          + `<div class="milist">${(D.info ?? []).map((n) => mechInfoHtml(n, true)).join('')}</div>`;
        bad.push(...broken(brief).map((b) => `${key} ${b}`));
      }
      expect(bad).toEqual([]);
    });

    it('機制提示卡（每個機制的提示、預兆、應對、台詞）', () => {
      const tip = document.getElementById('tipCard')!, bad: string[] = [];
      for (const n of names) {
        const m = MECH_INFO[n];
        tip.innerHTML = `<h2>機制提示</h2><div class="tipnow"><b>${n}</b><span>3.0 秒</span></div><p class="tiptext">${richText(m.how ?? '')}</p>`
          + mechDl(m) + `<p class="tipalert">${richText(m.tell ?? '')}</p><p class="tipline"><span>暗黑之雲</span>${richText(m.effect ?? '')}</p>`;
        bad.push(...broken(tip).map((b) => `${n} ${b}`));
      }
      expect(bad).toEqual([]);
    });

    it('失誤卡（攻略區）', () => {
      const ov = document.getElementById('ov')!, bad: string[] = [];
      for (const n of names) {
        ov.innerHTML = `<div class="ocard ng"><h2>失誤：${n}</h2><ul class="checks"><li class="ng"><span><span class="tg">0:12</span>　${richText(MECH_INFO[n].how ?? '')}</span></li></ul>`
          + `<p class="ofix"><span class="olabel">正確處理</span>${richText(MECH_INFO[n].tell ?? '')}</p><div class="howto">${mechDl(MECH_INFO[n], ['tell', 'how'])}</div></div>`;
        bad.push(...broken(ov).map((b) => `${n} ${b}`));
      }
      expect(bad).toEqual([]);
    });

    for (const s of ['idyll', 'zy'] as const) it(`圖鑑每一筆（${s}，細節全部展開）`, () => {
      setInfoStrategy(s);
      openGlossary();
      const list = document.getElementById('glossList')!;
      list.querySelectorAll('details').forEach((d) => d.setAttribute('open', ''));
      expect(list.querySelectorAll('.glitem').length).toBeGreaterThan(20);
      expect(list.querySelectorAll('dl.gcases .tm').length).toBeGreaterThan(0);
      expect(broken(list)).toEqual([]);
      // 卡片本身、情況表的格子都不是 flex（文字直接放在 grid 的 dt／dd 裡，dt／dd 自己是 block）
      expect(getComputedStyle(list.querySelector('.glitem')!).display).toBe('block');
      expect(getComputedStyle(list.querySelector('dl.gcases dd')!).display).toBe('block');
      setInfoStrategy('idyll');
    });

    it('教學頁片段（選項說明、說明卡、機制卡）', () => {
      const box = document.createElement('div'), bad: string[] = [];
      box.className = 'gtext';
      document.body.appendChild(box);
      for (const base of Object.keys(DRILLS)) for (const key of [base, `zy:${base}`]) {
        const D = getDrill(key), m = MECH_INFO[names[0]];
        box.innerHTML = `<div class="gvinfo"><div class="gvopt"><b>選項</b>${richText(`<dl class="midl"><dt class="tell">預兆</dt><dd>${m.tell}</dd><dt class="how">應對</dt><dd>${m.how}</dd></dl>`)}</div></div>`
          + (D.card ? `<div class="btext gbtext">${renderCard(D.card, seat, false)}</div>` : '') + (D.info ?? []).map((n) => mechInfoHtml(n, true)).join('');
        bad.push(...broken(box).map((b) => `${key} ${b}`));
      }
      box.remove();
      expect(bad).toEqual([]);
    });
  });
});

describe('手機寬度的圖鑑（jsdom 不套 @media，這裡把 glossary.css 的 560px 斷點規則直接加上去）', () => {
  const css = readFileSync(resolve(__dirname, '../src/styles/glossary.css'), 'utf8');
  const m = /@media \(max-width:560px\)\{([\s\S]*?)\r?\n\}/.exec(css);
  let st: HTMLStyleElement;
  beforeAll(() => {
    st = document.createElement('style');
    st.textContent = m![1];
    document.head.appendChild(st);
  });

  for (const s of ['idyll', 'zy'] as const) it(`情況表單欄、名詞不被拆開（${s}，細節全部展開）`, () => {
    setInfoStrategy(s);
    openGlossary();
    const list = document.getElementById('glossList')!;
    list.querySelectorAll('details').forEach((d) => d.setAttribute('open', ''));
    const dl = list.querySelector('dl.gcases')!;
    // 單欄：情況（dt）一行、下面接做法（dd）
    expect(getComputedStyle(dl).gridTemplateColumns).toBe('minmax(0,1fr)');
    expect(getComputedStyle(dl.querySelector('dt')!).display).toBe('block');
    expect(getComputedStyle(dl.querySelector('dd')!).display).toBe('block');
    expect(parseFloat(getComputedStyle(dl.querySelector('dd')!).paddingLeft)).toBeGreaterThan(0);
    expect(getComputedStyle(list.querySelector('.glitem')!).display).toBe('block');
    expect(broken(list)).toEqual([]);
    setInfoStrategy('idyll');
  });

  it('桌面版的情況表維持兩欄（拿掉斷點規則後）', () => {
    st.remove();
    openGlossary();
    expect(getComputedStyle(document.querySelector('#glossList dl.gcases')!).gridTemplateColumns).toBe('minmax(8em,30%) 1fr');
  });
});

describe('頁首主標題的字級', () => {
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
  const css = readFileSync(resolve(__dirname, '../src/styles/layout.css'), 'utf8');
  const tokens = readFileSync(resolve(__dirname, '../src/styles/tokens.css'), 'utf8');
  it('index.html 寫的主標題字級和 layout.css 相同（樣式表由程式載入，靜態檢查只看得到 HTML）', () => {
    const inHtml = /<style>h1\{font-size:([^}]+)\}<\/style>/.exec(html)?.[1];
    const inCss = /(?:^|\n)h1\{[^}]*font-size:([^;}]+)/.exec(css)?.[1];
    expect(inHtml).toBeTruthy();
    expect(inHtml).toBe(inCss);
  });
  it('主標題至少是內文的 1.25 倍（桌面最小值對內文 14px、手機 22px 對 15px）', () => {
    const h1 = /(?:^|\n)h1\{[^}]*font-size:([^;}]+)/.exec(css)![1];
    const min = Number(/clamp\((\d+)px/.exec(h1)![1]);
    const body = Number(/--fs-md:(\d+)px/.exec(tokens)![1]);
    const mH1 = Number(/body\.mobile h1\{font-size:(\d+)px/.exec(css)![1]);
    const mBody = Number(/body\.mobile\{font-size:(\d+)px/.exec(css)![1]);
    expect(min / body).toBeGreaterThanOrEqual(1.25);
    expect(mH1 / mBody).toBeGreaterThanOrEqual(1.25);
  });
});
