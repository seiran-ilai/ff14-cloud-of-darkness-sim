// P3 華容道練習：開場、全段、格子刷新（程式裡沿用 p2 命名）
import type { BriefCard, Drill, GameState } from '../game/state';
import { at, alertMsg, seqAdd } from '../game/state';
import { good, warn } from '../game/results';
import { zoneE, homeE } from '../core/p2';
import { npcs } from '../game/bots';
import { hurtPlayer } from '../game/results';
import { p2Walkable } from '../game/p2state';
import { greatDeluge } from '../mechanics/greatDeluge';
import { enterP2 } from '../mechanics/p2/enter';
import { domain } from '../mechanics/p2/domain';
import { DOMAIN, P3, POSTSWAP, PRESWAP, WAVEBALL, DELUGE, TRIPLE, GREAT_DELUGE, ATOMOS } from '../core/tuning';
import { triple } from '../mechanics/p2/triple';
import { waveball } from '../mechanics/p2/waveball';
import { curse } from '../mechanics/p2/curse';
import { sbDeluge } from '../mechanics/p2/seeds';
import { type ChargeKind } from '../mechanics/p2/charge';
import { type FearKind } from '../mechanics/p2/fear';
import { jump, spinJumpAt } from '../mechanics/p2/spin';
import { impale, vanish } from '../mechanics/p2/swap';
import { deluge } from '../mechanics/deluge';
import { allSettle } from '../mechanics/p2/common';
import { flowHtml } from './mechinfo';
import { fearS, thornS, chargeS, swapS, tripleS, seedsS, spinS, jumpS, diveS, waveball1S } from './strat';
import { zyWave2 } from '../mechanics/zy/art';
import { atomosWave } from '../mechanics/p2/atomos';

/**
 * P3 華容道開場：暗之大氾濫進 P3 → 深暗領域 → 三重暗之戰技＋波動球。
 * t0＝暗之大氾濫開始詠唱；回傳最後判定的時間。秒數照 cactbot（core/tuning.ts PRESWAP，錨點＝暗之大氾濫判定）。
 */
export function p3Open(G: GameState, t0: number): number {
  const P = G.player;
  // 暗之大氾濫：詠唱中先跑到 P3 站位，詠唱完場地才變化
  at(G, t0, () => {
    npcs(G).forEach((e) => { e.mt = homeE(e); e.buffs.sprint = G.t + 7; });
    if (!G.auto) G.hints = [{ ...homeE(P), r: 1.2, label: '華容道站位' }];
  });
  const tF = greatDeluge(G, t0, '進入 P3 華容道', () => {
    enterP2(G, true);
    G.hints = [];
    if (!P.dead && !p2Walkable(G.p2!, P)) {
      hurtPlayer(G, '暗之大氾濫', '場地變化時沒有站在華容道的地板上，掉了下去', true, { ...homeE(P), r: 1.2, label: '你的華容道站位' });
    }
  });
  const X = PRESWAP;
  // 阿托莫斯第 1 次：進入華容道時（cactbot --adds targetable--）
  atomosWave(G, tF + ATOMOS.w1);
  domain(G, tF + X.domain - DOMAIN.cast);
  // 三重暗之戰技第一擊在出塔後 1 秒；塔判定在三擊打完之後
  const last = triple(G, tF + X.triple - TRIPLE.cast);
  const end = waveball1S(G, tF + X.ballOn - WAVEBALL.cast, last, X.tower - X.ballOn);
  allSettle(G, end + 0.3);
  return end;
}

