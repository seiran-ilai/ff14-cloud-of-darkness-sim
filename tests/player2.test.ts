// @vitest-environment jsdom
// 玩家角度改版第二輪（2026-12-27）：進步感（最佳連續、最近 10 局、熟練度）、應對依座位篩選、兩套打法差異清單、分享這局的連結
import { describe, it, expect, beforeEach } from 'vitest';
import { ALS, ROLES } from '../src/core/constants';
import { getDrillStat, recordDrill, mastery, RECENT_N } from '../src/game/stats';
import { praiseText } from '../src/ui/overlay';
import { MECH_INFO, mechInfo, hasZyOverride, mechDlSeat } from '../src/drills/mechinfo';
import { ZY_HOW } from '../src/drills/zyinfo';
import { seatHow, caseFits, type HowSeat } from '../src/drills/seathow';
import { STRAT_DIFF, DIFF_P3_LINE, DIFF_FIELD_LINE, diffNames } from '../src/drills/stratdiff';
import { getDrill } from '../src/drills';
import { parseShare, shareQuery, shareUrl, stripShare, isDrillKey } from '../src/game/share';
import { makeSession } from './helpers';

describe('進步感：最佳連續成功、最近 10 局、熟練度', () => {
  beforeEach(() => localStorage.clear());

  it('舊資料（只有 ok／all／streak）照樣讀得到：最佳＝目前連續、最近紀錄是空的，熟練度看全部紀錄', () => {
    localStorage.setItem('codsim:stats', JSON.stringify({ a: { ok: 3, all: 5, streak: 2 }, b: { ok: 9, all: 10, streak: 4 }, c: { ok: 9, all: 10, streak: 0 } }));
    expect(getDrillStat('a')).toEqual({ ok: 3, all: 5, streak: 2, best: 2, recent: [] });
    expect(mastery(getDrillStat('a'))).toBe('learning');
    expect(mastery(getDrillStat('b'))).toBe('mastered');
    // 成功率夠，但不知道以前最佳連續（目前 0）：還不算熟練
    expect(mastery(getDrillStat('c'))).toBe('learning');
    expect(mastery(getDrillStat('none'))).toBe('none');
  });

  it('記錄：最佳連續只增不減、最近只留 10 局、第 2 次連續成功起才算破紀錄', () => {
    const r1 = recordDrill('x', true), r2 = recordDrill('x', true), r3 = recordDrill('x', true);
    expect([r1.newBest, r2.newBest, r3.newBest]).toEqual([false, true, true]);
    const r4 = recordDrill('x', false);
    expect(r4.newBest).toBe(false);
    expect(r4.stat).toMatchObject({ streak: 0, best: 3, ok: 3, all: 4, recent: [1, 1, 1, 0] });
    // 沒超過最佳不算破紀錄
    expect(recordDrill('x', true).newBest).toBe(false);
    expect(recordDrill('x', true).newBest).toBe(false);
    expect(recordDrill('x', true).newBest).toBe(false);
    expect(recordDrill('x', true).newBest).toBe(true); // 連續 4 次
    for (let i = 0; i < 12; i++) recordDrill('x', i % 2 === 0);
    expect(getDrillStat('x').recent.length).toBe(RECENT_N);
    // 舊資料寫回去時是新格式
    expect(Object.keys(JSON.parse(localStorage.getItem('codsim:stats')!).x).sort()).toEqual(['all', 'best', 'ok', 'recent', 'streak']);
  });

  it('熟練：最近 5 局以上成功率 80% 而且最佳連續 3 次；剛升上去時 nowMastered', () => {
    const rs = [true, true, true, false, true].map((ok) => recordDrill('y', ok));
    expect(rs.map((r) => r.nowMastered)).toEqual([false, false, false, false, true]);
    expect(mastery(getDrillStat('y'))).toBe('mastered');
    // 已經熟練，再成功不重複提示
    expect(recordDrill('y', true).nowMastered).toBe(false);
    // 連錯會掉回練習中（最近 10 局成功率低於 80%）
    recordDrill('y', false); recordDrill('y', false);
    expect(mastery(getDrillStat('y'))).toBe('learning');
  });

  it('結算卡的一句肯定', () => {
    recordDrill('z', true);
    const r = recordDrill('z', true);
    expect(praiseText(r)).toBe('連續成功 2 次，刷新你的最佳紀錄（之前最多 1 次）。');
    expect(praiseText(recordDrill('z', false))).toBe('');
    expect(praiseText(null)).toBe('');
    localStorage.clear();
    const m = [true, true, true, false, true].map((ok) => recordDrill('w', ok)).pop()!;
    expect(praiseText(m)).toBe('這個練習升到「熟練」了：最近 5 局成功 4 局。');
  });
});

