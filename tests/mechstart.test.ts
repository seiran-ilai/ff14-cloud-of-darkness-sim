// 圖鑑「練這招」（game/mechstart.ts）：王招式、小王招式 → 練習項目＋起點＋種子；找不到就不顯示按鈕。
import { describe, it, expect } from 'vitest';
import { defaultConfig } from '../src/core/config';
import { GLOSSARY, type Gloss } from '../src/core/glossary';
import type { Strategy } from '../src/core/strategy';
import { MECH_DRILL } from '../src/drills/mechdrill';
import { mechStart } from '../src/game/mechstart';
import { makeSession } from './helpers';

const cfgOf = (s: Strategy) => ({ ...defaultConfig(), strategy: s });
const startOf = (g: Gloss, s: Strategy) => mechStart(cfgOf(s), g.mech ?? g.name, [g.name, ...(g.alias ?? [])]);
const byName = (n: string): Gloss => GLOSSARY.find((g) => g.name === n)!;
const MOVES = GLOSSARY.filter((g) => g.cat === 'boss' || g.cat === 'add');

describe('圖鑑「練這招」的練習項目與起點', () => {
  for (const s of ['idyll', 'zy'] as Strategy[]) {
    it(`${s}：有對應練習項目的招式都找得到起點；開局後真的從那招開始`, () => {
      const miss: string[] = [];
      for (const g of MOVES) {
        if (!MECH_DRILL[g.mech ?? g.name]) continue;
        const p = startOf(g, s);
        if (!p) { miss.push(g.name); continue; }
        expect(p.key.startsWith('zy:')).toBe(s === 'zy');
        if (!p.at) continue;
        // 用同一個種子開局：起點對到時間軸上的這一招（準備卡寫「從 0:07 黑暗神聖開始」）
        const ses = makeSession(p.key, 'A', 'D3');
        ses.cfg.strategy = s;
        ses.newGame(false, p.seed, p.at);
        expect(ses.from?.name, g.name).toBe(p.from!.name);
        expect([g.name, g.mech, ...(g.alias ?? [])].some((n) => n && p.from!.name.startsWith(n.replace(/（.*$/, ''))), g.name).toBe(true);
      }
      expect(miss).toEqual([]);
    });
  }

  it('第一招就是這招的從頭開始；後面的招式起點設在那一招', () => {
    expect(startOf(byName('火光'), 'idyll')).toMatchObject({ key: 'flareholy', at: 0, from: null });
    expect(startOf(byName('黑暗神聖'), 'idyll')).toMatchObject({ key: 'flareholy', at: 7, from: { name: '黑暗神聖' } });
    expect(startOf(byName('暗之大氾濫'), 'idyll')).toMatchObject({ key: 'opener', from: { name: '暗之大氾濫' } });
    expect(startOf(byName('深暗領域'), 'zy')).toMatchObject({ key: 'zy:p2open', from: { name: '深暗領域' } });
  });

  it('樣式二選一的招式：換種子找到有這招的一局', () => {
    const a = startOf(byName('附魔超勁風'), 'idyll')!, b = startOf(byName('附魔極死'), 'idyll')!;
    expect(a.key).toBe('blade');
    expect(a.from!.name).toBe('附魔超勁風');
    expect(b.from!.name).toBe('附魔極死');
    expect(startOf(byName('凝聚式波動砲'), 'idyll')).toMatchObject({ key: 'p3charge', at: 0 });
  });

  it('找不到對應練習項目或起點：回傳 null（圖鑑不顯示按鈕）', () => {
    expect(startOf(byName('阿托莫斯'), 'idyll')).toBeNull();
    expect(mechStart(cfgOf('idyll'), '不存在的招式')).toBeNull();
  });
});
