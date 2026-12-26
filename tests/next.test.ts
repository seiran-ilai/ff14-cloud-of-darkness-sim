// 結算卡的下一步建議（drills/next.ts）、起點文字（game/startpoint.ts）、教學頁連結（ui/guidelink.ts）
import { describe, it, expect } from 'vitest';
import { nextSteps, nextMech, type NextInput } from '../src/drills/next';
import { startInfo, startPhrase, startName, shortLabel } from '../src/game/startpoint';
import { guideAnchor, guideHref } from '../src/ui/guidelink';
import { actKeys, controlsLine } from '../src/ui/controls';
import { DEFAULT_ACTS } from '../src/core/config';

const base: NextInput = { key: 'petrify', strategy: 'idyll', al: 'A', role: 'D3', auto: false, ok: true, failMode: 'stop', streak: 1, failKeys: [] };
const labels = (i: Partial<NextInput>): string[] => nextSteps({ ...base, ...i }).map((b) => b.label);

describe('結算卡的下一步', () => {
  it('示範結束：自己練這一局（主）、再看一次、換一局自己練', () => {
    const s = nextSteps({ ...base, auto: true });
    expect(s.map((b) => b.label)).toEqual(['自己練這一局', '再看一次', '換一局自己練']);
    expect(s.map((b) => b.act.kind)).toEqual(['self', 'demo', 'retry']);
  });
  it('單一機制成功：連續成功不到 3 次先再練一次，3 次以上主按鈕換成下一招', () => {
    expect(labels({ streak: 2 })[0]).toBe('再練一次（R）');
    expect(labels({ streak: 2 })[1]).toMatch(/^下一招：/);
    expect(labels({ streak: 3 })[0]).toMatch(/^下一招：/);
    expect(labels({ streak: 3 })[1]).toBe('再練一次（R）');
  });
  it('下一招：同一列的下一個，跳過跟座位無關的；列尾接下一列', () => {
    expect(nextMech('embrace', 'idyll', 'A', 'D3')).toBe('volley');
    // 時間軸 1／2 移到階段列，不在機制列裡
    expect(nextMech('tl1', 'idyll', 'A', 'D3')).toBeNull();
    // A 隊 D3 是外場：P3 的格子（p2grid）與座位無關要跳過
    const n = nextMech('p2open', 'idyll', 'A', 'D3');
    expect(n).not.toBe('p2grid');
  });
  it('單一階段成功：接著練下一段、再練一次、從這段連續打到最後', () => {
    const s = nextSteps({ ...base, key: 'run:one:p1' });
    expect(s.map((b) => b.label)).toEqual(['接著練：P2／P4 魔法陣', '再練一次（R）', '從這段連續打到最後']);
    expect(s[0].act).toEqual({ kind: 'drill', key: 'run:one:p2' });
    expect(s[2].act).toEqual({ kind: 'drill', key: 'run:cont:p1' });
    expect(labels({ key: 'run:one:p3' })[0]).toBe('接著練：從 P1 連續打到最後');
  });
  it('只練一套時間軸成功：時間軸 1 → 時間軸 2 → P3 華容道', () => {
    expect(nextSteps({ ...base, key: 'tl1' }).map((b) => [b.label, b.act])).toEqual([
      ['接著練：時間軸 2', { kind: 'drill', key: 'tl2' }], ['再練一次（R）', { kind: 'retry' }]]);
    expect(nextSteps({ ...base, key: 'tl2' })[0]).toEqual({ label: '接著練：P3 華容道', act: { kind: 'drill', key: 'run:one:p3' } });
  });
  it('連續打到最後成功：再練一次、改用失誤不停驗收', () => {
    expect(labels({ key: 'run:cont:p1' })).toEqual(['再練一次（R）', '改用失誤不停驗收']);
    expect(labels({ key: 'run:cont:p1', failMode: 'continue' })).toEqual(['再練一次（R）', '看示範']);
  });
  it('失誤不停有失誤：從第一個失誤開始練、只練這次錯的（N 招）、看示範', () => {
    const s = nextSteps({ ...base, key: 'run:one:p2', ok: false, failMode: 'continue', failKeys: ['death', 'aero'], firstFail: { t: 42, name: '0:42 火光' } });
    expect(s.map((b) => b.label)).toEqual(['從第一個失誤開始練（0:42 火光）', '只練這次錯的（2 招）', '看示範']);
    expect(s[0].act).toEqual({ kind: 'from', t: 42 });
    expect(s[1].act).toEqual({ kind: 'weak', keys: ['death', 'aero'] });
  });
  it('隨機、弱點練習成功：再練一次、看示範', () => {
    expect(labels({ key: 'weak:death' })).toEqual(['再練一次（R）', '看示範']);
  });
});

describe('起點文字：一律寫招式時間', () => {
  const seq = [
    { t: 0.5, label: '【P2 第一次魔法陣・時間軸 1】' },
    { t: 30, label: '暗之大氾濫（強制團滅）' },
    { t: 60, label: '攥魂之手（44 秒・正面）← 你', emb: true },
  ];
  it('對到時間軸那一列：從 0:30 暗之大氾濫開始（提前 2 秒進場）', () => {
    const s = startInfo(seq, 30);
    expect(s).toMatchObject({ t: 30, name: '暗之大氾濫', phase: 'P2' });
    expect(startPhrase(s)).toBe('從 0:30 暗之大氾濫開始（提前 2 秒進場）');
  });
  it('攥魂之手從結束前 10 秒開始', () => {
    expect(startName(startInfo(seq, 50))).toBe('0:50 攥魂之手前 10 秒');
  });
  it('對不到就只寫時間；短名稱去掉括號與【】', () => {
    expect(startPhrase(startInfo(seq, 12))).toBe('從 0:12 開始（提前 2 秒進場）');
    expect(shortLabel('【P3 華容道】')).toBe('P3 華容道');
  });
});

describe('教學頁連結與操作速查', () => {
  it('帶上目前在練的機制', () => {
    expect(guideAnchor('petrify')).toBe('#k-petrify');
    expect(guideAnchor('zy:p3fear')).toBe('#k-p3fear');
    expect(guideAnchor('run:one:p1')).toBe('#k-opener');
    expect(guideAnchor('run:cont:p3')).toBe('#k-p2open');
    expect(guideAnchor('tl2')).toBe('#t-tl2');
    expect(guideAnchor('run:one:p2', [{ t: 0.5, label: '【P2 第一次魔法陣・時間軸 2】' }])).toBe('#t-tl2');
    expect(guideAnchor('weak:death')).toBe('');
    expect(guideHref('zy:p3fear', 'zy')).toBe('./guide.html?strategy=zy#k-p3fear');
  });
  it('技能鍵讀設定：預設 1～5，改過鍵就逐一列出', () => {
    expect(actKeys(DEFAULT_ACTS)).toBe('1～5');
    expect(controlsLine(DEFAULT_ACTS)).toBe('WASD／點地面移動・1～5 技能・Esc 暫停');
    expect(actKeys([{ ...DEFAULT_ACTS[0], label: 'Q' }, { ...DEFAULT_ACTS[1], label: 'E' }])).toBe('Q／E');
  });
});
