import React from 'react';
import { AbsoluteFill } from 'remotion';
import { F } from '../fonts.ts';
import type { PropsOf } from '../schema.ts';
import { C } from '../theme.ts';
import { easeOutCubic, prog, useClock } from '../timing.ts';
import { FaceCircle, Media } from '../components/Media.tsx';
import { AtBaseline } from '../components/text.tsx';
import { AsciiCanvas } from '../components/textures.tsx';
import { clipVolume } from './CreamShowcase.tsx';

type Geo = { plateW: number; plateH: number; xs: [number, number]; y: number; labelY: number; labelSize: number; valueY: number; valueSize: number; inset: number };

// Landscape numbers are measured from k_0415_50; portrait is the same card turned for 9:16 work.
const LANDSCAPE: Geo = { plateW: 845, plateH: 480, xs: [78, 998], y: 292, labelY: 250, labelSize: 66, valueY: 872, valueSize: 60, inset: 6 };
const PORTRAIT: Geo = { plateW: 560, plateH: 760, xs: [220, 1140], y: 158, labelY: 122, labelSize: 56, valueY: 1000, valueSize: 52, inset: 10 };

/** Two plates on the off-white canvas, a label above each, a coral takeaway below, coral outline on the one being discussed. */
export const SideBySide: React.FC<PropsOf<'sideBySide'>> = (p) => {
  const { t, from, dur, media, fps } = useClock();
  const aspectOf = (src: string) => {
    const m = media[src];
    return m && m.height ? m.width / m.height : 16 / 9;
  };
  const aL = aspectOf(p.left.src);
  const aR = aspectOf(p.right.src);
  const portrait = p.orientation === 'portrait' || (p.orientation === 'auto' && aL < 0.9 && aR < 0.9);
  const g = portrait ? PORTRAIT : LANDSCAPE;

  // Which plate is outlined right now.
  let active: 'left' | 'right' | 'none' = 'none';
  let since = from;
  if (p.highlight) {
    const at = p.highlightAt ?? from;
    if (t >= at) {
      active = p.highlight;
      since = at;
    }
  }
  for (const h of [...p.highlights].sort((a, b) => a.at - b.at)) {
    if (t >= h.at) {
      active = h.side;
      since = h.at;
    }
  }
  const outline = easeOutCubic(prog(t, since, 0.2));
  const valueIn = easeOutCubic(prog(t, p.valueAt ?? from + 1.2, 0.4));

  const sides = [
    { key: 'left' as const, plate: p.left, aspect: aL },
    { key: 'right' as const, plate: p.right, aspect: aR },
  ];

  return (
    <AbsoluteFill style={{ background: C.offWhite }}>
      <AsciiCanvas variant="specks" t={t} />
      {sides.map(({ key, plate, aspect }, i) => {
        const x = g.xs[i];
        const cx = x + g.plateW / 2;
        const innerH = g.plateH - g.inset * 2;
        const innerW = Math.min(g.plateW - g.inset * 2, Math.round(innerH * aspect));
        const cover = plate.fit === 'cover';
        const on = active === key;
        return (
          <React.Fragment key={key}>
            <AtBaseline x={cx} baselineY={g.labelY} family={F.ui} size={g.labelSize} align="center">
              <span style={{ fontFamily: `"${F.ui}"`, fontWeight: 500, fontSize: g.labelSize, letterSpacing: '-0.015em', color: C.inkSoft, whiteSpace: 'nowrap', background: C.offWhite, padding: '0 14px', borderRadius: 10 }}>{plate.label}</span>
            </AtBaseline>
            <div style={{ position: 'absolute', left: x, top: g.y, width: g.plateW, height: g.plateH, borderRadius: 16, background: C.plate, overflow: 'hidden' }}>
              <div
                style={
                  cover
                    ? { position: 'absolute', inset: 0 }
                    : { position: 'absolute', left: (g.plateW - innerW) / 2, top: g.inset, width: innerW, height: innerH, borderRadius: 8, overflow: 'hidden', background: C.darkPage }
                }
              >
                <Media src={plate.src} startSec={plate.videoStartSec} loop={p.loop} fit="cover" volume={p.audio === key ? clipVolume(0, dur, fps) : undefined} />
              </div>
            </div>
            {on ? <div style={{ position: 'absolute', left: x, top: g.y, width: g.plateW, height: g.plateH, borderRadius: 16, border: `2px solid ${C.coralOutline}`, boxSizing: 'border-box', opacity: outline }} /> : null}
            {plate.value ? (
              <AtBaseline x={cx} baselineY={g.valueY} family={F.ui} size={g.valueSize} align="center" style={{ opacity: valueIn, marginTop: (1 - valueIn) * 10 }}>
                <span style={{ fontFamily: `"${F.ui}"`, fontWeight: 500, fontSize: g.valueSize, letterSpacing: '-0.015em', color: C.coralOnWhite, whiteSpace: 'nowrap', background: C.offWhite, padding: '0 14px', borderRadius: 10 }}>{plate.value}</span>
              </AtBaseline>
            ) : null}
          </React.Fragment>
        );
      })}
      <FaceCircle spec={p.faceCircle} />
    </AbsoluteFill>
  );
};
