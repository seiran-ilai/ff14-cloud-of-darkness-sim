// @vitest-environment jsdom
// 玩家角度改版第三輪（2026-12-27）手機版：點舞台暫停／繼續（示範中也可以）、示範標籤旁的速度按鈕、點舞台不留下點地移動的標記
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { GameState } from '../src/game/state';
import type { Session } from '../src/game/session';

let rafCb: FrameRequestCallback | null = null;
let now = 0;
const frames = (n: number): void => { for (let i = 0; i < n; i++) { now += 1000 / 60; const cb = rafCb; rafCb = null; cb?.(now); } };
const $ = (s: string): HTMLElement | null => document.querySelector<HTMLElement>(s);
const sim = (): { G: GameState; session: Session } => (window as unknown as { __sim: { G: GameState; session: Session } }).__sim;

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
  window.matchMedia = ((q: string) => ({ matches: true, media: q, addEventListener: () => {}, removeEventListener: () => {} })) as never;
  performance.now = () => now;
  await import('../src/main');
  for (let i = 0; i < 100 && !(window as unknown as { __sim?: unknown }).__sim; i++) await new Promise((r) => setTimeout(r, 20));
});

describe('手機：點舞台暫停、速度按鈕', () => {
  it('看示範：舞台正下方是「示範中・停止示範」和速度按鈕，再加一行「點舞台可以暫停」', () => {
    expect(document.body.classList.contains('mobile')).toBe(true);
    // 倒數中點舞台不會暫停
    $('#ov [data-demo]')!.click();
    expect(sim().G.state).toBe('count');
    $('#cv')!.click();
    expect(sim().G.paused).toBe(false);
    frames(60 * 4);
    const G = sim().G;
    expect(G.auto).toBe(true);
    expect(G.state).toBe('run');
    const bar = $('#demoBar')!;
    expect(bar.hidden).toBe(false);
    expect(bar.previousElementSibling).toBe($('#stage'));
    expect($('#demoTag')!.textContent).toBe('示範中・停止示範');
    expect($('#speedBtn')!.textContent).toBe('速度 1x');
    expect($('#tapNote')!.textContent).toContain('點舞台可以暫停');
  });

  it('點舞台：暫停，舞台蓋上明顯的暫停標示與「點一下繼續」，時間停住；再點一下繼續', () => {
    const G = sim().G;
    $('#cv')!.click();
    expect(G.paused).toBe(true);
    const ov = $('#ov')!;
    expect(ov.hidden).toBe(false);
    expect(ov.classList.contains('mpause')).toBe(true);
    expect(ov.querySelector('.opause b')!.textContent).toBe('暫停');
    expect(ov.querySelector('.opause')!.textContent).toContain('點一下繼續');
    const t = G.t;
    frames(60);
    expect(G.t).toBe(t);
    // 點蓋住的那一層任何地方都算
    ov.click();
    expect(G.paused).toBe(false);
    expect(ov.hidden).toBe(true);
    frames(30);
    expect(G.t).toBeGreaterThan(t);
    // 點標示本身也可以暫停後繼續
    $('#cv')!.click();
    expect(G.paused).toBe(true);
    (ov.querySelector('.opause span:last-child') as HTMLElement).click();
    expect(G.paused).toBe(false);
  });

  it('點舞台不留下點地移動的目的地（手機只能看示範）', () => {
    $('#cv')!.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: 40, clientY: 40, bubbles: true }));
    expect(sim().session.input.moveTo).toBeNull();
  });

  it('速度按鈕：1x → 0.75x → 0.5x → 1x，時間照速度變慢，設定也記住', () => {
    const G = sim().G, sp = $('#speedBtn')!;
    const run = (): number => { const t = G.t; frames(60); return G.t - t; };
    expect(run()).toBeCloseTo(1, 1);
    sp.click();
    expect(sp.textContent).toBe('速度 0.75x');
    expect(sim().session.cfg.speed).toBe(0.75);
    expect(localStorage.getItem('codsim:speed')).toBe('0.75');
    expect(run()).toBeCloseTo(0.75, 1);
    sp.click();
    expect(sp.textContent).toBe('速度 0.5x');
    expect(run()).toBeCloseTo(0.5, 1);
    expect(sp.getAttribute('aria-label')).toContain('遊戲速度 0.5x');
    sp.click();
    expect(sp.textContent).toBe('速度 1x');
    expect(G.paused).toBe(false);
  });

  it('設定的遊戲速度也是 0.5x／0.75x／1x', () => {
    $('#openSet')!.click();
    expect([...document.querySelectorAll('#setSpeed button')].map((b) => b.textContent)).toEqual(['0.5x', '0.75x', '1x']);
    $('#closeSet')!.click();
  });
});