/**
 * P3 華容道全段（攻略順序，docs/p2-strategy.md 第 3 節；秒數照 cactbot：換位前 PRESWAP、換位後 POSTSWAP）：
 * 開場 → 恐懼之雲 → 波動的詛咒 → 種子彈 → 恐懼之雲 → 荊棘叢生＋小王暗之氾濫 → 凝聚式／分散式
 * → 跳躍波動砲＋迴旋式 → 磔殺 → 混沌迫近 → 波動的詛咒 2 回 → 波動球 2 回＋跳躍波動砲 → 深暗領域 → 潛地式＋三重暗之戰技（只有分攤）
 * → 恐懼之雲 → 跳躍波動砲 → 分散式／凝聚式（和第一次相反）→ 小王暗之氾濫 → 雲散 → 暗之氾濫（場地恢復）。
 * 回傳暗之氾濫結束的時間（連續模式接 P4）。
 * 子言+MMW（G.strategy＝'zy'）：順序相同，恐懼之雲／種子彈／荊棘叢生／凝聚式／分散式／迴旋式／跳躍波動砲／換位／
 * 換位後戰技／潛地式照子言站位，開場第一次波動球照子言（Dz）分配塔格（drills/strat.ts）；
 * 招式和時間兩套打法完全相同，只有站位不同（換位後波動球＋跳躍波動砲用 mechanics/zy/art.ts zyWave2）。
 * TODO(確認)：子言打法未確認——波動的詛咒、磔殺、小王暗之氾濫、雲散子言單檔版沒有寫，照イディル改的位置與時間排。
 */
export function p3Seg(G: GameState, t0: number): number {
  const zy = G.strategy === 'zy';
  // 換位前照 cactbot 的相對時間（core/tuning.ts PRESWAP；F＝暗之大氾濫判定）
  const F = t0 + GREAT_DELUGE.cast, Y = PRESWAP;
  p3Open(G, t0);
  // 換位前的兩次恐懼之雲一定是環形、十字各一次（順序隨機）
  const fear1: FearKind = G.rng.chance(0.5) ? 'ring' : 'cross';
  fearS(G, F + Y.fear1 - P3.fear.cast, fear1);
  // 阿托莫斯第 2 次：第一次恐懼之雲之後；第 3 次：磔殺開始詠唱（詛咒 97 秒那發之後）
  atomosWave(G, F + ATOMOS.w2);
  atomosWave(G, F + ATOMOS.w3);
  const c1 = curse(G, F + Y.curse - P3.curse.cast, [7, 33, 97]);
  // 種子點名在第一次詛咒（7 秒）放完之後，外場被點的人才不會邊走邊放詛咒
  seedsS(G, F + Y.seed - P3.seed.cast);
  // 照舊抽一次但不用結果：後面招式用到的亂數和修改前相同
  G.rng.chance(0.5);
  fearS(G, F + Y.fear2 - P3.fear.cast, fear1 === 'ring' ? 'cross' : 'ring');
  const e = F + Y.thorn - P3.thorn.cast;
  thornS(G, e);
  sbDeluge(G, e + 2);
  const first: ChargeKind = G.rng.chance(0.5) ? 'charge' : 'spread';
  chargeS(G, F + Y.charge - (first === 'charge' ? P3.charge.cast : P3.spread.cast), first);
  const h = F + Y.spin - P3.spin.cast;
  const spinEnd = spinS(G, h);
  // 外場先躲跳躍波動砲（兩發），接著和內場一起躲迴旋式；磔殺在迴旋式之後（cactbot）
  jumpS(G, spinJumpAt(h));
  impale(G, F + Y.impale - P3.impale.cast);
  // 第一次詛咒最長 97 秒：全部放完才換位（換位前上的詛咒不會留到換位後）
  const i = Math.max(F + Y.swap - P3.swap.cast, spinEnd + 3.4, c1 + 3);
  swapS(G, i);
  // 換位後照 cactbot 的相對時間（core/tuning.ts POSTSWAP；S＝混沌迫近判定）。王的時間軸兩套打法相同，子言只換外場站位
  const S = i + P3.swap.cast, X = POSTSWAP;
  const c2 = curse(G, S + X.curse - P3.curse.cast, [25, 56, 104]);
  const jT = S + X.jumpHit - 4, wT = S + X.ballOn - WAVEBALL.cast, soak = X.tower - X.ballOn;
  if (zy) zyWave2(G, wT, jT, soak); else waveball(G, wT, jump(G, jT) + 0.5, ['MT', 'H2', 'D1'], { soak });
  domain(G, S + X.domain - DOMAIN.cast);
  diveS(G, S + X.dive - P3.dive.cast - P3.dive.lag);
  // 三重暗之戰技和潛地式的追擊重疊（cactbot：追擊 +53.3 起、第一擊 +56.2）：被點的人跑一圈時經過直條走靠王那一側，
  // 其他人不換格、在格子裡站到單手球打不到的位置（swap.ts lanePath、triple.ts inCell）；跑完一圈（約 +63.8）潛地式自己送回座位。
  // 詛咒 56 秒那一發（S+67.9）在最後一擊之後：放完詛咒才整理一次，免得外場走進別人的扇形
  const tEnd = tripleS(G, S + X.triple - TRIPLE.cast, true);
  // 阿托莫斯第 4 次：換位後的三重暗之戰技結束
  atomosWave(G, S + ATOMOS.w4);
  allSettle(G, Math.max(tEnd, S + X.curse + 56) + 0.3);
  fearS(G, S + X.fear - P3.fear.cast);
  jumpS(G, S + X.jump2Hit - 4);
  const kind2: ChargeKind = first === 'charge' ? 'spread' : 'charge';
  chargeS(G, S + X.charge - (kind2 === 'charge' ? P3.charge.cast : P3.spread.cast), kind2);
  sbDeluge(G, S + X.sbDeluge);
  // 第二次波動的詛咒最後一發（104 秒）在雲散之前
  const p = Math.max(S + X.vanish - P3.vanish.cast, c2 - P3.vanish.cast + 1);
  vanish(G, p);
  return deluge(G, Math.max(S + X.flood, p + P3.vanish.cast + 4) - DELUGE.cast, false);
}

