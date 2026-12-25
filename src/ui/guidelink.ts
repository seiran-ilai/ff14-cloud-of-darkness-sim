// 模擬器 → 機制教學的連結：帶上目前在練的機制（教學頁開場依 #k-<段落> 或 #t-<時間軸> 直接跳過去）。
// 模擬器與教學頁用同名分頁（window.name）：兩邊各只開一個分頁，來回點不會越開越多。
import { baseKey, type Strategy } from '../core/strategy';
import { singles } from '../drills/singles';
import { p3singles } from '../drills/p3singles';
import { parseRun } from '../drills/run';
import type { SeqItem } from '../game/state';

export const SIM_WINDOW = 'cod-sim';
export const GUIDE_WINDOW = 'cod-guide';

/** 教學頁的單元（和 guide.ts 的 GROUPS 相同） */
const GUIDE_KEYS = (): string[] => ['opener', ...Object.keys(singles), 'p2open', 'p2grid', ...Object.keys(p3singles)];

/** 魔法陣這一局抽到哪一套時間軸（看時間軸的階段標題），抽不到就時間軸 1 */
const tlOf = (seq: readonly SeqItem[] | undefined, phase: string): string =>
  seq?.find((s) => s.label.startsWith(`【${phase}`) && s.label.includes('時間軸 2')) ? 'tl2' : 'tl1';

export function guideAnchor(drill: string, seq?: readonly SeqItem[]): string {
  const k = baseKey(drill), run = parseRun(k);
  if (run) {
    if (run.start === 'p1') return '#k-opener';
    if (run.start === 'p3') return '#k-p2open';
    return `#t-${tlOf(seq, run.start === 'p2' ? 'P2' : 'P4')}`;
  }
  if (k === 'tl1' || k === 'tl2') return `#t-${k}`;
  return GUIDE_KEYS().includes(k) ? `#k-${k}` : '';
}

export const guideHref = (drill: string, s: Strategy, seq?: readonly SeqItem[]): string => `./guide.html?strategy=${s}${guideAnchor(drill, seq)}`;
