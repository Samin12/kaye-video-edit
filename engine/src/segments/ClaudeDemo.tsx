import React from 'react';
import { AbsoluteFill } from 'remotion';
import { F } from '../fonts.ts';
import type { ChatBlockT, ClaudeChat, ClaudeConnectors, ClaudePromptBreakdown, PanKeyframe, PropsOf } from '../schema.ts';
import { C } from '../theme.ts';
import { easeInOutCubic, easeOutBack, easeOutCubic, lerp, prog, useClock, viewAt, viewTransform } from '../timing.ts';
import { Cursor, type CursorStop } from '../components/Cursor.tsx';
import { FaceCircle, Media } from '../components/Media.tsx';
import { Starburst } from '../components/textures.tsx';

// Full-bleed light-mode Claude (k_0250_50, k_0343_50): #FCFCFC ground, #252625 text, no browser
// chrome, no window frame. Each mode draws a 1920x1080 "page"; a camera pushes in and glides over it.

const UI = {
  bg: C.uiBg,
  text: C.uiText,
  dim: '#73726C',
  faint: '#A3A29B',
  line: '#E9E8E3',
  side: '#F6F5F2',
  bubble: '#F0EFEA',
  chip: '#EFEEE9',
  white: '#FFFFFF',
  green: '#2E8B57',
};
const sans = (weight: number, size: number, color: string = UI.text): React.CSSProperties => ({ fontFamily: `"${F.ui}"`, fontWeight: weight, fontSize: size, color, letterSpacing: '-0.005em' });

const SIDE_W = 320;
const COL_X = 700;
const COL_W = 840;
const COL_R = COL_X + COL_W;

// ---------- shared bits ----------

const FileGlyph: React.FC<{ size?: number; color?: string }> = ({ size = 20, color = UI.dim }) => (
  <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round" strokeLinecap="round">
    <path d="M5 2.5 H11.5 L15.5 6.5 V17.5 H5 Z" />
    <path d="M11.5 2.5 V6.5 H15.5 M7.5 10.5 H13 M7.5 13.5 H13" />
  </svg>
);

/** Let a file name wrap after _ and - and before its extension. */
const breakable = (name: string) => name.replace(/([_-])/g, '$1\u200B').replace(/\.(?=[^.]+$)/, '\u200B.');
const extOf = (name: string) => (name.includes('.') ? name.split('.').pop()!.toUpperCase().slice(0, 4) : 'FILE');

/** Smooth open: grows from zero height, so everything under it slides instead of jumping. */
const Reveal: React.FC<{ t: number; at: number; dur?: number; children: React.ReactNode; gap?: number }> = ({ t, at, dur = 0.38, children, gap = 22 }) => {
  const a = easeOutCubic(prog(t, at, dur));
  if (a <= 0) return null;
  return (
    <div style={{ display: 'grid', gridTemplateRows: `${a.toFixed(4)}fr`, opacity: Math.min(1, a * 1.6), marginBottom: gap * a }}>
      <div style={{ overflow: 'hidden', minHeight: 0 }}>{children}</div>
    </div>
  );
};

type Sel = ClaudeChat['selections'][number];

/** Text with real selection highlights swept over exact phrases. `visible` = how many characters are typed so far. */
const SelText: React.FC<{ text: string; visible?: number; sels: Sel[]; t: number; caret?: boolean }> = ({ text, visible = text.length, sels, t, caret = false }) => {
  const on = new Uint8Array(text.length);
  for (const s of sels) {
    const i0 = text.indexOf(s.text);
    if (i0 < 0 || t < s.at || (s.until !== undefined && t >= s.until)) continue;
    const k = Math.ceil(s.text.length * prog(t, s.at, s.sweepSec));
    for (let i = i0; i < i0 + k; i++) on[i] = 1;
  }
  const out: React.ReactNode[] = [];
  let i = 0;
  while (i < visible) {
    let j = i;
    while (j < visible && on[j] === on[i]) j++;
    out.push(
      on[i] ? (
        <span key={i} style={{ background: C.selection, boxDecorationBreak: 'clone', WebkitBoxDecorationBreak: 'clone', padding: '3px 0' }}>
          {text.slice(i, j)}
        </span>
      ) : (
        <span key={i}>{text.slice(i, j)}</span>
      ),
    );
    i = j;
  }
  return (
    <>
      {out}
      {caret ? <span style={{ display: 'inline-block', width: 2, height: '1.05em', background: UI.text, verticalAlign: '-0.16em', marginLeft: 1 }} /> : null}
      {/* Untyped text keeps its space, so lines never re-wrap while typing. */}
      <span style={{ opacity: 0 }}>{text.slice(visible)}</span>
    </>
  );
};

// ---------- chat ----------

