// @vitest-environment jsdom
// 機制教學頁的排序切換：依機制（預設）／依時間軸（照實戰先後，P2 兩套時間軸分開、P3 分換位前後）；選擇記在 localStorage
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { guideTimeline } from '../src/drills/guidetl';
import { makeSession } from './helpers';
import { fmtT } from '../src/core/format';

function stubCtx(): unknown {
  const fn: unknown = new Proxy(function () { /* noop */ }, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : fn), apply: () => fn, set: () => true });
  return fn;
}
const SPLIT = new Set(['flex', 'inline-flex', 'grid', 'inline-grid']);
/** 名詞標示的父元素不能是 flex／grid（tests/layout.test.ts 同一條規則） */
const broken = (root: ParentNode): string[] => [...root.querySelectorAll<HTMLElement>('.tm')]
  .filter((tm) => SPLIT.has(getComputedStyle(tm.parentElement!).display)).map((tm) => `${tm.parentElement!.className}：${tm.textContent}`);

beforeAll(async () => {
  for (const f of ['tokens', 'layout', 'guide']) {
    const s = document.createElement('style');
    s.textContent = readFileSync(resolve(__dirname, `../src/styles/${f}.css`), 'utf8');
    document.head.appendChild(s);
  }
  const html = readFileSync(resolve(__dirname, '../guide.html'), 'utf8');
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script type="module"'));
  HTMLCanvasElement.prototype.getContext = (() => stubCtx()) as never;
  window.requestAnimationFrame = () => 1;
  Element.prototype.scrollIntoView = () => {};
  await import('../src/guide');
});

describe('時間軸排序的資料（直接用練習項目的時間軸）', () => {
  for (const s of ['idyll', 'zy'] as const) it(`${s}：時間和練習畫面的時間軸一致；P3 換位後有第 2 次詛咒、換位後的三重暗之戰技、潛地式`, () => {
    const segs = guideTimeline(s);
    expect(segs.map((x) => x.id)).toEqual(['p1', 'tl1', 'tl2', 'p3a', 'p3b', 'p4']);
    const seq = makeSession(`${s === 'zy' ? 'zy:' : ''}run:one:p3`, 'A', 'MT').newGame(true, 1).seq;
    for (const it of [...segs[3].items, ...segs[4].items]) expect(seq.some((r) => r.label === it.label && Math.abs(r.t - it.t) < 1e-6), it.label).toBe(true);
    const after = segs[4].items;
    expect(after.every((x) => x.after)).toBe(true);
    const curse = after.find((x) => x.name === '波動的詛咒')!;
    expect(curse.nth).toBe(2);
    expect(curse.note).toContain('25／56／104');
    expect(segs[3].items.find((x) => x.name === '波動的詛咒')!.note).toContain('7／33／97');
    expect(after.some((x) => x.name === '潛地式波動砲')).toBe(true);
    expect(after.filter((x) => x.name === '三重暗之戰技').at(-1)!.note).toContain('不會有黑霧');
    // P2 兩套時間軸各自的順序
    expect(segs[1].items.map((x) => x.name)).toContain('超石化');
    expect(segs[2].items.map((x) => x.name)).toContain('連射式波動砲');
    expect(segs[2].items.map((x) => x.name)).not.toContain('超石化');
  });
});

describe('機制教學頁：排序切換', () => {
  it('預設依機制；切到依時間軸會記住，索引改成時間軸的段落；名詞標示不被拆開', () => {
    expect(document.querySelector('#gSort [aria-pressed="true"]')!.textContent).toBe('依機制');
    expect((document.getElementById('gtl') as HTMLElement).hidden).toBe(true);
    (document.querySelector('#gSort [data-v="tl"]') as HTMLButtonElement).click();
    expect(localStorage.getItem('codsim:guideSort')).toBe('"tl"');
    expect((document.getElementById('gmech') as HTMLElement).hidden).toBe(true);
    expect((document.getElementById('gtl') as HTMLElement).hidden).toBe(false);
    expect([...document.querySelectorAll('#gnav [data-t]')].map((a) => a.textContent)).toEqual(guideTimeline('idyll').map((x) => x.title));
    expect(document.querySelectorAll('#gsel option').length).toBe(6);
    const rows = document.querySelectorAll('#t-p3b .gtli');
    expect(rows.length).toBe(guideTimeline('idyll')[4].items.length);
    expect(document.querySelector('#t-p3b')!.textContent).toContain('第 2 次');
    expect(document.querySelector('#t-tl1 .gtlt')!.textContent).toBe(fmtT(0));
    expect(document.querySelectorAll('#gtl .mit-shield').length).toBeGreaterThan(0);
    document.querySelectorAll('#gtl details').forEach((d) => d.setAttribute('open', ''));
    expect(broken(document.getElementById('gtl')!)).toEqual([]);
  });

  it('「看動態圖」暫時切回依機制、跳到那一段，不改記住的排序', () => {
    const b = document.querySelector<HTMLButtonElement>('#t-p3b [data-see="p3dive"]')!;
    b.click();
    expect((document.getElementById('gmech') as HTMLElement).hidden).toBe(false);
    expect(document.querySelector('#k-p3dive')!.classList.contains('playing')).toBe(true);
    expect(localStorage.getItem('codsim:guideSort')).toBe('"tl"');
  });
});
