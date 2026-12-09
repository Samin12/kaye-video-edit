import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { F, textWidth, wrapText } from '../fonts.ts';
import { isIconJoiner, type PropsOf } from '../schema.ts';
import { C } from '../theme.ts';
import { easeInOutCubic, easeOutBack, easeOutCubic, prog, useClock } from '../timing.ts';
import { Media } from '../components/Media.tsx';
import { WhiteHeader } from '../components/text.tsx';
import { DotGlobe } from '../components/textures.tsx';

type P = PropsOf<'dotMatrixDiagram'>;
const HERO_INK = '#231610';
const serif = (size: number) => `500 ${size}px "${F.serif}"`;

const appear = (t: number, at: number) => {
  const a = easeOutCubic(prog(t, at, 0.36));
  return { a, style: { opacity: a, transform: `translateY(${((1 - a) * 16).toFixed(2)}px) scale(${(0.97 + 0.03 * a).toFixed(4)})` } as React.CSSProperties };
};

// ---------- proof inside a box: picture, icon row, stat pill ----------

type Pic = NonNullable<P['cards'][number]['media']>;
type Visuals = { media?: Pic; icons: string[]; iconSize: number; accentBadge?: string };
const hasVisuals = (v: Visuals) => !!v.media || v.icons.length > 0 || !!v.accentBadge;

/** The diagram may sit anywhere in this band: under the headline, above the bottom margin. */
const BAND_TOP = 286;
const BAND_BOTTOM = 1040;

const BADGE_H = 38;
const badgeFont = `600 20px "${F.ui}"`;
const badgeWidth = (text: string) => Math.ceil(textWidth(text, badgeFont) + 34);

/** Width of an icon row at icon size `s`. A joiner ("->", "+") takes a little over half an icon. */
const iconRowWidth = (icons: string[], s: number) => icons.reduce((a, ic) => a + (isIconJoiner(ic) ? s * 0.56 : s), 0) + (icons.length - 1) * Math.round(s * 0.18);
/** Largest icon size, up to `want`, at which the row fits `maxW`. */
const fitIcons = (icons: string[], want: number, maxW: number) => {
  const full = iconRowWidth(icons, want);
  return full <= maxW ? want : Math.max(28, Math.floor((want * maxW) / full));
};

