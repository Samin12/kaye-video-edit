import React from 'react';
import { AbsoluteFill } from 'remotion';
import { F } from '../fonts.ts';
import type { PropsOf } from '../schema.ts';
import { C } from '../theme.ts';
import { easeInOutSine, easeOutCubic, lerp, prog, useClock } from '../timing.ts';
import { LowerThird } from '../components/LowerThird.tsx';
import { FaceCircle, Media } from '../components/Media.tsx';
import { HandwrittenNotes, IconPops } from '../components/Overlays.tsx';

/**
 * Full-bleed cinematic B-roll (video or still) with the same overlays as the camera: coral
 * lower-third, big floating icons, handwritten notes, plus the face circle. The clip is silent;
 * the voice carries on over it. A slow push keeps a still from ever sitting dead.
 */
export const Broll: React.FC<PropsOf<'broll'>> = (p) => {
  const { t, from, to, local, dur } = useClock();
  const q = dur > 0 ? local / dur : 0;
  const scale = lerp(p.zoom.from, p.zoom.to, 0.65 * q + 0.35 * easeInOutSine(q));
  const s = p.scrim;
  const ca = easeOutCubic(prog(t, from + 0.2, 0.3));
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <div style={{ position: 'absolute', inset: 0, transform: `scale(${scale.toFixed(5)})`, transformOrigin: `${p.originX * 100}% ${p.originY * 100}%` }}>
        <Media src={p.src} startSec={p.startSec} loop={p.loop} fit={p.fit} />
      </div>
      {p.darken > 0 ? <div style={{ position: 'absolute', inset: 0, background: `rgba(0,0,0,${p.darken})` }} /> : null}
      {p.vignette ? <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 78% 78% at 50% 48%, rgba(0,0,0,0) 58%, rgba(0,0,0,0.34) 100%)' }} /> : null}
      {p.lowerThird && s > 0 ? (
        <>
          <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(to top, rgba(0,0,0,${s}) 0%, rgba(0,0,0,${(s * 0.62).toFixed(3)}) 26%, rgba(0,0,0,0) 64%)` }} />
          <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(to right, rgba(0,0,0,${(s * 0.6).toFixed(3)}) 0%, rgba(0,0,0,0) 56%)` }} />
        </>
      ) : p.caption && s > 0 ? (
        <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(to top, rgba(0,0,0,${(s * 0.8).toFixed(3)}) 0%, rgba(0,0,0,0) 20%)` }} />
      ) : null}

      <IconPops icons={p.iconPops} t={t} />
      <HandwrittenNotes notes={p.handwritten} t={t} />
      {p.lowerThird ? <LowerThird spec={p.lowerThird} t={t} from={from} to={to} /> : null}
      {p.caption ? (
        <div style={{ position: 'absolute', left: 56, bottom: 46, opacity: ca, fontFamily: `"${F.mono}"`, fontWeight: 500, fontSize: 20, lineHeight: '24px', letterSpacing: '0.1em', textTransform: 'uppercase', color: C.white, whiteSpace: 'nowrap', textShadow: '0 1px 10px rgba(0,0,0,0.5)' }}>{p.caption}</div>
      ) : null}
      <FaceCircle spec={p.faceCircle} />
    </AbsoluteFill>
  );
};
