// 時間軸起點：顯示文字（一律用招式時間，例如「從 0:30 暗之大氾濫開始（提前 2 秒進場）」）、
// 記住每個練習項目上次的起點（重新整理後準備卡顯示「上次練到…・從這裡繼續」）、第一次進站的座位確認旗標。
import { fmtT } from '../core/format';
import { store } from '../core/storage';
import type { SeqItem } from './state';

/** 從某個機制開始時，提前幾秒交還控制（session.ts 的 fastForward 用同一個值） */
export const START_LEAD = 2;

/** 時間軸標籤去掉括號說明與【】，例：「暗之大氾濫（強制團滅）」→「暗之大氾濫」 */
export const shortLabel = (label: string): string => label.replace(/[【】]/g, '').replace(/（.*$/, '').replace(/←.*$/, '').trim();

export interface StartInfo {
  /** 招式時間（秒），和時間軸那一列寫的一樣 */
  t: number;
  /** 招式名（短）；對不到時間軸就是空字串 */
  name: string;
  /** 所在階段，例如「P3」；不是階段練習就是空字串 */
  phase: string;
  /** 攥魂之手這類「結束前 10 秒開始」的起點：寫「〇〇前 10 秒」 */
  before?: number;
}

/** 起點 t 對到時間軸的哪一列（失誤卡的起點可能是攥魂之手結束前 10 秒） */
export function startInfo(seq: readonly SeqItem[], t: number): StartInfo {
  const hit = seq.find((s) => !s.emb && Math.abs(s.t - t) < 0.01) ?? seq.find((s) => Math.abs(s.t - t) < 0.01);
  const emb = hit ? null : seq.find((s) => s.emb && Math.abs(s.t - 10 - t) < 0.01);
  const ph = seq.filter((s) => s.label.startsWith('【') && s.t <= t + 0.01).pop();
  const phase = ph ? (/P[1-4]/.exec(ph.label)?.[0] ?? '') : '';
  if (hit) return { t, name: shortLabel(hit.label), phase };
  if (emb) return { t, name: shortLabel(emb.label), phase, before: 10 };
  return { t, name: '', phase };
}

/** 「0:30 暗之大氾濫」／「1:20 攥魂之手前 10 秒」 */
export const startName = (s: StartInfo): string => `${fmtT(s.t)}${s.name ? ` ${s.name}${s.before ? `前 ${s.before} 秒` : ''}` : ''}`;

/** 完整寫法：「從 0:30 暗之大氾濫開始（提前 2 秒進場）」 */
export function startPhrase(s: StartInfo): string {
  const lead = Math.min(START_LEAD, s.t);
  return `從 ${startName(s)}${s.name ? '' : ' '}開始${lead > 0 ? `（提前 ${Math.round(lead * 10) / 10} 秒進場）` : ''}`;
}

/** 上次的起點（每個練習項目各存一筆）：seed 一起存，繼續時是同一局 */
export interface LastStart { t: number; seed: number; name: string; phase: string; before?: number }
type LastMap = Record<string, LastStart>;

export const getLastStart = (drill: string): LastStart | null => store.get<LastMap>('startAt', {})[drill] ?? null;

export function saveLastStart(drill: string, v: LastStart): void {
  const m = store.get<LastMap>('startAt', {});
  m[drill] = v;
  store.set('startAt', m);
}

export function clearLastStart(drill: string): void {
  const m = store.get<LastMap>('startAt', {});
  if (!(drill in m)) return;
  delete m[drill];
  store.set('startAt', m);
}

/** 第一次進站：還沒確認過座位（按過任何開始，或在頁首改過座位，就算確認過） */
// 這版以前就練過的人（有練習紀錄）當作已經確認過，不再顯示第一次的座位選擇
export const seatConfirmed = (): boolean => store.get('seatOk', false) || Object.keys(store.get<Record<string, unknown>>('stats', {})).length > 0;
export const confirmSeat = (): void => { if (!seatConfirmed()) store.set('seatOk', true); };
/** 看過示範了沒（第一次來的準備卡建議先看示範；已經有練習紀錄的老玩家也當作看過） */
export const demoSeen = (): boolean => store.get('demoSeen', false) || Object.keys(store.get<Record<string, unknown>>('stats', {})).length > 0;
export const markDemoSeen = (): void => { if (!store.get('demoSeen', false)) store.set('demoSeen', true); };