/** Rounded picture or muted looping video. Arrives slightly zoomed in and settles, then drifts. */
const Picture: React.FC<{ m: Pic; w: number; h: number; t: number; at: number; hero: boolean }> = ({ m, w, h, t, at, hero }) => {
  const { media, to } = useClock();
  const info = media[m.src];
  const settle = easeOutCubic(prog(t, at + 0.04, 0.9));
  const drift = prog(t, at + 0.9, Math.max(0.01, to - at - 0.9));
  const scale = 1 + 0.09 * (1 - settle) + 0.025 * drift;
  let inner: React.ReactNode;
  if (m.crop && info && info.width > 0 && info.height > 0 && m.fit === 'contain') {
    // "contain": exactly the crop region and nothing else, centred on the plate.
    const k = Math.min(w / m.crop.w, h / m.crop.h);
    const rw = m.crop.w * k;
    const rh = m.crop.h * k;
    inner = (
      <div style={{ position: 'absolute', left: (w - rw) / 2, top: (h - rh) / 2, width: rw, height: rh, overflow: 'hidden', borderRadius: rw < w - 1 || rh < h - 1 ? 8 : 0 }}>
        <Media src={m.src} startSec={m.videoStartSec} loop fit="cover" style={{ position: 'absolute', left: -m.crop.x * k, top: -m.crop.y * k, width: info.width * k, height: info.height * k, maxWidth: 'none', objectFit: 'fill' }} />
      </div>
    );
  } else if (m.crop && info && info.width > 0 && info.height > 0) {
    // "cover": zoom until the crop region just fits the box; the picture around it fills the rest.
    // Never so far out that the box would show past the edge of the picture.
    const k = Math.max(Math.min(w / m.crop.w, h / m.crop.h), w / info.width, h / info.height);
    const left = Math.min(0, Math.max(w - info.width * k, w / 2 - (m.crop.x + m.crop.w / 2) * k));
    const top = Math.min(0, Math.max(h - info.height * k, h / 2 - (m.crop.y + m.crop.h / 2) * k));
    inner = <Media src={m.src} startSec={m.videoStartSec} loop fit="cover" style={{ position: 'absolute', left, top, width: info.width * k, height: info.height * k, maxWidth: 'none', objectFit: 'fill' }} />;
  } else {
    inner = <Media src={m.src} startSec={m.videoStartSec} loop fit={m.fit} position={m.position} />;
  }
  return (
    <div style={{ position: 'relative', width: w, height: h, flexShrink: 0, borderRadius: 14, overflow: 'hidden', background: C.plate }}>
      <div style={{ position: 'absolute', inset: 0, transform: `scale(${scale.toFixed(5)})` }}>{inner}</div>
      <div style={{ position: 'absolute', inset: 0, borderRadius: 14, boxShadow: `inset 0 0 0 1px ${hero ? 'rgba(35,22,16,0.26)' : C.rule}` }} />
      {m.caption ? (
        <div style={{ position: 'absolute', left: 10, bottom: 10, maxWidth: w - 20, boxSizing: 'border-box', padding: '5px 10px', borderRadius: 7, background: 'rgba(15,14,14,0.74)', fontFamily: `"${F.mono}"`, fontWeight: 500, fontSize: 15, lineHeight: '18px', letterSpacing: '0.02em', color: C.white, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{m.caption}</div>
      ) : null}
    </div>
  );
};

/** App icons in a row; "->" draws a coral arrow and "+" a plus between them. Each icon pops in turn. */
const IconRow: React.FC<{ icons: string[]; size: number; t: number; at: number; hero: boolean }> = ({ icons, size, t, at, hero }) => {
  const stroke = hero ? HERO_INK : C.coralBlock;
  const jw = size * 0.56;
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: Math.round(size * 0.18), height: size, flexShrink: 0 }}>
      {icons.map((ic, i) => {
        const a = prog(t, at + 0.16 + i * 0.07, 0.24);
        const pop: React.CSSProperties = { opacity: Math.min(1, a * 3), transform: `scale(${(a <= 0 ? 0.6 : easeOutBack(a)).toFixed(4)})` };
        if (ic === '->') {
          const y = size / 2;
          const h = Math.max(7, size * 0.14);
          return (
            <svg key={i} width={jw} height={size} style={{ flexShrink: 0, ...pop }}>
              <path d={`M 2 ${y} L ${jw - 3} ${y} M ${jw - 3 - h} ${y - h} L ${jw - 3} ${y} L ${jw - 3 - h} ${y + h}`} fill="none" stroke={stroke} strokeWidth={Math.max(2.6, size * 0.05)} strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          );
        }
        if (ic === '+') {
          const c = jw / 2;
          const y = size / 2;
          const r = Math.max(7, size * 0.15);
          return (
            <svg key={i} width={jw} height={size} style={{ flexShrink: 0, ...pop }}>
              <path d={`M ${c - r} ${y} L ${c + r} ${y} M ${c} ${y - r} L ${c} ${y + r}`} fill="none" stroke={hero ? HERO_INK : C.textSecondary} strokeWidth={Math.max(2.6, size * 0.05)} strokeLinecap="round" />
            </svg>
          );
        }
        const r = size * 0.225;
        return (
          <div key={i} style={{ position: 'relative', width: size, height: size, flexShrink: 0, borderRadius: r, boxShadow: '0 6px 14px rgba(15,14,14,0.16)', ...pop }}>
            <div style={{ width: '100%', height: '100%', borderRadius: r, overflow: 'hidden', background: C.panel }}>
              <Img src={staticFile(ic)} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
            </div>
            <div style={{ position: 'absolute', inset: 0, borderRadius: r, boxShadow: 'inset 0 0 0 1px rgba(15,14,14,0.09)' }} />
          </div>
        );
      })}
    </div>
  );
};

/** Stat / tag pill: solid coral on a white box, cream on the coral hero box. */
const Badge: React.FC<{ text: string; hero: boolean }> = ({ text, hero }) => (
  <div style={{ display: 'inline-flex', alignItems: 'center', alignSelf: 'flex-start', flexShrink: 0, height: BADGE_H, padding: '0 17px', borderRadius: BADGE_H / 2, background: hero ? C.panel : C.coralBlock, color: HERO_INK, fontFamily: `"${F.ui}"`, fontWeight: 600, fontSize: 20, letterSpacing: '-0.005em', whiteSpace: 'nowrap' }}>{text}</div>
);

// ---------- flow ----------

type Laid = P['nodes'][number] & { x: number; y: number; w: number; h: number; titleSize: number; lines: string[]; shrink: number; mediaH: number; iconS: number; compact: boolean; thumbW: number };
const MEDIA_INSET = 12; // picture to box edge
const PIC_FLOOR = 110; // a picture on top of a box is never squeezed below this; the column goes compact instead
const BAND_CY = (BAND_TOP + BAND_BOTTOM) / 2;

/**
 * Lays the flow out. `fit` is 1 unless a diagram that carries proof is still too big for the band
 * after every other step; then the whole diagram is scaled by `fit` about the band centre, so nothing
 * is ever clipped or pushed into the headline.
 */
