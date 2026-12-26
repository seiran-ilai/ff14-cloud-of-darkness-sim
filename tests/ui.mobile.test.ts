// @vitest-environment jsdom
// 手機版：版面窄（matchMedia 符合）時只能看示範，並顯示機制提示卡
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
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script type="module"'));
  HTMLCanvasElement.prototype.getContext = (() => stubCtx()) as never;
  window.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
  window.matchMedia = ((q: string) => ({ matches: true, media: q, addEventListener: () => {}, removeEventListener: () => {} })) as never;
  performance.now = () => now;
  await import('../src/main');
});

describe('手機版', () => {
  it('開局只有教學示範，沒有錯誤即停／不停', () => {
    expect(document.body.classList.contains('mobile')).toBe(true);
    expect(document.querySelectorAll('#ov [data-mode]').length).toBe(0);
    expect(document.querySelector('#ov [data-demo]')).not.toBeNull();
    frames(1);
    expect(document.getElementById('tipCard')!.textContent).toContain('機制提示');
  });

  it('選單一機制 → 看示範：機制說明、機制提示，結束後可再看', () => {
    (document.querySelector('[data-k="petrify"]') as HTMLButtonElement).click();
    expect(document.getElementById('brief')!.textContent).toContain('超石化');
    (document.querySelector('#ov [data-demo]') as HTMLButtonElement).click();
    frames(60 * 5);
    expect(document.getElementById('tipCard')!.textContent).toContain('超石化');
    frames(60 * 10);
    expect(document.querySelector('#ov .ocard h2')!.textContent).toContain('示範結束');
    expect(document.getElementById('oRe')!.textContent).toBe('換一局再看');
    (document.getElementById('oRe') as HTMLButtonElement).click();
    expect(document.querySelector('#ov [data-mode]')).toBeNull();
  });

  it('頁首工具按鈕縮短字時，完整名稱留在 aria-label／title', () => {
    const guide = document.querySelector('.guidebtn')!, set = document.getElementById('openSet')!;
    expect(guide.getAttribute('aria-label')).toContain('機制教學');
    expect(guide.getAttribute('title')).toContain('機制教學');
    expect(set.getAttribute('aria-label')).toBe('設定與按鍵');
    expect(set.getAttribute('title')).toBe('設定與按鍵');
    expect(document.querySelectorAll('.ctrlR .mhide').length).toBe(2);
    expect(document.getElementById('ver')!.textContent).toContain('正式版');
  });

  it('電腦版重整後手機版照舊：打法收在座位面板、副標在標題下、頁尾在最下面、教學與圖鑑在頁首', () => {
    expect(document.querySelector('#ctrlL #stratGrp')).not.toBeNull();
    expect(document.querySelector('.brand .tagline')).not.toBeNull();
    expect(document.querySelector('#about #foot')).toBeNull();
    expect(document.querySelector('.sim > #foot')).not.toBeNull();
    expect(document.querySelector('.ctrlR #guideLink')).not.toBeNull();
    expect(document.querySelector('.ctrlR #openGloss')).not.toBeNull();
    // 頁首的下拉選單（電腦版）不會打開
    expect(document.getElementById('ctrlL')!.classList.contains('popopen')).toBe(false);
  });
});