const Sidebar: React.FC<{ p: ClaudeChat }> = ({ p }) => {
  const initials = p.sidebar.user.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const nav = ['New chat', 'Chats', 'Projects', 'Artifacts'];
  return (
    <div style={{ position: 'absolute', left: 0, top: 0, width: SIDE_W, height: 1080, background: UI.side, boxShadow: `inset -1px 0 0 ${UI.line}` }}>
      <div style={{ position: 'absolute', left: 28, top: 30, fontFamily: `"${F.serif}"`, fontWeight: 500, fontSize: 30, letterSpacing: '-0.02em', color: UI.text }}>Claude</div>
      {nav.map((n, i) => (
        <div key={n} style={{ position: 'absolute', left: 16, top: 96 + i * 46, width: SIDE_W - 32, height: 40, borderRadius: 10, display: 'flex', alignItems: 'center', gap: 12, paddingLeft: 12, boxSizing: 'border-box', background: i === 0 ? '#ECEAE4' : 'transparent', ...sans(i === 0 ? 500 : 400, 18) }}>
          <div style={{ width: 18, height: 18, borderRadius: i === 0 ? 9 : 5, background: i === 0 ? C.coral : 'transparent', boxShadow: i === 0 ? undefined : `inset 0 0 0 1.5px ${UI.dim}`, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontSize: 15, lineHeight: 1, fontWeight: 500 }}>{i === 0 ? '+' : ''}</div>
          {n}
        </div>
      ))}
      <div style={{ position: 'absolute', left: 28, top: 306, ...sans(500, 15, UI.dim) }}>Recents</div>
      {p.sidebar.recents.map((r, i) => (
        <div key={i} style={{ position: 'absolute', left: 28, top: 340 + i * 40, width: SIDE_W - 52, ...sans(400, 17.5), whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r}</div>
      ))}
      <div style={{ position: 'absolute', left: 16, bottom: 22, width: SIDE_W - 32, height: 60, borderRadius: 12, display: 'flex', alignItems: 'center', gap: 12, paddingLeft: 10, boxSizing: 'border-box' }}>
        <div style={{ width: 38, height: 38, borderRadius: 19, background: '#3D3D3A', display: 'flex', alignItems: 'center', justifyContent: 'center', ...sans(500, 15, '#FFFFFF') }}>{initials}</div>
        <div>
          <div style={{ ...sans(500, 17.5), lineHeight: '22px' }}>{p.sidebar.user}</div>
          <div style={{ ...sans(400, 14, UI.dim), lineHeight: '18px' }}>{p.sidebar.plan}</div>
        </div>
      </div>
    </div>
  );
};

const AttachCard: React.FC<{ name: string; thumb?: string; a: number }> = ({ name, thumb, a }) => (
  <div style={{ position: 'relative', width: 150, height: 150, borderRadius: 14, background: UI.white, boxShadow: `inset 0 0 0 1px ${UI.line}`, overflow: 'hidden', opacity: Math.min(1, a * 2), transform: `scale(${(0.88 + 0.12 * easeOutBack(a)).toFixed(4)})`, flexShrink: 0 }}>
    {thumb ? (
      <div style={{ position: 'absolute', inset: 0 }}>
        <Media src={thumb} fit="cover" />
        <div style={{ position: 'absolute', inset: 0, boxShadow: `inset 0 0 0 1px rgba(0,0,0,0.08)`, borderRadius: 14 }} />
      </div>
    ) : (
      <div style={{ position: 'absolute', left: 14, top: 12, right: 10, ...sans(500, 15.5), lineHeight: '20px', display: '-webkit-box', WebkitLineClamp: 4, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{breakable(name)}</div>
    )}
    <div style={{ position: 'absolute', left: 12, bottom: 12, padding: '2px 7px', borderRadius: 6, background: thumb ? 'rgba(255,255,255,0.92)' : UI.chip, fontFamily: `"${F.ui}"`, fontWeight: 500, fontSize: 12.5, letterSpacing: '0.03em', color: UI.dim }}>{extOf(name)}</div>
  </div>
);

const Block: React.FC<{ b: ChatBlockT; t: number; sels: Sel[] }> = ({ b, t, sels }) => {
  const { media } = useClock();
  const aspect = (src: string) => {
    const m = media[src];
    return m && m.height ? m.width / m.height : 16 / 9;
  };
  switch (b.type) {
    case 'text': {
      const shown = Math.min(b.text.length, Math.floor((t - b.at) * b.cps));
      return (
        <div style={{ ...sans(400, 22), lineHeight: '34px', whiteSpace: 'pre-wrap' }}>
          <SelText text={b.text.slice(0, shown)} sels={sels} t={t} />
        </div>
      );
    }
    case 'beats':
      return (
        <div style={{ borderRadius: 16, background: UI.white, boxShadow: `inset 0 0 0 1px ${UI.line}`, padding: '20px 26px 8px' }}>
          {b.title ? <div style={{ ...sans(600, 19), marginBottom: 14 }}>{b.title}</div> : null}
          {b.items.map((it, i) => (
            <Reveal key={i} t={t} at={b.at + 0.15 + i * b.stagger} dur={0.3} gap={12}>
              <div style={{ display: 'flex', gap: 16, alignItems: 'baseline' }}>
                <div style={{ fontFamily: `"${F.mono}"`, fontWeight: 500, fontSize: 16, color: C.coralOnWhite, width: 26, flexShrink: 0 }}>{String(i + 1).padStart(2, '0')}</div>
                <div style={{ ...sans(400, 20.5), lineHeight: '30px' }}>
                  <SelText text={it} sels={sels} t={t} />
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      );
    case 'image':
      return (
        <div>
          <div style={{ width: b.width, height: b.width / aspect(b.src), borderRadius: 14, overflow: 'hidden', boxShadow: `0 0 0 1px ${UI.line}` }}>
            <Media src={b.src} fit="cover" />
          </div>
          {b.caption ? <div style={{ ...sans(400, 16, UI.dim), marginTop: 10 }}>{b.caption}</div> : null}
        </div>
      );
    case 'grid': {
      const gap = 8;
      const w = (COL_W - 44 - gap * (b.columns - 1)) / b.columns;
      const h = w / aspect(b.items[0]);
      return (
        <div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap }}>
            {b.items.map((src, i) => {
              const a = easeOutCubic(prog(t, b.at + 0.12 + i * b.stagger, 0.28));
              return (
                <div key={i} style={{ width: w, height: h, borderRadius: 8, overflow: 'hidden', background: UI.chip, opacity: a, transform: `scale(${(0.9 + 0.1 * a).toFixed(4)})` }}>
                  <Media src={src} fit="cover" />
                </div>
              );
            })}
          </div>
          {b.caption ? <div style={{ ...sans(400, 16, UI.dim), marginTop: 10 }}>{b.caption}</div> : null}
        </div>
      );
    }
    case 'video':
      return (
        <div>
          <div style={{ width: b.width, height: b.width / aspect(b.src), borderRadius: 14, overflow: 'hidden', background: '#111', boxShadow: `0 0 0 1px ${UI.line}` }}>
            <Media src={b.src} startSec={b.videoStartSec} loop fit="cover" />
          </div>
          {b.caption ? <div style={{ ...sans(400, 16, UI.dim), marginTop: 10 }}>{b.caption}</div> : null}
        </div>
      );
    case 'file':
      return (
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 14, padding: '14px 20px 14px 16px', borderRadius: 14, background: UI.white, boxShadow: `inset 0 0 0 1px ${UI.line}` }}>
          <div style={{ width: 44, height: 44, borderRadius: 10, background: UI.chip, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FileGlyph size={24} />
          </div>
          <div>
            <div style={{ ...sans(500, 19), lineHeight: '24px' }}>{b.name}</div>
            <div style={{ ...sans(400, 15, UI.dim), lineHeight: '20px' }}>{b.detail ?? extOf(b.name)}</div>
          </div>
        </div>
      );
  }
};

const SEND = { x: COL_R - 36, y: 766 };

const Chat: React.FC<{ p: ClaudeChat; t: number; from: number }> = ({ p, t, from }) => {
  const sent = p.sendAt !== undefined && t >= p.sendAt;
  const dock = p.sendAt === undefined ? 0 : easeInOutCubic(prog(t, p.sendAt, 0.38));
  const typed = p.prompt ? Math.max(0, Math.min(p.prompt.text.length, Math.floor((t - p.prompt.at) * p.prompt.cps))) : 0;
  const typing = !!p.prompt && t >= p.prompt.at && !sent;
  const caretOn = typing && (typed < (p.prompt?.text.length ?? 0) || Math.floor((t - p.prompt!.at) / 0.5) % 2 === 0);
  const firstBlock = p.response.length ? Math.min(...p.response.map((b) => b.at)) : Infinity;
  const thinking = sent && t >= p.sendAt! + 0.3 && t < firstBlock;
  const press = p.sendAt === undefined ? 0 : Math.max(0, 1 - Math.abs(t - p.sendAt - 0.03) / 0.09);
  const hasInput = !sent && (typed > 0 || p.attachments.some((a) => t >= (a.at ?? from)));

  const stops: CursorStop[] = p.cursor.map((c) => ({ ...c }));
  if (p.sendAt !== undefined) {
    if (!stops.some((s) => s.at < p.sendAt!)) stops.push({ at: Math.max(from, p.sendAt - 1.0), x: SEND.x - 190, y: SEND.y + 150 });
    stops.push({ at: p.sendAt, x: SEND.x, y: SEND.y, click: true });
    if (!stops.some((s) => s.at > p.sendAt!)) stops.push({ at: p.sendAt + 0.9, x: SEND.x + 70, y: SEND.y + 120 });
  }

  const composerBottom = lerp(1080 - 800, 44, dock);
  return (
    <>
      <Sidebar p={p} />

      {/* conversation, after send: sticks to the bottom once it is taller than the view */}
      {sent ? (
        <div style={{ position: 'absolute', left: COL_X, top: 40, width: COL_W, height: 866, overflow: 'hidden', display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
          <div style={{ minHeight: '100%', flexShrink: 0, display: 'flex', flexDirection: 'column' }}>
            <Reveal t={t} at={p.sendAt!} dur={0.3} gap={30}>
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 10, paddingTop: 6 }}>
                {p.attachments.length ? (
                  <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'flex-end', gap: 8, maxWidth: 700 }}>
                    {p.attachments.map((a, i) => (
                      <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '7px 13px 7px 10px', borderRadius: 10, background: UI.white, boxShadow: `inset 0 0 0 1px ${UI.line}`, ...sans(500, 15.5) }}>
                        <FileGlyph size={17} />
                        {a.name}
                      </div>
                    ))}
                  </div>
                ) : null}
                {p.prompt ? (
                  <div style={{ maxWidth: 660, padding: '15px 22px', borderRadius: 20, background: UI.bubble, ...sans(400, 21), lineHeight: '31px', whiteSpace: 'pre-wrap' }}>
                    <SelText text={p.prompt.text} sels={p.selections} t={t} />
                  </div>
                ) : null}
              </div>
            </Reveal>
            {thinking ? (
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, ...sans(400, 19, UI.dim) }}>
                <div style={{ transform: `rotate(${((t * 140) % 360).toFixed(1)}deg) scale(${(0.9 + 0.1 * Math.sin(t * 7)).toFixed(3)})`, width: 30, height: 30 }}>
                  <Starburst size={30} color={C.coral} />
                </div>
                Thinking…
              </div>
            ) : null}
            {t >= firstBlock ? (
              <div style={{ display: 'flex', gap: 14 }}>
                <div style={{ width: 30, flexShrink: 0, paddingTop: 2 }}>
                  <Starburst size={30} color={C.coral} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  {p.response.map((b, i) => (
                    <Reveal key={i} t={t} at={b.at}>
                      <Block b={b} t={t} sels={p.selections} />
                    </Reveal>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {/* greeting + composer */}
      <div style={{ position: 'absolute', left: COL_X, width: COL_W, bottom: composerBottom, display: 'flex', flexDirection: 'column', gap: 34 }}>
        {dock < 1 ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 18, opacity: Math.max(0, 1 - dock * 6) }}>
            <Starburst size={46} color={C.coral} />
            <div style={{ fontFamily: `"${F.serif}"`, fontWeight: 400, fontSize: 50, letterSpacing: '-0.025em', color: '#3D3D3A', whiteSpace: 'nowrap' }}>What are we directing, {p.sidebar.user.split(' ')[0]}?</div>
          </div>
        ) : null}
        <div style={{ borderRadius: 24, background: UI.white, boxShadow: `inset 0 0 0 1px #E4E3DD, 0 6px 26px rgba(40,36,28,0.05)`, padding: '20px 22px 14px' }}>
          {!sent && p.attachments.length ? (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 14, marginBottom: 20 }}>
              {p.attachments.map((a, i) => {
                const at = a.at ?? from;
                const k = a.at === undefined ? 1 : prog(t, at, 0.26);
                return k > 0 ? <AttachCard key={i} name={a.name} thumb={a.thumb} a={k} /> : null;
              })}
            </div>
          ) : null}
          <div style={{ minHeight: 34, ...sans(400, 22), lineHeight: '33px', whiteSpace: 'pre-wrap' }}>
            {!sent && p.prompt && typed > 0 ? <SelText text={p.prompt.text} visible={typed} sels={p.selections} t={t} caret={caretOn} /> : <span style={{ color: UI.faint, opacity: sent ? Math.max(0, dock * 2.5 - 1.5) : 1 }}>{sent ? 'Reply to Claude…' : 'How can I help you today?'}</span>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 14, height: 44 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, boxShadow: `inset 0 0 0 1px ${UI.line}`, display: 'flex', alignItems: 'center', justifyContent: 'center', ...sans(400, 24, UI.dim), lineHeight: 1 }}>+</div>
            </div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <div style={{ ...sans(500, 17) }}>
                {p.model} <span style={{ color: UI.dim, fontWeight: 400 }}>{p.effort}</span>
              </div>
              <div style={{ width: 40, height: 40, borderRadius: 12, background: hasInput ? C.coral : '#E9C8BC', display: 'flex', alignItems: 'center', justifyContent: 'center', transform: `scale(${(1 - 0.12 * press).toFixed(3)})` }}>
                <svg width={20} height={20} viewBox="0 0 20 20" fill="none" stroke="#FFFFFF" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10 16 V4 M4.8 9.2 L10 4 L15.2 9.2" />
                </svg>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Cursor stops={stops} t={t} />
    </>
  );
};

