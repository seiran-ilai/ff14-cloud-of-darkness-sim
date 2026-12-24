// 時間軸的減傷標記（drills/mitigation.ts）：分三種、只標在招式列、圖例看得懂
// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { mitOf, mitHtml, mitLegend } from '../src/drills/mitigation';
import { makeSession } from './helpers';

describe('時間軸減傷標記', () => {
  it('只能靠盾：波動的詛咒、混沌迫近、荊棘叢生', () => {
    for (const l of ['波動的詛咒（外場上詛咒）', '混沌迫近（換位）', '荊棘叢生（小王）']) expect(mitOf(l).kinds).toEqual(['shield']);
  });
  it('全場 AOE：王減傷＋受傷減傷；躲得掉的招、階段標題、強制團滅、要打斷的小王暗之氾濫不標', () => {
    for (const l of ['暗之大氾濫（進入 P3 華容道）', '深暗領域', '火光', '黑暗神聖', '連射式波動砲', '暗之氾濫（階段結束）', '磔殺（小王，坦克死刑）'])
      expect(mitOf(l).kinds, l).toEqual(['boss', 'party']);
    for (const l of ['【P1 開場】', '暗之刃', '齊射式波動砲', '陰冷擁抱（上減益）', '恐懼之雲（環形）', '超石化', '暗之大氾濫（強制團滅）', '暗之氾濫（小王，打斷）', '附魔極死（儲存極死）'])
      expect(mitOf(l).kinds, l).toEqual([]);
  });
  it('標記有滑過說明；圖例三種都有，手機不寫「滑過」', () => {
    expect(mitHtml('混沌迫近（換位）')).toContain('title="只能靠盾');
    const d = document.createElement('div');
    d.innerHTML = mitLegend(false);
    expect([...d.querySelectorAll('.mit')].map((e) => e.textContent)).toEqual(['王減', '受減', '盾']);
    expect(d.textContent).toContain('滑過');
    expect(mitLegend(true)).not.toContain('滑過');
  });
  it('完整時間軸（兩套打法）每一列都比得到，至少有一列三種標記各出現', () => {
    for (const k of ['run:cont:p1', 'zy:run:cont:p1']) {
      const G = makeSession(k, 'A', 'MT').newGame(true, 3);
      const kinds = new Set(G.seq.flatMap((s) => mitOf(s.label).kinds));
      expect([...kinds].sort(), k).toEqual(['boss', 'party', 'shield']);
    }
  });
});

describe('減傷標記不拆行', () => {
  it('同一列的幾個標記包在 .mits 裡；沒有標記就不輸出', () => {
    expect(mitHtml('深暗領域')).toMatch(/^<span class="mits">.*<\/span>$/);
    expect(mitHtml('深暗領域').match(/class="mit /g)?.length).toBe(2);
    expect(mitHtml('【P1 開場】')).toBe('');
  });
});