export const P3_BRIEF = '<ul class="bpts"><li>分組：內場 12 人（B 隊伍＋A／C 的 ST、H1）、西平臺 A、東平臺 C。</li>'
  + '<li>內場每格只能站 1 人，連續站 45 秒會消失：平時在自己的區域換格刷新。</li>'
  + '<li>暗之大氾濫詠唱時先跑到華容道站位（綠圈），腳下沒地板會掉下去。</li></ul>'
  + flowHtml(['深暗領域', '三重暗之戰技＋波動球（踩塔）', '恐懼之雲', '波動的詛咒', '種子彈 → 恐懼之雲', '荊棘叢生＋小王暗之氾濫（插言）',
    '凝聚式／分散式波動砲', '迴旋式＋跳躍波動砲', '磔殺', '混沌迫近（換位）', '波動的詛咒 2 回 → 波動球 2 回＋跳躍波動砲', '深暗領域', '潛地式波動砲＋三重暗之戰技',
    '恐懼之雲 → 跳躍波動砲', '分散式／凝聚式（和第一次相反）', '小王暗之氾濫 → 雲散 → 暗之氾濫']);

/** 華容道說明卡共用的句子 */
export const P3_SIM = '華容道的部分數值是估計值，例如荊棘的拉斷距離。';
export const P3_GROUPS = ['內場：B 隊全員，加上 A、C 隊的 ST 和 H1，共 12 人。', '外場：A 隊其餘 6 人在西平臺，C 隊其餘 6 人在東平臺。'];
export const P3_DROP = '暗之大氾濫詠唱時，跑到華容道的站位（綠圈）。腳下沒地板會掉下去。';
/** 阿托莫斯（P3 全段、華容道開場的說明卡） */
export const P3_ATOMOS = '阿托莫斯：外場環狀地板的四個斜角各出 1 隻（華容道共 4 次），各平臺 <b>D3 打北邊、D4 打南邊</b>那隻，15 秒內打掉。打掉後的傳送區不要踩。';
export const P3_ATOMOS_SIM = '阿托莫斯：攻略只寫外場遠程 DPS 打，北／南的分工是模擬器自訂。傳送區是簡化版，踩到只記失誤，不會真的傳送。站在射程 25 m 內就算在打，估計 4 秒打掉。';
export const P3_GRID = '每格只能站 1 人。同一格站滿 <b>45 秒</b>會消失，平時要在自己的區域換格。';
/** 華容道的招式順序（流程清單：只放官方名） */
export const P3_FLOW = ['深暗領域', '三重暗之戰技', '波動球', '恐懼之雲', '波動的詛咒', '種子彈', '恐懼之雲', '荊棘叢生', '小王暗之氾濫', '凝聚式波動砲／分散式波動砲',
  '迴旋式波動砲', '跳躍波動砲', '磔殺', '混沌迫近', '波動的詛咒', '波動球', '跳躍波動砲', '深暗領域', '潛地式波動砲', '三重暗之戰技', '恐懼之雲', '跳躍波動砲', '分散式波動砲／凝聚式波動砲', '小王暗之氾濫', '雲散', '暗之氾濫'];