// ---------- connectors ----------

const DLG = { x: 640, y: 290, w: 640, h: 470 };
const ROW0 = 206;
const ROW_H = 92;
const MAIN_X = 440;
const MAIN_R = 1480;

function connectorGeo(p: ClaudeConnectors) {
  const newRowY = ROW0 + p.existing.length * ROW_H;
  const addBtnY0 = newRowY + 28; // before the new row exists
  return { newRowY, addBtnY0, addBtn: { x: MAIN_X + 126, y: addBtnY0 + 24 }, connectBtn: { x: MAIN_R - 58, y: newRowY + ROW_H / 2 }, add: { x: DLG.x + DLG.w - 40 - 57, y: DLG.y + 402 }, nameField: { x: DLG.x + 240, y: DLG.y + 192 }, urlField: { x: DLG.x + 300, y: DLG.y + 292 } };
}

export function connectorPans(p: ClaudeConnectors, from: number): PanKeyframe[] {
  const g = connectorGeo(p);
  return [
    { at: from, scale: 1, x: 960, y: 540, glideSec: 0.45 },
    { at: Math.max(from, p.openAt - 1.0), scale: 1.32, x: 760, y: g.addBtn.y - 60, glideSec: 0.55 },
    { at: p.openAt + 0.05, scale: 1.6, x: 960, y: DLG.y + DLG.h / 2, glideSec: 0.45 },
    { at: p.addAt + 0.2, scale: 1.42, x: 1010, y: g.newRowY + 10, glideSec: 0.5 },
  ];
}

