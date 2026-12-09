import React from 'react';
import { F } from '../fonts.ts';
import { C } from '../theme.ts';
import { fbm2, hash2, noise2 } from '../timing.ts';

// ---------------------------------------------------------------------------------------------
// Cream ASCII canvas (k_0320_50): rows of small grey characters. Dashes with digits sprinkled in
// run along some rows; slashes and brackets trace big loose contour curves. The whole field drifts
// slowly. Characters are a pure function of their absolute cell, so the drift is seamless.
// ---------------------------------------------------------------------------------------------

const CELL_W = 11; // px advance per character
const ROW_H = 23; // px row pitch
const COLS = Math.ceil(1920 / CELL_W) + 2;
const ROWS = Math.ceil(1080 / ROW_H) + 2;
const DIGITS = '0123456789';

type Variant = 'ascii' | 'specks' | 'pink';

function asciiChar(col: number, row: number, variant: Variant): { ch: string; faint: boolean } | null {
  if (variant !== 'ascii') {
    // Scattered digit specks: sparse, gathered into soft horizontal bands, never a solid field.
    const band = fbm2(col / 46, row / 3.2, 11, 2);
    const r = hash2(col, row, 5);
    const density = band > 0.56 ? 0.16 : band > 0.48 ? 0.05 : 0.012;
    if (r > density) return null;
    const k = hash2(col, row, 9);
    const ch = k < 0.62 ? DIGITS[Math.floor(hash2(col, row, 3) * 10)] : k < 0.86 ? '-' : k < 0.95 ? '=' : ':';
    return { ch, faint: hash2(col, row, 13) < 0.55 };
  }

  // 1. Contour curves of a slow field.
  const fx = col * CELL_W;
  const fy = row * ROW_H;
  const S = 430; // feature size, px
  const f = (x: number, y: number) => fbm2(x / S, y / S, 21, 2);
  const v = f(fx, fy);
  const gx = (f(fx + 6, fy) - f(fx - 6, fy)) / 12;
  const gy = (f(fx, fy + 6) - f(fx, fy - 6)) / 12;
  const g = Math.hypot(gx, gy) + 1e-9;
  // Which parts of the canvas carry curves at all (the reference keeps them to a few big areas).
  const curveZone = fbm2(fx / 900 + 40, fy / 700 + 7, 31, 2);
  if (curveZone > 0.55) {
    const levels = [0.34, 0.4, 0.46, 0.52, 0.58, 0.64];
    for (const L of levels) {
      const distPx = Math.abs(v - L) / g; // distance to the isoline in px
      if (distPx < 5.2) {
        // Tangent runs perpendicular to the gradient.
        const ang = Math.atan2(gx, -gy); // tangent angle
        const a = ((ang % Math.PI) + Math.PI) % Math.PI; // 0..PI
        const r = hash2(col, row, 2);
        if (r < 0.1) return null; // broken line, like the reference
        let ch: string;
        if (a < 0.38 || a > Math.PI - 0.38) ch = r > 0.9 ? '=' : '-';
        else if (a > 1.2 && a < 1.94) ch = gx > 0 ? ')' : '(';
        else ch = a < Math.PI / 2 ? '\\' : '/';
        if (r > 0.955) ch = DIGITS[Math.floor(hash2(col, row, 4) * 10)];
        return { ch, faint: hash2(Math.floor(col / 9), row, 6) < 0.3 };
      }
    }
    return null;
  }

  // 2. Horizontal runs of dashes with digits in them.
  const rowOn = hash2(0, row, 8);
  if (rowOn > 0.74) return null;
  const run = noise2(col / 15, row * 7.31, 14);
  const gate = fbm2(col / 60, row / 5, 15, 2);
  if (run < 0.46 || gate < 0.38) return null;
  const r = hash2(col, row, 1);
  let ch = '-';
  if (r > 0.9) ch = DIGITS[Math.floor(hash2(col, row, 4) * 10)];
  else if (r > 0.875) ch = '=';
  else if (r > 0.865) ch = ':';
  else if (r > 0.857) ch = '.';
  return { ch, faint: hash2(Math.floor(col / 14), row, 6) < 0.34 };
}