/** P3 華容道的說明卡（イディル改；子言版見 zy.ts ZY_P3_CARD） */
export const P3_CARD: BriefCard = {
  lead: '場地變成井字格。內場 12 人在格子上換格躲招，外場 12 人在東西兩側的平臺打小王。',
  todo: {
    all: [P3_DROP],
    in: [P3_GRID, '荊棘叢生連線時，北半、南半各一對（多半是坦克），沿橫條跑到<b>東西兩端</b>。'],
    out: ['波動的詛咒快結束時，<b>面向場外</b>。扇形打到人就算失誤。', '小王詠唱暗之氾濫時，外場 MT 用<b>插言</b>打斷。'],
  },
  flow: P3_FLOW,
  more: [...P3_GROUPS, P3_ATOMOS],
  sim: [P3_SIM, P3_ATOMOS_SIM],
  seatSwap: 'idyll',
};

/** 格子自由練習的長度（秒）：超過 45 秒，一定要刷新 */
const GRID_SECS = 70;

export const p2: Record<string, Drill> = {
  p2open: {
    group: 'p2',
    name: '華容道開場',
    sub: '深暗領域 → 戰技＋塔',
    brief: P3_BRIEF,
    card: {
      lead: '進入華容道：深暗領域之後，小王放三重暗之戰技，王同時放波動球。',
      todo: {
        all: [P3_DROP],
        in: ['單手球：靠那一側的人換到打不到的格子。', '三擊結束後，踩自己角落的塔格。'],
        out: ['詠唱中<b>記住三個球的順序</b>。', '踩塔：MT／D1／D3 踩 12／9 點，H2／D2／D4 踩 6／3 點。'],
      },
      flow: ['暗之大氾濫', '深暗領域', '三重暗之戰技', '波動球'],
      more: [...P3_GROUPS, P3_ATOMOS],
      sim: [P3_SIM, P3_ATOMOS_SIM],
    },
    info: ['暗之大氾濫', '深暗領域', '阿托莫斯', '三重暗之戰技', '波動球'],
    setup(G) {
      const end = p3Open(G, 1);
      at(G, end + 1.5, () => { G.endT = G.t; });
    },
  },
  p2grid: {
    group: 'p2',
    name: '格子刷新',
    sub: `內場自由練習 ${GRID_SECS} 秒`,
    brief: '<ul class="bpts"><li>每格只能站 1 人：連續站 <b>40 秒變紅、45 秒消失</b>；離開格子站立時間就刷新。</li>'
      + '<li>兩人以上碰到同一格，1 秒後消失。判定圈碰到格子就算站在上面，換格時不要貼到別人的格子。</li>'
      + '<li>平時在自己的區域換格刷新（刷新時不要進交叉格）。</li>'
      + '<li>外場座位沒有格子：請選 B 隊伍、或 A／C 隊伍的 ST、H1。</li></ul>',
    card: {
      lead: '內場格子的自由練習：每格只能站 1 人，站太久會消失。',
      todo: {
        in: ['同一格連續站 <b>40 秒變紅、45 秒消失</b>。離開格子就重新計時。', '兩人碰到同一格，1 秒後格子就消失。換格時不要貼到別人的格子。', '平時在自己的區域換格，不要進交叉格。'],
        out: ['你的座位在外場，沒有格子。請選 B 隊，或 A／C 隊的 ST、H1。'],
      },
    },
    setup(G) {
      enterP2(G);
      seqAdd(G, 0, '格子刷新練習');
      const inner = zoneE(G.player) === 'in';
      at(G, 0.5, () => alertMsg(G, inner ? `同一格站滿 45 秒會消失：記得換格刷新（練習 ${GRID_SECS} 秒）` : '你的座位在外場，沒有格子', 3));
      at(G, GRID_SECS, () => {
        if (G.player.dead) return;
        if (inner) good(G, '格子', `撐過 ${GRID_SECS} 秒，格子沒有消失`);
        else warn(G, '格子', '你的座位在外場，這個練習請換內場座位');
        G.endT = G.t + 0.5;
      });
    },
  },
};
