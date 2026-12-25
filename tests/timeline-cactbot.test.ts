// 全時間軸照 cactbot（cloud_of_darkness_chaotic.txt）的判定／生效時間：每段取一個錨點，每一招離錨點的秒數和 cactbot 差 ±1.5 秒內。
// 時間軸清單（G.seq）記的是詠唱開始，加上模擬器的詠唱秒數＝判定（多段的招取第一段）。換位後另見 p3mech.test.ts。
// 沒有例外：魔法陣的攥魂之手改用推算的減益秒數（core/tuning.ts TL1_EMB／TL2_EMB），處理時間落在招和招的空檔。
import { describe, expect, it } from 'vitest';
import { DT, makeSession, seatOf } from './helpers';
import type { SeqItem } from '../src/game/state';
import { VOLLEY, BEAM, DEATH, AERO, TL1_EMB, TL2_EMB, RUN, SPRINT_MUL, HEAVY_MUL, EMBRACE } from '../src/core/tuning';

const TOL = 1.5;

/** 找第 n 個符合的項目（label 開頭；可用 | 分隔多個名稱） */
function find(seq: SeqItem[], names: string, n = 0, after = -Infinity): SeqItem {
  const hits = seq.filter((x) => x.t > after && names.split('|').some((m) => x.label.startsWith(m)));
  const h = hits[n];
  if (!h) throw new Error(`找不到 ${names} #${n}`);
  return h;
}

type Row = [name: string, labels: string, n: number, cast: number, cactbot: number];

function check(seq: SeqItem[], anchor: number, rows: Row[], after = -Infinity): void {
  for (const [name, labels, n, cast, want] of rows) {
    const got = find(seq, labels, n, after).t + cast - anchor;
    expect(Math.abs(got - want), `${name} ${got.toFixed(2)} vs cactbot ${want}`).toBeLessThanOrEqual(TOL);
  }
}

const seqOf = (key: string, seed = 1): SeqItem[] => makeSession(key, 'A', 'MT').newGame(true, seed).seq;

describe('P1 開場照 cactbot（錨點：第一次暗之刃判定 14.3）', () => {
  it('兩次暗之刃、暗之大氾濫', () => {
    const seq = seqOf('run:one:p1');
    const A = find(seq, '暗之刃').t + 4.5;
    check(seq, A, [
      ['暗之刃 2', '暗之刃', 1, 4.5, 12.2],
      ['暗之大氾濫', '暗之大氾濫（進入 P2', 0, 6, 24.6],
    ]);
  });
  it('暗之大氾濫判定 → 第一次陰冷擁抱上減益 14.1 秒（38.9 → 53.0）', () => {
    const seq = seqOf('run:cont:p1');
    const d = find(seq, '暗之大氾濫（進入 P2').t + 6;
    expect(Math.abs(find(seq, '陰冷擁抱').t + 3 - d - 14.1)).toBeLessThanOrEqual(TOL);
  });
});

// 錨點：第一次陰冷擁抱上減益（詠唱 3 秒）
const TL1_ROWS: Row[] = [
  ['陰冷擁抱 2', '陰冷擁抱', 1, 3, 8.0],
  ['齊射式 1', '齊射式波動砲', 0, 4, 20.0],
  ['火光', '火光', 0, 6.5, 31.1],
  ['黑暗神聖', '黑暗神聖', 0, 4, 38.9],
  ['暗之刃', '暗之刃', 0, 4.5, 45.9],
  ['附魔', '附魔', 0, 2.5, 52.2],
  ['超石化', '超石化', 0, 4.5, 71.2],
  ['暗之刃＋存的招', '暗之刃＋', 0, 4.5, 82.9],
  ['齊射式 2', '齊射式波動砲', 1, 4, 97.2],
  ['極死／超勁風', '極死|超勁風', 0, 4.5, 115.6],
];
const TL2_ROWS: Row[] = [
  ['陰冷擁抱 2', '陰冷擁抱', 1, 3, 8.0],
  ['齊射式 1', '齊射式波動砲', 0, 4, 20.0],
  ['極死／超勁風', '極死|超勁風', 0, 5, 29.2],
  ['附魔', '附魔', 0, 2.5, 40.2],
  ['連射式', '連射式波動砲', 0, 4, 52.1],
  ['齊射式 2', '齊射式波動砲', 1, 4, 78.3],
  ['暗之刃＋存的招', '暗之刃＋', 0, 4.5, 88.2],
  ['火光', '火光', 0, 6.5, 112.6],
];
/** 招式判定後還要站位的秒數：齊射式、連射式 4 發照 cactbot（每 2 秒一發＝6 秒）；極死的環形、暗之刃後釋放存的招用模擬器的值；附魔沒有站位，不算 */
/** 減益結束時離外周的點還差幾公尺以內算趕上（外周判定是離場邊 8 m 內，這裡從嚴） */
const LATE_M = 1;
const CACTBOT_4HITS = 6, RING = Math.max(DEATH.donutAt, AERO.kbTime);
const BUSY_AFTER: Record<string, number> = { '齊射式 1': CACTBOT_4HITS, '齊射式 2': CACTBOT_4HITS, 連射式: CACTBOT_4HITS, '極死／超勁風': RING, '暗之刃＋存的招': DEATH.storedDelay + RING };