const rowCache = new Map<string, { strong: string; faint: string }>();
function asciiRow(row: number, col0: number, variant: Variant) {
  const k = `${variant}|${row}|${col0}`;
  const hit = rowCache.get(k);
  if (hit) return hit;
  let strong = '';
  let faint = '';
  for (let c = 0; c < COLS; c++) {
    const cell = asciiChar(col0 + c, row, variant);
    strong += cell && !cell.faint ? cell.ch : ' ';
    faint += cell && cell.faint ? cell.ch : ' ';
  }
  const out = { strong, faint };
  if (rowCache.size > 6000) rowCache.clear();
  rowCache.set(k, out);
  return out;
}

export const AsciiCanvas: React.FC<{ variant?: Variant; t: number; seedOffset?: number }> = ({ variant = 'ascii', t, seedOffset = 0 }) => {
  const ground = variant === 'ascii' ? C.cream : variant === 'specks' ? C.offWhite : '#FBF3EF';
  const ink = variant === 'pink' ? C.coralPale : C.ascii;
  // Slow drift: left and slightly up.
  const dx = t * 7 + seedOffset * 400;
  const dy = t * 2.4 + seedOffset * 300;
  const col0 = Math.floor(dx / CELL_W);
  const row0 = Math.floor(dy / ROW_H);
  const offX = -(dx - col0 * CELL_W);
  const offY = -(dy - row0 * ROW_H);
  const rows = [] as React.ReactNode[];
  const base: React.CSSProperties = {
    position: 'absolute',
    left: 0,
    height: ROW_H,
    whiteSpace: 'pre',
    fontFamily: `"${F.mono}"`,
    fontWeight: 500,
    fontSize: 13,
    lineHeight: `${ROW_H}px`,
    // JetBrains Mono advances 0.6 em; pad it out to exactly CELL_W.
    letterSpacing: `${(CELL_W - 13 * 0.6).toFixed(2)}px`,
    color: ink,
  };
  for (let r = 0; r < ROWS; r++) {
    const { strong, faint } = asciiRow(row0 + r, col0, variant);
    if (strong.trim()) rows.push(<div key={`s${r}`} style={{ ...base, top: r * ROW_H, opacity: variant === 'ascii' ? 1 : 0.78 }}>{strong}</div>);
    if (faint.trim()) rows.push(<div key={`f${r}`} style={{ ...base, top: r * ROW_H, opacity: variant === 'ascii' ? 0.42 : 0.36 }}>{faint}</div>);
  }
  return (
    <div style={{ position: 'absolute', inset: 0, background: ground, overflow: 'hidden' }}>
      <div style={{ position: 'absolute', left: 0, top: 0, transform: `translate(${offX.toFixed(2)}px, ${offY.toFixed(2)}px)` }}>{rows}</div>
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// White diagram ground with the pale-coral dot-matrix globe (k_0170_20, k_0655_50): a disc of
// tiny dots, continents picked out in denser glyphs, slow rotation, plus sparse specks across the
// whole frame.
// ---------------------------------------------------------------------------------------------

const GRID = 8;
const GLYPHS = 'xmo+w=n:';

let specksCanvas: HTMLCanvasElement | null = null;
function specks(): HTMLCanvasElement {
  if (specksCanvas) return specksCanvas;
  const cv = document.createElement('canvas');
  cv.width = 1920;
  cv.height = 1080;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = C.coralPale;
  for (let gy = 0; gy < 1080 / GRID; gy++) {
    for (let gx = 0; gx < 1920 / GRID; gx++) {
      const x = gx * GRID;
      const y = gy * GRID;
      const cloud = fbm2(x / 190, y / 190, 41, 3);
      const r = hash2(gx, gy, 7);
      if (r < 0.0035) {
        ctx.globalAlpha = 0.75;
        ctx.fillRect(x, y, 3, 3);
      } else if (cloud > 0.63 && r < 0.2) {
        ctx.globalAlpha = 0.2 + 0.25 * hash2(gx, gy, 8);
        ctx.fillRect(x + 2, y + 2, 2, 2);
      } else if (cloud > 0.56 && r < 0.035) {
        ctx.globalAlpha = 0.3;
        ctx.fillRect(x + 2, y + 2, 2, 2);
      }
    }
  }
  specksCanvas = cv;
  return cv;
}

export const DotGlobe: React.FC<{ t: number; cx?: number; cy?: number; r?: number; strength?: number }> = ({ t, cx = 960, cy = 560, r = 335, strength = 1 }) => {
  const ref = React.useRef<HTMLCanvasElement>(null);
  React.useLayoutEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const ctx = cv.getContext('2d')!;
    ctx.clearRect(0, 0, 1920, 1080);
    ctx.globalAlpha = 1;
    ctx.drawImage(specks(), 0, 0);
    const rot = t * 0.035; // radians per second: a slow drift, not a spin
    ctx.fillStyle = C.coralPale;
    ctx.font = `700 9px "${F.mono}"`;
    ctx.textBaseline = 'top';
    const x0 = Math.floor((cx - r) / GRID) * GRID;
    const y0 = Math.floor((cy - r) / GRID) * GRID;
    for (let y = y0; y <= cy + r; y += GRID) {
      if (y < -GRID || y > 1080) continue;
      for (let x = x0; x <= cx + r; x += GRID) {
        const nx = (x + GRID / 2 - cx) / r;
        const ny = (y + GRID / 2 - cy) / r;
        const d2 = nx * nx + ny * ny;
        if (d2 > 1) continue;
        const nz = Math.sqrt(1 - d2);
        const lon = Math.atan2(nx, nz) + rot;
        const lat = Math.asin(ny);
        // Periodic in longitude, so the globe can turn forever without a seam.
        const n = 0.5 * fbm2(Math.cos(lon) * 1.7 + 7, lat * 2.6 + Math.sin(lon) * 0.9, 51, 3) + 0.5 * fbm2(Math.sin(lon) * 1.7 + 3, lat * 2.6 + 9, 52, 3);
        const rim = Math.min(1, nz * 2.4); // fades toward the edge
        const gi = Math.round(x / GRID);
        const gj = Math.round(y / GRID);
        const land = (n - 0.5) * 9; // > 0 = continent
        if (land > 0.25) {
          const a = Math.min(1, land) * (0.55 + 0.45 * rim);
          const h = hash2(gi, gj, 3);
          ctx.globalAlpha = Math.min(1, a * strength);
          if (h < 0.72) ctx.fillText(GLYPHS[Math.floor(h * 100) % GLYPHS.length], x, y - 1);
          else ctx.fillRect(x + 1, y + 2, 5, 3);
        } else {
          ctx.globalAlpha = (0.2 + 0.2 * rim) * strength;
          ctx.fillRect(x + 3, y + 3, 2, 2);
        }
      }
    }
    ctx.globalAlpha = 1;
  }, [t, cx, cy, r, strength]);
  return (
    <div style={{ position: 'absolute', inset: 0, background: C.ground }}>
      <canvas ref={ref} width={1920} height={1080} style={{ position: 'absolute', inset: 0 }} />
    </div>
  );
};