describe('應對依座位篩選（資料只來自 seatduty 和情況表）', () => {
  const seat = (al: HowSeat['al'], role: HowSeat['role'], strategy: HowSeat['strategy'] = 'idyll', extra: Partial<HowSeat> = {}): HowSeat => ({ al, role, strategy, tl: true, ...extra });

  it('魔法陣的招式用說明卡「你這個座位」的同一句', () => {
    expect(seatHow('火光', mechInfo('火光', 'idyll')!, seat('A', 'D3'))!.lines).toEqual(['被點就去西邊角落；沒被點就到北邊王前集合。']);
    expect(seatHow('火光', mechInfo('火光', 'zy')!, seat('A', 'D3', 'zy'))!.lines[0]).toContain('到王腳下集合');
    expect(seatHow('黑暗神聖', mechInfo('黑暗神聖')!, seat('C', 'D4'))!.lines[0]).toBe('進 C 隊後排・ST 組的分攤。');
    // 沒有時間軸的練習（單一機制）不提「← 你」
    expect(seatHow('陰冷擁抱', mechInfo('陰冷擁抱')!, seat('B', 'MT', 'idyll', { tl: false }))!.lines[0]).not.toContain('← 你');
    expect(seatHow('陰冷擁抱', mechInfo('陰冷擁抱')!, seat('B', 'MT'))!.lines[0]).toContain('← 你');
    const gd = seatHow('暗之大氾濫', mechInfo('暗之大氾濫')!, seat('A', 'D3'))!.lines.join('');
    expect(gd).toContain('西側前排・MT 組');
    expect(gd).toContain('西平臺');
  });

  it('跟座位無關的招式照原本整段（暗之刃、齊射式）', () => {
    expect(seatHow('暗之刃', mechInfo('暗之刃')!, seat('A', 'D3'))).toBeNull();
    expect(seatHow('齊射式波動砲', mechInfo('齊射式波動砲')!, seat('A', 'D3'))).toBeNull();
  });

  it('華容道：只留情況表裡對得上區域、隊伍、職能的列', () => {
    const out = seatHow('恐懼之雲', mechInfo('恐懼之雲', 'idyll')!, seat('A', 'D3'))!;
    expect(out.who).toBe('你（A 隊 D3・西平臺）');
    expect(out.lines.every((l) => l.includes('外場'))).toBe(true);
    expect(out.lines.length).toBe(2);
    const inner = seatHow('恐懼之雲', mechInfo('恐懼之雲', 'idyll')!, seat('B', 'H1'))!;
    expect(inner.lines.every((l) => l.includes('內場'))).toBe(true);
    // 子言凝聚式：B 隊補師看到「內場 B 隊 H／D」，看不到「內場坦克」；角落坦克相反
    const zyc = (al: HowSeat['al'], role: HowSeat['role']): string => seatHow('凝聚式波動砲', mechInfo('凝聚式波動砲', 'zy')!, seat(al, role, 'zy'))!.lines.join('|');
    expect(zyc('B', 'H1')).toContain('內場 B 隊 H／D');
    expect(zyc('B', 'H1')).not.toContain('內場坦克');
    expect(zyc('A', 'ST')).toContain('內場坦克');
    expect(zyc('A', 'ST')).not.toContain('B 隊 H／D');
    // イディル改波動球：外場只看到自己那組的塔
    const wb = seatHow('波動球', mechInfo('波動球', 'idyll')!, seat('C', 'H2'))!.lines.join('|');
    expect(wb).toContain('H2／D2／D4');
    expect(wb).not.toContain('MT／D1／D3');
  });

  it('換位後照現在坐的位置篩選，標題寫明', () => {
    const out = seatHow('恐懼之雲', mechInfo('恐懼之雲', 'idyll')!, seat('A', 'MT', 'idyll', { p3: { al: 'B', role: 'MT' } }))!;
    expect(out.who).toBe('你現在坐 B 隊 MT 的位置（內場・西南角）');
    expect(out.lines.every((l) => l.includes('內場'))).toBe(true);
  });

  it('所有招式、24 個座位、兩套打法：篩出來的每一句都原樣出自情況表或 seatduty（不另外編）', () => {
    for (const s of ['idyll', 'zy'] as const) for (const name of Object.keys(MECH_INFO)) {
      const m = mechInfo(name, s)!;
      for (const al of ALS) for (const role of ROLES) {
        const h = seatHow(name, m, seat(al, role, s));
        if (!h) continue;
        expect(h.lines.length, `${s} ${name} ${al}-${role}`).toBeGreaterThan(0);
        if (m.cases && !['火光', '黑暗神聖', '陰冷擁抱', '連射式波動砲', '超勁風', '極死', '暗之大氾濫'].includes(name)) {
          h.lines.forEach((l) => expect(m.cases!.some((c) => l === `<b class="mywhen">${c.when}</b>：${c.do}`), `${s} ${name}`).toBe(true));
        }
      }
    }
  });

  it('情況欄的判斷', () => {
    expect(caseFits('外場 MT／D1／D3', 'A', 'MT')).toBe(true);
    expect(caseFits('外場 MT／D1／D3', 'A', 'H2')).toBe(false);
    expect(caseFits('外場 MT／D1／D3', 'B', 'MT')).toBe(false);
    expect(caseFits('外場詠唱時（西平臺）', 'C', 'D2')).toBe(false);
    expect(caseFits('被點名', 'C', 'D2')).toBe(true);
  });

  it('應對欄：你這個座位在前，全部座位的寫法收起來；allOpen 時展開', () => {
    const m = mechInfo('恐懼之雲', 'idyll')!;
    const h = mechDlSeat('恐懼之雲', m, ['how'], seat('A', 'D3'));
    expect(h.indexOf('class="myhow"')).toBeLessThan(h.indexOf('class="allhow"'));
    expect(h).toContain('<details class="allhow"><summary>全部座位的寫法</summary>');
    expect(mechDlSeat('恐懼之雲', m, ['how'], seat('A', 'D3'), true)).toContain('<details class="allhow" open>');
    // 不給座位＝原本整段
    expect(mechDlSeat('恐懼之雲', m, ['how'])).not.toContain('myhow');
  });
});

