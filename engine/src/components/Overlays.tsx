import React from 'react';
import { Img, staticFile } from 'remotion';
import { F } from '../fonts.ts';
import type { Handwritten, IconPop } from '../schema.ts';
import { C } from '../theme.ts';
import { easeOutBack, easeOutCubic, prog } from '../timing.ts';
import { AtBaseline } from './text.tsx';

/**
 * Floating app icons over footage (camera, broll). Each is a rounded tile with a soft, deep drop
 * shadow and a hairline edge, so a white icon still reads on a bright wall. A `label` is drawn as a
 * cream or coral pill under the tile; without one nothing is drawn there.
 */
export const IconPops: React.FC<{ icons: IconPop[]; t: number }> = ({ icons, t }) => (
  <>
    {icons.map((ic, i) => {
      const a = prog(t, ic.at, 0.26);
      if (a <= 0) return null;
      const s = easeOutBack(a);
      const r = ic.size * ic.radius;
      const fs = Math.max(22, Math.min(34, Math.round(ic.size * 0.17)));
      const pillH = Math.round(fs * 1.8);
      const pa = easeOutCubic(prog(t, ic.at + 0.12, 0.22)); // the pill follows the tile
      return (
        <div key={i} style={{ position: 'absolute', left: ic.x - ic.size / 2, top: ic.y - ic.size / 2, width: ic.size, opacity: Math.min(1, a * 3), transform: `rotate(${ic.rotate}deg) scale(${s.toFixed(4)})`, transformOrigin: `50% ${ic.size / 2}px` }}>
          <div style={{ position: 'relative', width: ic.size, height: ic.size, borderRadius: r, boxShadow: '0 18px 36px rgba(15,14,14,0.28), 0 3px 8px rgba(15,14,14,0.14)' }}>
            <div style={{ width: '100%', height: '100%', borderRadius: r, overflow: 'hidden' }}>
              <Img src={staticFile(ic.src)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            </div>
            <div style={{ position: 'absolute', inset: 0, borderRadius: r, boxShadow: 'inset 0 0 0 1px rgba(15,14,14,0.10)' }} />
          </div>
          {ic.label ? (
            <div style={{ marginTop: Math.round(ic.size * 0.11), marginLeft: -220, marginRight: -220, display: 'flex', justifyContent: 'center', opacity: pa, transform: `translateY(${((1 - pa) * 8).toFixed(2)}px)` }}>
              <div
                style={{
                  height: pillH,
                  padding: `0 ${Math.round(fs * 0.72)}px`,
                  borderRadius: pillH / 2,
                  display: 'flex',
                  alignItems: 'center',
                  background: ic.labelTone === 'coral' ? C.coral : C.cream,
                  color: ic.labelTone === 'coral' ? '#231610' : C.ink,
                  fontFamily: `"${F.typed}"`,
                  fontWeight: 500,
                  fontSize: fs,
                  letterSpacing: '0.002em',
                  whiteSpace: 'nowrap',
                  boxShadow: '0 8px 18px rgba(15,14,14,0.22)',
                }}
              >
                {ic.label}
              </div>
            </div>
          ) : null}
        </div>
      );
    })}
  </>
);

/** White handwritten notes that write on, with an optional curved arrow. */
export const HandwrittenNotes: React.FC<{ notes: Handwritten[]; t: number }> = ({ notes, t }) => (
  <>
    {notes.map((h, i) => {
      const w = easeOutCubic(prog(t, h.at, 0.42));
      if (w <= 0) return null;
      const textW = h.text.length * h.size * 0.42; // Caveat averages about 0.42 em per character
      const draw = easeOutCubic(prog(t, h.at + 0.3, 0.38));
      let arrow: React.ReactNode = null;
      if (h.arrowTo) {
        // Leave from whichever end of the note is nearer the target, and curve on the way.
        const fromLeft = h.arrowTo.x < h.x + textW / 2;
        const sx = fromLeft ? h.x - 12 : h.x + textW + 12;
        const sy = h.y - h.size * 0.3;
        const ex = h.arrowTo.x;
        const ey = h.arrowTo.y;
        const mx = (sx + ex) / 2;
        const my = (sy + ey) / 2;
        const len = Math.hypot(ex - sx, ey - sy);
        const nx = -(ey - sy) / len;
        const ny = (ex - sx) / len;
        const bend = Math.min(90, len * 0.28) * (fromLeft ? -1 : 1);
        const cx = mx + nx * bend;
        const cy = my + ny * bend;
        const ang = Math.atan2(ey - cy, ex - cx);
        const head = 16;
        const L = len * 1.15;
        arrow = (
          <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: 'visible' }}>
            <path d={`M ${sx} ${sy} Q ${cx} ${cy} ${ex} ${ey}`} fill="none" stroke={C.white} strokeWidth={3} strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - draw)} />
            {draw > 0.92 ? (
              <path
                d={`M ${ex + Math.cos(ang + 2.6) * head} ${ey + Math.sin(ang + 2.6) * head} L ${ex} ${ey} L ${ex + Math.cos(ang - 2.6) * head} ${ey + Math.sin(ang - 2.6) * head}`}
                fill="none"
                stroke={C.white}
                strokeWidth={3}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ) : null}
          </svg>
        );
      }
      return (
        <React.Fragment key={i}>
          <AtBaseline x={h.x} baselineY={h.y} family={F.hand} size={h.size} style={{ filter: 'drop-shadow(0 1px 6px rgba(0,0,0,0.4))' }}>
            <div style={{ fontFamily: `"${F.hand}"`, fontWeight: 600, fontSize: h.size, color: C.white, whiteSpace: 'nowrap', transform: `rotate(${h.rotate}deg)`, transformOrigin: '0 100%', clipPath: `inset(-30% ${((1 - w) * 100).toFixed(2)}% -30% -5%)` }}>{h.text}</div>
          </AtBaseline>
          {arrow}
        </React.Fragment>
      );
    })}
  </>
);
