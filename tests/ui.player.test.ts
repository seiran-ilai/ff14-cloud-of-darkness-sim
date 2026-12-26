// @vitest-environment jsdom
// 玩家角度改版（2026-12-27）的畫面：第一次來先建議看示範、結算清單的「正確：」與收合、說明卡的「你這個座位」、失誤即停的正確處理
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GameState } from '../src/game/state';
import type { Session } from '../src/game/session';

let rafCb: FrameRequestCallback | null = null;
let now = 0;
const frames = (n: number): void => { for (let i = 0; i < n; i++) { now += 1000 / 60; const cb = rafCb; rafCb = null; cb?.(now); } };
const $ = (s: string): HTMLElement | null => document.querySelector<HTMLElement>(s);
const click = (s: string): void => { const el = $(s); if (!el) throw new Error(`找不到 ${s}`); el.click(); };
const sim = (): { G: GameState; session: Session } => (window as unknown as { __sim: { G: GameState; session: Session } }).__sim;
/** 用固定步長跑到這局結束（或 maxT 秒） */
const runOut = (maxT = 400): void => { const s = sim().session; for (let i = 0; i < maxT * 120 && s.G!.state !== 'end'; i++) s.step(1 / 120); };

function stubCtx(): unknown {
  const fn: unknown = new Proxy(function () { /* noop */ }, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : fn), apply: () => fn, set: () => true });
  return fn;
}

beforeAll(async () => {
  localStorage.clear();
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script type="module"'));
  HTMLCanvasElement.prototype.getContext = (() => stubCtx()) as never;
  window.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
  performance.now = () => now;
  await import('../src/main');
  for (let i = 0; i < 100 && !(window as unknown as { __sim?: unknown }).__sim; i++) await new Promise((r) => setTimeout(r, 20));
});

describe('第一次來：建議先看示範', () => {
  it('還沒看過示範：準備卡寫建議、金色主按鈕和焦點在「看示範」', () => {
    click('[data-k="petrify"]');
    expect($('#ov .osuggest')!.textContent).toContain('第一次來？建議先看一次示範');
    expect($('#ov .starts')!.classList.contains('demofirst')).toBe(true);
    expect(document.activeElement).toBe($('#ov [data-demo]'));
    expect($('#ov')!.textContent).toContain('Enter＝看示範');
  });
  it('看過示範之後：回到原本的預設（失誤即停）', () => {
    click('#ov [data-demo]');
    frames(5);
    expect(localStorage.getItem('codsim:demoSeen')).toBe('true');
    frames(60 * 12);
    expect($('#ov .ocard h2')!.textContent).toBe('示範結束');
    click('[data-k="blade"]');
    expect(sim().G.state).toBe('ready');
    expect($('#ov .osuggest')).toBeNull();
    expect($('#ov .starts')!.classList.contains('demofirst')).toBe(false);
    expect(document.activeElement).toBe($('#ov [data-mode="stop"]'));
  });
});

describe('結算清單：做對的寫「正確：」，有失誤時收起來', () => {
  it('失誤不停站著不動打完 P2 時間軸 1：清單先列失誤，做對的收進「另有 N 項正確」', () => {
    click('#drillsMode [data-mode="one"]');
    click('[data-k="tl1"]');
    click('#ov [data-mode="continue"]');
    runOut();
    frames(1);
    const G = sim().G, nOk = G.checks.filter((c) => c.ok).length, nNg = G.checks.filter((c) => !c.ok && !c.warn).length;
    expect(nOk).toBeGreaterThan(0);
    expect(nNg).toBeGreaterThan(0);
    const box = $('#ov details.ochecks')!;
    expect(box.querySelector('summary')!.textContent).toContain(`失誤 ${nNg} 項`);
    expect(box.querySelector('summary')!.textContent).toContain(`正確 ${nOk} 項`);
    // 第一層只有失誤／提醒
    expect(box.querySelectorAll(':scope > ul.checks > li.ok').length).toBe(0);
    const more = box.querySelector<HTMLDetailsElement>('details.okchecks')!;
    expect(more.open).toBe(false);
    expect(more.querySelector('summary')!.textContent).toBe(`另有 ${nOk} 項正確`);
    more.querySelectorAll('li').forEach((li) => {
      expect(li.classList.contains('ok')).toBe(true);
      expect(li.textContent).toContain('正確：');
    });
    // 每一項都還能回放
    expect(box.querySelectorAll('[data-ck]').length).toBe(G.checks.length);
  });
});

describe('說明卡：你這個座位', () => {
  it('P2 階段練習：左側說明卡列出這個座位的火光、黑暗神聖、陰冷擁抱', () => {
    click('[data-k="run:one:p2"]');
    const box = $('#bText .bminebox')!;
    expect(box).not.toBeNull();
    const cfg = sim().session.cfg;
    expect($('#bText .bseat')!.textContent).toContain(`你是 ${cfg.al} 隊 ${cfg.role} → 魔法陣站位`);
    expect(box.textContent).toContain('火光');
    expect(box.textContent).toContain(`進 ${cfg.al} 隊`);
    expect(box.querySelectorAll('li').length).toBe(6);
  });
});

describe('失誤即停：正確位置不被卡片蓋住', () => {
  it('有正確處理時：卡片移到舞台另一半，預兆與應對收起來；再練一次後恢復', () => {
    click('[data-k="aero"]');
    click('#ov [data-mode="stop"]');
    const s = sim().session;
    for (let i = 0; i < 40 * 120 && s.G!.state !== 'end'; i++) { s.step(1 / 120); if (s.G!.state === 'run') { s.G!.player.x = 0; s.G!.player.y = 2; } }
    frames(1);
    expect(s.G!.stopCheck?.fix).toBeTruthy();
    const ov = $('#ov')!;
    expect(ov.classList.contains('fixtop') || ov.classList.contains('fixbot')).toBe(true);
    expect(ov.querySelector('.ofix')!.textContent).toContain('舞台和回放裡用綠圈標出');
    const how = ov.querySelector<HTMLDetailsElement>('details.howbox')!;
    expect(how.open).toBe(false);
    expect(how.querySelector('.howto')!.textContent!.length).toBeGreaterThan(0);
    click('#oRe');
    expect(ov.classList.contains('fixtop') || ov.classList.contains('fixbot')).toBe(false);
  });
});

