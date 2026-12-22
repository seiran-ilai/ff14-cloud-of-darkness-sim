// 陰冷擁抱的王手勢：自繪圖（原本用 emoji，各平台顯示不一）。Canvas 與說明文字（SVG）共用同一組路徑（24×24）。
// cover＝右手心向下（撒鹽）：手背朝上、手指往前，下面撒出鹽粒；scoop＝右手心向上（義大利手勢）：五指捏在一起朝上。
import type { EmbraceType } from '../game/state';

interface Part { d: string; fill?: string; stroke?: string; w?: number }
const SKIN = '#ffd36b', EDGE = '#3a2606';
export const HAND_PARTS: Record<EmbraceType, Part[]> = {
  cover: [
    { d: 'M3 9a2 2 0 0 1 2-2h14.5a2.5 2.5 0 0 1 0 5H15v1.5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z', fill: SKIN, stroke: EDGE, w: 1.2 },
    { d: 'M7 7.2c.4-2 2.4-3.1 4-2.1l1.2 2.1Z', fill: SKIN, stroke: EDGE, w: 1.1 },
    { d: 'M15 9.6h5.5M15 11.2h4', stroke: EDGE, w: 0.9 },
    { d: 'M7 18.6a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0-2.2 0ZM11 20.6a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0-2.2 0ZM15 18.4a1.1 1.1 0 1 0 2.2 0a1.1 1.1 0 1 0-2.2 0Z', fill: '#ffffff', stroke: EDGE, w: 0.6 },
  ],
  scoop: [
    { d: 'M8 22.5v-5c-2-1.5-3-4-2.5-6.5L10 3.6c.8-1.3 3.2-1.3 4 0l4.5 7.4c.5 2.5-.5 5-2.5 6.5v5Z', fill: SKIN, stroke: EDGE, w: 1.2 },
    { d: 'M12 4.2v9.3M10.2 5.2l.9 8.3M13.8 5.2l-.9 8.3', stroke: EDGE, w: 0.9 },
    { d: 'M19.5 8V3.5M17.8 5.2l1.7-1.7 1.7 1.7', stroke: '#ffffff', w: 1.1 },
  ],
};

/** 說明文字用的內嵌 SVG（和文字同高） */
export function handSvg(type: EmbraceType): string {
  const paths = HAND_PARTS[type].map((p) => `<path d="${p.d}" fill="${p.fill ?? 'none'}"${p.stroke ? ` stroke="${p.stroke}" stroke-width="${p.w ?? 1}" stroke-linecap="round" stroke-linejoin="round"` : ''}/>`).join('');
  return `<svg class="handsvg" viewBox="0 0 24 24" width="1.4em" height="1.4em" role="img" aria-label="${type === 'cover' ? '手心向下' : '手心向上'}">${paths}</svg>`;
}

/** Canvas：以 (x, y) 為中心、邊長 size（世界單位）畫手勢；底下墊一個深色圓讓它在場地上看得清楚 */
export function drawHand(c: CanvasRenderingContext2D, type: EmbraceType, x: number, y: number, size: number): void {
  if (typeof Path2D === 'undefined') return;
  c.save();
  c.fillStyle = 'rgba(20,12,30,.78)';
  c.strokeStyle = 'rgba(255,211,107,.9)';
  c.lineWidth = size * 0.04;
  c.beginPath(); c.arc(x, y, size * 0.62, 0, Math.PI * 2); c.fill(); c.stroke();
  c.translate(x - size / 2, y - size / 2);
  c.scale(size / 24, size / 24);
  c.lineCap = 'round'; c.lineJoin = 'round';
  HAND_PARTS[type].forEach((p) => {
    const path = new Path2D(p.d);
    if (p.fill) { c.fillStyle = p.fill; c.fill(path); }
    if (p.stroke) { c.strokeStyle = p.stroke; c.lineWidth = p.w ?? 1; c.stroke(path); }
  });
  c.restore();
}
