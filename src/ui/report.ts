// 錯誤回報：按「回報錯誤」開新分頁到 GitHub 的新 issue 頁，網址參數預先帶入版本、打法、練習、座位等欄位。
// 欄位名稱對應 .github/ISSUE_TEMPLATE/bug.yml 的 id（GitHub issue form 用 ?欄位id=值 預填）。
// 只帶模擬器狀態與瀏覽器資訊，不帶個人資料；不會自動送出，要玩家自己在 GitHub 按送出。
import { APP_VERSION, RELEASE_LABEL } from '../core/version';
import { STRATEGY_NAME, type Strategy } from '../core/strategy';
import type { Alliance, Role } from '../core/constants';
import { fmtT } from '../core/format';
import { tagText } from '../game/results';
import { getDrill } from '../drills';
import type { Session } from '../game/session';

export const REPO = 'https://github.com/seiran-ilai/ff14-cloud-of-darkness-sim';
export const ISSUE_NEW = `${REPO}/issues/new`;
export const THREADS = 'https://www.threads.net/@ilainosu.ffxiv';
/** 網址總長上限（GitHub 與瀏覽器能接受的安全範圍） */
export const MAX_URL = 8000;

export interface ReportInfo {
  strategy: Strategy;
  /** 練習名稱（畫面上看到的），例如「整段練習・P1」 */
  drill?: string;
  /** 練習的內部代號，方便重現 */
  drillKey?: string;
  al?: Alliance;
  role?: Role;
  seed?: number;
  /** 回報這局：這局的失誤清單 */
  fails?: string[];
  /** 從哪個頁面回報（模擬器／教學頁） */
  page?: string;
}

export interface EnvInfo { ua: string; screen: string }

export const envInfo = (): EnvInfo => ({
  ua: typeof navigator === 'undefined' ? '' : navigator.userAgent,
  screen: typeof window === 'undefined' ? '' : `視窗 ${window.innerWidth}×${window.innerHeight}・螢幕 ${window.screen?.width ?? 0}×${window.screen?.height ?? 0}・縮放 ${window.devicePixelRatio || 1}`,
});

/** 預填欄位（順序＝表單順序） */
export function issueFields(info: ReportInfo, env: EnvInfo = envInfo(), fails = info.fails ?? []): [string, string][] {
  const f: [string, string][] = [
    ['version', `${RELEASE_LABEL}（${APP_VERSION}）`],
    ['strategy', STRATEGY_NAME[info.strategy]],
    ['drill', [info.drill, info.drillKey ? `（${info.drillKey}）` : ''].join('') || '—'],
    ['seat', info.al && info.role ? `${info.al} 隊 ${info.role}` : '—'],
    ['seed', info.seed != null ? String(info.seed) : '—'],
    ['env', `${env.ua}\n${env.screen}${info.page ? `\n頁面：${info.page}` : ''}`],
  ];
  if (fails.length) f.push(['fails', fails.map((s) => `- ${s}`).join('\n')]);
  return f;
}

const build = (title: string, fields: [string, string][]): string =>
  `${ISSUE_NEW}?template=bug.yml&title=${encodeURIComponent(title)}&labels=${encodeURIComponent('bug')}` +
  fields.map(([k, v]) => `&${k}=${encodeURIComponent(v)}`).join('');

/** 開 issue 的網址；太長時從後面刪失誤清單，最後連清單都放不下就只留筆數 */
export function issueUrl(info: ReportInfo, env: EnvInfo = envInfo()): string {
  const title = `[錯誤回報] ${info.drill ?? STRATEGY_NAME[info.strategy]}`;
  let fails = (info.fails ?? []).map((s) => s.replace(/<[^>]*>/g, ''));
  let url = build(title, issueFields(info, env, fails));
  const total = fails.length;
  while (url.length > MAX_URL && fails.length) {
    fails = fails.slice(0, -1);
    const kept = fails.length ? [...fails, `……（共 ${total} 筆，網址太長，只列前 ${fails.length} 筆）`] : [`（共 ${total} 筆失誤，網址太長沒有列出）`];
    url = build(title, issueFields(info, env, kept));
  }
  // 環境資訊異常的長（極少見）：截斷 UA
  if (url.length > MAX_URL) url = build(title, issueFields(info, { ...env, ua: env.ua.slice(0, 300) }, []));
  return url.length > MAX_URL ? cutUrl(url, MAX_URL) : url;
}

/**
 * 網址截到 max 字以內，不切斷 %XX 編碼：先退到最後一個完整的 %XX，
 * 再確認最後一個參數值能完整解碼（中文是 3 組 %XX，不能只留一兩組），不能就再退一組。
 */
export function cutUrl(url: string, max: number): string {
  let u = url.slice(0, max);
  const pct = u.lastIndexOf('%');
  if (pct >= 0 && pct > u.length - 3) u = u.slice(0, pct);
  for (;;) {
    const v = u.slice(u.lastIndexOf('=') + 1);
    try { decodeURIComponent(v); return u; } catch { u = u.slice(0, u.lastIndexOf('%')); }
  }
}

/** 模擬器目前的狀態；withFails＝回報這局（帶這局的失誤清單） */
export function sessionInfo(session: Session, withFails = false): ReportInfo {
  const cfg = session.cfg, G = session.G, d = getDrill(cfg.drill);
  const fails = withFails && G ? G.checks.filter((c) => !c.ok && !c.warn).sort((a, b) => a.t - b.t).map((c) => `${fmtT(c.t)} ${tagText(c.tag)}：${c.text}`) : undefined;
  return { strategy: cfg.strategy, drill: d.sub && !d.name.includes(d.sub) ? `${d.name}・${d.sub}` : d.name, drillKey: cfg.drill, al: cfg.al, role: cfg.role, seed: G?.rng.seed, fails, page: '模擬器' };
}

/** 欄位的中文名稱（回報這局時把帶入的內容列給玩家看） */
export const FIELD_NAME: Record<string, string> = { version: '版本', strategy: '打法', drill: '練習', seat: '座位', seed: '種子', env: '瀏覽器與畫面', fails: '這局的失誤' };

/** 回報按鈕（<a>，按下時才算網址，所以帶的是當下的狀態） */
export const reportBtn = (label = '回報錯誤', cls = 'btn ghost sm'): string =>
  `<a class="${cls} rptbtn" data-report href="${ISSUE_NEW}" target="_blank" rel="noopener">${label}</a>`;
export const threadsAlt = (): string =>
  `<span class="rptalt">沒有 GitHub 帳號？到 <a href="${THREADS}" target="_blank" rel="noopener">Threads 留言</a></span>`;

/** 頁面上所有 [data-report] 按鈕：按下時用 getInfo() 的當下狀態產生網址 */
export function bindReport(getInfo: () => ReportInfo): void {
  document.addEventListener('click', (e) => {
    const a = (e.target as HTMLElement | null)?.closest?.<HTMLAnchorElement>('a[data-report]');
    if (!a || a.dataset.fails) return;
    a.href = issueUrl(getInfo());
  }, true);
}
