// @vitest-environment jsdom
// 機制教學頁（子言+MMW）：?strategy=zy 開啟時顯示子言的說明，動態圖用子言版的練習項目
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

let rafCb: FrameRequestCallback | null = null;
let now = 0;
const frames = (n: number): void => { for (let i = 0; i < n; i++) { now += 1000 / 60; const cb = rafCb; rafCb = null; cb?.(now); } };
function stubCtx(): unknown {
  const fn: unknown = new Proxy(function () { /* noop */ }, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : fn), apply: () => fn, set: () => true });
  return fn;
}

beforeAll(async () => {
  history.replaceState(null, '', '/guide.html?strategy=zy');
  const html = readFileSync(resolve(__dirname, '../guide.html'), 'utf8');
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script type="module"'));
  HTMLCanvasElement.prototype.getContext = (() => stubCtx()) as never;
  window.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
  performance.now = () => now;
  Element.prototype.scrollIntoView = () => {};
  await import('../src/guide');
});

describe('機制教學頁（子言+MMW）', () => {
  it('打法切換顯示子言、說明換成子言的應對、頁尾是子言的來源', () => {
    expect(document.querySelector('#stratSeg [aria-pressed="true"]')!.textContent).toBe('子言+MMW');
    expect(document.getElementById('gstrat')!.textContent).toContain('子言+MMW');
    expect(document.querySelector('#k-flareholy')!.textContent).toContain('沒被點的人到王腳下集合');
    expect(document.querySelector('#k-p3swap')!.textContent).toContain('全員換到對面一側');
    expect(document.querySelector('#k-p3seed')!.textContent).toContain('補師不動');
    expect(document.querySelector('#k-p3fear [data-go]')!.getAttribute('data-go')).toBe('zy:p3fear');
    expect(document.querySelector('#foot .srcgrid')!.textContent).toContain('華容道（P3）');
  });

  it('子言的動態圖：換位那段會播放', () => {
    (document.querySelector('#gnav [data-k="p3swap"]') as HTMLElement).click();
    expect(document.querySelector('#k-p3swap')!.classList.contains('playing')).toBe(true);
    frames(400);
    expect(document.querySelector('#k-p3swap .gtime')!.textContent).not.toBe('');
  });
});
