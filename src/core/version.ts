// 版本：網站只有一個版本（正式版），版本號從 package.json 在建置時注入（vite.config.ts 的 define __APP_VERSION__）。
declare const __APP_VERSION__: string | undefined;
export const APP_VERSION: string = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '0.0.0';
/** 頁首、標題用的標示：只寫主版號和次版號，例如 1.0.0 →「正式版 1.0」（老闆指定，不加 v） */
export const RELEASE_LABEL = `正式版 ${APP_VERSION.split(/[.-]/).slice(0, 2).join('.')}`;

/** 頁首的版本標示（index.html／guide.html 的 #ver）與 <title> 填入版本號 */
export function applyVersion(): void {
  const v = document.getElementById('ver');
  if (v) v.textContent = RELEASE_LABEL;
}
