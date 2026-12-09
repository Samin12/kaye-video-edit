import React from 'react';
import { AbsoluteFill } from 'remotion';
import { F, textWidth, topForBaseline } from '../fonts.ts';
import type { PropsOf } from '../schema.ts';
import { C, M } from '../theme.ts';
import { easeOutCubic, prog, useClock } from '../timing.ts';
import { Media } from '../components/Media.tsx';
import { RisingWords } from '../components/text.tsx';
import { PaperGrain, Starburst } from '../components/textures.tsx';

// Tactile paper-craft chapter card (k_0127_60): warm paper ground, layered paper strips with soft
// contact shadows, black serif-italic label, a search bar that types, and a paper keyboard whose
// keys press as the text goes in. Everything is drawn, so no stock footage is needed.

// The grain overlay multiplies everything a little darker, so the flat fills start a touch lighter
// than the measured colours and land on them once the grain is on: paper #ECE1D3, tag #F0AE8F,
// search bar #F2E3D0 (checked by sampling the rendered still).
const PAPER_BASE = '#F2E7D9';
const TAG_BASE = '#F5B293';
const BAR_BASE = '#F7E8D5';
const PAPER_SHADOW = '0 1px 1px rgba(88,62,36,0.20), 0 3px 5px rgba(88,62,36,0.14), 0 12px 22px rgba(88,62,36,0.12)';
const KEY_ROWS: { keys: string[]; widths?: Record<number, number> }[] = [
  { keys: ['`', '1', '2', '3', '4', '5', '6', '7', '8', '9', '0', '-', '=', 'delete'], widths: { 13: 1.55 } },
  { keys: ['tab', 'q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p', '[', ']', '\\'], widths: { 0: 1.55 } },
  { keys: ['caps', 'a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', ';', "'", 'return'], widths: { 0: 1.8, 12: 1.8 } },
  { keys: ['shift', 'z', 'x', 'c', 'v', 'b', 'n', 'm', ',', '.', '/', 'shift '], widths: { 0: 2.32, 11: 2.32 } },
  { keys: ['fn', 'ctrl', 'opt', 'cmd', ' ', 'cmd ', 'opt ', '<', '^', '>'], widths: { 3: 1.28, 4: 5.36, 5: 1.28 } },
];
const SHIFTED: Record<string, string> = { '#': '3', '!': '1', '?': '/', ':': ';', '"': "'", '&': '7', '(': '9', ')': '0', '+': '=', '_': '-', '%': '5', '$': '4', '@': '2', '*': '8' };

const Keyboard: React.FC<{ x: number; y: number; w: number; pressed: string | null; press: number }> = ({ x, y, w, pressed, press }) => {
  const pad = 16;
  const gap = 9;
  const unit = (w - pad * 2 - gap * 13) / 14.55;
  const keyH = unit * 0.98;
  const h = pad * 2 + keyH * 5 + gap * 4;
  return (
    <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 18, background: 'linear-gradient(180deg, #A9ABAE 0%, #9B9DA0 100%)', boxShadow: '0 2px 2px rgba(70,55,40,0.25), 0 14px 30px rgba(70,55,40,0.22), inset 0 1px 0 rgba(255,255,255,0.35)' }}>
      {KEY_ROWS.map((row, r) => {
        let cx = pad;
        return row.keys.map((k, i) => {
          const kw = unit * (row.widths?.[i] ?? 1) + gap * ((row.widths?.[i] ?? 1) - 1) * 0.5;
          const left = cx;
          cx += kw + gap;
          const on = pressed !== null && k.trim() === pressed;
          const d = on ? press : 0;
          return (
            <div
              key={`${r}-${i}`}
              style={{
                position: 'absolute',
                left,
                top: pad + r * (keyH + gap) + d * 2.5,
                width: kw,
                height: keyH,
                borderRadius: 7,
                background: on ? `rgb(${Math.round(243 - d * 16)}, ${Math.round(231 - d * 22)}, ${Math.round(212 - d * 30)})` : '#F3E7D4',
                boxShadow: `0 ${(2.5 - d * 2).toFixed(1)}px 0 rgba(96,84,70,0.55), 0 ${(4 - d * 3).toFixed(1)}px 4px rgba(60,50,40,0.18)`,
                display: 'flex',
                alignItems: k.length > 1 ? 'flex-end' : 'center',
                justifyContent: k.length > 1 ? 'flex-start' : 'center',
                padding: k.length > 1 ? '0 0 5px 7px' : 0,
                boxSizing: 'border-box',
                fontFamily: `"${F.ui}"`,
                fontWeight: 500,
                fontSize: k.trim().length > 1 ? 11 : 17,
                color: '#5B5146',
                textTransform: k.trim().length > 1 ? 'none' : 'uppercase',
              }}
            >
              {k.trim()}
            </div>
          );
        });
      })}
    </div>
  );
};

