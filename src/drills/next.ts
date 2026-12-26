// 結算卡的「下一步」：依這局的結果建議 1 個主按鈕、最多 2 個次按鈕（純函式，見 tests/next.test.ts）。
// 規則見 AI工作站/產出/2026-12-25_暗黑之雲使用者流程/設計方案.md 的 M2。
import type { Alliance, Role } from '../core/constants';
import { keyFor, type Strategy } from '../core/strategy';
import { DRILLS, WEAK_PREFIX, getDrill } from './index';
import { singles } from './singles';
import { parseRun, runKey, type Phase } from './run';
import { parseRand } from './random';
import { unrelated } from './relevance';

export type NextAct =
  | { kind: 'self' } // 同一局自己練（同一個種子）
  | { kind: 'demo' } // 同一局看示範
  | { kind: 'retry' } // 換一局（新的種子，起點不變）
  | { kind: 'drill'; key: string } // 換練習項目（イディル改的 key，套用打法前綴在呼叫端）
  | { kind: 'from'; t: number } // 同一局從 t 開始練
  | { kind: 'weak'; keys: string[] } // 只練這幾個機制（弱點練習）
  | { kind: 'verify' }; // 改用失誤不停，再打一次

export interface NextBtn { label: string; act: NextAct }

export interface NextInput {
  /** 練習項目（不含打法前綴） */
  key: string;
  strategy: Strategy;
  al: Alliance;
  role: Role;
  auto: boolean;
  ok: boolean;
  failMode: 'stop' | 'continue';
  /** 這個練習項目目前連續成功幾次（含這局） */
  streak: number;
  /** 這局失誤的機制對到的單練 key（去重複） */
  failKeys: string[];
  /** 第一個失誤的起點與名稱（「從第一個失誤開始練（0:42 火光）」） */
  firstFail?: { t: number; name: string };
}

/** 單一機制的兩列（和頁首按鈕順序相同）：P2／P4 魔法陣、P3 華容道（時間軸 1／2 在階段列，不算機制） */
const mechRows = (): string[][] => [
  Object.keys(singles),
  Object.keys(DRILLS).filter((k) => DRILLS[k].group === 'p2'),
];

/** 同一列的下一個機制（跳過跟座位無關的）；這列最後一個就接下一列第一個 */
export function nextMech(key: string, s: Strategy, al: Alliance, role: Role): string | null {
  const rows = mechRows();
  const r = rows.findIndex((x) => x.includes(key));
  if (r < 0) return null;
  const flat = rows.slice(r).flat();
  return flat.slice(flat.indexOf(key) + 1).find((k) => !unrelated(k, al, role, s)) ?? null;
}

/** 單一階段的下一段：P1 → P2／P4 魔法陣 → P3 華容道 → 改成從 P1 連續打到最後 */
const NEXT_PHASE: Record<Phase, { key: string; label: string }> = {
  p1: { key: runKey('one', 'p2'), label: 'P2／P4 魔法陣' },
  p2: { key: runKey('one', 'p3'), label: 'P3 華容道' },
  p3: { key: runKey('cont', 'p1'), label: '從 P1 連續打到最後' },
  p4: { key: runKey('cont', 'p1'), label: '從 P1 連續打到最後' },
};

const AGAIN: NextBtn = { label: '再練一次（R）', act: { kind: 'retry' } };
const DEMO: NextBtn = { label: '看示範', act: { kind: 'demo' } };

export function nextSteps(i: NextInput): NextBtn[] {
  if (i.auto) {
    return [
      { label: '自己練這一局', act: { kind: 'self' } },
      { label: '再看一次', act: { kind: 'demo' } },
      { label: '換一局自己練', act: { kind: 'retry' } },
    ];
  }
  const run = parseRun(i.key), other = !!parseRand(i.key) || i.key.startsWith(WEAK_PREFIX);
  if (!i.ok) {
    // 失誤即停會先進失誤分析卡；走到結算卡的失敗是失誤不停
    const out: NextBtn[] = [];
    if (i.firstFail) out.push({ label: `從第一個失誤開始練（${i.firstFail.name}）`, act: { kind: 'from', t: i.firstFail.t } });
    else out.push(AGAIN);
    if (i.failKeys.length && !i.key.startsWith(WEAK_PREFIX)) out.push({ label: `只練這次錯的（${i.failKeys.length} 招）`, act: { kind: 'weak', keys: i.failKeys } });
    out.push(DEMO);
    return out.slice(0, 3);
  }
  if (run) {
    if (run.mode === 'cont') return [{ label: '再練一次（R）', act: { kind: 'retry' } }, i.failMode === 'stop' ? { label: '改用失誤不停驗收', act: { kind: 'verify' } } : DEMO];
    const n = NEXT_PHASE[run.start];
    const out: NextBtn[] = [{ label: `接著練：${n.label}`, act: { kind: 'drill', key: n.key } }, AGAIN];
    if (run.start !== 'p4') out.push({ label: '從這段連續打到最後', act: { kind: 'drill', key: runKey('cont', run.start) } });
    return out;
  }
  // 只練一套時間軸（階段列的時間軸 1／2）：時間軸 1 → 時間軸 2 → P3 華容道
  if (i.key === 'tl1') return [{ label: '接著練：時間軸 2', act: { kind: 'drill', key: 'tl2' } }, AGAIN];
  if (i.key === 'tl2') return [{ label: '接著練：P3 華容道', act: { kind: 'drill', key: runKey('one', 'p3') } }, AGAIN];
  if (other) return [AGAIN, DEMO];
  const nk = nextMech(i.key, i.strategy, i.al, i.role);
  if (!nk) return [AGAIN, DEMO];
  const nb: NextBtn = { label: `下一招：${getDrill(keyFor(i.strategy, nk)).name}`, act: { kind: 'drill', key: nk } };
  return i.streak >= 3 ? [nb, AGAIN] : [AGAIN, nb];
}
