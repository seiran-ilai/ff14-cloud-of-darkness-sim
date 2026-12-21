/*
 * 跳躍波動砲（子言+MMW）。小王位置、扇形、判定和イディル改共用 mechanics/p2/spin.ts，只換外場站位：
 * MT／D1／D3 往北、H2／D2／D4 往南；正側＝先站兩側、第一發後進正面；側正相反（core/zyPositions.ts zyJumpSpot）。
 */
import { P3 } from '../../core/tuning';
import { roleE } from '../../core/p2';
import { zyJumpSpot } from '../../core/zyPositions';
import type { GameState } from '../../game/state';
import { jump, type JumpOpts, type JumpOrder } from '../p2/spin';

export const ZY_JUMP: JumpOpts = {
  spot: (e, side, zone) => zyJumpSpot(side, roleE(e), zone, P3.jump.f),
  tip: '（MT／D1／D3 北、H2／D2／D4 南）',
};

export const zyJump = (G: GameState, t0: number, order?: JumpOrder): number => jump(G, t0, order, ZY_JUMP);