describe('魔法陣時間軸照 cactbot（錨點：第一次陰冷擁抱上減益 53.0／965.4）', () => {
  for (const pre of ['', 'zy:']) {
    it(`${pre || 'イディル改：'}時間軸 1 每一招 ±1.5 秒、暗之氾濫 +130.6`, () => {
      const seq = seqOf(`${pre}tl1`);
      const A = find(seq, '陰冷擁抱').t + 3;
      check(seq, A, TL1_ROWS);
      expect(Math.abs(find(seq, '暗之氾濫（階段結束').t + 4 - A - 130.6)).toBeLessThanOrEqual(TOL);
    });
    it(`${pre || 'イディル改：'}時間軸 2 每一招 ±1.5 秒、暗之氾濫 +130.8`, () => {
      const seq = seqOf(`${pre}tl2`);
      const A = find(seq, '陰冷擁抱').t + 3;
      check(seq, A, TL2_ROWS);
      expect(Math.abs(find(seq, '暗之氾濫（階段結束').t + 4 - A - 130.8)).toBeLessThanOrEqual(TOL);
    });
  }

  it('齊射式、連射式 4 發都是每 2 秒一發（cactbot：+20／22／24／26、+52.1／54.1／56.1／58.1）', () => {
    expect([...VOLLEY.fire].map((x) => x - VOLLEY.fire[0])).toEqual([0, 2, 4, 6]);
    expect(BEAM.interval).toBe(2);
  });

  it('攥魂之手（推算秒數）：時間軸 1 結束在 +52／+56／+110／+110，時間軸 2 在 +48／+63／+65／+106', () => {
    for (const [key, want] of [['tl1', [52, 56, 110, 110]], ['tl2', [48, 63, 65, 106]]] as const) {
      const seq = seqOf(key);
      const A = find(seq, '陰冷擁抱').t + 3;
      const ends = seq.filter((x) => x.emb).map((x) => Math.round((x.t - A) * 10) / 10).sort((a, b) => a - b);
      expect(ends, key).toEqual([...want]);
    }
    expect(TL1_EMB).toEqual([[56, 110], [44, 102]]);
    expect(TL2_EMB).toEqual([[48, 106], [55, 57]]);
  });

  // 實際跑一局：Bot 開始跑去外周（e.ov.emb === E）和玩家看到「去外周」標記的時間，都要在前一招的站位結束之後；
  // Bot 出發時要來得及在減益結束前疾跑到外周的點（最後 1 秒加重減速）；手判定完（E＋1.5）之前，下一招還不能判定。
  for (const pre of ['', 'zy:']) for (const tl of ['tl1', 'tl2'] as const) {
    it(`${pre || 'イディル改：'}${tl} 攥魂之手的處理（跑去外周 → 判定完）不和其他招重疊，Bot 趕得到外周`, () => {
      const rows = tl === 'tl1' ? TL1_ROWS : TL2_ROWS;
      for (const k of [0, 3, 5, 8, 10, 13, 17, 22]) {
        const { al, role } = seatOf(k);
        const s = makeSession(`${pre}${tl}`, al, role); const G = s.newGame(true, 7000 + k * 13);
        const A = find(G.seq, '陰冷擁抱').t + 3;
        const ends = G.seq.filter((x) => x.emb).map((x) => x.t);
        const go = new Map<number, number>(), late: string[] = [], left = new Set<object>();
        const sp = RUN * SPRINT_MUL, heavyLoss = EMBRACE.heavyAt * (1 - HEAVY_MUL);
        let hintE = -1, hintT = -1;
        for (let n = 0; n < 900 / DT && G.state !== 'end'; n++) {
          s.step(DT);
          for (const e of G.ents) {
            if (e.isPlayer || e.ov?.emb === undefined || left.has(e) || e.ov.x !== e.spot.x || e.ov.y !== e.spot.y) continue;
            const E = e.ov.emb;
            left.add(e);
            if (!go.has(E)) go.set(E, G.t);
            // 跑到外周要的秒數：疾跑全程，最後 heavyAt 秒加重少跑的距離另外補
            const arrive = G.t + Math.hypot(e.x - e.spot.x, e.y - e.spot.y) / sp + heavyLoss;
            const short = (arrive - E) * sp;
            if (short > LATE_M) late.push(`+${(E - A).toFixed(0)} ${e.al}-${e.role} 出發太晚（結束時還差 ${short.toFixed(1)} m）`);
          }
          for (const e of G.ents) if (left.has(e) && !e.ov) left.delete(e);
          if (G.embHint && hintT < 0) { hintT = G.t; hintE = G.player.embs.find((m) => m.exp > G.t)?.exp ?? -1; }
        }
        expect(late, `${pre}${tl} seed ${7000 + k * 13}`).toEqual([]);
        for (const E of ends) {
          const g = go.get(E);
          expect(g, `+${(E - A).toFixed(0)} 沒有 Bot 出發`).toBeDefined();
          const starts = [[g!, 'Bot 出發'] as const, ...(hintE === E ? [[hintT, '玩家提示'] as const] : [])];
          for (const [name, labels, n, cast] of rows) {
            if (name === '附魔' || name === '陰冷擁抱 2') continue;
            const r = find(G.seq, labels, n).t + cast, r2 = r + (BUSY_AFTER[name] ?? 0);
            for (const [t0, who] of starts) {
              expect(r2 < t0 || r > E + 1.5, `${pre}${tl} +${(E - A).toFixed(0)} 的攥魂之手（${who} +${(t0 - A).toFixed(1)}）和${name}（+${(r - A).toFixed(1)}～+${(r2 - A).toFixed(1)}）重疊`).toBe(true);
            }
          }
        }
      }
    });
  }

  it('P4 用另一條時間軸，最後的暗之大氾濫（強制團滅）在 +135.7／+135.9', () => {
    const seen = new Set<number>();
    for (let seed = 1; seed < 40 && seen.size < 2; seed++) {
      const seq = seqOf('run:one:p4', seed);
      const one = seq.some((x) => x.label.includes('時間軸 1'));
      if (seen.has(one ? 1 : 2)) continue;
      seen.add(one ? 1 : 2);
      const A = find(seq, '陰冷擁抱').t + 3;
      check(seq, A, one ? TL1_ROWS : TL2_ROWS);
      expect(Math.abs(find(seq, '暗之大氾濫（強制團滅').t + 6 - A - (one ? 135.7 : 135.9))).toBeLessThanOrEqual(TOL);
    }
    expect(seen.size).toBe(2);
  });
});

