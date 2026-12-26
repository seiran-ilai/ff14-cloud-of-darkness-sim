// 分享這局：網址帶練習項目、打法、座位、種子、起點，別人打開會停在同一局的準備卡。
// 網址格式（固定，之後只能加參數、不能改名）：
//   index.html?strategy=zy&drill=run:one:p3&al=A&role=D3&seed=123456&at=240
//   strategy：idyll／zy（舊的 ?strategy= 連結照舊能用，只帶這個就只換打法）
//   drill：練習項目 key，不含打法前綴「zy:」（帶了前綴也接受，沒有 strategy 時照前綴決定打法）
//   al／role：座位；seed：這局的種子（0～4294967295）；at：起點秒數（從頭開始就不帶）
// 缺任何一個必要參數（drill、al、role、seed）或值不對：整組不用，照一般方式開啟（打法參數另外處理）。
import { ALS, ROLES, type Alliance, type Role } from '../core/constants';
import { baseKey, strategyOfKey, ZY_PREFIX, type Strategy } from '../core/strategy';
import { DRILLS, WEAK_PREFIX } from '../drills';
import { singles } from '../drills/singles';
import { parseRun } from '../drills/run';
import { parseRand } from '../drills/random';

export interface ShareInfo { strategy: Strategy; drill: string; al: Alliance; role: Role; seed: number; at: number }

/** 分享連結會用到的參數名（套用後從網址拿掉，只留 strategy） */
export const SHARE_KEYS = ['drill', 'al', 'role', 'seed', 'at'] as const;

/** 不含打法前綴的練習項目 key 是不是真的存在（getDrill 遇到不認得的 key 會默默換成時間軸 1，所以要先檢查） */
export function isDrillKey(k: string): boolean {
  if (DRILLS[k] || parseRun(k) || parseRand(k)) return true;
  if (k.startsWith(WEAK_PREFIX)) { const ks = k.slice(WEAK_PREFIX.length).split(','); return ks.length > 0 && ks.every((x) => !!singles[x]); }
  return false;
}

/** 網址的查詢字串（不含「?」） */
export function shareQuery(s: ShareInfo): string {
  const q = new URLSearchParams({ strategy: s.strategy, drill: baseKey(s.drill), al: s.al, role: s.role, seed: String(s.seed >>> 0) });
  if (s.at > 0) q.set('at', String(Math.round(s.at * 100) / 100));
  return q.toString();
}

/** 完整網址（同一頁，換掉查詢字串、拿掉 #） */
export function shareUrl(href: string, s: ShareInfo): string {
  const u = new URL(href);
  u.search = shareQuery(s);
  u.hash = '';
  return u.toString();
}

/** 解析網址的查詢字串；不是分享連結（或值不對）就回傳 null */
export function parseShare(search: string): ShareInfo | null {
  let q: URLSearchParams;
  try { q = new URLSearchParams(search); } catch { return null; }
  const raw = q.get('drill'), al = q.get('al'), role = q.get('role'), seedS = q.get('seed');
  if (!raw || !al || !role || seedS == null) return null;
  const k = baseKey(raw);
  if (!isDrillKey(k)) return null;
  if (!(ALS as readonly string[]).includes(al) || !(ROLES as readonly string[]).includes(role)) return null;
  if (!/^\d{1,10}$/.test(seedS) || Number(seedS) > 0xffffffff) return null;
  const st = q.get('strategy'), strategy: Strategy = st === 'zy' || st === 'idyll' ? st : raw.startsWith(ZY_PREFIX) ? strategyOfKey(raw) : 'idyll';
  const atS = q.get('at'), at = atS != null && /^\d+(\.\d+)?$/.test(atS) ? Number(atS) : 0;
  return { strategy, drill: (strategy === 'zy' ? ZY_PREFIX : '') + k, al: al as Alliance, role: role as Role, seed: Number(seedS), at };
}

/** 套用之後把分享參數從網址拿掉（只留 strategy），之後重新整理或換練習不會又跳回那一局 */
export function stripShare(href: string): string {
  const u = new URL(href);
  SHARE_KEYS.forEach((k) => u.searchParams.delete(k));
  return u.toString();
}