function layoutFlow(nodes: P['nodes']): { nodes: Laid[]; fit: number } {
  const nCols = Math.max(...nodes.map((n) => n.col)) + 1;
  const cols: P['nodes'][] = Array.from({ length: nCols }, () => []);
  for (const n of nodes) cols[n.col].push(n);
  for (const c of cols) c.sort((a, b) => (a.row ?? 99) - (b.row ?? 99));
  const rich = nodes.some(hasVisuals);
  const avail = BAND_BOTTOM - BAND_TOP;

  const measure = (n: P['nodes'][number], shrink: number, compact: boolean) => {
    const titleSize = Math.round((n.hero ? 58 : 46) * shrink);
    const lines = n.title.split('\n');
    const tw = Math.max(...lines.map((l) => textWidth(l, serif(titleSize), -0.025 * titleSize)));
    const cw = n.caption ? textWidth(n.caption, n.hero ? `500 ${Math.round(20 * shrink)}px "${F.mono}"` : `400 ${Math.round(24 * shrink)}px "${F.ui}"`) : 0;
    const padX = n.hero ? 54 : 34;
    let w = Math.max(n.hero ? 300 : 280, Math.ceil(Math.max(tw, cw) + padX * 2), n.meter !== 'none' ? 430 : 0);
    const h = Math.round((n.hero ? 64 : 44) * 2 * 0.5 + lines.length * titleSize * 1.02 + (n.caption ? 42 * shrink : 0) + (n.meter !== 'none' ? 46 : 0) + (n.hero ? 56 : 44));
    let thumbW = 0;
    if (compact && n.media) {
      // Compact box: picture on the left as tall as the box allows, text on the right.
      const ch = h + (n.icons.length ? n.iconSize + 18 : 0) + (n.accentBadge ? BADGE_H + 18 : 0);
      thumbW = Math.round((ch - MEDIA_INSET * 2) * 1.22);
      const textW = Math.max(tw, cw, n.accentBadge ? badgeWidth(n.accentBadge) : 0, n.icons.length ? iconRowWidth(n.icons, n.iconSize) : 0, n.meter !== 'none' ? 230 : 0);
      w = Math.ceil(MEDIA_INSET + thumbW + 24 + textW + 32);
    } else {
      // Boxes that carry proof are at least wide enough for it (a v1 box, with none, is untouched).
      if (n.media) w = Math.max(w, Math.round(348 * shrink));
      if (n.accentBadge) w = Math.max(w, badgeWidth(n.accentBadge) + padX * 2);
      if (n.icons.length) w = Math.max(w, Math.min(Math.round(470 * shrink), Math.ceil(iconRowWidth(n.icons, n.iconSize) + padX * 2)));
    }
    return { w, h, titleSize, lines, padX, compact: compact && !!n.media, thumbW };
  };

  /** One full layout pass. Columns in `compactCols` draw their picture boxes in the compact form. */
  const pass = (compactCols: Set<number>) => {
    // Shrink everything together until the row of columns fits the frame.
    let shrink = 1;
    let colW: number[] = [];
    let sized = new Map<string, ReturnType<typeof measure>>();
    for (let i = 0; i < 8; i++) {
      sized = new Map(nodes.map((n) => [n.id, measure(n, shrink, compactCols.has(n.col))]));
      colW = cols.map((c) => Math.max(...c.map((n) => sized.get(n.id)!.w)));
      const need = colW.reduce((a, b) => a + b, 0) + (nCols - 1) * 110;
      if (need <= 1720) break;
      shrink *= 0.93;
    }
    const laidCols = cols.map((c, ci) => {
      let vGap = 74;
      // Final box sizes. A box with proof grows by exactly the height of what it carries.
      const boxes = c.map((n) => {
        const s = sized.get(n.id)!;
        const w = n.hero ? s.w : colW[ci];
        const iconS = n.icons.length ? (s.compact ? n.iconSize : fitIcons(n.icons, n.iconSize, w - s.padX * 2)) : 0;
        const mediaH = n.media && !s.compact ? (n.media.height ?? Math.max(120, Math.min(236, Math.round((w - MEDIA_INSET * 2) * 0.5625)))) : 0;
        return { n, s, w, iconS, mediaH };
      });
      const heightOf = (b: (typeof boxes)[number], mediaH: number) => {
        const { n, s } = b;
        if (!hasVisuals(n)) return s.h;
        const extras = (b.iconS ? b.iconS + 18 : 0) + (n.accentBadge ? BADGE_H + 18 : 0);
        if (!n.media || s.compact) return s.h + extras;
        // With a picture on top the box is laid out from the top: picture, then the text block, then 30 px.
        const text = s.lines.length * s.titleSize * 1.02 + (n.caption ? (n.hero ? 48 : 42) * shrink : 0) + (n.meter !== 'none' ? 46 : 0);
        return Math.round(MEDIA_INSET + mediaH + 22 + extras + text + (n.hero ? 34 : 30));
      };
      let hs = boxes.map((b) => heightOf(b, b.mediaH));
      const total = () => hs.reduce((a, b) => a + b, 0) + vGap * (c.length - 1);
      let squeezed = false; // true when the pictures would have to go under PIC_FLOOR
      if (rich) {
        // Keep the column inside the band under the headline: tighten the gaps first, then the pictures.
        if (total() > avail && c.length > 1) vGap = Math.max(compactCols.has(ci) ? 26 : 34, vGap - (total() - avail) / (c.length - 1));
        const mediaSum = boxes.reduce((a, b) => a + b.mediaH, 0);
        if (total() > avail && mediaSum > 0) {
          const k = (mediaSum - (total() - avail)) / mediaSum;
          for (const b of boxes) if (b.mediaH) b.mediaH = Math.max(PIC_FLOOR, Math.floor(b.mediaH * k));
          hs = boxes.map((b) => heightOf(b, b.mediaH));
          squeezed = total() > avail;
        }
      }
      return { boxes, hs, vGap, totalH: total(), squeezed };
    });
    return { laidCols, colW, shrink };
  };

  let res = pass(new Set());
  if (rich) {
    // A column whose pictures cannot all sit on top of their boxes (three in a column) goes compact.
    const compact = new Set(res.laidCols.flatMap((c, ci) => (c.squeezed ? [ci] : [])));
    if (compact.size) res = pass(compact);
  }
  const { laidCols, colW, shrink } = res;
  const sumW = colW.reduce((a, b) => a + b, 0);
  const gap = nCols > 1 ? Math.min(190, Math.max(110, (1640 - sumW) / (nCols - 1))) : 0;
  const totalW = sumW + gap * (nCols - 1);
  const fit = rich ? Math.min(1, 1800 / totalW, ...laidCols.map((c) => avail / c.totalH)) : 1;
  let x = (1920 - totalW) / 2;
  const out: Laid[] = [];
  const CY = 572;
  laidCols.forEach((c, ci) => {
    // v1 diagrams centre on 572. A diagram with proof stays inside the band; one that has to be
    // scaled centres on the band, because that is the point it is scaled about.
    let y = CY - c.totalH / 2;
    if (rich) y = fit < 1 ? BAND_CY - c.totalH / 2 : Math.max(BAND_TOP, Math.min(BAND_BOTTOM - c.totalH, y));
    c.boxes.forEach((b, bi) => {
      const { n, s } = b;
      out.push({ ...n, x: x + (colW[ci] - b.w) / 2, y, w: b.w, h: c.hs[bi], titleSize: s.titleSize, lines: s.lines, shrink, mediaH: b.mediaH, iconS: b.iconS, compact: s.compact, thumbW: s.thumbW });
      y += c.hs[bi] + c.vGap;
    });
    x += colW[ci] + gap;
  });
  return { nodes: out, fit };
}


