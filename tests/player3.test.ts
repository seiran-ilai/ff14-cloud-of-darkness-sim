// @vitest-environment jsdom
// 玩家角度改版第三輪（2026-12-27）：遊戲速度 0.5x、判定名稱不帶內部秒數、開場暗之刃綠圈畫在場內、
// 「你」的標籤讓小王名稱和綠圈文字避開、不用處理的招不放「練這招」、荊棘叢生東平臺的站位
import { describe, it, expect, beforeEach } from 'vitest';
import { makeSession, DT } from './helpers';
import { OPENER, HIT } from '../src/core/tuning';
import { OPENER_POCKET } from '../src/core/positions';
import { SPEEDS, nextSpeed, snapSpeed, loadConfig } from '../src/core/config';
import { tagText, mechName } from '../src/game/results';
import { noHandling, mechInfo } from '../src/drills/mechinfo';
import { caseFits } from '../src/drills/seathow';
import { view } from '../src/render/canvas';
import { meSpot, hitsMe } from '../src/render/entities';
import { sbLabelAt } from '../src/render/p2';

describe('遊戲速度：1x → 0.75x → 0.5x', () => {
  beforeEach(() => localStorage.clear());
  it('速度按鈕依序變慢，最慢 0.5x 之後回到 1x', () => {
    expect([...SPEEDS]).toEqual([1, 0.75, 0.5]);
    expect(nextSpeed(1)).toBe(0.75);
    expect(nextSpeed(0.75)).toBe(0.5);
    expect(nextSpeed(0.5)).toBe(1);
  });
  it('舊版存的 0.6／0.8 換成最接近的一段，不合理的值用 1x', () => {
    expect(snapSpeed(0.6)).toBe(0.5);
    expect(snapSpeed(0.8)).toBe(0.75);
    expect(snapSpeed(1)).toBe(1);
    expect(snapSpeed(0)).toBe(1);
    expect(snapSpeed('fast')).toBe(1);
    expect(snapSpeed(Number.NaN)).toBe(1);
    localStorage.setItem('codsim:speed', '0.6');
    expect(loadConfig().speed).toBe(0.5);
  });
});

describe('判定名稱給玩家看的寫法', () => {
  it('陰冷擁抱不帶內部秒數「56s」，寫成暗之擁抱幾秒；統計用的名稱不變', () => {
    expect(tagText('陰冷擁抱 56s')).toBe('陰冷擁抱（暗之擁抱 56 秒）');
    expect(tagText('暗之刃')).toBe('暗之刃');
    expect(mechName('陰冷擁抱 56s')).toBe('陰冷擁抱');
  });
  it('時間軸 1 跑完：結算清單、失誤卡用的名稱都沒有「數字＋s」', () => {
    const s = makeSession('tl1', 'A', 'D3');
    s.cfg.failMode = 'continue';
    const G = s.newGame(false, 3);
    s.start();
    for (let i = 0; i < 400 / DT && G.state !== 'end'; i++) s.step(DT);
    const tags = G.checks.map((c) => c.tag);
    expect(tags.some((t) => /\d+s$/.test(t))).toBe(true); // 內部標籤還是帶秒數（判定靠它分批）
    for (const t of tags) expect(tagText(t)).not.toMatch(/\d+s/);
    expect(G.toasts.every((x) => !/\d+s：/.test(x.text))).toBe(true);
  });
});

describe('開場暗之刃的綠圈', () => {
  it('單手：綠圈整個在圓形場地裡，也整個在安全區裡（站在綠圈任何地方都算對）', () => {
    let seen = 0;
    for (let seed = 1; seed <= 16 && seen < 3; seed++) {
      const s = makeSession('opener', 'A', 'D3');
      s.cfg.failMode = 'continue';
      const G = s.newGame(true, seed);
      s.start();
      let h: typeof G.hints[number] | undefined;
      for (let i = 0; i < 20 / DT && !h; i++) { s.step(DT); h = G.hints.find((x) => x.label === '沒舉刀那側'); }
      if (!h) continue;
      seen++;
      const side = Math.sign(h.x), pc = OPENER_POCKET(side);
      expect(Math.hypot(h.x, h.y) + h.r!).toBeLessThanOrEqual(OPENER.roundR);
      expect(Math.hypot(h.x - pc.x, h.y - pc.y) + h.r! + HIT).toBeLessThanOrEqual(OPENER.pocketR);
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('「你」優先：小王名稱、綠圈文字避開「你」', () => {
  beforeEach(() => { view.DPR = 1; view.SCALE = 4.4; }); // 手機舞台約 350 px 寬
  const at = (x: number, y: number): void => { Object.assign(meSpot, { x, y, labelY: y - 4.5, hw: 3, hh: 2.4 }); };
  it('「你」離小王很遠：小王名稱照舊在上方', () => {
    at(20, 20);
    expect(sbLabelAt({ x: -26, y: 0 })).toEqual({ x: -26, y: -3.4 });
  });
  it('「你」站在小王正下方：名稱改放到不會蓋到「你」的位置', () => {
    at(-26, 3.6);
    const q = sbLabelAt({ x: -26, y: 0 });
    expect(q).not.toEqual({ x: -26, y: -3.4 });
    expect(hitsMe(q.x, q.y, 14 / 4.4, 8 / 4.4)).toBe(false);
  });
  it('「你」站在小王身上：名稱放到旁邊，不疊在「你」的標籤上', () => {
    at(-26, 0);
    const q = sbLabelAt({ x: -26, y: 0 });
    expect(hitsMe(q.x, q.y, 14 / 4.4, 8 / 4.4)).toBe(false);
  });
});

describe('圖鑑：不用處理的招不放「練這招」', () => {
  it('雲散的應對是「不用特別處理」，其他王招式照舊', () => {
    expect(noHandling('雲散')).toBe(true);
    expect(noHandling('暗之刃')).toBe(false);
    expect(noHandling('潛地式波動砲')).toBe(false);
  });
});

describe('荊棘叢生：外場詠唱時的站位，西平臺、東平臺都有（東平臺是西平臺轉 180 度，南北相反）', () => {
  it('A 隊外場看到西平臺那一列、C 隊外場看到東平臺那一列', () => {
    const cases = mechInfo('荊棘叢生', 'idyll')!.cases!;
    const west = cases.find((c) => c.when === '外場詠唱時（西平臺）')!, east = cases.find((c) => c.when === '外場詠唱時（東平臺）')!;
    expect(east).toBeTruthy();
    expect(caseFits(west, 'A', 'H2')).toBe(true);
    expect(caseFits(east, 'A', 'H2')).toBe(false);
    expect(caseFits(east, 'C', 'H2')).toBe(true);
    expect(caseFits(west, 'C', 'H2')).toBe(false);
    expect(east.do).toContain('H2 外側偏南、D4 外側偏北、D2 內側偏南、D3 內側偏北');
  });
});
