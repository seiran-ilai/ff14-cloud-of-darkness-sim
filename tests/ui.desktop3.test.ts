// @vitest-environment jsdom
// 玩家角度改版第三輪（2026-12-27）電腦版：點舞台還是點地移動（不會暫停）、示範標籤旁的速度按鈕、
// 操作說明寫明鏡頭北固定在上、準備卡有「從這裡繼續」時寫明 Enter 是從頭開始、圖鑑「雲散」不放練這招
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
  localStorage.setItem('codsim:seatOk', 'true');
  const html = readFileSync(resolve(__dirname, '../index.html'), 'utf8');
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script type="module"'));
  HTMLCanvasElement.prototype.getContext = (() => stubCtx()) as never;
  window.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
  performance.now = () => now;
  await import('../src/main');
  for (let i = 0; i < 100 && !(window as unknown as { __sim?: unknown }).__sim; i++) await new Promise((r) => setTimeout(r, 20));
});

describe('電腦版：點舞台與速度按鈕', () => {
  it('示範中：舞台左上角是「示範中・改成自己練（R）」和速度按鈕，沒有「點舞台可以暫停」', () => {
    expect(document.body.classList.contains('mobile')).toBe(false);
    $('#ov [data-demo]')!.click();
    frames(60 * 4);
    const bar = $('#demoBar')!;
    expect(bar.hidden).toBe(false);
    expect(bar.parentElement).toBe($('#stage'));
    expect($('#demoTag')!.textContent).toBe('示範中・改成自己練（R）');
    expect($('#speedBtn')!.textContent).toBe('速度 1x');
    expect($('#tapNote')).toBeNull();
  });

  it('點舞台不會暫停；自己練時點地面照樣設定移動目的地', () => {
    const G = sim().G;
    $('#cv')!.click();
    expect(G.paused).toBe(false);
    // 改成自己練（同一局）
    $('#demoTag')!.click();
    frames(60 * 4);
    expect(sim().G.auto).toBe(false);
    expect(sim().G.state).toBe('run');
    $('#cv')!.dispatchEvent(new MouseEvent('mousedown', { button: 0, clientX: 40, clientY: 40, bubbles: true }));
    expect(sim().session.input.moveTo).not.toBeNull();
    $('#cv')!.click();
    expect(sim().G.paused).toBe(false);
    // 自己練的時候不顯示示範標籤和速度按鈕
    frames(1);
    expect($('#demoBar')!.hidden).toBe(true);
  });

  it('操作說明：寫明鏡頭北固定在上，和「你」的標記', () => {
    const help = $('#help')!.textContent!;
    expect(help).toContain('北固定在上、不會旋轉');
    expect(help).toContain('金底的「你」標籤');
  });

  it('圖鑑：雲散（不用特別處理）沒有「練這招」，暗之刃照舊有', () => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '/', code: 'Slash', bubbles: true }));
    const inp = $('#glossQ') as HTMLInputElement;
    const item = (n: string): HTMLElement => [...document.querySelectorAll<HTMLElement>('#glossList .glitem')].find((x) => x.querySelector('.gnames b')!.textContent === n)!;
    inp.value = '雲散';
    inp.dispatchEvent(new Event('input'));
    expect(item('雲散')).toBeTruthy();
    expect(item('雲散').querySelector('[data-practice]')).toBeNull();
    inp.value = '暗之刃';
    inp.dispatchEvent(new Event('input'));
    expect(item('暗之刃').querySelector('[data-practice]')).not.toBeNull();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true }));
  });
});

describe('電腦版：準備卡有「從這裡繼續」', () => {
  it('Enter 的說明寫明是從頭開始，要接著練請按「從這裡繼續」', () => {
    const { session } = sim();
    localStorage.setItem('codsim:startAt', JSON.stringify({ [session.cfg.drill]: { t: 18, seed: 5, name: '暗之刃', phase: 'P1' } }));
    session.startAt = 0;
    session.newGame();
    const card = $('#ov .oready')!;
    expect(card.querySelector('#oLast')).not.toBeNull();
    expect(card.textContent).toContain('從頭開始；要接著練請按「從這裡繼續」');
  });
});