export const StepCard: React.FC<PropsOf<'stepCard'>> = (p) => {
  const { t, from } = useClock();
  const tagSize = 88;
  const titleW = textWidth(p.title, `600 ${tagSize}px "${F.typed}"`, -0.01 * tagSize);
  const innerW = Math.ceil(titleW + 56);
  const tagW = innerW + 62;
  const tileW = 192;
  const groupW = tileW + tagW;

  // Label size: 164 px for "Step #1"; longer labels step down so label + badge fit one row.
  let size = p.labelSize ?? 164;
  const labelW = (s: number) => textWidth(p.label.replace(/\s+/g, ' '), `italic 600 ${s}px "${F.title}"`, -0.02 * s);
  if (!p.labelSize) while (size > 96 && 155 + labelW(size) + 84 + groupW > 1920 - 120) size -= 4;
  const gx = Math.max(628, Math.round(155 + labelW(size) + 84));

  const labelAt = from + M.titleDelay;
  const place = (delay: number) => {
    const a = prog(t, from + delay, 0.3);
    const e = easeOutCubic(a);
    return { opacity: Math.min(1, a * 3), transform: `translateY(${((1 - e) * -26).toFixed(2)}px) scale(${(1.07 - 0.07 * e).toFixed(4)})` } as React.CSSProperties;
  };

  // Typing.
  const typeAt = p.typeAt ?? from + 0.45;
  const typed = Math.max(0, Math.min(p.typedText.length, Math.floor((t - typeAt) * p.cps)));
  const text = p.typedText.slice(0, typed);
  const sinceKey = t - typeAt - typed / p.cps; // time since the latest character landed
  const done = typed >= p.typedText.length;
  const lastCh = typed > 0 ? p.typedText[typed - 1] : null;
  const keyOf = (ch: string | null) => (ch === null ? null : ch === ' ' ? '' : (SHIFTED[ch] ?? ch.toLowerCase()));
  const press = done ? Math.max(0, 1 - (t - typeAt - p.typedText.length / p.cps) / 0.12) : Math.max(0, 1 - sinceKey * p.cps * 0.9);
  const caretOn = !done || Math.floor((t - typeAt - p.typedText.length / p.cps) / 0.5) % 2 === 0;
  const bar = { x: 330, y: 357, w: 1238, h: 89 };
  const barIn = easeOutCubic(prog(t, from + 0.2, 0.32));
  const textSize = 44;
  const typedW = textWidth(text, `500 ${textSize}px "${F.typed}"`, 0.01 * textSize);
  const kbIn = easeOutCubic(prog(t, from + 0.1, 0.4));

  return (
    <AbsoluteFill style={{ background: PAPER_BASE }}>
      {/* soft top-down light, then grain */}
      <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 85% 75% at 42% 34%, rgba(255,250,240,0.55) 0%, rgba(255,250,240,0) 62%), radial-gradient(ellipse 120% 100% at 50% 50%, rgba(0,0,0,0) 55%, rgba(110,80,50,0.13) 100%)' }} />
      <PaperGrain id="paper-grain" opacity={0.42} />

      {/* label */}
      <div style={{ position: 'absolute', left: 155, top: topForBaseline(F.title, true, size, size, 268), lineHeight: `${size}px` }}>
        <RisingWords text={p.label} t={t} at={labelAt} size={size} color={C.paperInk} />
      </div>

      {/* badge tile + peach tag with the title on a paper strip */}
      <div style={{ position: 'absolute', left: gx + tileW - 4, top: 134, width: tagW, height: 166, background: TAG_BASE, boxShadow: PAPER_SHADOW, ...place(0.12) }}>
        <PaperGrain id="tag-grain" opacity={0.3} />
        <div style={{ position: 'absolute', left: 28, top: 30, width: innerW, height: 106, background: '#F4E7D3', boxShadow: '0 1px 1px rgba(88,62,36,0.22), 0 4px 8px rgba(88,62,36,0.14)', transform: 'rotate(0.6deg)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontFamily: `"${F.typed}"`, fontWeight: 600, fontSize: tagSize, letterSpacing: '-0.01em', color: C.paperInk, whiteSpace: 'nowrap', lineHeight: 1 }}>{p.title}</span>
        </div>
      </div>
      <div style={{ position: 'absolute', left: gx, top: 126, width: tileW, height: 186, background: '#F3E6D2', boxShadow: PAPER_SHADOW, display: 'flex', alignItems: 'center', justifyContent: 'center', ...place(0.04), transform: `${place(0.04).transform} rotate(-1.2deg)` }}>
        <PaperGrain id="tile-grain" opacity={0.3} />
        {p.badge === 'starburst' ? (
          <Starburst size={150} color="#E0835F" rotate={8} />
        ) : (
          <div style={{ width: 138, height: 138, borderRadius: 22, overflow: 'hidden' }}>
            <Media src={p.badge.src} fit="contain" />
          </div>
        )}
      </div>

      {/* search bar */}
      <div style={{ position: 'absolute', left: bar.x, top: bar.y, width: bar.w, height: bar.h, background: BAR_BASE, boxShadow: PAPER_SHADOW, opacity: barIn, transform: `translateY(${((1 - barIn) * 18).toFixed(2)}px)` }}>
        <PaperGrain id="bar-grain" opacity={0.28} />
        {typed > 0 ? <div style={{ position: 'absolute', left: 30, top: 16, width: typedW + 26, height: bar.h - 32, background: C.paperHighlight }} /> : null}
        <div style={{ position: 'absolute', left: 44, top: 0, height: bar.h, display: 'flex', alignItems: 'center', fontFamily: `"${F.typed}"`, fontWeight: 500, fontSize: textSize, letterSpacing: '0.01em', color: '#2B2520', whiteSpace: 'pre' }}>{text}</div>
        {caretOn ? (
          <div style={{ position: 'absolute', left: 44 + typedW + 3, top: 14, width: 12, height: bar.h - 28 }}>
            <div style={{ position: 'absolute', left: 4.5, top: 0, width: 3, height: '100%', background: '#2B2520' }} />
            <div style={{ position: 'absolute', left: 0, top: 0, width: 12, height: 3, background: '#2B2520' }} />
            <div style={{ position: 'absolute', left: 0, bottom: 0, width: 12, height: 3, background: '#2B2520' }} />
          </div>
        ) : null}
        {/* mic + lens */}
        <svg width={96} height={44} viewBox="0 0 96 44" style={{ position: 'absolute', right: 22, top: (bar.h - 44) / 2 }} fill="none" stroke="#8D8273" strokeWidth={3} strokeLinecap="round" strokeLinejoin="round">
          <rect x={13} y={5} width={12} height={22} rx={6} fill="#8D8273" />
          <path d="M7 20 C7 34, 31 34, 31 20 M19 31 L19 39 M12 39 L26 39" />
          <rect x={52} y={10} width={34} height={26} rx={7} />
          <circle cx={69} cy={23} r={6.5} />
          <path d="M60 10 L63 5 L75 5 L78 10" />
        </svg>
      </div>

      {p.keyboard ? (
        <div style={{ position: 'absolute', inset: 0, opacity: kbIn, transform: `translateY(${((1 - kbIn) * 30).toFixed(2)}px)` }}>
          <Keyboard x={527} y={530} w={868} pressed={typed > 0 ? keyOf(lastCh) : null} press={Math.min(1, press)} />
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
