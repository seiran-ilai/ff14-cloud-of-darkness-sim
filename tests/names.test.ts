// 招式名稱：台服官方譯名與俗稱標註
import { describe, it, expect } from 'vitest';
import { annotate, toOfficial, TERMS } from '../src/core/names';
import { MECH_INFO, mechInfoHtml } from '../src/drills/mechinfo';
import { CATALOG } from '../src/drills/catalog';
import { getDrill } from '../src/drills';

describe('招式名稱', () => {
  it('舊名稱換成官方譯名', () => {
    expect(toOfficial('核爆＋飆風')).toBe('火光＋超勁風');
    expect(toOfficial('超賦風／超賦死')).toBe('附魔超勁風／附魔極死');
    expect(toOfficial('跳躍波動炮（正擊・側擊）')).toBe('正側跳躍波動砲');
    expect(toOfficial('凝縮式波動炮、分散式波動炮')).toBe('凝聚式波動砲、分散式波動砲');
    expect(toOfficial('暗之大泛濫 → 暗之泛濫')).toBe('暗之大氾濫 → 暗之氾濫');
    expect(toOfficial('波動詛咒')).toBe('波動的詛咒');
  });

  it('說明文字：每段第一次出現加俗稱，同段不重複、不拆開較長的名稱', () => {
    // 整張說明卡只標第一次
    expect(annotate('<p>火光點名後，火光落下</p><p>火光</p>')).toBe('<p>火光（俗稱核爆）點名後，火光落下</p><p>火光</p>');
    // 要和別段一起算時傳同一個集合
    const seen = new Set<string>();
    expect(annotate('火光', seen) + annotate('火光', seen)).toBe('火光（俗稱核爆）火光');
    expect(annotate('附魔超勁風之後是超勁風')).toBe('附魔超勁風（俗稱超賦風）之後是超勁風（俗稱飆風）');
    expect(annotate('火光（俗稱核爆）')).toBe('火光（俗稱核爆）');
    expect(annotate('<a href="x" title="火光">連結</a>')).toBe('<a href="x" title="火光">連結</a>');
  });

  it('機制說明與練習項目只用官方名，說明卡標註俗稱', () => {
    const old = /核爆|飆風|超賦風|超賦死|波動炮|泛濫|波動詛咒/;
    Object.keys(MECH_INFO).forEach((k) => expect(k).not.toMatch(old));
    Object.values(MECH_INFO).forEach((m) => [m.effect, m.tell, m.how].forEach((s) => expect(s).not.toMatch(old)));
    CATALOG.forEach((m) => expect(m.name).not.toMatch(old));
    ['run:cont:p1', 'zy:run:cont:p1', 'flareholy', 'aero'].forEach((k) => expect(getDrill(k).name + getDrill(k).brief + JSON.stringify(getDrill(k).card)).not.toMatch(old));
    expect(mechInfoHtml('火光')).toContain('<summary>火光<span class="tcom">（俗稱核爆）</span></summary>');
    expect(MECH_INFO['火光']).toBeDefined();
    expect(MECH_INFO['超勁風']).toBeDefined();
    // 對照表：官方名不重複
    expect(new Set(TERMS.map((t) => t.official)).size).toBe(TERMS.length);
  });
});
