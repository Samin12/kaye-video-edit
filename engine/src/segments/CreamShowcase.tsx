import React from 'react';
import { AbsoluteFill } from 'remotion';
import { F } from '../fonts.ts';
import type { PropsOf } from '../schema.ts';
import { C } from '../theme.ts';
import { dbToGain, easeOutCubic, prog, useClock } from '../timing.ts';
import { FaceCircle, Media } from '../components/Media.tsx';
import { AsciiCanvas } from '../components/textures.tsx';

const RADIUS = 40;

/** Clip sound with a 2-frame fade at each end, so a hard cut never clicks. */
export const clipVolume = (db: number, durSec: number, fps: number) => (f: number) => dbToGain(db) * Math.min(prog(f / fps, 0, 0.07), 1 - prog(f / fps, durSec - 0.07, 0.07));

/** Card size for a landscape / still showcase. The house card is 1200x900 (4:3). */
function cardSize(aspect: number, mode: 'auto' | '4:3' | '16:9'): { w: number; h: number } {
  if (mode === '4:3') return { w: 1200, h: 900 };
  if (mode === '16:9') return { w: 1440, h: 810 };
  if (aspect >= 2.05) return { w: 1560, h: Math.round(1560 / aspect) }; // ultra-wide: keep it whole
  if (aspect >= 1.6) return { w: 1440, h: 810 };
  if (aspect >= 1.15) return { w: 1200, h: 900 };
  return { w: Math.max(506, Math.round(900 * aspect)), h: 900 }; // square or portrait still
}

/** Small grey credit. It sits on a patch of the canvas colour so the ASCII never runs through it. */
const Credit: React.FC<{ x: number; y: number; text: string; ground: string }> = ({ x, y, text, ground }) => (
  <div style={{ position: 'absolute', left: x, top: y, fontFamily: `"${F.ui}"`, fontWeight: 500, fontSize: 22, lineHeight: '30px', color: '#6B6B65', background: ground, padding: '2px 12px 2px 4px', borderRadius: 8, whiteSpace: 'nowrap' }}>{text}</div>
);

/** The house frame for showing finished work: a rounded card on the cream ASCII canvas. */
export const CreamShowcase: React.FC<PropsOf<'creamShowcase'>> = (p) => {
  const { t, from, dur, media, fps } = useClock();
  const ground = p.canvas === 'ascii' ? C.cream : p.canvas === 'specks' ? C.offWhite : '#FBF3EF';
  const vol = (on: boolean) => (on ? clipVolume(p.videoVolumeDb, dur, fps) : undefined);

  let cards: React.ReactNode;
  let face = { x: 1682, y: 864, size: 314 };
  let creditAt = { x: 360, y: 1006 };

  if (p.mediaType === 'multiVertical') {
    const n = p.items.length;
    const labelled = p.items.some((it) => it.label);
    const h = n === 2 ? (labelled ? 840 : 880) : labelled ? 760 : 800;
    const w = Math.round((h * 9) / 16);
    const gap = n === 2 ? 110 : 64;
    const total = n * w + (n - 1) * gap;
    const x0 = (1920 - total) / 2;
    const y0 = labelled ? (1080 - h - 56) / 2 : (1080 - h) / 2;
    creditAt = { x: x0, y: y0 + h + (labelled ? 58 : 14) };
    cards = p.items.map((it, i) => {
      const a = easeOutCubic(prog(t, it.at ?? from, it.at === undefined ? 0 : 0.32));
      if (a <= 0) return null;
      const x = x0 + i * (w + gap);
      return (
        <React.Fragment key={i}>
          <div style={{ position: 'absolute', left: x, top: y0, width: w, height: h, borderRadius: RADIUS, overflow: 'hidden', background: C.darkPage, opacity: a, transform: `translateY(${((1 - a) * 22).toFixed(2)}px) scale(${(0.97 + 0.03 * a).toFixed(4)})` }}>
            <Media src={it.src} startSec={it.videoStartSec} loop={p.loop} fit="cover" volume={vol(p.playVideoAudio && it.audio)} />
          </div>
          {it.label ? (
            <div style={{ position: 'absolute', left: x + w / 2, top: y0 + h + 14, transform: 'translateX(-50%)', opacity: a, background: ground, padding: '2px 14px', borderRadius: 8, fontFamily: `"${F.ui}"`, fontWeight: 500, fontSize: 30, lineHeight: '40px', color: C.inkSoft, whiteSpace: 'nowrap' }}>{it.label}</div>
          ) : null}
        </React.Fragment>
      );
    });
  } else if (p.mediaType === 'verticalPhone') {
    const w = 540;
    const h = 960;
    creditAt = { x: (1920 - w) / 2 + w + 34, y: 60 + h - 34 };
    cards = (
      <div style={{ position: 'absolute', left: (1920 - w) / 2, top: 60, width: w, height: h, borderRadius: RADIUS, overflow: 'hidden', background: C.darkPage }}>
        <Media src={p.src!} startSec={p.videoStartSec} loop={p.loop} fit="cover" volume={vol(p.playVideoAudio)} />
      </div>
    );
  } else {
    const info = media[p.src!];
    const aspect = info && info.height ? info.width / info.height : 4 / 3;
    // "contain" must show the whole picture, so the card takes the picture's own shape (no bands).
    const exact = p.fit === 'contain' && p.cardAspect === 'auto';
    const { w, h } = exact ? (aspect >= 1560 / 900 ? { w: 1560, h: Math.round(1560 / aspect) } : { w: Math.round(900 * aspect), h: 900 }) : cardSize(aspect, p.cardAspect);
    const x = (1920 - w) / 2;
    const y = (1080 - h) / 2;
    creditAt = { x, y: y + h + 12 };
    // On the house card the circle overlaps the card's bottom-right corner.
    face = { x: Math.min(x + w + 75, 1920 - 40 - 170), y: y + h - 128, size: 340 };
    cards = (
      <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: RADIUS, overflow: 'hidden', background: C.darkPage }}>
        <Media src={p.src!} startSec={p.videoStartSec} loop={p.loop} fit={p.fit} volume={vol(p.playVideoAudio)} />
      </div>
    );
  }

  return (
    <AbsoluteFill style={{ background: ground }}>
      <AsciiCanvas variant={p.canvas} t={t} />
      {cards}
      {p.credit ? <Credit x={creditAt.x} y={creditAt.y} text={p.credit} ground={ground} /> : null}
      <FaceCircle spec={p.faceCircle} defaults={face} />
    </AbsoluteFill>
  );
};