describe('兩套打法的差異清單只有一份', () => {
  it('每一列都有對應的機制說明和子言版應對；子言有說明但站法相同的只有分散式、詛咒', () => {
    STRAT_DIFF.forEach((d) => {
      expect(MECH_INFO[d.mech], d.mech).toBeTruthy();
      expect(ZY_HOW[d.mech], d.mech).toBeTruthy();
    });
    expect(Object.keys(ZY_HOW).filter((k) => !STRAT_DIFF.some((d) => d.mech === k)).sort()).toEqual(['分散式波動砲', '波動的詛咒'].sort());
  });

  it('drills/strat.ts 依打法換掉的招式都在清單裡', () => {
    for (const n of ['恐懼之雲', '荊棘叢生', '凝聚式波動砲', '混沌迫近', '種子彈', '迴旋式波動砲', '跳躍波動砲', '潛地式波動砲', '波動球', '三重暗之戰技', '火光']) {
      expect(STRAT_DIFF.some((d) => d.mech === n), n).toBe(true);
    }
  });

  it('模擬器說明卡用同一份：華容道卡的「分組與打法細節」、魔法陣卡的火光', () => {
    const p3 = getDrill('zy:run:one:p3').card!;
    expect(p3.more).toContain(DIFF_P3_LINE);
    diffNames('p3').forEach((n) => expect(DIFF_P3_LINE).toContain(n));
    expect(getDrill('zy:run:one:p1').card!.more).toContain(DIFF_FIELD_LINE);
  });

  it('圖鑑「子言+MMW 專用」照清單標：詛咒、分散式不標', () => {
    expect(hasZyOverride('恐懼之雲')).toBe(true);
    expect(hasZyOverride('火光')).toBe(true);
    expect(hasZyOverride('波動的詛咒')).toBe(false);
    expect(hasZyOverride('分散式波動砲')).toBe(false);
    expect(hasZyOverride('暗之刃')).toBe(false);
  });
});

