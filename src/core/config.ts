// 使用者設定（存 localStorage）
import { store } from './storage';
import { ALS, ROLES, type Alliance, type Role } from './constants';
import { isDrillKey } from '../drills';
import { baseKey, keyFor, strategyOfKey, type Strategy } from './strategy';

export type PickMode = 'one' | 'cont' | 'mech' | 'rand';
export type ActType = 'sprint' | 'akb' | 'dash' | 'interject';
export type DashDir = 'fwd' | 'back' | 'left' | 'right';

export interface ActionConfig {
  name: string;
  type: ActType;
  dir?: DashDir;
  /** KeyboardEvent.code */
  code: string;
  /** 顯示在按鈕上的按鍵名 */
  label: string;
  /** 位移距離 m */
  dist: number;
  /** 持續秒數 */
  dur: number;
  /** 冷卻秒數 */
  cd: number;
}

export interface Config {
  /** 移動時自動面向移動方向 */
  auto: boolean;
  speed: number;
  hint: boolean;
  text: boolean;
  tele: boolean;
  /** 模式：stop＝錯誤即停（犯錯立刻停下分析）、continue＝錯誤不停（打完整段，陣亡也繼續） */
  failMode: 'stop' | 'continue';
  /** 單練陰冷擁抱的減益長度 */
  dur: number;
  cdReset: boolean;
  /** 鏡頭：固定北在上／跟隨角色並放大 */
  cam: 'fixed' | 'follow';
  /** 跟隨鏡頭的距離：近／中／遠（看得到多少場外） */
  zoom: 'near' | 'mid' | 'far';
  /** 預設收起兩側（設定）：開站時查資料面板和右欄都收起來（2026-12-27 前是「舞台佔滿寬度、說明欄移到下面」） */
  big: boolean;
  /** 收起右欄（機制提示等）：電腦版右欄縮成一條 */
  hideSides: boolean;
  /** 電腦版左邊的查資料面板：收合（closed）或開著哪個分頁（攻略／時間軸／紀錄）。純版面設定，不影響機制 */
  refTab: RefTab;
  sound: boolean;
  acts: ActionConfig[];
  al: Alliance;
  role: Role;
  drill: string;
  /** 打法：イディル改／子言+MMW（練習項目 key 會跟著加上或去掉 zy: 前綴） */
  strategy: Strategy;
  /** 練習方式（三選一）：單一階段／從指定階段連續打到最後／隨機練習 */
  pick: PickMode;
  /** 隨機練習：可否重複、分鐘數、選的機制（空＝全部） */
  rand: { repeat: boolean; mins: number; ids: string[] };
}

/** 查資料面板的狀態：收合，或開著的分頁 */
export type RefTab = 'closed' | 'brief' | 'tl' | 'rec';
export const REF_TABS: readonly RefTab[] = ['closed', 'brief', 'tl', 'rec'];

export const MAX_ACTS = 8;

export const DEFAULT_ACTS: readonly ActionConfig[] = [
  { name: '疾跑', type: 'sprint', code: 'Digit1', label: '1', dist: 0, dur: 10, cd: 60 },
  { name: '防擊退', type: 'akb', code: 'Digit2', label: '2', dist: 0, dur: 6, cd: 120 },
  { name: '前衝', type: 'dash', dir: 'fwd', code: 'Digit3', label: '3', dist: 15, dur: 0, cd: 30 },
  { name: '後跳', type: 'dash', dir: 'back', code: 'Digit4', label: '4', dist: 10, dur: 0, cd: 30 },
  { name: '插言', type: 'interject', code: 'Digit5', label: '5', dist: 0, dur: 0, cd: 30 },
];

export const cloneActs = (a: readonly ActionConfig[]): ActionConfig[] => JSON.parse(JSON.stringify(a));

/** 遊戲速度（設定和示範中的速度按鈕共用）；速度按鈕依序 1x → 0.75x → 0.5x → 1x */
export const SPEEDS = [1, 0.75, 0.5] as const;

/** 速度按鈕的下一段：比目前慢的第一段，已經最慢就回到 1x */
export const nextSpeed = (cur: number): number => SPEEDS.find((s) => s < cur - 1e-9) ?? 1;

