// 角色頭上的東西：遊戲狀態小圖示（public/icons/，XIVAPI），以及自繪的點名標記（頭頂特效在遊戲資料裡沒有圖示）。
import { iconSrc } from '../core/glossary';
import { px } from './canvas';

const cache = new Map<number, HTMLImageElement>();
/** 狀態圖示（載入完成才回傳；測試環境沒有圖片就回傳 null） */
export function iconImg(id: number): HTMLImageElement | null {
  if (typeof Image === 'undefined') return null;
  let im = cache.get(id);
  if (!im) { im = new Image(); im.src = iconSrc(id); cache.set(id, im); }
  return im.complete && im.naturalWidth > 0 ? im : null;
}

/** 一排狀態小圖示，底邊在 y、水平置中在 x；高 h（世界單位）。圖片還沒載入的用色點代替 */
export function drawIconRow(c: CanvasRenderingContext2D, ids: number[], x: number, y: number, h: number): void {
  const w = h * 0.75, gap = h * 0.08, total = ids.length * w + (ids.length - 1) * gap;
  ids.forEach((id, i) => {
    const cx = x - total / 2 + i * (w + gap);
    const im = iconImg(id);
    if (im) c.drawImage(im, cx, y - h, w, h);
    else { c.fillStyle = '#c05bff'; c.beginPath(); c.arc(cx + w / 2, y - h / 2, w * 0.4, 0, Math.PI * 2); c.fill(); }
  });
}

export type HeadMark = 'flare' | 'seed' | 'charge' | 'spread' | 'dive' | 'impale';

/** 頭頂點名標記（自繪，仿遊戲頭頂特效）：中心 (x, y)、大小 s（世界單位）、t＝時間（輕微浮動、旋轉） */
export function drawHeadMark(c: CanvasRenderingContext2D, kind: HeadMark, x: number, y: number, s: number, t: number): void {
  y += Math.sin(t * 4) * s * 0.06;
  c.save();
  c.lineJoin = 'round';
  const outline = (w = 2.2): void => { c.strokeStyle = 'rgba(0,0,0,.85)'; c.lineWidth = px(w); c.stroke(); };
  const tri = (a: number, tip: number, base: number, spread: number, fill: string): void => {
    c.beginPath(); c.moveTo(x + Math.cos(a) * tip, y + Math.sin(a) * tip);
    c.lineTo(x + Math.cos(a + spread) * base, y + Math.sin(a + spread) * base); c.lineTo(x + Math.cos(a - spread) * base, y + Math.sin(a - spread) * base);
    c.closePath(); c.fillStyle = fill; c.fill(); outline(1.4);
  };
  if (kind === 'flare') {
    // 火光：橘紅色尖刺爆裂＋亮黃核心
    c.beginPath();
    for (let i = 0; i < 16; i++) { const a = (i * Math.PI) / 8 + t * 0.8, r = i % 2 ? s * 0.32 : s * 0.62; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    c.closePath(); c.fillStyle = '#ff6a2a'; c.fill(); outline();
    c.beginPath(); c.arc(x, y, s * 0.24, 0, Math.PI * 2); c.fillStyle = '#ffe48a'; c.fill();
  } else if (kind === 'seed') {
    // 種子彈：紫色種子＋三根荊棘刺
    c.beginPath(); c.ellipse(x, y, s * 0.3, s * 0.42, 0, 0, Math.PI * 2); c.fillStyle = '#8f4bd6'; c.fill(); outline();
    c.strokeStyle = '#d8b4ff'; c.lineWidth = px(2);
    [-0.9, 0, 0.9].forEach((k) => { c.beginPath(); c.moveTo(x + k * s * 0.18, y - s * 0.34); c.lineTo(x + k * s * 0.42, y - s * 0.66); c.stroke(); });
    c.beginPath(); c.ellipse(x - s * 0.08, y - s * 0.1, s * 0.08, s * 0.14, 0, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.55)'; c.fill();
  } else if (kind === 'charge') {
    // 凝聚式：黃色往下的三層箭頭（直線分攤）
    [0, 1, 2].forEach((k) => {
      const yy = y - s * 0.45 + k * s * 0.32;
      c.beginPath(); c.moveTo(x - s * 0.42, yy); c.lineTo(x, yy + s * 0.26); c.lineTo(x + s * 0.42, yy); c.lineTo(x + s * 0.42, yy + s * 0.1); c.lineTo(x, yy + s * 0.36); c.lineTo(x - s * 0.42, yy + s * 0.1); c.closePath();
      c.fillStyle = '#ffc94a'; c.fill(); outline(1.6);
    });
  } else if (kind === 'spread') {
    // 分散式：紫色圓＋往外四個箭頭（散開）
    c.beginPath(); c.arc(x, y, s * 0.28, 0, Math.PI * 2); c.fillStyle = '#a46bff'; c.fill(); outline();
    for (let i = 0; i < 4; i++) tri((i * Math.PI) / 2 + Math.PI / 4, s * 0.68, s * 0.4, 0.4, '#e0c9ff');
  } else if (kind === 'dive') {
    // 潛地式（追蹤）：紅色準心，四個三角形往內指、慢慢轉
    c.beginPath(); c.arc(x, y, s * 0.46, 0, Math.PI * 2); c.strokeStyle = '#ff5d6c'; c.lineWidth = px(3); c.stroke();
    c.beginPath(); c.arc(x, y, s * 0.12, 0, Math.PI * 2); c.fillStyle = '#ff5d6c'; c.fill(); outline(1.4);
    for (let i = 0; i < 4; i++) tri((i * Math.PI) / 2 + t * 1.6, s * 0.24, s * 0.62, 0.28, '#ff8a95');
  } else {
    // 磔殺（坦克死刑）：紅色帶尖刺的圓
    c.beginPath();
    for (let i = 0; i < 12; i++) { const a = (i * Math.PI) / 6, r = i % 2 ? s * 0.4 : s * 0.56; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); }
    c.closePath(); c.fillStyle = '#c4243a'; c.fill(); outline();
    c.beginPath(); c.arc(x, y, s * 0.2, 0, Math.PI * 2); c.fillStyle = '#ffd4d9'; c.fill();
  }
  c.restore();
}
