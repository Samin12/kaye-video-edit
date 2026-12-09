import React from 'react';
import { easeInOutCubic, lerp, prog } from '../timing.ts';

export type CursorStop = { at: number; x: number; y: number; click?: boolean };

/** Where the cursor is at time t. It ARRIVES at each stop at `at`, gliding for up to 0.5 s before it. */
export function cursorAt(stops: CursorStop[], t: number): { x: number; y: number; press: number; ring: number } | null {
  if (!stops.length) return null;
  const s = [...stops].sort((a, b) => a.at - b.at);
  let x = s[0].x;
  let y = s[0].y;
  for (let i = 1; i < s.length; i++) {
    const glide = Math.min(0.5, Math.max(0.12, (s[i].at - s[i - 1].at) * 0.8));
    const p = easeInOutCubic(prog(t, s[i].at - glide, glide));
    if (p <= 0) break;
    x = lerp(x, s[i].x, p);
    y = lerp(y, s[i].y, p);
  }
  let press = 0;
  let ring = -1;
  for (const k of s) {
    if (!k.click) continue;
    const dt = t - k.at;
    if (dt >= -0.02 && dt < 0.12) press = Math.max(press, dt < 0.05 ? 1 : 1 - (dt - 0.05) / 0.07);
    if (dt >= 0 && dt < 0.4) ring = dt / 0.4;
  }
  return { x, y, press, ring };
}

/** Black macOS arrow at about 1.75x, with a small press and a ring on each click. Lives in page space. */
export const Cursor: React.FC<{ stops: CursorStop[]; t: number; scale?: number; light?: boolean }> = ({ stops, t, scale = 1.75, light = false }) => {
  const c = cursorAt(stops, t);
  if (!c) return null;
  const first = Math.min(...stops.map((s) => s.at));
  if (t < first - 0.6) return null;
  const k = scale * (1 - 0.1 * c.press);
  return (
    <div style={{ position: 'absolute', left: c.x, top: c.y, width: 0, height: 0, zIndex: 50 }}>
      {c.ring >= 0 ? (
        <div
          style={{
            position: 'absolute',
            left: -22,
            top: -22,
            width: 44,
            height: 44,
            borderRadius: '50%',
            border: `2px solid ${light ? 'rgba(255,255,255,0.7)' : 'rgba(37,38,37,0.42)'}`,
            transform: `scale(${(0.35 + c.ring * 1.1).toFixed(3)})`,
            opacity: 1 - c.ring,
          }}
        />
      ) : null}
      <svg width={28 * k} height={28 * k} viewBox="0 0 28 28" style={{ position: 'absolute', left: -3 * k, top: -2 * k, filter: 'drop-shadow(0 1.5px 2px rgba(0,0,0,0.28))' }}>
        <path d="M4 2.5 L4 21.5 L8.9 17.1 L11.9 24.3 L15.1 23 L12.1 15.9 L18.8 15.9 Z" fill="#111111" stroke="#FFFFFF" strokeWidth={1.5} strokeLinejoin="round" />
      </svg>
    </div>
  );
};
