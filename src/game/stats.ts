// 紀錄（localStorage）：各練習項目的成功次數、連續成功、最佳連續成功、最近 10 局，以及各機制的歷史成功率
import { store } from '../core/storage';
import { toOfficial } from '../core/names';

/**
 * best：最佳連續成功；recent：最近 10 局（1＝成功、0＝失敗，舊的在前）。
 * 這兩欄是後來加的：舊資料沒有 best 就用目前的連續成功當最佳，沒有 recent 就是空的（熟練度改看全部紀錄）。
 */
export interface DrillStat { ok: number; all: number; streak: number; best: number; recent: number[] }

/** 最近幾局算熟練度 */
export const RECENT_N = 10;

/** 熟練度：未練（沒打過）／練習中／熟練 */
export type Mastery = 'none' | 'learning' | 'mastered';
export const MASTERY_NAME: Record<Mastery, string> = { none: '未練', learning: '練習中', mastered: '熟練' };
/** 熟練的門檻：最近的局數至少 5 局、成功率 80% 以上，而且最佳連續成功至少 3 次 */
export const MASTERY_RULE = { minGames: 5, rate: 0.8, best: 3 } as const;

/** 舊資料補上新欄位（不改 localStorage，下次寫入時才存新格式） */
/** 數字壞掉（字串、NaN、負數、Infinity）一律當 0，畫面不會出現 NaN */
const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : 0);

function norm(s: Partial<DrillStat> | undefined): DrillStat {
  const o = s && typeof s === 'object' ? s : {};
  const all = num(o.all), ok = Math.min(num(o.ok), all), streak = Math.min(num(o.streak), all);
  const recent = Array.isArray(o.recent) ? o.recent.filter((v) => v === 0 || v === 1).slice(-RECENT_N) : [];
  return { ok, all, streak, best: Math.max(num(o.best), streak), recent };
}

/** 熟練度：最近 10 局夠 5 局就看最近，不夠（舊資料、剛開始練）就看全部紀錄 */
export function mastery(s: DrillStat): Mastery {
  if (!s.all) return 'none';
  const [n, ok] = s.recent.length >= MASTERY_RULE.minGames ? [s.recent.length, s.recent.filter((v) => v).length] : [s.all, s.ok];
  return n >= MASTERY_RULE.minGames && ok / n >= MASTERY_RULE.rate && s.best >= MASTERY_RULE.best ? 'mastered' : 'learning';
}

/** 這一局記錄後跟之前比：破了最佳連續成功（第 2 次以上才算）、剛升到熟練 */
export interface RecordResult { stat: DrillStat; newBest: boolean; nowMastered: boolean }
export interface MechStat { ok: number; all: number }

/** localStorage 的紀錄表（存壞了不是物件就當作空的） */
function allStats(): Record<string, Partial<DrillStat>> {
  const v = store.get<unknown>('stats', {});
  return v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, Partial<DrillStat>>) : {};
}

export function getDrillStat(drill: string): DrillStat {
  const st = allStats();
  return norm(Object.hasOwn(st, drill) ? st[drill] : undefined);
}

export function recordDrill(drill: string, ok: boolean): RecordResult {
  const st = allStats();
  const s = norm(Object.hasOwn(st, drill) ? st[drill] : undefined);
  const before = { best: s.best, m: mastery(s) };
  s.all++;
  if (ok) { s.ok++; s.streak++; } else s.streak = 0;
  s.best = Math.max(s.best, s.streak);
  s.recent = [...s.recent, ok ? 1 : 0].slice(-RECENT_N);
  st[drill] = s;
  store.set('stats', st);
  return { stat: s, newBest: ok && s.streak > before.best && s.streak >= 2, nowMastered: before.m !== 'mastered' && mastery(s) === 'mastered' };
}

/** 舊名稱（核爆、飆風…）的統計併到官方譯名 */
export const getMechStats = (): Record<string, MechStat> => {
  const raw = store.get<Record<string, MechStat>>('mechStats', {});
  const out: Record<string, MechStat> = {};
  Object.entries(raw).forEach(([k, s]) => {
    const n = toOfficial(k), o = out[n];
    out[n] = o ? { ok: o.ok + s.ok, all: o.all + s.all } : { ...s };
  });
  return out;
};

/** mech：本局每個機制「有沒有失誤」 */
export function recordMechs(mech: Record<string, boolean>): void {
  const st = getMechStats();
  Object.entries(mech).forEach(([k, failed]) => {
    const s = st[k] || { ok: 0, all: 0 };
    s.all++;
    if (!failed) s.ok++;
    st[k] = s;
  });
  store.set('mechStats', st);
}

/** 最常錯的 n 個機制：至少錯過一次，依失誤次數、再依成功率排序 */
export function worstMechs(n = 3): { mech: string; ok: number; all: number; rate: number }[] {
  return Object.entries(getMechStats())
    .map(([mech, s]) => ({ mech, ...s, rate: s.all ? s.ok / s.all : 1 }))
    .filter((s) => s.all > s.ok)
    .sort((a, b) => (b.all - b.ok) - (a.all - a.ok) || a.rate - b.rate)
    .slice(0, n);
}

export function clearMechStats(): void {
  store.set('mechStats', {});
}
