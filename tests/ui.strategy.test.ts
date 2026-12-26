// @vitest-environment jsdom
// 打法切換（模擬器）：電腦版只在頁首切換（2026-12-27 起開始畫面、設定不再放打法）；練習項目、說明、頁尾跟著換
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
const $ = (s: string): HTMLElement => document.querySelector(s) as HTMLElement;
const stored = (k: string): unknown => { const v = Object.keys(localStorage).find((x) => x.endsWith(k)); return v ? JSON.parse(localStorage.getItem(v)!) : undefined; };

beforeAll(async () => {
  localStorage.clear();
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script type="module"'));
  HTMLCanvasElement.prototype.getContext = (() => stubCtx()) as never;
  window.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
  performance.now = () => now;
  await import('../src/main');
});

describe('打法切換（模擬器）', () => {
  it('預設イディル改：上方顯示目前打法，頁尾是イディル改的來源', () => {
    expect($('#stratSeg [aria-pressed="true"]').textContent).toBe('イディル改');
    expect($('#foot .fstrat').textContent).toBe('目前打法：イディル改');
    expect($('#foot .srcgrid').textContent).toContain('攻略（イディル改）');
    expect($('#foot .srcgrid').textContent).not.toContain('子言');
    expect($('#foot .flegal').textContent).toContain('SQUARE ENIX');
    expect(document.querySelectorAll('#ov [data-strat]').length).toBe(0);
    expect(document.querySelectorAll('#stratSeg [data-v]').length).toBe(2);
    expect(document.getElementById('setStrat')).toBeNull();
  });

  it('上方切到子言：練習項目換成子言版、說明與頁尾跟著換', () => {
    (document.querySelector('#drillsTl .drill[data-k="run:one:p3"]') as HTMLButtonElement).click();
    ($('#stratSeg [data-v="zy"]') as HTMLButtonElement).click();
    expect($('#stratSeg [aria-pressed="true"]').textContent).toBe('子言+MMW');
    // 網址參數跟著換（和教學頁一致）
    expect(new URL(location.href).searchParams.get('strategy')).toBe('zy');
    expect(document.querySelector('#drillsTl .drill[aria-pressed="true"]')!.getAttribute('data-k')).toBe('zy:run:one:p3');
    expect([...document.querySelectorAll('#drillsP2 .drill')].every((b) => b.getAttribute('data-k')!.startsWith('zy:'))).toBe(true);
    expect($('#brief').textContent).toContain('子言+MMW');
    expect($('#brief').textContent).toContain('補師＋坦克');
    const src = $('#foot .srcgrid').textContent!;
    expect(src).toContain('華容道（P3）');
    expect(src).toContain('其他階段');
    expect(src).toContain('機制資料');
    expect(src).toContain('BV1KMPVeSEbr');
    expect(stored('strategy')).toBe('zy');
    expect(stored('drill')).toBe('zy:run:one:p3');
  });

  it('子言版的機制說明用子言的應對（火光：王腳下）', () => {
    ($('#drillsOne .drill[data-k="zy:flareholy"]') as HTMLButtonElement).click();
    expect($('#brief').textContent).toContain('沒被點的人到王腳下集合');
  });

  it('頁首切回イディル改', () => {
    ($('#stratSeg [data-v="idyll"]') as HTMLButtonElement).click();
    expect($('#stratSeg [aria-pressed="true"]').textContent).toBe('イディル改');
    expect(stored('drill')).toBe('flareholy');
    expect($('#brief').textContent).toContain('北邊');
    frames(5);
  });
});