const TINTS = ['#E7EEF9', '#FBE9E4', '#E9F3EA', '#F3ECF8', '#FBF1DC'];
const monogram = (name: string) => {
  const caps = name.replace(/[^A-Za-z ]/g, '').match(/\b[A-Za-z]|[A-Z]/g) ?? [name[0]];
  return (caps.length > 1 ? caps[0] + caps[1] : name.slice(0, 2)).replace(/^(.)(.)$/, (_, a: string, b: string) => a.toUpperCase() + b.toLowerCase());
};
const Tile: React.FC<{ name: string; custom?: boolean; index?: number }> = ({ name, custom, index = 0 }) => (
  <div style={{ width: 48, height: 48, borderRadius: 12, background: custom ? '#1D1B19' : TINTS[index % TINTS.length], display: 'flex', alignItems: 'center', justifyContent: 'center', ...sans(600, custom ? 20 : 17, custom ? '#D8FF3E' : '#4A4944'), flexShrink: 0 }}>{custom ? name[0] : monogram(name)}</div>
);

const Connectors: React.FC<{ p: ClaudeConnectors; t: number; from: number }> = ({ p, t, from }) => {
  const g = connectorGeo(p);
  const nameAt = p.nameAt ?? p.openAt + 0.5;
  const open = easeOutCubic(prog(t, p.openAt, 0.26)) * (1 - easeOutCubic(prog(t, p.addAt, 0.2)));
  const added = easeOutCubic(prog(t, p.addAt + 0.05, 0.4));
  const nameTyped = Math.max(0, Math.min(p.connectorName.length, Math.floor((t - nameAt) * 16)));
  const pasted = t >= p.pasteAt;
  const pasteFlash = pasted ? 1 - prog(t, p.pasteAt + 0.15, 0.45) : 0;
  const connectedAt = p.connectedAt ?? (p.connectAt !== undefined ? p.connectAt + 1.2 : undefined);
  const state: 'idle' | 'busy' | 'done' = connectedAt !== undefined && t >= connectedAt ? 'done' : p.connectAt !== undefined && t >= p.connectAt ? 'busy' : 'idle';
  const focus: 'name' | 'url' | 'none' = t >= p.pasteAt - 0.15 ? 'url' : t >= nameAt - 0.1 ? 'name' : 'none';
  const nav = ['General', 'Account', 'Privacy', 'Billing', 'Capabilities', 'Connectors', 'Claude Code'];

  const stops: CursorStop[] = [
    { at: Math.max(from, p.openAt - 1.1), x: g.addBtn.x + 260, y: g.addBtn.y + 170 },
    { at: p.openAt, x: g.addBtn.x, y: g.addBtn.y, click: true },
    { at: Math.max(p.openAt + 0.3, nameAt - 0.1), x: g.nameField.x, y: g.nameField.y, click: true },
    { at: p.pasteAt - 0.15, x: g.urlField.x, y: g.urlField.y, click: true },
    { at: p.addAt, x: g.add.x, y: g.add.y, click: true },
  ];
  if (p.connectAt !== undefined) stops.push({ at: p.connectAt, x: g.connectBtn.x, y: g.connectBtn.y, click: true }, { at: p.connectAt + 0.9, x: g.connectBtn.x + 40, y: g.connectBtn.y + 110 });

  const field = (label: string, y: number, value: React.ReactNode, focused: boolean) => (
    <>
      <div style={{ position: 'absolute', left: 40, top: y, ...sans(500, 15.5, UI.dim) }}>{label}</div>
      <div style={{ position: 'absolute', left: 40, top: y + 26, width: DLG.w - 80, height: 52, borderRadius: 12, background: UI.white, boxShadow: focused ? `inset 0 0 0 2px ${C.coral}` : `inset 0 0 0 1px #D9D8D2`, display: 'flex', alignItems: 'center', paddingLeft: 16, boxSizing: 'border-box', ...sans(400, 19.5), whiteSpace: 'pre' }}>{value}</div>
    </>
  );
  const caret = <span style={{ display: 'inline-block', width: 2, height: 24, background: UI.text, marginLeft: 1, opacity: Math.floor(t / 0.5) % 2 === 0 ? 1 : 0.15 }} />;

  return (
    <>
      <div style={{ position: 'absolute', left: 0, top: 0, width: SIDE_W, height: 1080, background: UI.side, boxShadow: `inset -1px 0 0 ${UI.line}` }}>
        <div style={{ position: 'absolute', left: 28, top: 40, ...sans(600, 26) }}>Settings</div>
        {nav.map((n, i) => (
          <div key={n} style={{ position: 'absolute', left: 16, top: 108 + i * 48, width: SIDE_W - 32, height: 42, borderRadius: 10, display: 'flex', alignItems: 'center', paddingLeft: 14, boxSizing: 'border-box', background: n === 'Connectors' ? '#ECEAE4' : 'transparent', ...sans(n === 'Connectors' ? 500 : 400, 18.5) }}>{n}</div>
        ))}
      </div>

      <div style={{ position: 'absolute', left: MAIN_X, top: 70, ...sans(600, 36) }}>Connectors</div>
      <div style={{ position: 'absolute', left: MAIN_X, top: 128, ...sans(400, 19, UI.dim) }}>Let Claude reach your other apps and services for more context.</div>

      {p.existing.map((c, i) => (
        <div key={i} style={{ position: 'absolute', left: MAIN_X, top: ROW0 + i * ROW_H, width: MAIN_R - MAIN_X, height: ROW_H, boxShadow: `inset 0 -1px 0 ${UI.line}`, display: 'flex', alignItems: 'center', gap: 18 }}>
          <Tile name={c.name} index={i} />
          <div style={{ flex: 1 }}>
            <div style={{ ...sans(500, 21), lineHeight: '26px' }}>{c.name}</div>
            <div style={{ ...sans(400, 16, UI.dim), lineHeight: '21px' }}>{c.detail}</div>
          </div>
          <div style={{ ...sans(500, 16.5, UI.dim), padding: '9px 16px', borderRadius: 10, boxShadow: `inset 0 0 0 1px ${UI.line}` }}>Configure</div>
        </div>
      ))}

      {added > 0 ? (
        <div style={{ position: 'absolute', left: MAIN_X - 14, top: g.newRowY, width: MAIN_R - MAIN_X + 28, height: ROW_H, borderRadius: 14, background: `rgba(218,118,86,${(0.1 * (1 - prog(t, p.addAt + 0.7, 0.9))).toFixed(3)})`, opacity: added, transform: `translateY(${((1 - added) * -10).toFixed(2)}px)`, display: 'flex', alignItems: 'center', gap: 18, padding: '0 14px', boxSizing: 'border-box' }}>
          <Tile name={p.connectorName} custom />
          <div style={{ flex: 1 }}>
            <div style={{ ...sans(500, 21), lineHeight: '26px' }}>
              {p.connectorName} <span style={{ ...sans(500, 12.5, UI.dim), padding: '2px 7px', borderRadius: 6, background: UI.chip, marginLeft: 8, letterSpacing: '0.05em', verticalAlign: '2px' }}>CUSTOM</span>
            </div>
            <div style={{ ...sans(400, 16, UI.dim), lineHeight: '21px' }}>{p.url}</div>
          </div>
          {state === 'done' ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, ...sans(500, 17.5, UI.green), padding: '9px 6px' }}>
              <div style={{ width: 10, height: 10, borderRadius: 5, background: UI.green }} />
              Connected
            </div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 9, ...sans(500, 17.5, '#FFFFFF'), padding: '10px 20px', borderRadius: 10, background: UI.text }}>
              {state === 'busy' ? <div style={{ width: 15, height: 15, borderRadius: 8, border: '2px solid rgba(255,255,255,0.35)', borderTopColor: '#fff', transform: `rotate(${((t * 540) % 360).toFixed(1)}deg)`, boxSizing: 'border-box' }} /> : null}
              {state === 'busy' ? 'Signing in…' : 'Connect'}
            </div>
          )}
        </div>
      ) : null}

      <div style={{ position: 'absolute', left: MAIN_X, top: g.addBtnY0 + added * ROW_H, width: 252, height: 48, borderRadius: 12, boxShadow: `inset 0 0 0 1px #D9D8D2`, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, ...sans(500, 18), background: t >= p.openAt - 0.05 && t < p.openAt + 0.12 ? '#EFEEE9' : UI.white }}>
        <span style={{ fontSize: 22, lineHeight: 1, color: UI.dim }}>+</span> Add custom connector
      </div>

      {open > 0.001 ? (
        <>
          <div style={{ position: 'absolute', inset: 0, background: `rgba(20,18,14,${(0.38 * open).toFixed(3)})` }} />
          <div style={{ position: 'absolute', left: DLG.x, top: DLG.y, width: DLG.w, height: DLG.h, borderRadius: 22, background: UI.bg, boxShadow: '0 30px 80px rgba(20,18,14,0.28)', opacity: open, transform: `scale(${(0.95 + 0.05 * open).toFixed(4)})` }}>
            <div style={{ position: 'absolute', left: 40, top: 36, ...sans(600, 27) }}>Add custom connector</div>
            <div style={{ position: 'absolute', left: 40, top: 82, width: DLG.w - 80, ...sans(400, 17, UI.dim), lineHeight: '25px' }}>Connect Claude to your data and tools with a remote MCP server.</div>
            {field('Name', 142, nameTyped > 0 || focus === 'name' ? <>{p.connectorName.slice(0, nameTyped)}{focus === 'name' ? caret : null}</> : <span style={{ color: UI.faint }}>My connector</span>, focus === 'name')}
            {field(
              'Remote MCP server URL',
              242,
              pasted ? (
                <>
                  <span style={{ background: `rgba(180,215,254,${pasteFlash.toFixed(3)})`, padding: '4px 0' }}>{p.url}</span>
                  {caret}
                </>
              ) : (
                <>
                  {focus === 'url' ? caret : null}
                  <span style={{ color: UI.faint }}>https://</span>
                </>
              ),
              focus === 'url',
            )}
            <div style={{ position: 'absolute', right: 40 + 114 + 12, top: 378, width: 100, height: 48, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', ...sans(500, 18.5) }}>Cancel</div>
            <div style={{ position: 'absolute', right: 40, top: 378, width: 114, height: 48, borderRadius: 12, display: 'flex', alignItems: 'center', justifyContent: 'center', background: pasted ? UI.text : '#B9B8B2', ...sans(500, 18.5, '#FFFFFF') }}>Add</div>
          </div>
        </>
      ) : null}

      <Cursor stops={stops} t={t} />
    </>
  );
};