const Meter: React.FC<{ kind: 'segments' | 'line'; w: number }> = ({ kind, w }) =>
  kind === 'segments' ? (
    <div style={{ position: 'relative', width: w, height: 14, marginTop: 22 }}>
      <div style={{ position: 'absolute', left: 0, top: 6, width: w, height: 2, background: C.sage }} />
      {[0, 1, 2, 3].map((i) => (
        <div key={i} style={{ position: 'absolute', left: (w / 4) * i + 6, top: 0, width: w / 4 - 12, height: 14, borderRadius: 4, background: i === 1 ? C.coralBlock : C.sage }} />
      ))}
    </div>
  ) : (
    <svg width={w} height={22} style={{ marginTop: 18, display: 'block' }}>
      <rect x={0} y={9} width={66} height={6} rx={2} fill={C.coralBlock} />
      <polyline points={Array.from({ length: 7 }, (_, i) => `${90 + ((w - 96) / 6) * i},${i % 2 ? 16 : 5}`).join(' ')} fill="none" stroke={C.sage} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );

const Flow: React.FC<{ p: P; t: number }> = ({ p, t }) => {
  const { nodes, fit } = React.useMemo(() => layoutFlow(p.nodes), [p.nodes]);
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const lastCol = Math.max(...nodes.map((n) => n.col));
  const tail = nodes.filter((n) => n.col === lastCol);
  const body = (
    <>
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, overflow: fit < 1 ? 'visible' : undefined }}>
        {p.edges.map((e, i) => {
          const a = byId.get(e.from)!;
          const b = byId.get(e.to)!;
          const at = e.at ?? Math.max(a.at, b.at - 0.3);
          const d = easeInOutCubic(prog(t, at, 0.42));
          if (d <= 0) return null;
          const x1 = a.x + a.w;
          const y1 = a.y + a.h / 2;
          const x2 = b.x;
          const y2 = b.y + b.h / 2;
          const mx = (x1 + x2) / 2;
          const path = Math.abs(y1 - y2) < 2 ? `M ${x1} ${y1} L ${x2} ${y2}` : `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
          return (
            <g key={i}>
              <clipPath id={`edge${i}`}>
                <rect x={x1 - 4} y={Math.min(y1, y2) - 12} width={(x2 - x1 + 8) * d} height={Math.abs(y2 - y1) + 24} />
              </clipPath>
              <path d={path} fill="none" stroke={C.coralBlock} strokeWidth={3.2} strokeDasharray="13 9" strokeLinecap="round" clipPath={`url(#edge${i})`} />
            </g>
          );
        })}
        {p.brace && tail.length ? (
          (() => {
            const d = easeInOutCubic(prog(t, p.brace.at, 0.5));
            if (d <= 0) return null;
            const x = Math.max(...tail.map((n) => n.x + n.w)) + 4;
            const top = tail[0].y + tail[0].h / 2;
            const bot = tail[tail.length - 1].y + tail[tail.length - 1].h / 2;
            const mid = (top + bot) / 2;
            const w = 62;
            const path = `M ${x} ${top} C ${x + w * 0.7} ${top}, ${x + w * 0.45} ${mid - 6}, ${x + w + 44} ${mid} C ${x + w * 0.45} ${mid + 6}, ${x + w * 0.7} ${bot}, ${x} ${bot}`;
            const L = (bot - top) * 1.6 + 400;
            return <path d={path} fill="none" stroke={C.textSecondary} strokeWidth={2.6} strokeLinecap="round" strokeDasharray={L} strokeDashoffset={L * (1 - d)} />;
          })()
        ) : null}
      </svg>
      {nodes.map((n) => {
        const { a, style } = appear(t, n.at);
        if (a <= 0) return null;
        const centred = n.hero || n.col === 0;
        const padX = n.hero ? 30 : 34;
        const titleEl = <div style={{ fontFamily: `"${F.serif}"`, fontWeight: 500, fontSize: n.titleSize, lineHeight: 0.98, letterSpacing: '-0.025em', color: n.hero ? HERO_INK : C.ink, whiteSpace: 'pre' }}>{n.lines.join('\n')}</div>;
        const captionEl = n.caption ? (
          n.hero ? (
            <div style={{ marginTop: 22, fontFamily: `"${F.mono}"`, fontWeight: 500, fontSize: Math.round(n.titleSize * 0.345), color: HERO_INK, whiteSpace: 'nowrap' }}>{n.caption}</div>
          ) : (
            <div style={{ marginTop: 14, fontFamily: `"${F.ui}"`, fontWeight: 400, fontSize: Math.round(n.titleSize * 0.52), color: C.textSecondary, whiteSpace: 'nowrap' }}>{n.caption}</div>
          )
        ) : null;
        if (n.compact && n.media) {
          // Compact box (three picture boxes in one column): picture on the left, text on the right.
          return (
            <div key={n.id} style={{ position: 'absolute', left: n.x, top: n.y, width: n.w, height: n.h, borderRadius: 20, boxSizing: 'border-box', background: n.hero ? C.coralBlock : C.panel, boxShadow: n.hero ? undefined : `0 0 0 1px ${C.rule}`, display: 'flex', alignItems: 'center', ...style }}>
              <div style={{ margin: MEDIA_INSET, flexShrink: 0 }}>
                <Picture m={{ ...n.media, caption: undefined }} w={n.thumbW} h={n.h - MEDIA_INSET * 2} t={t} at={n.at} hero={n.hero} />
              </div>
              <div style={{ padding: '0 32px 0 12px', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', textAlign: 'left' }}>
                {n.iconS ? (
                  <div style={{ marginBottom: 18 }}>
                    <IconRow icons={n.icons} size={n.iconS} t={t} at={n.at} hero={n.hero} />
                  </div>
                ) : null}
                {titleEl}
                {captionEl}
                {n.accentBadge ? (
                  <div style={{ marginTop: 18, display: 'flex' }}>
                    <Badge text={n.accentBadge} hero={n.hero} />
                  </div>
                ) : null}
                {n.meter !== 'none' ? <Meter kind={n.meter} w={n.w - n.thumbW - MEDIA_INSET * 2 - 44} /> : null}
              </div>
            </div>
          );
        }
        if (hasVisuals(n)) {
          // Box with proof: picture on top (inset 12 px), then icons, title, caption, stat pill, meter.
          return (
            <div key={n.id} style={{ position: 'absolute', left: n.x, top: n.y, width: n.w, height: n.h, borderRadius: 20, boxSizing: 'border-box', background: n.hero ? C.coralBlock : C.panel, boxShadow: n.hero ? undefined : `0 0 0 1px ${C.rule}`, display: 'flex', flexDirection: 'column', justifyContent: n.media ? 'flex-start' : 'center', ...style }}>
              {n.media ? (
                <div style={{ margin: `${MEDIA_INSET}px ${MEDIA_INSET}px 22px`, flexShrink: 0 }}>
                  <Picture m={n.media} w={n.w - MEDIA_INSET * 2} h={n.mediaH} t={t} at={n.at} hero={n.hero} />
                </div>
              ) : null}
              <div style={{ padding: `0 ${padX}px`, display: 'flex', flexDirection: 'column', alignItems: centred ? 'center' : 'flex-start', textAlign: centred ? 'center' : 'left' }}>
                {n.iconS ? (
                  <div style={{ marginBottom: 18 }}>
                    <IconRow icons={n.icons} size={n.iconS} t={t} at={n.at} hero={n.hero} />
                  </div>
                ) : null}
                {titleEl}
                {captionEl}
                {n.accentBadge ? (
                  <div style={{ marginTop: 18, display: 'flex' }}>
                    <Badge text={n.accentBadge} hero={n.hero} />
                  </div>
                ) : null}
                {n.meter !== 'none' ? <Meter kind={n.meter} w={n.w - 68} /> : null}
              </div>
            </div>
          );
        }
        return (
          <div
            key={n.id}
            style={{
              position: 'absolute',
              left: n.x,
              top: n.y,
              width: n.w,
              height: n.h,
              borderRadius: 20,
              boxSizing: 'border-box',
              background: n.hero ? C.coralBlock : C.panel,
              boxShadow: n.hero ? undefined : `0 0 0 1px ${C.rule}`,
              padding: n.hero ? '0 30px' : '0 34px',
              display: 'flex',
              flexDirection: 'column',
              justifyContent: 'center',
              alignItems: n.hero || n.col === 0 ? 'center' : 'flex-start',
              textAlign: n.hero || n.col === 0 ? 'center' : 'left',
              ...style,
            }}
          >
            <div style={{ fontFamily: `"${F.serif}"`, fontWeight: 500, fontSize: n.titleSize, lineHeight: 0.98, letterSpacing: '-0.025em', color: n.hero ? HERO_INK : C.ink, whiteSpace: 'pre' }}>{n.lines.join('\n')}</div>
            {n.caption ? (
              n.hero ? (
                <div style={{ marginTop: 22, fontFamily: `"${F.mono}"`, fontWeight: 500, fontSize: Math.round(n.titleSize * 0.345), color: HERO_INK, whiteSpace: 'nowrap' }}>{n.caption}</div>
              ) : (
                <div style={{ marginTop: 14, fontFamily: `"${F.ui}"`, fontWeight: 400, fontSize: Math.round(n.titleSize * 0.52), color: C.textSecondary, whiteSpace: 'nowrap' }}>{n.caption}</div>
              )
            ) : null}
            {n.meter !== 'none' ? <Meter kind={n.meter} w={n.w - 68} /> : null}
          </div>
        );
      })}
    </>
  );
  // A v1 diagram is returned as it always was. Only a diagram too big for the band is scaled.
  return fit < 1 ? <div style={{ position: 'absolute', inset: 0, transform: `scale(${fit.toFixed(5)})`, transformOrigin: `960px ${BAND_CY}px` }}>{body}</div> : body;
};

