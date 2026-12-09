import React from 'react';
import { useCurrentFrame, useVideoConfig } from 'remotion';
import type { MediaMap, PanKeyframe } from './schema.ts';

export const clamp01 = (v: number) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
export const easeOutCubic = (p: number) => 1 - Math.pow(1 - clamp01(p), 3);
export const easeOutQuart = (p: number) => 1 - Math.pow(1 - clamp01(p), 4);
export const easeInCubic = (p: number) => Math.pow(clamp01(p), 3);
export const easeInOutCubic = (p: number) => {
  const q = clamp01(p);
  return q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2;
};
export const easeInOutSine = (p: number) => -(Math.cos(Math.PI * clamp01(p)) - 1) / 2;
/** Slight overshoot, for things that pop. */
export const easeOutBack = (p: number) => {
  const q = clamp01(p) - 1;
  const s = 1.55;
  return 1 + (s + 1) * q * q * q + s * q * q;
};
/** 0 before `start`, 1 after `start + dur`. */
export const prog = (t: number, start: number, dur: number) => clamp01(dur <= 0 ? (t >= start ? 1 : 0) : (t - start) / dur);

export const dbToGain = (db: number) => (db <= -60 ? 0 : Math.pow(10, db / 20));

/** Deterministic pseudo-random in [0, 1) from integers. */
export function hash2(x: number, y: number, seed = 0): number {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
const smooth = (p: number) => p * p * (3 - 2 * p);
/** Smooth value noise in [0, 1). */
export function noise2(x: number, y: number, seed = 0): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = smooth(x - xi);
  const yf = smooth(y - yi);
  const a = hash2(xi, yi, seed);
  const b = hash2(xi + 1, yi, seed);
  const c = hash2(xi, yi + 1, seed);
  const d = hash2(xi + 1, yi + 1, seed);
  return lerp(lerp(a, b, xf), lerp(c, d, xf), yf);
}
export function fbm2(x: number, y: number, seed = 0, octaves = 3): number {
  let v = 0;
  let amp = 0.5;
  let f = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    v += amp * noise2(x * f, y * f, seed + i * 17);
    norm += amp;
    amp *= 0.5;
    f *= 2;
  }
  return v / norm;
}

// ---------- segment clock ----------

export type SegClock = {
  from: number; // segment start, chapter seconds
  to: number;
  arollAt: number; // A-roll seconds at the segment start
  arollSrc: string | null;
  faceCrop: { cx: number; cy: number; size: number };
  media: MediaMap;
};
export const SegContext = React.createContext<SegClock | null>(null);

/** Absolute chapter time (seconds) of the frame being drawn, plus the segment's own window. */
export function useClock() {
  const seg = React.useContext(SegContext);
  if (!seg) throw new Error('useClock outside a segment');
  const frame = useCurrentFrame(); // relative to the segment's <Sequence>
  const { fps } = useVideoConfig();
  return { ...seg, t: seg.from + frame / fps, local: frame / fps, frame, fps, dur: seg.to - seg.from };
}

// ---------- camera over a page ----------

export type View = { scale: number; x: number; y: number };

/** Where the page camera is at time t. Each keyframe starts moving at `at` and lands `glideSec` later. */
export function viewAt(keys: PanKeyframe[], t: number, fallback: View = { scale: 1, x: 960, y: 540 }): View {
  if (!keys.length) return fallback;
  const sorted = [...keys].sort((a, b) => a.at - b.at);
  // The first keyframe is the opening framing: the segment starts already on it.
  let cur: View = { scale: sorted[0].scale, x: sorted[0].x, y: sorted[0].y };
  for (let i = 1; i < sorted.length; i++) {
    const k = sorted[i];
    if (t <= k.at) break;
    const p = easeInOutCubic(prog(t, k.at, k.glideSec));
    cur = { scale: lerp(cur.scale, k.scale, p), x: lerp(cur.x, k.x, p), y: lerp(cur.y, k.y, p) };
  }
  return cur;
}

/** CSS transform that shows page point (x, y) at the frame centre at `scale`, never revealing past the page edge. */
export function viewTransform(v: View, pageW = 1920, pageH = 1080, frameW = 1920, frameH = 1080): string {
  const s = Math.max(v.scale, frameW / pageW);
  const minX = frameW - pageW * s;
  const minY = Math.min(0, frameH - pageH * s);
  const tx = Math.min(0, Math.max(minX, frameW / 2 - v.x * s));
  const ty = Math.min(0, Math.max(minY, frameH / 2 - v.y * s));
  return `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${s.toFixed(5)})`;
}