describe('階段之間的間隔照 cactbot', () => {
  it('P2 暗之氾濫 → P3 暗之大氾濫 14.1；P3 暗之氾濫 → P4 暗之大氾濫 16.1 → 陰冷擁抱上減益 14.1', () => {
    for (const seed of [1, 2, 3, 4]) {
      const seq = seqOf('run:cont:p1', seed);
      const f2 = find(seq, '暗之氾濫（階段結束').t + 4;
      const d3 = find(seq, '暗之大氾濫（進入 P3').t + 6;
      expect(Math.abs(d3 - f2 - 14.1), `seed ${seed} P2→P3`).toBeLessThanOrEqual(TOL);
      const f3 = find(seq, '暗之氾濫（階段結束', 1).t + 4;
      const d4 = find(seq, '暗之大氾濫（進入 P4').t + 6;
      expect(Math.abs(d4 - f3 - 16.1), `seed ${seed} P3→P4`).toBeLessThanOrEqual(TOL);
      expect(Math.abs(find(seq, '陰冷擁抱', 0, d4).t + 3 - d4 - 14.1), `seed ${seed} P4 擁抱`).toBeLessThanOrEqual(TOL);
    }
  });
});

describe('P3 換位前照 cactbot（錨點：進 P3 的暗之大氾濫判定 621.0）', () => {
  const ROWS: Row[] = [
    ['深暗領域', '深暗領域', 0, 4, 18.5],
    ['三重暗之戰技', '三重暗之戰技', 0, 5, 31.5],
    ['波動球出塔', '波動球', 0, 10, 30.5],
    ['恐懼之雲 1', '恐懼之雲', 0, 5, 62.5],
    ['波動的詛咒', '波動的詛咒', 0, 4, 70.7],
    ['詛咒式波動砲 7 秒', '詛咒式波動砲（7', 0, 0, 77.8],
    ['種子彈詠唱結束', '種子彈', 0, 4, 79.7],
    ['種子彈落地', '種子彈', 0, 4 + 12.5, 93.7],
    ['恐懼之雲 2', '恐懼之雲', 1, 5, 99.9],
    ['詛咒式波動砲 33 秒', '詛咒式波動砲（33', 0, 0, 103.9],
    ['荊棘叢生', '荊棘叢生', 0, 4, 113.0],
    ['凝聚式／分散式', '凝聚式波動砲|分散式波動砲', 0, 5, 141.2],
    ['跳躍波動砲', '正側跳躍波動砲|側正跳躍波動砲', 0, 4, 155.1],
    ['迴旋式', '迴旋式波動砲', 0, 11, 160.3],
    ['詛咒式波動砲 97 秒', '詛咒式波動砲（97', 0, 0, 167.6],
    ['磔殺', '磔殺', 0, 4, 173.2],
    ['混沌迫近', '混沌迫近', 0, 5, 187.2],
  ];
  for (const pre of ['', 'zy:']) {
    it(`${pre || 'イディル改：'}換位前每一招都在 cactbot 時間 ±1.5 秒內，磔殺在迴旋式之後`, () => {
      const seq = seqOf(`${pre}run:one:p3`);
      const F = find(seq, '暗之大氾濫（進入 P3').t + 6;
      check(seq, F, ROWS);
      // 塔判定（662.7，+41.7）：實際跑一局，量第一次塔消失（判定）的時間
      const s2 = makeSession(`${pre}run:one:p3`, 'A', 'MT'); const G2 = s2.newGame(true, 1);
      let had = false, tRes = -1;
      while (G2.t < F + 60 && G2.state !== 'end') {
        s2.step(DT);
        if (!G2.p2) continue;
        const n = G2.p2.innerTowers.length + G2.p2.outerTowers.length;
        if (n > 0) had = true; else if (had) { tRes = G2.t - F; break; }
      }
      expect(Math.abs(tRes - 41.7), `tower ${tRes.toFixed(2)}`).toBeLessThanOrEqual(TOL);
      // 順序（判定時間）：凝聚式／分散式 → 跳躍波動砲 → 迴旋式 → 磔殺 → 混沌迫近
      const swap = find(seq, '混沌迫近').t;
      const order: [string, number][] = [['凝聚式波動砲|分散式波動砲', 5], ['正側跳躍波動砲|側正跳躍波動砲', 4], ['迴旋式波動砲', 11], ['磔殺', 4], ['混沌迫近', 5]];
      const ts = order.map(([n, c]) => find(seq, n).t + c);
      ts.slice(1).forEach((t, i) => expect(t, order[i + 1][0]).toBeGreaterThan(ts[i]));
      expect(seq.filter((x) => x.label.startsWith('磔殺') && x.t > swap)).toHaveLength(0);
    });
  }
});
