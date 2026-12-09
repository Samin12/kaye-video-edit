import React from 'react';
import { AbsoluteFill, OffthreadVideo, staticFile } from 'remotion';
import type { PropsOf } from '../schema.ts';
import { easeInOutSine, lerp, useClock } from '../timing.ts';
import { LowerThird } from '../components/LowerThird.tsx';
import { HandwrittenNotes, IconPops } from '../components/Overlays.tsx';

/** Full-frame talking head. Punch-ins are about a fixed anchor; text and icons stay in screen space. */
export const Camera: React.FC<PropsOf<'camera'>> = (p) => {
  const { t, from, to, local, dur, arollAt, arollSrc, fps } = useClock();
  if (!arollSrc) return <AbsoluteFill style={{ background: '#000' }} />;
  // A slow push that never visibly starts or stops: mostly linear, lightly eased at both ends.
  const q = dur > 0 ? local / dur : 0;
  const scale = p.zoom ? lerp(p.zoom.from, p.zoom.to, 0.65 * q + 0.35 * easeInOutSine(q)) : (p.scale ?? 1);
  return (
    <AbsoluteFill style={{ background: '#000' }}>
      <div style={{ position: 'absolute', inset: 0, transform: `scale(${scale.toFixed(5)})`, transformOrigin: `${p.originX * 100}% ${p.originY * 100}%` }}>
        <OffthreadVideo src={staticFile(arollSrc)} trimBefore={Math.round(arollAt * fps)} muted style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        {p.vignette > 0 ? <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse 75% 75% at 50% 50%, rgba(0,0,0,0) 60%, rgba(0,0,0,${p.vignette}) 100%)` }} /> : null}
      </div>
      <IconPops icons={p.iconPops} t={t} />
      <HandwrittenNotes notes={p.handwritten} t={t} />
      {p.lowerThird ? <LowerThird spec={p.lowerThird} t={t} from={from} to={to} /> : null}
    </AbsoluteFill>
  );
};
