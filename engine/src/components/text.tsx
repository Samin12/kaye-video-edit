import React from 'react';
import { F, baselineFrac, topForBaseline } from '../fonts.ts';
import { C, M } from '../theme.ts';
import { easeOutCubic, prog } from '../timing.ts';

/**
 * Kaye's title move: each word rises from behind a mask at its own baseline over 0.21 s, the next
 * word starting 0.17 s later. The mask box is padded so italic overhang and descenders never clip
 * once the word has landed.
 */
export const RisingWords: React.FC<{
  text: string;
  t: number; // chapter time now
  at: number; // first word starts
  size: number;
  color: string;
  family?: string;
  italic?: boolean;
  weight?: number;
  tracking?: string;
  gapEm?: number;
}> = ({ text, t, at, size, color, family = F.title, italic = true, weight = 600, tracking = '-0.02em', gapEm = 0.12 }) => {
  const words = text.trim().split(/\s+/);
  // The mask's bottom edge is the baseline while a word rises (so it appears from the baseline, as
  // in the reference), then drops away as the word lands so descenders show.
  const below = 1 - baselineFrac(family, italic); // box bottom to baseline, em
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'baseline',
        gap: `${gapEm}em`,
        fontFamily: `"${family}"`,
        fontStyle: italic ? 'italic' : 'normal',
        fontWeight: weight,
        fontSize: size,
        lineHeight: 1,
        letterSpacing: tracking,
        color,
        whiteSpace: 'nowrap',
        fontOpticalSizing: 'auto',
      }}
    >
      {words.map((w, i) => {
        const raw = prog(t, at + i * M.wordStagger, M.wordRise);
        if (raw <= 0) return <span key={i} style={{ display: 'inline-block', visibility: 'hidden' }}>{w}</span>;
        const p = easeOutCubic(raw);
        const open = prog(raw, 0.7, 0.3); // last third of the rise: let the descenders out
        const bottom = below - open * (below + 0.34);
        return (
          <span key={i} style={{ display: 'inline-block', clipPath: `inset(-0.3em -0.4em ${bottom.toFixed(4)}em -0.3em)` }}>
            <span style={{ display: 'inline-block', transform: `translateY(${((1 - p) * 105).toFixed(2)}%)` }}>{w}</span>
          </span>
        );
      })}
    </div>
  );
};

/** When the last word of a RisingWords line has landed. */
export const risingDone = (text: string, at: number) => at + (text.trim().split(/\s+/).length - 1) * M.wordStagger + M.wordRise;

/**
 * Typewriter line: one character per frame at 24 fps, the newest character at half opacity.
 * Untyped characters are laid out but invisible, so words never jump to the next line mid-word.
 */
export const TypedLine: React.FC<{
  text: string;
  t: number;
  at: number;
  cps?: number;
  size?: number;
  lineHeight?: number;
  color?: string;
  width?: number;
  family?: string;
  weight?: number;
  caret?: boolean;
}> = ({ text, t, at, cps = M.typeCps, size = 40, lineHeight = 48, color = C.white, width = 620, family = F.typed, weight = 500 }) => {
  const shown = Math.max(0, Math.min(text.length, Math.floor((t - at) * cps)));
  const head = shown > 0 ? text.slice(0, shown - 1) : '';
  const newest = shown > 0 ? text.slice(shown - 1, shown) : '';
  const settled = shown >= text.length && t - at > text.length / cps + 0.06;
  return (
    <div style={{ width, fontFamily: `"${family}"`, fontWeight: weight, fontSize: size, lineHeight: `${lineHeight}px`, color, whiteSpace: 'pre-wrap', letterSpacing: '0.002em' }}>
      <span>{head}</span>
      <span style={{ opacity: settled ? 1 : 0.5 }}>{newest}</span>
      <span style={{ opacity: 0 }}>{text.slice(shown)}</span>
    </div>
  );
};
export const typedDone = (text: string, at: number, cps: number = M.typeCps) => at + text.length / cps;

/** Absolutely positioned box whose first text baseline sits exactly on `baselineY`. */
export const AtBaseline: React.FC<{
  x: number;
  baselineY: number;
  family: string;
  italic?: boolean;
  size: number;
  lineHeight?: number; // px, default = size
  align?: 'left' | 'center' | 'right';
  width?: number;
  children: React.ReactNode;
  style?: React.CSSProperties;
}> = ({ x, baselineY, family, italic = false, size, lineHeight, align = 'left', width, children, style }) => {
  const lh = lineHeight ?? size;
  const top = topForBaseline(family, italic, size, lh, baselineY);
  const tx = align === 'center' ? '-50%' : align === 'right' ? '-100%' : '0';
  return (
    <div style={{ position: 'absolute', left: x, top, width, transform: tx === '0' ? undefined : `translateX(${tx})`, lineHeight: `${lh}px`, ...style }}>
      {children}
    </div>
  );
};

/** Eyebrow + serif headline used on the white diagram and table grounds. */
export const WhiteHeader: React.FC<{ eyebrow?: string; headline: string; opacity?: number; baselineY?: number }> = ({ eyebrow, headline, opacity = 1, baselineY = 212 }) => {
  // Long headlines step down so they never run off the frame.
  const size = headline.length <= 30 ? 92 : headline.length <= 38 ? 82 : headline.length <= 48 ? 68 : 56;
  return (
    <div style={{ opacity }}>
      {eyebrow ? (
        <AtBaseline x={960} baselineY={92} family={F.mono} size={20} align="center">
          <span style={{ fontFamily: `"${F.mono}"`, fontWeight: 500, fontSize: 20, letterSpacing: '0.12em', textTransform: 'uppercase', color: C.coralEyebrow, whiteSpace: 'nowrap' }}>{eyebrow}</span>
        </AtBaseline>
      ) : null}
      <AtBaseline x={960} baselineY={baselineY} family={F.serif} size={size} align="center">
        <span style={{ fontFamily: `"${F.serif}"`, fontWeight: 500, fontSize: size, letterSpacing: '-0.03em', color: C.ink, whiteSpace: 'nowrap', fontOpticalSizing: 'auto' }}>{headline}</span>
      </AtBaseline>
    </div>
  );
};