// ---------------------------------------------------------------------------------------------
// Paper: fine grain for the tactile step card.
// ---------------------------------------------------------------------------------------------

export const PaperGrain: React.FC<{ id: string; opacity?: number; scale?: number }> = ({ id, opacity = 0.5, scale = 0.9 }) => (
  <svg width="100%" height="100%" style={{ position: 'absolute', inset: 0, mixBlendMode: 'multiply', opacity, pointerEvents: 'none' }}>
    <filter id={id} x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency={scale} numOctaves={2} seed={7} result="n" />
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 0.52  0 0 0 0 0.47  0 0 0 0 0.40  0 0 0 0.9 -0.18" />
    </filter>
    <rect width="100%" height="100%" filter={`url(#${id})`} />
  </svg>
);

/** The Claude-style starburst: uneven rounded rays around a centre. */
export const Starburst: React.FC<{ size: number; color?: string; rotate?: number }> = ({ size, color = C.coral, rotate = 0 }) => {
  const rays = [1, 0.8, 0.96, 0.74, 1, 0.84, 0.94, 0.78, 1, 0.82, 0.92, 0.76];
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" style={{ transform: `rotate(${rotate}deg)` }}>
      {rays.map((len, i) => {
        const a = (i / rays.length) * 360 + (i % 2 ? 4 : -3);
        return <path key={i} d={`M -2.2 -7 L -4.6 ${-46 * len} Q 0 ${-50 * len} 4.6 ${-46 * len} L 2.2 -7 Z`} fill={color} transform={`rotate(${a})`} />;
      })}
      <circle r={8.5} fill={color} />
    </svg>
  );
};
