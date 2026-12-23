// @vitest-environment jsdom
// 「只練最常錯的」（弱點練習，key 是 weak:…）：不是階段也不是隨機，但也不能顯示成「單一機制」
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

function stubCtx(): unknown {
  const fn: unknown = new Proxy(function () { /* noop */ }, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : fn), apply: () => fn, set: () => true });
  return fn;
}

beforeAll(async () => {
  localStorage.setItem('codsim:drill', JSON.stringify('weak:embrace,volley'));
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script type="module"'));
  HTMLCanvasElement.prototype.getContext = (() => stubCtx()) as never;
  window.requestAnimationFrame = () => 1;
  await import('../src/main');
});

describe('只練最常錯的', () => {
  it('練習方式四顆都不選，下面一列寫弱點練習與機制', () => {
    expect(document.querySelectorAll('#drillsMode [aria-checked="true"]').length).toBe(0);
    const tl = document.getElementById('drillsTl')!;
    expect(tl.hidden).toBe(false);
    expect(tl.textContent).toContain('弱點練習');
    expect(tl.textContent).toContain('陰冷擁抱・齊射式波動砲');
    expect(document.getElementById('drillsOne')!.hidden).toBe(true);
  });

  it('手機按鈕與說明卡不寫「單一機制」', () => {
    expect(document.getElementById('mDrillBtn')!.textContent).toBe('練習：弱點練習・陰冷擁抱・齊射式波動砲');
    const h2 = document.querySelector('#brief h2')!.textContent!;
    expect(h2).toContain('只練最常錯的');
    expect(h2).not.toContain('單一機制');
    expect(document.querySelector('#brief h3')!.textContent).toBe('弱點練習');
  });

  it('從弱點練習切到單一機制：換成一個真的單一機制', () => {
    (document.querySelector('#drillsMode [data-mode="mech"]') as HTMLButtonElement).click();
    expect(document.querySelector('#drillsMode [data-mode="mech"]')!.getAttribute('aria-checked')).toBe('true');
    expect(document.querySelectorAll('#drillsOne .drill[aria-pressed="true"], #drillsP2 .drill[aria-pressed="true"]').length).toBe(1);
  });
});