// ---------- cards ----------

/** Cards that carry proof: a picture (or an icon plate) on top, icons, text, and a stat pill pinned to the bottom. */
const RichCards: React.FC<{ p: P; t: number }> = ({ p, t }) => {
  const n = p.cards.length;
  const gap = 40;
  const w = Math.floor(Math.min(n === 2 ? 600 : 540, (1680 - gap * (n - 1)) / n));
  const INSET = 14;
  const PAD = 30;
  const innerW = w - PAD * 2;
  const plan = React.useMemo(() => {
    const anyMedia = p.cards.some((c) => c.media || c.src);
    const common = Math.max(140, Math.min(300, Math.round((w - INSET * 2) * 0.56)));
    const cards = p.cards.map((c) => {
      const media: Pic | undefined = c.media ?? (c.src ? { src: c.src, fit: 'cover', position: 'center', videoStartSec: 0 } : undefined);
      // A card with icons but no picture, next to cards that have one, shows its icons large on a plate
      // of the same height, so every title in the row starts on the same line.
      const stage = !media && anyMedia && c.icons.length > 0;
      const titleSize = c.title.length > 18 ? 38 : 46;
      const titleLines = wrapText(c.title, serif(titleSize), innerW, -0.025 * titleSize);
      const bodyLines = c.body ? wrapText(c.body, `400 25px "${F.ui}"`, innerW - 2) : [];
      const iconS = c.icons.length ? (stage ? fitIcons(c.icons, Math.min(96, Math.round(c.iconSize * 1.4)), w - INSET * 2 - 48) : fitIcons(c.icons, c.iconSize, innerW)) : 0;
      const textH = (c.caption ? 38 : 0) + titleLines.length * Math.round(titleSize * 1.04) + (bodyLines.length ? 16 + bodyLines.length * 35 : 0);
      const fixed = (iconS && !stage ? iconS + 22 : 0) + textH + (c.accentBadge ? 22 + BADGE_H : 0) + PAD;
      return { c, media, stage, titleSize, titleLines, bodyLines, iconS, fixed, mediaH: media ? (media.height ?? common) : stage ? common : 0 };
    });
    // When some cards have an icon row under their picture and others do not, the others give that
    // strip to their picture, so the text of every card starts on the same line.
    const strip = Math.max(0, ...cards.map((k) => (k.media && k.iconS ? k.iconS + 22 : 0)));
    if (strip) for (const k of cards) if (k.mediaH && !(k.media && k.iconS) && k.media?.height === undefined) k.mediaH += strip;
    const need = (k: (typeof cards)[number]) => (k.mediaH ? INSET + k.mediaH + 24 : PAD) + k.fixed;
    // Never taller than the band under the headline: the pictures give way, the text does not.
    const avail = BAND_BOTTOM - BAND_TOP;
    const over = Math.max(...cards.map(need)) - avail;
    if (over > 0) for (const k of cards) if (k.mediaH) k.mediaH = Math.max(PIC_FLOOR, k.mediaH - Math.ceil(over));
    // Still too tall (very long text): the whole row is scaled to fit, so nothing is ever clipped.
    const h = Math.max(...cards.map(need));
    return { cards, h, fit: Math.min(1, avail / h) };
  }, [p.cards, w, innerW]);
  const { cards, h, fit } = plan;
  const x0 = (1920 - (n * w + (n - 1) * gap)) / 2;
  const y = fit < 1 ? BAND_CY - h / 2 : Math.max(BAND_TOP, Math.min(BAND_BOTTOM - h, 616 - h / 2));
  return (
    <div style={{ position: 'absolute', inset: 0, transform: fit < 1 ? `scale(${fit.toFixed(5)})` : undefined, transformOrigin: `960px ${BAND_CY}px` }}>
      {cards.map((k, i) => {
        const { c } = k;
        const { a, style } = appear(t, c.at);
        if (a <= 0) return null;
        const ink = c.hero ? HERO_INK : C.ink;
        const top = k.mediaH > 0;
        return (
          <div key={i} style={{ position: 'absolute', left: x0 + i * (w + gap), top: y, width: w, height: h, borderRadius: 20, boxSizing: 'border-box', background: c.hero ? C.coralBlock : C.panel, boxShadow: c.hero ? undefined : `0 0 0 1px ${C.rule}`, display: 'flex', flexDirection: 'column', ...style }}>
            {k.media ? (
              <div style={{ margin: `${INSET}px ${INSET}px 0`, flexShrink: 0 }}>
                <Picture m={k.media} w={w - INSET * 2} h={k.mediaH} t={t} at={c.at} hero={c.hero} />
              </div>
            ) : k.stage ? (
              <div style={{ margin: `${INSET}px ${INSET}px 0`, height: k.mediaH, flexShrink: 0, borderRadius: 14, boxSizing: 'border-box', background: c.hero ? 'rgba(254,254,251,0.9)' : C.plate, boxShadow: `inset 0 0 0 1px ${c.hero ? 'rgba(35,22,16,0.18)' : C.rule}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <IconRow icons={c.icons} size={k.iconS} t={t} at={c.at} hero={false} />
              </div>
            ) : null}
            <div style={{ flex: 1, minHeight: 0, padding: `${top ? 24 : PAD}px ${PAD}px ${PAD}px`, display: 'flex', flexDirection: 'column', justifyContent: top || k.iconS ? 'flex-start' : 'center' }}>
              {k.iconS && !k.stage ? (
                <div style={{ marginBottom: 22 }}>
                  <IconRow icons={c.icons} size={k.iconS} t={t} at={c.at} hero={c.hero} />
                </div>
              ) : null}
              {c.caption ? <div style={{ fontFamily: `"${F.mono}"`, fontWeight: 500, fontSize: 18, lineHeight: '22px', letterSpacing: '0.12em', textTransform: 'uppercase', color: c.hero ? HERO_INK : C.coralEyebrow, marginBottom: 16, whiteSpace: 'nowrap' }}>{c.caption}</div> : null}
              <div style={{ fontFamily: `"${F.serif}"`, fontWeight: 500, fontSize: k.titleSize, lineHeight: `${Math.round(k.titleSize * 1.04)}px`, letterSpacing: '-0.025em', color: ink, whiteSpace: 'pre' }}>{k.titleLines.join('\n')}</div>
              {k.bodyLines.length ? <div style={{ marginTop: 16, fontFamily: `"${F.ui}"`, fontWeight: 400, fontSize: 25, lineHeight: '35px', color: c.hero ? HERO_INK : C.textSecondary, whiteSpace: 'pre' }}>{k.bodyLines.join('\n')}</div> : null}
              {c.accentBadge ? (
                <div style={{ marginTop: top || k.iconS ? 'auto' : 22, paddingTop: top || k.iconS ? 22 : 0, display: 'flex' }}>
                  <Badge text={c.accentBadge} hero={c.hero} />
                </div>
              ) : null}
            </div>
          </div>
        );
      })}
    </div>
  );
};

const Cards: React.FC<{ p: P; t: number }> = ({ p, t }) => {
  const n = p.cards.length;
  const gap = 40;
  const w = Math.min(540, (1680 - gap * (n - 1)) / n);
  const hasPic = p.cards.some((c) => c.src);
  const hasBody = p.cards.some((c) => c.body);
  const h = (hasPic ? 250 : 0) + 150 + (hasBody ? 120 : 0) + (p.cards.some((c) => c.caption) ? 40 : 0);
  const x0 = (1920 - (n * w + (n - 1) * gap)) / 2;
  const y = 600 - h / 2;
  return (
    <>
      {p.cards.map((c, i) => {
        const { a, style } = appear(t, c.at);
        if (a <= 0) return null;
        const ink = c.hero ? HERO_INK : C.ink;
        const titleSize = c.title.length > 18 ? 38 : 46;
        return (
          <div key={i} style={{ position: 'absolute', left: x0 + i * (w + gap), top: y, width: w, height: h, borderRadius: 20, boxSizing: 'border-box', background: c.hero ? C.coralBlock : C.panel, boxShadow: c.hero ? undefined : `0 0 0 1px ${C.rule}`, padding: 30, display: 'flex', flexDirection: 'column', ...style }}>
            {c.src ? (
              <div style={{ height: 220, borderRadius: 12, overflow: 'hidden', marginBottom: 26, background: C.plate, flexShrink: 0 }}>
                <Media src={c.src} loop fit="cover" />
              </div>
            ) : null}
            {c.caption ? <div style={{ fontFamily: `"${F.mono}"`, fontWeight: 500, fontSize: 18, letterSpacing: '0.12em', textTransform: 'uppercase', color: c.hero ? HERO_INK : C.coralEyebrow, marginBottom: 16, whiteSpace: 'nowrap' }}>{c.caption}</div> : null}
            <div style={{ fontFamily: `"${F.serif}"`, fontWeight: 500, fontSize: titleSize, lineHeight: 1.04, letterSpacing: '-0.025em', color: ink, whiteSpace: 'pre-wrap' }}>{c.title}</div>
            {c.body ? <div style={{ marginTop: 16, fontFamily: `"${F.ui}"`, fontWeight: 400, fontSize: 25, lineHeight: '35px', color: c.hero ? HERO_INK : C.textSecondary }}>{c.body}</div> : null}
          </div>
        );
      })}
    </>
  );
};

// ---------- crossed-out logos ----------

const Logos: React.FC<{ p: P; t: number }> = ({ p, t }) => {
  const n = p.logos.length;
  const xs = n === 1 ? [960] : n === 2 ? [520, 1400] : [380, 960, 1540];
  const box = n === 3 ? 300 : 360;
  const cy = 590;
  return (
    <>
      <svg width={0} height={0} style={{ position: 'absolute' }}>
        {/* Rough, marker-like edge for the X strokes. */}
        <filter id="rough" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves={3} seed={4} result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale={11} xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
      {p.logos.map((l, i) => {
        const { a, style } = appear(t, l.at);
        if (a <= 0) return null;
        const cx = xs[i];
        const s1 = l.crossAt === undefined ? 0 : easeOutCubic(prog(t, l.crossAt, 0.16));
        const s2 = l.crossAt === undefined ? 0 : easeOutCubic(prog(t, l.crossAt + 0.16, 0.16));
        const r = box * 0.68;
        const len = Math.hypot(r * 2, r * 2);
        return (
          <React.Fragment key={i}>
            <div style={{ position: 'absolute', left: cx - box / 2, top: cy - box / 2, width: box, height: box, display: 'flex', alignItems: 'center', justifyContent: 'center', ...style }}>
              {l.src ? (
                <div style={{ width: '100%', height: '100%', borderRadius: 26, overflow: 'hidden' }}>
                  <Media src={l.src} fit="contain" />
                </div>
              ) : (
                <div style={{ fontFamily: `"${F.ui}"`, fontWeight: 600, fontSize: Math.min(110, (box * 1.75) / Math.max(4, l.text!.length)), letterSpacing: '-0.03em', color: C.ink, whiteSpace: 'nowrap' }}>{l.text}</div>
              )}
            </div>
            {l.label ? <div style={{ position: 'absolute', left: cx, top: cy + box / 2 + 34, transform: 'translateX(-50%)', opacity: a, fontFamily: `"${F.ui}"`, fontWeight: 500, fontSize: 30, color: C.textSecondary, whiteSpace: 'nowrap' }}>{l.label}</div> : null}
            {s1 > 0 ? (
              <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, filter: 'url(#rough)' }}>
                <line x1={cx - r} y1={cy - r} x2={cx + r} y2={cy + r} stroke={C.redX} strokeWidth={46} strokeLinecap="butt" strokeDasharray={len} strokeDashoffset={len * (1 - s1)} />
                {s2 > 0 ? <line x1={cx + r} y1={cy - r} x2={cx - r} y2={cy + r} stroke={C.redX} strokeWidth={46} strokeLinecap="butt" strokeDasharray={len} strokeDashoffset={len * (1 - s2)} /> : null}
              </svg>
            ) : null}
          </React.Fragment>
        );
      })}
    </>
  );
};

/** White diagram ground with the drifting coral dot-matrix globe; boxes arrive as they are spoken. */
export const DotMatrixDiagram: React.FC<P> = (p) => {
  const { t, from } = useClock();
  const ha = easeOutCubic(prog(t, p.headlineAt ?? from, p.headlineAt === undefined ? 0 : 0.3));
  return (
    <AbsoluteFill style={{ background: C.ground }}>
      <DotGlobe t={t} />
      <WhiteHeader eyebrow={p.eyebrow} headline={p.headline} opacity={ha} baselineY={p.eyebrow ? 214 : 206} />
      {p.layout === 'flow' ? <Flow p={p} t={t} /> : p.layout === 'cards' ? p.cards.some(hasVisuals) ? <RichCards p={p} t={t} /> : <Cards p={p} t={t} /> : <Logos p={p} t={t} />}
    </AbsoluteFill>
  );
};
