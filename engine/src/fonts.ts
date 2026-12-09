// Fonts load from public/fonts (the exact Google Fonts files, copied once by scripts/fetch_fonts.mjs),
// never from the network. A font that fails to load fails the render: no silent fallback faces.

import { staticFile } from 'remotion';

export const F = {
  title: 'Fraunces', // coral italic titles, step labels
  typed: 'Outfit', // white typed line, step-card title
  serif: 'Newsreader', // headlines on white, box titles, table labels
  ui: 'DM Sans', // table cells, comparison labels, Claude UI
  mono: 'JetBrains Mono', // eyebrows, captions, ASCII, prompt viewer
  hand: 'Caveat', // handwritten notes
} as const;

// Every file is a variable font, so one file per family + style covers the whole weight range.
const FACES: { family: string; style: 'normal' | 'italic'; weight: string; file: string; check: string[] }[] = [
  { family: F.title, style: 'italic', weight: '400 800', file: 'Fraunces-italic-600.woff2', check: ['600'] },
  { family: F.title, style: 'normal', weight: '400 800', file: 'Fraunces-normal-600.woff2', check: ['600'] },
  { family: F.typed, style: 'normal', weight: '300 800', file: 'Outfit-normal-500.woff2', check: ['500', '600'] },
  { family: F.serif, style: 'normal', weight: '300 800', file: 'Newsreader-normal-500.woff2', check: ['500'] },
  { family: F.serif, style: 'italic', weight: '300 800', file: 'Newsreader-italic-500.woff2', check: ['500'] },
  { family: F.ui, style: 'normal', weight: '300 800', file: 'DMSans-normal-500.woff2', check: ['400', '500'] },
  { family: F.mono, style: 'normal', weight: '300 800', file: 'JetBrainsMono-normal-500.woff2', check: ['400', '500'] },
  { family: F.hand, style: 'normal', weight: '400 700', file: 'Caveat-normal-600.woff2', check: ['600'] },
];

/** Ascent / descent as a share of the font size, so text can be placed by its baseline. */
const metrics = new Map<string, { asc: number; desc: number }>();
const key = (family: string, italic: boolean) => `${family}|${italic ? 'i' : 'n'}`;

let loading: Promise<void> | null = null;

export function loadFonts(): Promise<void> {
  if (loading) return loading;
  loading = (async () => {
    await Promise.all(
      FACES.map(async (f) => {
        const face = new FontFace(f.family, `url("${staticFile(`fonts/${f.file}`)}") format("woff2")`, { style: f.style, weight: f.weight });
        await face.load();
        document.fonts.add(face);
      }),
    );
    await document.fonts.ready;
    const ctx = document.createElement('canvas').getContext('2d')!;
    for (const f of FACES) {
      for (const w of f.check) {
        const spec = `${f.style} ${w} 100px "${f.family}"`;
        if (!document.fonts.check(spec)) throw new Error(`font not loaded: ${spec} (public/fonts/${f.file})`);
      }
      ctx.font = `${f.style} ${f.check[0]} 100px "${f.family}"`;
      const m = ctx.measureText('Hxg');
      metrics.set(key(f.family, f.style === 'italic'), { asc: m.fontBoundingBoxAscent / 100, desc: m.fontBoundingBoxDescent / 100 });
    }
  })();
  return loading;
}

/**
 * `top` for a text box so that its FIRST baseline lands on `baselineY`.
 * (A line box of height L puts the baseline at L/2 + (ascent - descent)/2 from its top.)
 */
export function topForBaseline(family: string, italic: boolean, sizePx: number, lineHeightPx: number, baselineY: number): number {
  const m = metrics.get(key(family, italic));
  if (!m) throw new Error(`no metrics for ${family}: fonts are not loaded yet`);
  return baselineY - (lineHeightPx / 2 + ((m.asc - m.desc) / 2) * sizePx);
}

/** Where the baseline sits inside a one-line box of line-height 1, as a share of the font size (from the top). */
export function baselineFrac(family: string, italic: boolean): number {
  const m = metrics.get(key(family, italic));
  if (!m) throw new Error(`no metrics for ${family}: fonts are not loaded yet`);
  return 0.5 + (m.asc - m.desc) / 2;
}

let measureCtx: CanvasRenderingContext2D | null = null;
/** Width of a run of text in px (after fonts are loaded). */
export function textWidth(text: string, font: string, letterSpacingPx = 0): number {
  measureCtx ??= document.createElement('canvas').getContext('2d')!;
  measureCtx.font = font;
  return measureCtx.measureText(text).width + letterSpacingPx * text.length;
}

/** Break text into lines no wider than `maxW` (after fonts are loaded). "\n" forces a break. */
export function wrapText(text: string, font: string, maxW: number, letterSpacingPx = 0): string[] {
  const out: string[] = [];
  for (const para of text.split('\n')) {
    let line = '';
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (line && textWidth(next, font, letterSpacingPx) > maxW) {
        out.push(line);
        line = word;
      } else line = next;
    }
    out.push(line);
  }
  return out;
}