// ---------- prompt breakdown ----------

const DOC = { x: 300, top: 150, cols: 76, size: 22, lh: 36, headerH: 96 };
const CHAR_W = DOC.size * 0.6; // JetBrains Mono advance
const RAIL_X = 1392;

type Line = { text: string; offset: number; heading: boolean };

function wrapDoc(text: string): Line[] {
  const out: Line[] = [];
  let offset = 0;
  for (const para of text.replace(/\r\n/g, '\n').split('\n')) {
    if (!para.trim()) {
      out.push({ text: '', offset, heading: false });
    } else {
      const heading = /^[A-Z0-9][A-Z0-9 ,&()\-:/'.]*$/.test(para.trim()) && /[A-Z]{3}/.test(para);
      let a = 0;
      while (a < para.length) {
        let b = Math.min(para.length, a + DOC.cols);
        if (b < para.length) {
          const sp = para.lastIndexOf(' ', b);
          if (sp > a) b = sp;
        }
        out.push({ text: para.slice(a, b), offset: offset + a, heading });
        a = b;
        while (para[a] === ' ') a++;
      }
    }
    offset += para.length + 1;
  }
  return out;
}

const PromptBreakdown: React.FC<{ p: ClaudePromptBreakdown; t: number; from: number }> = ({ p, t, from }) => {
  const text = React.useMemo(() => p.textSrc.replace(/\r\n/g, '\n'), [p.textSrc]);
  const lines = React.useMemo(() => wrapDoc(text), [text]);
  const parts = React.useMemo(
    () =>
      p.parts.map((part) => {
        const m0 = text.indexOf(part.match);
        const m1 = m0 + part.match.length;
        const spans: { line: number; c0: number; c1: number }[] = [];
        lines.forEach((l, i) => {
          const a = Math.max(m0, l.offset);
          const b = Math.min(m1, l.offset + l.text.length);
          if (b > a) spans.push({ line: i, c0: a - l.offset, c1: b - l.offset });
        });
        return { ...part, spans, first: spans[0]?.line ?? 0, chars: spans.reduce((s, x) => s + (x.c1 - x.c0), 0) };
      }),
    [p.parts, text, lines],
  );
  const lineY = (i: number) => DOC.top + i * DOC.lh;
  const docH = lineY(lines.length) + 420;
  const maxScroll = Math.max(0, docH - 1080);
  const target = (i: number) => Math.min(maxScroll, Math.max(0, lineY(parts[i].first) - 372));

  // The view glides to each part as it is named.
  const scroll0 = parts.length && parts[0].at - from < 0.4 ? target(0) : 0;
  let scroll = scroll0;
  parts.forEach((part, i) => {
    scroll = lerp(scroll, target(i), easeInOutCubic(prog(t, part.at, 0.75)));
  });
  // v2: on a long glide the tag used to fade in mid-glide, low in the frame, and slide up
  // behind the face circle. Hold the tag (and its connector) until the glide has landed. Only long glides
  // (> 800 px, about 19 lines) need it: on shorter ones the tag is already near its resting line (y ≈ 340) as it fades in.
  const tagDelay = parts.map((_, i) => (Math.abs(target(i) - (i === 0 ? scroll0 : target(i - 1))) > 800 ? 0.72 : 0.4));

  const visFrom = Math.max(0, Math.floor((scroll - DOC.top) / DOC.lh) - 2);
  const visTo = Math.min(lines.length, visFrom + Math.ceil(1080 / DOC.lh) + 6);
  const activeIdx = parts.reduce((acc, part, i) => (t >= part.at ? i : acc), -1);

  return (
    <>
      <div style={{ position: 'absolute', left: 0, top: -scroll, width: 1920, height: docH }}>
        {/* selection highlights */}
        {parts.map((part, i) => {
          const sweep = prog(t, part.at + 0.4, part.sweepSec);
          if (sweep <= 0) return null;
          let budget = Math.ceil(part.chars * sweep);
          return part.spans.map((s, j) => {
            const n = Math.min(budget, s.c1 - s.c0);
            budget -= n;
            if (n <= 0) return null;
            return <div key={`${i}-${j}`} style={{ position: 'absolute', left: DOC.x + s.c0 * CHAR_W - 2, top: lineY(s.line) + 2, width: n * CHAR_W + 4, height: DOC.lh - 3, background: i === activeIdx ? C.selection : '#DCEBFE' }} />;
          });
        })}

        {/* text */}
        {lines.slice(visFrom, visTo).map((l, k) => {
          const i = visFrom + k;
          return (
            <React.Fragment key={i}>
              <div style={{ position: 'absolute', left: DOC.x - 78, top: lineY(i), width: 50, textAlign: 'right', fontFamily: `"${F.mono}"`, fontWeight: 400, fontSize: 15, lineHeight: `${DOC.lh}px`, color: '#BDBCB5' }}>{i + 1}</div>
              <div style={{ position: 'absolute', left: DOC.x, top: lineY(i), fontFamily: `"${F.mono}"`, fontWeight: l.heading ? 500 : 400, fontSize: DOC.size, lineHeight: `${DOC.lh}px`, color: l.heading ? C.ink : UI.text, whiteSpace: 'pre', letterSpacing: 0 }}>{l.text}</div>
            </React.Fragment>
          );
        })}

        {/* callout tags on the right */}
        {parts.map((part, i) => {
          const a = easeOutCubic(prog(t, part.at + tagDelay[i], 0.4));
          if (a <= 0) return null;
          const y = lineY(part.first);
          const first = part.spans[0];
          const hx = first ? DOC.x + first.c1 * CHAR_W + 10 : DOC.x + DOC.cols * CHAR_W;
          const live = i === activeIdx;
          return (
            <React.Fragment key={i}>
              <svg width={1920} height={docH} style={{ position: 'absolute', left: 0, top: 0, opacity: a * (live ? 1 : 0.45) }}>
                <line x1={hx} y1={y + DOC.lh / 2} x2={hx + (RAIL_X - 16 - hx) * a} y2={y + DOC.lh / 2} stroke={C.coralBlock} strokeWidth={2.4} strokeDasharray="9 7" strokeLinecap="round" />
                <circle cx={hx} cy={y + DOC.lh / 2} r={4.5} fill={C.coralBlock} />
              </svg>
              <div style={{ position: 'absolute', left: RAIL_X, top: y - 2, width: 430, opacity: a * (live ? 1 : 0.5), transform: `translateX(${((1 - a) * 26).toFixed(2)}px)` }}>
                <div style={{ display: 'inline-block', padding: '7px 13px', borderRadius: 8, background: C.coralBlock, fontFamily: `"${F.mono}"`, fontWeight: 500, fontSize: 17, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#FFFFFF', lineHeight: '22px' }}>{part.label}</div>
                <div style={{ marginTop: 12, fontFamily: `"${F.serif}"`, fontWeight: 500, fontSize: 38, lineHeight: '42px', letterSpacing: '-0.025em', color: C.ink }}>{part.title}</div>
              </div>
            </React.Fragment>
          );
        })}
      </div>

      {/* file header stays put */}
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: DOC.headerH, background: UI.bg, boxShadow: `inset 0 -1px 0 ${UI.line}`, display: 'flex', alignItems: 'center' }}>
        <div style={{ marginLeft: DOC.x - 78, display: 'flex', alignItems: 'center', gap: 14 }}>
          <div style={{ width: 44, height: 44, borderRadius: 10, background: UI.chip, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <FileGlyph size={24} />
          </div>
          <div style={{ ...sans(500, 23) }}>{p.fileName}</div>
          <div style={{ ...sans(400, 17, UI.dim), marginLeft: 6 }}>
            {lines.length} lines · {text.trim().split(/\s+/).length.toLocaleString('en-US')} words
          </div>
        </div>
      </div>
    </>
  );
};

// ---------- the segment ----------

export const ClaudeDemo: React.FC<PropsOf<'claudeDemo'>> = (p) => {
  const { t, from } = useClock();
  let keys = p.panKeyframes;
  if (!keys.length && p.mode === 'connectors') keys = connectorPans(p, from);
  if (!keys.length && p.mode === 'promptBreakdown') {
    keys = [
      { at: from, scale: 1, x: 960, y: 540, glideSec: 0.45 },
      { at: p.parts[0].at, scale: p.zoom, x: 1040, y: 560, glideSec: 0.75 },
    ];
    if (p.parts[0].at - from < 0.4) keys = [{ at: from, scale: p.zoom, x: 1040, y: 560, glideSec: 0.45 }];
  }
  const view = viewAt(keys, t);
  return (
    <AbsoluteFill style={{ background: UI.bg }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 1920, height: 1080, overflow: 'hidden', background: UI.bg, transformOrigin: '0 0', transform: viewTransform(view) }}>
        {p.mode === 'chat' ? <Chat p={p} t={t} from={from} /> : p.mode === 'connectors' ? <Connectors p={p} t={t} from={from} /> : <PromptBreakdown p={p} t={t} from={from} />}
      </div>
      <FaceCircle spec={p.faceCircle} />
    </AbsoluteFill>
  );
};
