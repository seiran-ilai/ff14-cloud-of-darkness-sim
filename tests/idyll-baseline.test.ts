// イディル改固定種子對照：子言版共用的程式（p3plan、p2nav、p2state、mechanics/p2）改動後，イディル改的結果要和基準完全相同。
// 基準檔 tests/fixtures/idyll-baseline.json 由 zy-strategy 分支（23d9f08，加入子言版之後、這輪修改之前）產生；
// p4-volley 分支刻意改了「接暗之刃的齊射式」站位（全員擠到最靠中央的安全格排一直線）後重產，只有 run:cont:p1 #10 的最後位置不同。
// p3-bots 分支修 P3 一整角 Bot 一起失誤（刷新格子跨到別角、種子彈後的客人沒人搬、換格每步等滿 0.7 秒）後重產，P3 的局從華容道開始位置都不同，成敗不變；同時指紋加上中途兩個時間點的位置。
// p3-mech-fix 分支（換位前恐懼之雲環形／十字各一次、小王單手球半徑 17→13.5 m）後重產：P3 全段、p3tower、p3dive、隨機局的位置不同，成敗、Bot 失誤數、結束時間不變。
// 同分支荊棘叢生內場拉線改成北半／南半各一對（使用者指示）後再重產：P3 全段、p3seed、隨機局的位置不同，成敗、Bot 失誤數、結束時間不變。
// p3-donut 分支恐懼之雲環形內緣 17→14.8 m（使用者截圖紅圈）、外場環形站位改站 |x| 13 m 後重產：P3 全段的位置不同，成敗、Bot 失誤數、結束時間不變。
// p3-donut-14 分支環形內緣 14.8→14 m（十字路口格只剩靠王那一角）、外場環形站位改成 |x| 13 m、南北 ±2.5 m 後重產：P3 全段的位置不同，成敗、Bot 失誤數、結束時間不變。
// p3-postswap 分支換位後的順序與秒數照 cactbot（詛咒移到波動球前；潛地式追擊 +53.3、三重暗之戰技第一擊 +56.2 重疊，被點的人走直條靠王側）後重產（第二版再重產一次，對 main 的差異相同）：P3 全段、連續全程的位置不同，
//   P3 結束時間提早 5 秒（284.5→279.5、連續 579.5→574.5，P4 跟著提前）；成敗、失誤、Bot 失誤數不變，單項練習與隨機局完全相同。
// timeline-cactbot 分支全時間軸照 cactbot（P1→P2、魔法陣、P3 換位前、階段間隔；種子彈落地 8→12.5 秒、跳躍波動砲提早到迴旋式第一擊前 5.2 秒）後重產：
//   成敗、失誤、Bot 失誤數全部不變；結束時間：連續 574.5→676.6、P3 279.5→330.8、p3seed 37.0→41.5、隨機局 318.6→327.6（抽到兩次種子彈），p3spin 只有位置不同。
// blade-fix 分支暗之刃單手安全區改到王放下的手掌下（老闆實戰說法，P1／魔法陣共用）後重產：只有 run:cont:p1 三局的位置不同
//   （暗之刃站位不同，回原位後留下 0.05 m 內的差，#5 在 450 秒華容道換格時差一步），成敗、失誤、Bot 失誤數、結束時間全部不變，其他局完全相同。
// 刻意改變イディル改行為時才重產：UPDATE_BASELINE=1 npx vitest run tests/idyll-baseline.test.ts
import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { CATALOG } from '../src/drills/catalog';
import { DT, makeSession, seatOf } from './helpers';

const FILE = fileURLToPath(new URL('./fixtures/idyll-baseline.json', import.meta.url));

/** 一局的指紋：成功與否、失誤、Bot 失誤數、結束時間、所有人最後的位置，
 *  再加上全程 1/3、2/3 處（取整秒）所有人的位置：只看最後位置的話，中段（華容道、回到鑽石場地）的改變常常看不出來 */
function fingerprint(key: string, i: number, seed: number): string {
  const { al, role } = seatOf(i);
  const s = makeSession(key, al, role);
  const G = s.newGame(true, seed);
  const posOf = (): string => G.ents.map((e) => `${e.x.toFixed(3)},${e.y.toFixed(3)}${e.dead ? 'x' : ''}`).join(' ');
  // 每秒記一次位置（單項練習只有 20 秒上下），跑完再挑中途的兩個
  const snaps: string[] = [];
  for (let n = 0; n < 900 / DT && G.state !== 'end'; n++) {
    s.step(DT);
    if (G.t >= snaps.length + 1) snaps.push(posOf());
  }
  const mid = [1, 2].map((q) => Math.floor((snaps.length * q) / 3)).filter((k) => k > 0).map((k) => `@${k}s ${snaps[k - 1]}`);
  return [`${G.result?.ok ? 'ok' : 'ng'}`, G.fails.join('/'), `bot${G.botFails.length}`, `t${G.t.toFixed(3)}`, posOf(), ...mid].join('|');
}

const CASES: [string, number, number][] = [
  ...[0, 1, 2].map((k): [string, number, number] => ['run:cont:p1', k * 5, 2000 + k * 104729]),
  ...[0, 1, 2, 3].map((k): [string, number, number] => ['run:one:p3', k * 7 + 1, 2000 + k * 104729]),
  ...CATALOG.filter((m) => m.phase === 'p3').map((m, k): [string, number, number] => [m.id, k * 5 + 2, 3000 + k * 7919]),
  [`rand:r:5:${CATALOG.map((m) => m.id).join(',')}`, 3, 424242],
];

describe('イディル改固定種子結果與基準相同', () => {
  it(`${CASES.length} 局`, () => {
    const got: Record<string, string> = {};
    CASES.forEach(([key, i, seed]) => { got[`${key.slice(0, 40)} #${i} seed=${seed}`] = fingerprint(key, i, seed); });
    // 只有明確要求（UPDATE_BASELINE=1）才重寫基準檔；平時基準檔不見了就判失敗，免得悄悄產生新基準
    if (process.env.UPDATE_BASELINE === '1') {
      writeFileSync(FILE, JSON.stringify(got, null, 1) + '\n');
      return;
    }
    expect(existsSync(FILE), `找不到基準檔 ${FILE}；要重建請用 UPDATE_BASELINE=1 執行`).toBe(true);
    const base = JSON.parse(readFileSync(FILE, 'utf8')) as Record<string, string>;
    expect(Object.keys(got)).toEqual(Object.keys(base));
    const diff = Object.keys(base).filter((k) => base[k] !== got[k]).map((k) => `${k}\n  基準：${base[k].slice(0, 160)}\n  現在：${got[k].slice(0, 160)}`);
    expect(diff).toEqual([]);
  });
});