/** 舊版存的速度（0.6、0.8）換成最接近的一段；不合理的值（舊版截圖網址存成 0）用 1x */
export function snapSpeed(v: unknown): number {
  if (typeof v !== 'number' || !Number.isFinite(v) || v <= 0) return 1;
  return SPEEDS.reduce((b, s) => (Math.abs(s - v) < Math.abs(b - v) ? s : b), 1 as number);
}

export function defaultConfig(): Config {
  return { auto: true, speed: 1, hint: true, text: true, tele: true, failMode: 'stop', dur: 14, cdReset: true, cam: 'fixed', zoom: 'mid', big: false, hideSides: false, refTab: 'closed', sound: true, acts: cloneActs(DEFAULT_ACTS), al: 'A', role: 'D3', drill: 'run:one:p1', strategy: 'idyll', pick: 'one', rand: { repeat: true, mins: 3, ids: [] } };
}

/** 舊設定沒有插言（P3 打斷小王用）：補在最後 */
function withInterject(acts: ActionConfig[]): ActionConfig[] {
  if (acts.some((a) => a.type === 'interject') || acts.length >= MAX_ACTS) return acts;
  return [...acts, { ...DEFAULT_ACTS.find((a) => a.type === 'interject')! }];
}

export function loadConfig(): Config {
  const d = defaultConfig();
  return {
    auto: store.get('auto', d.auto),
    // 舊版的 0.6／0.8 換成最接近的一段；舊版截圖網址會把速度存成 0，讀到不合理的值就用預設
    speed: snapSpeed(store.get('speed', d.speed)),
    hint: store.get('hint', d.hint),
    text: store.get('text', d.text),
    tele: store.get('tele', d.tele),
    failMode: (() => { const v = store.get<string>('failMode', d.failMode); return v === 'stop' || v === 'continue' ? v : d.failMode; })(),
    dur: store.get('dur', d.dur),
    cdReset: store.get('cdReset', d.cdReset),
    cam: store.get('cam', d.cam),
    zoom: store.get('zoom', d.zoom),
    big: store.get('big', d.big),
    hideSides: store.get('hideSides', d.hideSides),
    // 舊設定或亂掉的值：收合
    refTab: (() => { const v = store.get<RefTab>('refTab', d.refTab); return REF_TABS.includes(v) ? v : d.refTab; })(),
    sound: store.get('sound', d.sound),
    acts: withInterject(store.get<ActionConfig[] | null>('acts', null) || d.acts),
    // 座位、練習項目：存壞了（例如舊版被怪連結寫進 __proto__）就用預設，下次開頁自動恢復
    al: (() => { const v = store.get<string>('al', d.al); return (ALS as readonly string[]).includes(v) ? (v as Alliance) : d.al; })(),
    role: (() => { const v = store.get<string>('role', d.role); return (ROLES as readonly string[]).includes(v) ? (v as Role) : d.role; })(),
    drill: (() => { const v = store.get<unknown>('drill', d.drill); return typeof v === 'string' && isDrillKey(baseKey(v)) ? v : d.drill; })(),
    strategy: store.get('strategy', d.strategy),
    pick: store.get('pick', d.pick),
    rand: store.get('rand', d.rand),
  };
}

/** 切換打法：設定的打法與練習項目一起換（換成另一套打法的同一項；沒有的項目就回到 P1 開場） */
export function setStrategy(cfg: Config, s: Strategy, has: (key: string) => boolean): void {
  cfg.strategy = s;
  const k = keyFor(s, cfg.drill);
  cfg.drill = has(k) ? k : keyFor(s, 'run:one:p1');
}

/** 練習項目的打法以 strategy 為準（舊設定沒有 strategy＝イディル改） */
export function syncStrategy(cfg: Config): void {
  if (cfg.strategy !== 'zy') cfg.strategy = 'idyll';
  if (strategyOfKey(cfg.drill) !== cfg.strategy) cfg.drill = keyFor(cfg.strategy, cfg.drill);
}

export function saveConfig(cfg: Config): void {
  (Object.keys(cfg) as (keyof Config)[]).forEach((k) => store.set(k, cfg[k]));
}
