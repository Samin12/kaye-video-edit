import React from 'react';
import { AbsoluteFill } from 'remotion';
import { F } from '../fonts.ts';
import type { PropsOf } from '../schema.ts';
import { C } from '../theme.ts';
import { easeOutCubic, prog, useClock } from '../timing.ts';
import { WhiteHeader } from '../components/text.tsx';
import { DotGlobe } from '../components/textures.tsx';

// Measured from k_0655_50.
const PANEL = { x: 120, y: 325, w: 1680 };
const INSET = 30; // rules stop this far from the panel edge
const HEAD_H = 115;
const LABEL_W = 565; // row-label column

const mix = (a: string, b: string, p: number) => {
  const h = (s: string, i: number) => parseInt(s.slice(1 + i * 2, 3 + i * 2), 16);
  const c = [0, 1, 2].map((i) => Math.round(h(a, i) + (h(b, i) - h(a, i)) * p));
  return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
};

/** Comparison table: coral header chip on the winner, cells filling in as they are spoken, tiny bars. */
export const ComparisonTable: React.FC<PropsOf<'comparisonTable'>> = (p) => {
  const { t, from } = useClock();
  const n = p.rows.length;
  const rowH = Math.min(118, Math.floor(515 / n));
  const panelH = HEAD_H + n * rowH + 12;
  const colW = (PANEL.w - INSET * 2 - LABEL_W) / p.columns.length;
  const colX = (i: number) => PANEL.x + INSET + LABEL_W + i * colW;
  const rowY = (i: number) => PANEL.y + HEAD_H + i * rowH;

  return (
    <AbsoluteFill style={{ background: C.ground }}>
      <DotGlobe t={t} cx={960} cy={520} r={300} />
      <WhiteHeader eyebrow={p.eyebrow} headline={p.headline} baselineY={p.eyebrow ? 214 : 200} />

      <div style={{ position: 'absolute', left: PANEL.x, top: PANEL.y, width: PANEL.w, height: panelH, borderRadius: 24, background: C.panel, boxShadow: `0 0 0 1px ${C.rule}` }} />

      {/* rules */}
      {Array.from({ length: n }, (_, i) => (
        <div key={`h${i}`} style={{ position: 'absolute', left: PANEL.x + INSET, top: rowY(i), width: PANEL.w - INSET * 2, height: 1.5, background: C.rule }} />
      ))}
      {p.columns.map((_, i) => (
        <div key={`v${i}`} style={{ position: 'absolute', left: colX(i), top: PANEL.y + 36, width: 1.5, height: panelH - 36 - 30, background: C.rule }} />
      ))}

      {/* header */}
      {p.columns.map((c, i) => (
        <div key={`c${i}`} style={{ position: 'absolute', left: colX(i), top: PANEL.y, width: colW, height: HEAD_H, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <div
            style={{
              ...(c.winner ? { background: C.coralBlock, borderRadius: 10, width: colW - 46, height: 75 } : {}),
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: `"${F.serif}"`,
              fontWeight: 500,
              fontSize: c.label.length > 14 ? 44 : 56,
              letterSpacing: '-0.025em',
              color: c.winner ? '#231610' : C.ink,
              whiteSpace: 'nowrap',
              paddingBottom: 6,
              boxSizing: 'border-box',
            }}
          >
            {c.label}
          </div>
        </div>
      ))}

      {/* rows */}
      {p.rows.map((r, i) => {
        const la = easeOutCubic(prog(t, r.at ?? from, r.at === undefined ? 0 : 0.3));
        return (
          <React.Fragment key={i}>
            <div style={{ position: 'absolute', left: PANEL.x + INSET + 16, top: rowY(i), width: LABEL_W - 30, height: rowH, display: 'flex', alignItems: 'center', opacity: la, fontFamily: `"${F.serif}"`, fontWeight: 500, fontSize: r.label.length > 22 ? 36 : 44, letterSpacing: '-0.025em', color: C.ink, whiteSpace: 'nowrap', paddingBottom: 4, boxSizing: 'border-box' }}>{r.label}</div>
            {r.cells.map((cell, j) => {
              if (!cell || t < cell.at) return null;
              const a = easeOutCubic(prog(t, cell.at, 0.28));
              // Fresh value is deep coral, then settles to ink.
              const settle = prog(t, cell.at + 0.9, 0.45);
              const color = mix(C.coralDeep, C.ink, settle);
              const barW = colW - 86;
              const fill = easeOutCubic(prog(t, cell.at + 0.1, 0.65));
              return (
                <div key={j} style={{ position: 'absolute', left: colX(j), top: rowY(i), width: colW, height: rowH, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 13, opacity: a, transform: `translateY(${((1 - a) * 9).toFixed(2)}px)` }}>
                  {cell.text ? <div style={{ fontFamily: `"${F.ui}"`, fontWeight: 400, fontSize: cell.text.length > 26 ? 25 : 30, color, whiteSpace: 'nowrap', letterSpacing: '0.002em' }}>{cell.text}</div> : null}
                  {cell.bar ? (
                    <div style={{ width: barW, height: 7, borderRadius: 4, background: C.barTrack, overflow: 'hidden' }}>
                      <div style={{ width: barW * cell.bar.value * fill, height: '100%', borderRadius: 4, background: cell.bar.tone === 'dark' ? C.barDark : C.coralBlock }} />
                    </div>
                  ) : null}
                </div>
              );
            })}
          </React.Fragment>
        );
      })}
    </AbsoluteFill>
  );
};
