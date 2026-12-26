// 阿托莫斯（P3 華容道的小怪）：出現時間照 cactbot、一次 4 隻在環狀地板斜角、負責的人（各平臺 D3 北、D4 南）15 秒內打掉、
// 沒打掉會連線並記失誤、傳送區踩到記失誤、隊友不會踩到傳送區。
import { describe, expect, it } from 'vitest';
import { defaultConfig } from '../src/core/config';
import { ATOMOS } from '../src/core/tuning';
import { roleE, zoneE } from '../src/core/p2';
import { Session } from '../src/game/session';
import { newInput } from '../src/game/simulation';
import type { Atomos } from '../src/game/p2state';
import type { SeqItem } from '../src/game/state';
import { DT, makeSession, seatOf } from './helpers';

const TOL = 1.5;
const at = (seq: SeqItem[], name: string, n = 0): number => {
  const h = seq.filter((x) => x.label.startsWith(name))[n];
  if (!h) throw new Error(`找不到 ${name} #${n}`);
  return h.t;
};

describe('阿托莫斯出現時間照 cactbot（±1.5 秒）', () => {
  for (const pre of ['', 'zy:']) {
    it(`${pre || 'イディル改：'}4 次：進入華容道、恐懼之雲之後、磔殺開始詠唱、換位後三重暗之戰技結束`, () => {
      for (const seed of [1, 77, 4242]) {
        const seq = makeSession(`${pre}run:one:p3`, 'A', 'MT').newGame(true, seed).seq;
        const F = at(seq, '暗之大氾濫（進入 P3') + 6, S = at(seq, '混沌迫近') + 5;
        const w = [0, 1, 2, 3].map((n) => at(seq, '阿托莫斯出現', n));
        expect(seq.filter((x) => x.label.startsWith('阿托莫斯'))).toHaveLength(4);
        // cactbot：--adds targetable-- 625.2、恐懼之雲 683.5、詛咒式波動砲 97 秒 788.6、三重暗之戰技 864.4＋7（相對 621.0／808.2）
        const want: [number, number, string][] = [[w[0] - F, 4.2, '進入華容道'], [w[1] - F, 62.5, '第一次恐懼之雲'], [w[2] - F, 167.6, '詛咒 97 秒'], [w[3] - S, 63.2, '換位後三重暗之戰技結束']];
        want.forEach(([got, c, name]) => expect(Math.abs(got - c), `seed ${seed} ${name} ${got.toFixed(2)} vs ${c}`).toBeLessThanOrEqual(TOL));
        // 第 2 次在恐懼之雲判定之後、第 3 次和磔殺開始詠唱差不到 1.5 秒、第 4 次在三重暗之戰技最後一擊之後
        expect(w[1]).toBeGreaterThan(at(seq, '恐懼之雲') + 5);
        expect(Math.abs(w[2] - at(seq, '磔殺'))).toBeLessThanOrEqual(TOL);
        expect(w[3]).toBeGreaterThan(at(seq, '三重暗之戰技', 1) + 5 + 6);
      }
    });
  }
});

/** 跑一局，收集每隻阿托莫斯（出現時負責的人、打掉的時間） */
function collect(key: string, k: number, seed: number) {
  const { al, role } = seatOf(k);
  const s = makeSession(key, al, role);
  const G = s.newGame(true, seed);
  const rows = new Map<Atomos, { killer: string; zone: string; role: string; born: number; died: number; n: number }>();
  for (let i = 0; i < 900 / DT && G.state !== 'end'; i++) {
    s.step(DT);
    G.p2?.atomos.forEach((a) => {
      if (!rows.has(a)) {
        const e = G.ents[a.killer];
        rows.set(a, { killer: `${e.al}-${e.role}`, zone: String(zoneE(e)), role: roleE(e), born: a.born, died: -1, n: G.p2!.atomos.filter((b) => b.born === a.born).length });
      }
      const r = rows.get(a)!;
      if (a.dead && r.died < 0) r.died = G.t;
    });
  }
  return { G, list: [...rows].map(([a, r]) => ({ a, ...r })) };
}

