import React from 'react';
import { AbsoluteFill } from 'remotion';
import { F } from '../fonts.ts';
import type { PropsOf } from '../schema.ts';
import { C } from '../theme.ts';
import { easeInOutSine, easeOutCubic, lerp, prog, useClock, viewAt, viewTransform } from '../timing.ts';
import { FaceCircle, Media } from '../components/Media.tsx';
import { AsciiCanvas } from '../components/textures.tsx';

type Box = { x: number; y: number; w: number; h: number; at: number; color: 'coral' | 'blue'; style: 'box' | 'fill' };

/** Highlight boxes, drawn in the screenshot's own pixel space (k = source px -> screen px). */
const Highlights: React.FC<{ boxes: Box[]; t: number; k: number }> = ({ boxes, t, k }) => (
  <>
    {boxes.map((b, i) => {
      const a = easeOutCubic(prog(t, b.at, 0.38));
      if (a <= 0) return null;
      const col = b.color === 'blue' ? C.selection : C.coral;
      const pad = 6;
      const common: React.CSSProperties = { position: 'absolute', left: b.x * k - pad, top: b.y * k - pad, width: b.w * k + pad * 2, height: b.h * k + pad * 2, borderRadius: 9, boxSizing: 'border-box' };
      return b.style === 'fill' ? (
        // A marker sweep, left to right, that lets the text show through.
        <div key={i} style={{ ...common, background: col, mixBlendMode: 'multiply', opacity: b.color === 'blue' ? 0.95 : 0.42, clipPath: `inset(0 ${((1 - a) * 100).toFixed(2)}% 0 0 round 9px)` }} />
      ) : (
        <div key={i} style={{ ...common, border: `3.5px solid ${col}`, boxShadow: b.color === 'blue' ? '0 0 0 1px rgba(60,120,200,0.25)' : '0 0 0 6px rgba(218,118,86,0.14)', opacity: Math.min(1, a * 2), transform: `scale(${(1.06 - 0.06 * a).toFixed(4)})` }} />
      );
    })}
  </>
);

/** A real screenshot as proof: framed on the cream canvas, or full-bleed dark with a spotlight blur. */
export const ProofSpotlight: React.FC<PropsOf<'proofSpotlight'>> = (p) => {
  const { t, from, local, dur, media } = useClock();
  const info = media[p.src];
  const iw = info?.width || 1920;
  const ih = info?.height || 1080;
  const q = dur > 0 ? local / dur : 0;
  const zoom = lerp(p.zoom.from, p.zoom.to, 0.6 * q + 0.4 * easeInOutSine(q));

  if (p.theme === 'cream') {
    // Fit inside 1480 x 830, leaving room for the source line underneath.
    const k = Math.min(1480 / iw, 830 / ih);
    const w = iw * k;
    const h = ih * k;
    const x = (1920 - w) / 2;
    const y = (1080 - h) / 2 - (p.caption ? 20 : 0);
    return (
      <AbsoluteFill style={{ background: C.cream }}>
        <AsciiCanvas variant="ascii" t={t} seedOffset={1} />
        <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, transform: `scale(${zoom.toFixed(5)})`, transformOrigin: '50% 50%' }}>
          <div style={{ position: 'absolute', inset: 0, borderRadius: 24, overflow: 'hidden', background: '#FFFFFF', boxShadow: '0 0 0 1px #E3E3E1, 0 18px 50px rgba(70,60,45,0.10)' }}>
            <Media src={p.src} startSec={p.videoStartSec} loop fit="cover" />
          </div>
          <Highlights boxes={p.highlights} t={t} k={k} />
        </div>
        {p.caption ? (
          <div style={{ position: 'absolute', left: 960, top: y + h + 34, transform: 'translateX(-50%)', background: C.cream, padding: '4px 16px', borderRadius: 8, fontFamily: `"${F.mono}"`, fontWeight: 500, fontSize: 19, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#77776F', whiteSpace: 'nowrap' }}>{p.caption}</div>
        ) : null}
        <FaceCircle spec={p.faceCircle} />
      </AbsoluteFill>
    );
  }

  // Dark: the page fills the frame width; anything taller is reached by panning.
  const k = 1920 / iw;
  const pageH = Math.max(1080, ih * k);
  const f = p.focus;
  const centre = f ? { x: (f.x + f.w / 2) * k, y: (f.y + f.h / 2) * k } : { x: 960, y: Math.min(pageH / 2, 540) };
  const view = p.panKeyframes.length ? viewAt(p.panKeyframes, t) : { scale: zoom, x: centre.x, y: centre.y };
  const spot = f ? easeOutCubic(prog(t, f.at ?? from, 0.4)) : 0;
  const pad = 14;
  return (
    <AbsoluteFill style={{ background: C.darkPage }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: pageH, transformOrigin: '0 0', transform: viewTransform(view, 1920, pageH) }}>
        <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: ih * k, filter: spot > 0 ? `blur(${(spot * 7).toFixed(2)}px) brightness(${(1 - spot * 0.58).toFixed(3)})` : undefined }}>
          <Media src={p.src} startSec={p.videoStartSec} loop fit="cover" />
        </div>
        {f && spot > 0 ? (
          <div
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: 1920,
              height: ih * k,
              opacity: spot,
              clipPath: `inset(${(f.y * k - pad).toFixed(1)}px ${(1920 - (f.x + f.w) * k - pad).toFixed(1)}px ${(ih * k - (f.y + f.h) * k - pad).toFixed(1)}px ${(f.x * k - pad).toFixed(1)}px round 18px)`,
            }}
          >
            <Media src={p.src} startSec={p.videoStartSec} loop fit="cover" />
          </div>
        ) : null}
        <Highlights boxes={p.highlights} t={t} k={k} />
      </div>
      {p.caption ? (
        <div style={{ position: 'absolute', left: 56, bottom: 44, fontFamily: `"${F.mono}"`, fontWeight: 500, fontSize: 19, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'rgba(255,255,253,0.62)', whiteSpace: 'nowrap' }}>{p.caption}</div>
      ) : null}
      <FaceCircle spec={p.faceCircle} />
    </AbsoluteFill>
  );
};