describe('分享這局的連結', () => {
  const info = { strategy: 'zy' as const, drill: 'zy:run:one:p3', al: 'A' as const, role: 'D3' as const, seed: 123456, at: 240 };

  it('網址格式固定：strategy、drill（不含 zy: 前綴）、al、role、seed、at', () => {
    expect(shareQuery(info)).toBe('strategy=zy&drill=run%3Aone%3Ap3&al=A&role=D3&seed=123456&at=240');
    expect(shareQuery({ ...info, at: 0 })).not.toContain('at=');
    expect(shareUrl('https://x.test/sim/index.html?strategy=idyll#k', info)).toBe('https://x.test/sim/index.html?strategy=zy&drill=run%3Aone%3Ap3&al=A&role=D3&seed=123456&at=240');
  });

  it('解析：來回一致；值不對整組不用；舊的 ?strategy= 連結不算分享', () => {
    expect(parseShare(`?${shareQuery(info)}`)).toEqual(info);
    expect(parseShare('?strategy=zy')).toBeNull();
    expect(parseShare('?drill=nope&al=A&role=D3&seed=1')).toBeNull();
    expect(parseShare('?drill=p3fear&al=D&role=D3&seed=1')).toBeNull();
    expect(parseShare('?drill=p3fear&al=A&role=D3&seed=-1')).toBeNull();
    expect(parseShare('?drill=p3fear&al=A&role=D3&seed=99999999999')).toBeNull();
    // 沒帶 strategy：照 drill 的前綴；都沒有就是イディル改
    expect(parseShare('?drill=zy:p3fear&al=B&role=H1&seed=7')!.strategy).toBe('zy');
    expect(parseShare('?drill=p3fear&al=B&role=H1&seed=7')).toEqual({ strategy: 'idyll', drill: 'p3fear', al: 'B', role: 'H1', seed: 7, at: 0 });
    // 起點亂寫就從頭
    expect(parseShare('?drill=p3fear&al=B&role=H1&seed=7&at=abc')!.at).toBe(0);
  });

  it('練習項目的 key 要真的存在（不能默默變成時間軸 1）', () => {
    expect(isDrillKey('tl1')).toBe(true);
    expect(isDrillKey('run:cont:p2')).toBe(true);
    expect(isDrillKey('weak:volley,embrace')).toBe(true);
    expect(isDrillKey('weak:volley,nope')).toBe(false);
    expect(isDrillKey('nope')).toBe(false);
  });

  it('套用後拿掉分享參數，只留打法', () => {
    expect(stripShare(`https://x.test/?${shareQuery(info)}`)).toBe('https://x.test/?strategy=zy');
  });

  it('同一個種子和起點開出來是同一局（時間軸、隊友位置一樣）', () => {
    const a = makeSession('zy:run:one:p3', 'A', 'D3'), b = makeSession('zy:run:one:p3', 'A', 'D3');
    const ga = a.newGame(false, info.seed, info.at), gb = b.newGame(false, info.seed, info.at);
    expect(gb.seq.map((s) => `${s.t}|${s.label}`)).toEqual(ga.seq.map((s) => `${s.t}|${s.label}`));
    expect(gb.ents.map((e) => `${e.x.toFixed(3)},${e.y.toFixed(3)}`)).toEqual(ga.ents.map((e) => `${e.x.toFixed(3)},${e.y.toFixed(3)}`));
    expect(gb.state).toBe('ready');
  });
});