describe('阿托莫斯：負責的人 15 秒內打掉', () => {
  for (const pre of ['', 'zy:']) {
    it(`${pre || 'イディル改：'}P3 全段 12 局：每次 4 隻在斜角，各平臺 D3 打北、D4 打南，${ATOMOS.life} 秒內打掉`, () => {
      for (let k = 0; k < 12; k++) {
        const { G, list } = collect(`${pre}run:one:p3`, k * 2 + 1, 7100 + k * 31);
        expect(list, `seed ${7100 + k * 31}`).toHaveLength(16);
        list.forEach(({ a, killer, zone, role, born, died, n }) => {
          const tag = `seed ${7100 + k * 31} ${a.side < 0 ? '西' : '東'}${a.north ? '北' : '南'} @${born.toFixed(1)} ${killer}`;
          expect(n, tag).toBe(4);
          expect(Math.abs(Math.abs(a.x) - Math.abs(a.y)), tag).toBeLessThan(1e-9);
          expect(Math.hypot(a.x, a.y), tag).toBeCloseTo(ATOMOS.r, 6);
          expect(zone, tag).toBe(String(a.side));
          expect(role, tag).toBe(a.north ? 'D3' : 'D4');
          expect(died, tag).toBeGreaterThan(born);
          expect(died - born, tag).toBeLessThanOrEqual(ATOMOS.life);
          expect(a.tether, tag).toBe(-1);
        });
        expect(G.botFails.filter((f) => f.tag === '阿托莫斯'), `seed ${7100 + k * 31}`).toEqual([]);
      }
    });
  }
  it('連續全程（兩套打法各 2 局）：P3 的 16 隻都打掉、沒人踩傳送區', () => {
    for (const pre of ['', 'zy:']) for (let k = 0; k < 2; k++) {
      const { G, list } = collect(`${pre}run:cont:p1`, k * 5 + 2, 8800 + k * 17);
      expect(list.length).toBe(16);
      list.forEach((r) => expect(r.died - r.born).toBeLessThanOrEqual(ATOMOS.life));
      expect(G.botFails).toEqual([]);
      expect(G.fails).toEqual([]);
    }
  });
});

/** 自己操作（不是示範）：A 隊 D3（西平臺，負責西北那隻），失誤不停 */
function selfPlay(seed = 3) {
  const s = new Session({ ...defaultConfig(), drill: 'p2open', al: 'A', role: 'D3', failMode: 'continue' }, newInput());
  const G = s.newGame(false, seed);
  s.start();
  const until = (t: number, fn?: () => void): void => { while (G.t < t && G.state !== 'end') { fn?.(); s.step(DT); } };
  return { s, G, until };
}

describe('阿托莫斯：玩家負責的那隻', () => {
  it('出現時提示「去打西北的阿托莫斯」；站在射程內就會打掉，記一筆成功', () => {
    const { G, until } = selfPlay();
    until(30);
    const born = G.p2!.atomos.find((a) => a.side < 0 && a.north)!;
    expect(G.ents[born.killer]).toBe(G.player);
    expect(born.dead).toBe(true);
    expect(G.checks.some((c) => c.ok && c.tag === '阿托莫斯' && c.text.includes('西北'))).toBe(true);
  });
  it('15 秒沒打掉：連線最近的人、記一筆「沒打掉，連線吸血」；之後打掉就解除連線', () => {
    const { G, until } = selfPlay();
    until(5);
    const a0 = G.seq.find((x) => x.label.startsWith('阿托莫斯'))!.t;
    until(a0 + 0.1);
    const a = G.p2!.atomos.find((x) => x.side < 0 && x.north)!;
    expect(G.alert?.text).toContain('去打西北的阿托莫斯');
    // 一直不能動（例如被恐怖）＝打不了
    until(a0 + ATOMOS.life + 0.2, () => { G.player.stun = G.t + 0.05; });
    expect(a.dead).toBe(false);
    expect(a.tether).toBeGreaterThanOrEqual(0);
    const near = [...G.ents].filter((e) => !e.dead).sort((p, q) => Math.hypot(p.x - a.x, p.y - a.y) - Math.hypot(q.x - a.x, q.y - a.y))[0];
    expect(G.ents[a.tether]).toBe(near);
    expect(G.fails.filter((f) => f.includes('西北的阿托莫斯沒打掉，連線吸血'))).toHaveLength(1);
    until(a0 + ATOMOS.life + ATOMOS.kill + 1);
    expect(a.dead).toBe(true);
    expect(a.tether).toBe(-1);
  });
  it('打掉後留下傳送區：踩進去記一筆失誤（模擬器不傳送）；隊友不會踩', () => {
    const { G, until } = selfPlay();
    until(18);
    const pads = G.p2!.pads;
    expect(pads).toHaveLength(4);
    G.player.x = pads[0].x; G.player.y = pads[0].y;
    until(G.t + 0.2);
    expect(G.fails.filter((f) => f.includes('踩到阿托莫斯的傳送區'))).toHaveLength(1);
    expect(G.botFails).toEqual([]);
  });
});
