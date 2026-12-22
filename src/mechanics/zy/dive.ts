/*
 * 潛地式波動砲（子言+MMW）。點名、追擊、判定和イディル改共用 mechanics/p2/swap.ts，只換站位：
 * 詠唱時每角 T 站角落格逆時針側那格、H 站橫向凸出格、D 站縱向凸出格（照本人職能，core/zyPositions.ts zySwapInCell）。
 * 被點的人順時針跑一圈，停在原本 T 的那格；同角坦克等被點的人跑遠後補到被點的人原本的凸出格。T 自己被點就跑完回原位。
 * T 的格子在外圈上：前一角被點的人跑過來之前，T 已經補位離開（前一角的人約 2 秒後才到）。
 */
import { roleType } from '../../core/constants';
import { center } from '../../core/p2';
import { zySwapInCell, zyBehindCell } from '../../core/zyPositions';
import type { Entity, GameState } from '../../game/state';
import { dive, type DiveOpts } from '../p2/swap';

// 換位不是同職能互換（core/zyPositions.ts ZY_SWAP_PAIRS）：照本人職能，不照座位
const typeOf = (e: Entity): 'T' | 'H' | 'D' => ({ tank: 'T', heal: 'H', dps: 'D' } as const)[roleType(e.role)];

export const ZY_DIVE: DiveOpts = {
  pre: (e, k) => zySwapInCell(k, typeOf(e)),
  runEnd: (_tg, k) => center(zyBehindCell(k)),
  fill: (tg, k, members) => {
    if (typeOf(tg) === 'T') return null;
    const tk = members.find((e) => e !== tg && typeOf(e) === 'T');
    return tk ? { who: tk, to: zySwapInCell(k, typeOf(tg)) } : null;
  },
  tip: '內場每角點 1 人。詠唱時 T 站角落格逆時針側那格、H 站橫向凸出格、D 站縱向凸出格；被點的人詠唱結束就順時針跑一圈，停在 T 那格，同角坦克補到他的凸出格',
};

export const zyDive = (G: GameState, t0: number): number => dive(G, t0, ZY_DIVE);
