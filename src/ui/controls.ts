// 操作速查：準備卡一行、機制提示卡開打前的按鍵表（電腦版）；手機版只能看示範，換成對應的說明。
// 技能鍵讀設定裡實際的按鍵，不寫死 1～5。
import type { ActionConfig } from '../core/config';

/** 技能鍵：連續數字寫「1～5」，否則用「／」隔開 */
export function actKeys(acts: readonly ActionConfig[]): string {
  const ls = acts.map((a) => a.label).filter(Boolean);
  if (!ls.length) return '';
  const nums = ls.map(Number);
  const seq = ls.length > 2 && nums.every((n, i) => Number.isInteger(n) && String(n) === ls[i] && (i === 0 || n === nums[i - 1] + 1));
  return seq ? `${ls[0]}～${ls[ls.length - 1]}` : ls.join('／');
}

/** 準備卡的一行（電腦版） */
export const controlsLine = (acts: readonly ActionConfig[]): string => {
  const k = actKeys(acts);
  return `WASD／點地面移動${k ? `・${k} 技能` : ''}・Esc 暫停`;
};

/** 手機版準備卡「看示範」按鈕的說明（手機版沒有操作，改說明能看到什麼） */
export const MOBILE_CONTROLS = '角色自動照攻略跑一次，舞台下方的機制提示會說明每個機制怎麼處理（手機版只能看示範）';

/** 機制提示卡開打前的按鍵表（電腦版） */
export function controlsTable(acts: readonly ActionConfig[]): string {
  const k = actKeys(acts);
  const rows: [string, string][] = [
    ['W A S D', '移動'],
    ['左鍵點地面', '走過去'],
    ['右鍵按住', '轉面向'],
    ...(k ? [[k, '技能'] as [string, string]] : []),
    ['F', '快轉'],
    ['Esc', '暫停'],
    ['R', '重來'],
    ['T', '看示範'],
  ];
  return `<div class="keys quickkeys">${rows.map(([a, b]) => `<kbd>${a}</kbd><span>${b}</span>`).join('')}</div>`;
}
