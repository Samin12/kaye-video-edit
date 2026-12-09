import React from 'react';
import { AbsoluteFill } from 'remotion';
import { F, textWidth, topForBaseline } from '../fonts.ts';
import type { PropsOf } from '../schema.ts';
import { C, M } from '../theme.ts';
import { useClock } from '../timing.ts';
import { FaceCircle, Media } from '../components/Media.tsx';
import { RisingWords, TypedLine, risingDone } from '../components/text.tsx';

/**
 * Coral title over full-screen dark macro B-roll (k_0086_50). The title block is centred in the upper
 * half; the white typed line is left-aligned to the title's left edge. "\n" in the title makes a
 * second line.
 */
export const EditorialTitleCard: React.FC<PropsOf<'editorialTitleCard'>> = (p) => {
  const { t, from, local, dur, media } = useClock();
  const drift = 1 + p.drift * (dur > 0 ? local / dur : 0);
  const lines = p.title.split('\n').map((l) => l.trim()).filter(Boolean);
  // Step the size down until the widest line fits 1640 px.
  let size = p.size;
  const widest = (s: number) => Math.max(...lines.map((l) => textWidth(l.replace(/\s+/g, ' '), `italic 600 ${s}px "${F.title}"`, -0.02 * s)));
  while (size > 70 && widest(size) > 1640) size -= 4;
  const blockW = widest(size);
  const pitch = Math.round(size * 0.92);
  const at = p.titleAt ?? from + M.titleDelay;
  const left = Math.round((1920 - blockW) / 2);
  let cursor = at;
  const starts = lines.map((l) => {
    const s = cursor;
    cursor = risingDone(l, s) - M.wordRise + M.wordStagger;
    return s;
  });
  const lastBaseline = p.titleBaselineY + (lines.length - 1) * pitch;
  const subAt = Math.max(at + (M.typeDelay - M.titleDelay), risingDone(lines[lines.length - 1], starts[starts.length - 1]) - 0.02);
  // Moving footage changes under the title, so a soft dark pool sits behind the title block only.
  // Stills and flat grounds keep the v1 look unless `scrim` is set.
  const scrim = p.scrim ?? (p.src && media[p.src]?.kind === 'video' ? 0.38 : 0);
  const blockTop = p.titleBaselineY - size * 0.78;
  const blockBottom = lastBaseline + (p.subtitle ? 110 : size * 0.2);
  const poolCy = (blockTop + blockBottom) / 2;
  const poolRx = Math.min(1500, blockW / 2 + 420);
  const poolRy = (blockBottom - blockTop) / 2 + 210;

  return (
    <AbsoluteFill style={{ background: p.background }}>
      {p.src ? (
        <div style={{ position: 'absolute', inset: 0, transform: `scale(${drift.toFixed(5)})`, transformOrigin: '50% 60%' }}>
          <Media src={p.src} startSec={p.videoStartSec} loop fit="cover" />
        </div>
      ) : null}
      {p.src && p.darken > 0 ? <div style={{ position: 'absolute', inset: 0, background: `linear-gradient(180deg, rgba(0,0,0,${Math.min(0.95, p.darken + 0.22)}) 0%, rgba(0,0,0,${p.darken}) 48%, rgba(0,0,0,${p.darken * 0.75}) 100%)` }} /> : null}

      {scrim > 0 ? <div style={{ position: 'absolute', inset: 0, background: `radial-gradient(ellipse ${poolRx.toFixed(0)}px ${poolRy.toFixed(0)}px at 960px ${poolCy.toFixed(0)}px, rgba(0,0,0,${scrim}) 0%, rgba(0,0,0,${(scrim * 0.72).toFixed(3)}) 45%, rgba(0,0,0,0) 100%)` }} /> : null}

      {p.eyebrow ? (
        <div style={{ position: 'absolute', left, top: topForBaseline(F.mono, false, 22, 22, p.titleBaselineY - size * 0.7 - 34), lineHeight: '22px', fontFamily: `"${F.mono}"`, fontWeight: 500, fontSize: 22, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.coralBlock, whiteSpace: 'nowrap', opacity: t >= at ? 1 : 0 }}>{p.eyebrow}</div>
      ) : null}
      {lines.map((l, i) => (
        <div key={i} style={{ position: 'absolute', left, top: topForBaseline(F.title, true, size, size, p.titleBaselineY + i * pitch), lineHeight: `${size}px` }}>
          <RisingWords text={l} t={t} at={starts[i]} size={size} color={p.titleColor} />
        </div>
      ))}
      {p.subtitle ? (
        <div style={{ position: 'absolute', left: left + 6, top: topForBaseline(F.typed, false, 40, 48, lastBaseline + 66), lineHeight: '48px' }}>
          <TypedLine text={p.subtitle} t={t} at={subAt} color={p.subtitleColor} width={Math.max(620, Math.min(1100, blockW + 200))} />
        </div>
      ) : null}
      <FaceCircle spec={p.faceCircle} />
    </AbsoluteFill>
  );
};
