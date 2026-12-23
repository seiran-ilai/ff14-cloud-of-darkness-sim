// @vitest-environment jsdom
// 教學頁：以換位後的身分示範的段落，上方「你」的標示要和動畫裡實際操作的角色（isPlayer）一致，說明卡也要說明原因
import { describe, it, expect, beforeAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { Session } from '../src/game/session';
import type { GameState } from '../src/game/state';

let rafCb: FrameRequestCallback | null = null;
let now = 0;
const frames = (n: number): void => { for (let i = 0; i < n; i++) { now += 1000 / 60; const cb = rafCb; rafCb = null; cb?.(now); } };
function stubCtx(): unknown {
  const fn: unknown = new Proxy(function () { /* noop */ }, { get: (_t, k) => (k === Symbol.toPrimitive ? () => 0 : fn), apply: () => fn, set: () => true });
  return fn;
}

// 記下教學頁每次開的局（動畫用的那一局）
let lastG: GameState | null = null;
const orig = Session.prototype.newGame;
Session.prototype.newGame = function (this: Session, ...a: Parameters<Session['newGame']>): GameState {
  lastG = orig.apply(this, a);
  return lastG;
};

beforeAll(async () => {
  localStorage.setItem('codsim:al', JSON.stringify('B'));
  localStorage.setItem('codsim:role', JSON.stringify('D4'));
  localStorage.setItem('codsim:strategy', JSON.stringify('zy'));
  history.replaceState(null, '', '/guide.html?strategy=zy');
  const html = readFileSync(resolve(__dirname, '../guide.html'), 'utf8');
  document.body.innerHTML = html.slice(html.indexOf('<body>') + 6, html.indexOf('<script type="module"'));
  HTMLCanvasElement.prototype.getContext = (() => stubCtx()) as never;
  window.requestAnimationFrame = (cb) => { rafCb = cb; return 1; };
  performance.now = () => now;
  Element.prototype.scrollIntoView = () => {};
  await import('../src/guide');
});

const play = (k: string): GameState => {
  (document.querySelector(`#gnav [data-k="${k}"]`) as HTMLElement).click();
  frames(5);
  return lastG!;
};
const you = (G: GameState): string => `${G.player.al} 隊 ${G.player.role}`;

describe('教學頁：換位後的身分示範（子言 B 隊 D4）', () => {
  it('波動的詛咒：動畫操作 A 隊 D1，上方標示照實際的「你」寫並註明原本的座位', () => {
    const G = play('p3curse');
    expect(G.ents.filter((e) => e.isPlayer)).toEqual([G.player]);
    expect(you(G)).toBe('A 隊 D1');
    expect(document.getElementById('gnote')!.textContent).toBe(`這段以換位後的身分示範：黃色「你」＝ ${you(G)}（原本是 B 隊 D4）`);
    const sec = document.getElementById('k-p3curse')!;
    expect(sec.querySelector('.bpractice')!.textContent).toContain('你這次以換位後的身分練習：外場・西平臺（原本是內場・東南角）');
    expect(sec.querySelector('.bseat')!.textContent).toBe('你這次操作 A 隊 D1 的位置 → 外場・西平臺（換位後）');
  });

  it('沒有換身分的段落：標示回到原座位，且和動畫裡的「你」一致', () => {
    const G = play('p3tower');
    expect(G.practice).toBeUndefined();
    expect(you(G)).toBe('B 隊 D4');
    expect(document.getElementById('gnote')!.textContent).toBe(`動態圖中黃色「你」＝ ${you(G)}`);
    expect(document.querySelector('#k-p3tower .bpractice')).toBeNull();
  });

  it('磔殺不換身分（只在換位前一次）', () => {
    const G = play('p3impale');
    expect(you(G)).toBe('B 隊 D4');
    expect(document.querySelector('#k-p3impale .bpractice')).toBeNull();
  });
});
