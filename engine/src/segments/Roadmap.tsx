import React from 'react';
import { AbsoluteFill } from 'remotion';
import { F, textWidth } from '../fonts.ts';
import { ROADMAP_RAIL, ROADMAP_STAGE, effectiveRoadmapLevels, type PropsOf, type RoadmapLevel, type RoadmapStep } from '../schema.ts';
import { C } from '../theme.ts';
import { easeInOutCubic, easeOutBack, easeOutCubic, prog, useClock } from '../timing.ts';
import { FaceCircle } from '../components/Media.tsx';
import { AtBaseline } from '../components/text.tsx';
import { DotGlobe } from '../components/textures.tsx';

/**
 * The film's progress card, in the same light editorial look as the diagrams: white ground, the
 * drifting coral dot-matrix globe, a serif headline.
 *
 * Under the headline a rail shows the 2 to 4 levels (done = coral check, now = coral pill, ahead =
 * soft outline). Under the rail are the steps of the ACTIVE level only, and only the ones unlocked so
 * far: earlier steps sit as settled white cards with a check, and the newest one springs in as the
 * coral card after its connector arrow draws. A step that is still locked is a dashed outline with a
 * faint number and no words, so nothing ahead is ever spoiled.
 *
 * Nothing moves between visits (ROADMAP_RAIL / ROADMAP_STAGE in schema.ts). The card row ends at
 * y 668, 39 px above the 314 px face circle (x 1525-1839, y 707-1021).
 *
 * The catalog (levels, step ids, tags, titles) comes from `props.levels`, else the chapter's
 * `roadmapLevels`, else DEFAULT_ROADMAP_LEVELS. Card width follows the longest level (1 to 4 slots).
 */

// ---------- motion (seconds) ----------
const REVEAL_DEFAULT = 0.25; // after the cut, when `revealAt` is not given
const LINE_DUR = 0.3; // the connector arrow draws
const CARD_DELAY = 0.2; // the card starts this long after its connector
const CARD_DUR = 0.45; // scale 0.88 -> 1, opacity 0 -> 1, translateY 18 -> 0
const SETTLE_DELAY = 0.12; // multi-reveal: the previous coral card turns white as the next one lands
const SETTLE_DUR = 0.3;
const RAIL_AT = 0.05; // entering a level: the rail fills and the level pill turns coral
const RAIL_DUR = 0.4;

// ---------- layout ----------
const S = ROADMAP_STAGE;
const CARD_R = 24;
const MID_Y = S.y + S.h / 2;
/** Card geometry for a row of `slots` cards across the stage. */
const geometry = (slots: number) => {
  const n = Math.max(1, Math.min(4, slots));
  const gap = n === 4 ? 62 : S.gap;
  const cardW = (S.w - (n - 1) * gap) / n;
  return { cardW, gap, pad: n === 4 ? 30 : 36, slotX: (j: number) => S.x + j * (cardW + gap) };
};
type Geo = ReturnType<typeof geometry>;

const PILL_H = ROADMAP_RAIL.h;
const DISC = 30;
const PILL_PAD_L = 11;
const PILL_GAP = 11;
const PILL_PAD_R = 24;
const RAIL_LEN_MAX = 150; // line between two level pills (shrinks when 4 long labels need the room)
const RAIL_LEN_MIN = 48;
const RAIL_MAX_W = 1760;
const RAIL_MARGIN = 14;
const pillFont = `normal 600 22px "${F.typed}"`;
const PILL_WORD_GAP = 3; // extra px per space, so "Level 2 · 3 Hacks" does not close up
const pillTextW = (label: string) => textWidth(label, pillFont) + (label.split(' ').length - 1) * PILL_WORD_GAP;

const SETTLED_OPACITY = 0.92; // completed cards sit back a little, so the eye goes to the coral one
const CORAL_SHADOW = '0 18px 40px rgba(218,118,86,0.28)';
const WARM_SHADOW = '0 10px 28px rgba(110,88,62,0.09)';

const Check: React.FC<{ size: number; color: string; stroke?: number }> = ({ size, color, stroke = 3.2 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" style={{ display: 'block' }}>
    <path d="M5.2 12.6 L10 17.2 L18.8 7.2" fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

// ---------- level rail ----------

type PillLook = 'done' | 'active' | 'activeDone' | 'future';

const LevelPill: React.FC<{ look: PillLook; label: string; n: number; w: number; opacity: number }> = ({ look, label, n, w, opacity }) => {
  const on = look === 'active' || look === 'activeDone';
  const checked = look === 'done' || look === 'activeDone';
  const text = on ? C.white : look === 'done' ? C.roadInk : C.roadMuted;
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        width: w,
        height: PILL_H,
        boxSizing: 'border-box',
        borderRadius: PILL_H / 2,
        padding: `0 ${PILL_PAD_R}px 0 ${PILL_PAD_L}px`,
        display: 'flex',
        alignItems: 'center',
        gap: PILL_GAP,
        background: on ? C.coral : C.ground,
        boxShadow: on ? '0 8px 22px rgba(218,118,86,0.26)' : `inset 0 0 0 1.5px ${C.roadHairline}`,
        opacity,
      }}
    >
      <div
        style={{
          width: DISC,
          height: DISC,
          flexShrink: 0,
          borderRadius: '50%',
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: on ? C.white : look === 'done' ? C.coral : 'transparent',
          boxShadow: look === 'future' ? `inset 0 0 0 1.5px ${C.roadSlot}` : undefined,
          color: on ? C.coralOnWhite : C.roadMuted,
          fontFamily: `"${F.typed}"`,
          fontWeight: 700,
          fontSize: 16,
          lineHeight: 1,
        }}
      >
        {checked ? <Check size={19} color={on ? C.coralOnWhite : C.white} stroke={3.6} /> : n}
      </div>
      <span style={{ fontFamily: `"${F.typed}"`, fontWeight: 600, fontSize: 22, lineHeight: 1, wordSpacing: PILL_WORD_GAP, color: text, whiteSpace: 'nowrap' }}>{label}</span>
    </div>
  );
};

// ---------- step cards ----------

const tagStyle: React.CSSProperties = { height: 40, boxSizing: 'border-box', padding: '0 17px 0 18px', borderRadius: 20, display: 'flex', alignItems: 'center', fontFamily: `"${F.typed}"`, fontWeight: 700, fontSize: 18, lineHeight: 1, letterSpacing: '0.14em', whiteSpace: 'nowrap' };

/** One face of a step card. `active` = the coral card just unlocked; otherwise the settled white card with its check. */
const CardFace: React.FC<{ step: RoadmapStep; active: boolean; count: string; titleSize: number; subSize: number; opacity: number; pad: number }> = ({ step, active, count, titleSize, subSize, opacity, pad: PAD }) => (
  <div
    style={{
      position: 'absolute',
      inset: 0,
      boxSizing: 'border-box',
      borderRadius: CARD_R,
      background: active ? C.coral : C.roadCard,
      boxShadow: active ? CORAL_SHADOW : `inset 0 0 0 1.5px ${C.roadHairline}, ${WARM_SHADOW}`,
      opacity,
    }}
  >
    <div style={{ position: 'absolute', left: PAD, right: PAD, top: PAD, height: 40, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
      <div style={{ ...tagStyle, background: active ? C.white : C.ground, boxShadow: active ? undefined : `inset 0 0 0 1.5px ${C.roadHairline}`, color: active ? C.coralOnWhite : C.roadEyebrow }}>
        <span style={{ marginRight: '-0.14em' }}>{step.tag}</span>
      </div>
      {active ? (
        <span style={{ fontFamily: `"${F.typed}"`, fontWeight: 600, fontSize: 20, lineHeight: 1, letterSpacing: '0.08em', color: 'rgba(255,255,253,0.82)', whiteSpace: 'nowrap' }}>{count}</span>
      ) : (
        <div style={{ width: 40, height: 40, borderRadius: '50%', background: C.coral, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <Check size={25} color={C.white} stroke={3.4} />
        </div>
      )}
    </div>
    <div style={{ position: 'absolute', left: PAD, right: PAD, bottom: PAD - 2 }}>
      <div style={{ fontFamily: `"${F.title}"`, fontStyle: 'normal', fontWeight: 500, fontSize: titleSize, lineHeight: 1.08, letterSpacing: '-0.02em', color: active ? C.white : C.roadInk, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontOpticalSizing: 'auto' }}>{step.title}</div>
      <div style={{ marginTop: 10, fontFamily: `"${F.typed}"`, fontWeight: 400, fontSize: subSize, lineHeight: 1.25, letterSpacing: '0.002em', color: active ? 'rgba(255,255,253,0.9)' : C.textSecondary, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{step.sub}</div>
    </div>
  </div>
);

/** A step that is still locked: dashed outline and a faint number. Never a title. */
const MysterySlot: React.FC<{ j: number; opacity: number; numberOpacity: number; geo: Geo }> = ({ j, opacity, numberOpacity, geo }) => (
  <div style={{ position: 'absolute', left: geo.slotX(j), top: S.y, width: geo.cardW, height: S.h, opacity }}>
    <svg width={geo.cardW} height={S.h} style={{ position: 'absolute', inset: 0 }}>
      <rect x={1.25} y={1.25} width={geo.cardW - 2.5} height={S.h - 2.5} rx={CARD_R} fill="rgba(255,255,255,0.9)" stroke={C.roadSlot} strokeWidth={2.5} strokeDasharray="11 11" strokeLinecap="round" />
    </svg>
    <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: `"${F.title}"`, fontStyle: 'normal', fontWeight: 500, fontSize: 84, lineHeight: 1, letterSpacing: '-0.02em', color: C.roadSlot, fontOpticalSizing: 'auto', opacity: numberOpacity }}>{`0${j + 1}`}</div>
  </div>
);

export const Roadmap: React.FC<PropsOf<'roadmap'> & { arollPlaying: boolean; chapterLevels?: RoadmapLevel[] | null }> = (p) => {
  const { t, from, arollSrc } = useClock();
  const local = t - from;

  // ---------- the catalog and the active level's steps, with any rewording ----------
  const LEVELS = effectiveRoadmapLevels(p, p.chapterLevels);
  const levelIdx = Math.min(LEVELS.length, Math.max(1, p.activeLevel)) - 1;
  const geo = geometry(Math.max(...LEVELS.map((l) => l.steps.length)));
  const { cardW: CARD_W, pad: PAD, slotX } = geo;
  const eyebrow = p.eyebrow ?? `YOUR PROGRESS · ${LEVELS.length} LEVELS`;
  const steps: RoadmapStep[] = LEVELS[levelIdx].steps.map((s) => {
    const o = p.steps.find((x) => x.id === s.id);
    return { id: s.id, tag: o?.tag ?? s.tag, title: o?.title ?? s.title, sub: o?.sub ?? s.sub };
  });
  const nRevealed = p.revealedSteps.length;

  // ---------- when each unlocked step arrives (null = already there at the cut) ----------
  const revealAt: (number | null)[] = steps.map((s, j) => {
    if (j >= nRevealed) return null;
    if (p.revealSteps.length) return p.revealSteps.find((x) => x.id === s.id)?.at ?? null;
    return j === nRevealed - 1 ? (p.revealAt ?? from + REVEAL_DEFAULT) : null;
  });

  // ---------- one title size and one sub size for the whole catalog, so cards match between visits ----------
  const inner = CARD_W - PAD * 2;
  const titleW = (text: string, size: number) => textWidth(text, `normal 500 ${size}px "${F.title}"`, -0.02 * size);
  const subW = (text: string, size: number) => textWidth(text, `normal 400 ${size}px "${F.typed}"`, 0.002 * size);
  const catalog = LEVELS.flatMap((l) => [...l.steps]);
  let titleSize = 54;
  while (titleSize > 34 && Math.max(...catalog.map((s) => titleW(s.title, titleSize))) > inner) titleSize -= 1;
  let subSize = 25;
  while (subSize > 18 && Math.max(...catalog.map((s) => subW(s.sub, subSize))) > inner) subSize -= 1;
  // A reworded step that runs wider than the catalog shrinks only its own card (the checker warns first).
  const fitTitle = (text: string) => {
    let size = titleSize;
    while (size > 30 && titleW(text, size) > inner) size -= 1;
    return size;
  };
  const fitSub = (text: string) => {
    let size = subSize;
    while (size > 18 && subW(text, size) > inner) size -= 1;
    return size;
  };

  // ---------- header ----------
  const headFont = (s: number) => `normal 500 ${s}px "${F.title}"`;
  let headSize = 78;
  while (headSize > 44 && textWidth(p.headline, headFont(headSize), -0.022 * headSize) > 1640) headSize -= 2;
  const headBaseline = p.subhead ? 188 : 204;

  // ---------- level rail ----------
  const pillW = LEVELS.map((l) => Math.ceil(PILL_PAD_L + DISC + PILL_GAP + pillTextW(l.label) + PILL_PAD_R));
  const links = LEVELS.length - 1;
  const pillsW = pillW.reduce((a, b) => a + b, 0);
  const RAIL_LEN = Math.max(RAIL_LEN_MIN, Math.min(RAIL_LEN_MAX, (RAIL_MAX_W - pillsW) / links - 2 * RAIL_MARGIN));
  const railW = pillsW + links * (RAIL_LEN + 2 * RAIL_MARGIN);
  const pillX: number[] = [];
  pillW.reduce((x, w, i) => {
    pillX[i] = x;
    return x + w + RAIL_LEN + 2 * RAIL_MARGIN;
  }, 960 - railW / 2);
  const railTop = ROADMAP_RAIL.cy - PILL_H / 2;
  /** This card is where the level is first entered: its pill turns coral and the rail runs into it. */
  const entering = nRevealed <= 1 && !p.allComplete;
  const enter = entering ? easeInOutCubic(prog(local, RAIL_AT, RAIL_DUR)) : 1;
  const pillOn = entering ? easeOutCubic(prog(local, RAIL_AT + RAIL_DUR * 0.6, 0.25)) : 1;

  // ---------- face circle ----------
  const faceOn = p.faceCircle === false ? false : p.faceCircle !== undefined ? true : p.arollPlaying && !!arollSrc;
  const faceSpec = faceOn ? (typeof p.faceCircle === 'object' ? p.faceCircle : true) : undefined;

  return (
    <AbsoluteFill style={{ background: C.ground }}>
      <DotGlobe t={t} />

      {/* header */}
      <AtBaseline x={960} baselineY={92} family={F.typed} size={18} align="center">
        <span style={{ fontFamily: `"${F.typed}"`, fontWeight: 600, fontSize: 18, letterSpacing: '0.22em', textTransform: 'uppercase', color: C.roadEyebrow, whiteSpace: 'nowrap', marginRight: '-0.22em' }}>{eyebrow}</span>
      </AtBaseline>
      <AtBaseline x={960} baselineY={headBaseline} family={F.title} size={headSize} align="center">
        <span style={{ fontFamily: `"${F.title}"`, fontStyle: 'normal', fontWeight: 500, fontSize: headSize, letterSpacing: '-0.022em', color: C.roadInk, whiteSpace: 'nowrap', fontOpticalSizing: 'auto' }}>{p.headline}</span>
      </AtBaseline>
      {p.subhead ? (
        <AtBaseline x={960} baselineY={242} family={F.typed} size={26} align="center">
          <span style={{ fontFamily: `"${F.typed}"`, fontWeight: 400, fontSize: 26, letterSpacing: '0.004em', color: C.textSecondary, whiteSpace: 'nowrap' }}>{p.subhead}</span>
        </AtBaseline>
      ) : null}

      {/* level rail: lines first, pills over them */}
      {Array.from({ length: links }, (_, i) => i).map((i) => {
        const x0 = pillX[i] + pillW[i] + RAIL_MARGIN;
        const reach = p.allComplete || i + 1 < levelIdx ? 1 : i + 1 === levelIdx ? enter : 0;
        return (
          <React.Fragment key={i}>
            <div style={{ position: 'absolute', left: x0 - RAIL_MARGIN, top: ROADMAP_RAIL.cy - 9, width: RAIL_LEN + 2 * RAIL_MARGIN, height: 18, background: C.ground }} />
            <div style={{ position: 'absolute', left: x0, top: ROADMAP_RAIL.cy - 1.5, width: RAIL_LEN, height: 3, borderRadius: 1.5, background: C.roadHairline }} />
            {reach > 0 ? <div style={{ position: 'absolute', left: x0, top: ROADMAP_RAIL.cy - 1.5, width: RAIL_LEN * reach, height: 3, borderRadius: 1.5, background: C.coral }} /> : null}
          </React.Fragment>
        );
      })}
      {LEVELS.map((level, i) => {
        const settled: PillLook = i === levelIdx ? (p.allComplete ? 'activeDone' : 'active') : i < levelIdx || p.allComplete ? 'done' : 'future';
        const fading = i === levelIdx && pillOn < 1;
        return (
          <div key={i} style={{ position: 'absolute', left: pillX[i], top: railTop, width: pillW[i], height: PILL_H }}>
            {fading ? <LevelPill look="future" label={level.label} n={i + 1} w={pillW[i]} opacity={1} /> : null}
            <LevelPill look={settled} label={level.label} n={i + 1} w={pillW[i]} opacity={fading ? pillOn : 1} />
          </div>
        );
      })}

      {/* connector arrows: one into each slot */}
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0 }}>
        {steps.map((s, j) => {
          const x0 = j === 0 ? 0 : slotX(j) - geo.gap + 12;
          const x1 = slotX(j) - 13;
          const revealed = j < nRevealed;
          const at = revealAt[j];
          const d = !revealed ? 0 : at === null ? 1 : easeInOutCubic(prog(t, at, LINE_DUR));
          const head = (stroke: string, opacity: number) => <path d={`M ${x1 - 9} ${MID_Y - 9} L ${x1} ${MID_Y} L ${x1 - 9} ${MID_Y + 9}`} fill="none" stroke={stroke} strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round" opacity={opacity} />;
          return (
            <g key={s.id}>
              {p.futureSlots || d > 0 ? <rect x={j === 0 ? 0 : slotX(j) - geo.gap} y={MID_Y - 13} width={j === 0 ? S.x : geo.gap} height={26} fill={C.ground} /> : null}
              {p.futureSlots && d < 1 ? (
                <g opacity={1 - d}>
                  <line x1={x0} y1={MID_Y} x2={x1 - 2} y2={MID_Y} stroke={C.roadSlot} strokeWidth={3} strokeDasharray="2 9" strokeLinecap="round" />
                </g>
              ) : null}
              {d > 0 ? (
                <>
                  <clipPath id={`road-edge-${j}`}>
                    <rect x={x0 - 4} y={MID_Y - 14} width={(x1 - x0 + 8) * d} height={28} />
                  </clipPath>
                  <g clipPath={`url(#road-edge-${j})`}>
                    <line x1={x0} y1={MID_Y} x2={x1 - 2} y2={MID_Y} stroke={C.coral} strokeWidth={3.2} strokeDasharray="11 8" strokeLinecap="round" />
                    {head(C.coral, 1)}
                  </g>
                </>
              ) : null}
            </g>
          );
        })}
      </svg>

      {/* the active level's steps: locked slots, then the unlocked cards over them */}
      {steps.map((s, j) => {
        if (!p.futureSlots) return null;
        const at = revealAt[j];
        const gone = j < nRevealed ? (at === null ? 1 : prog(t, at + CARD_DELAY, 0.22)) : 0;
        // The faint number is gone before the card starts to arrive, so it never shows through it.
        const numberGone = j < nRevealed && at !== null ? prog(t, at, CARD_DELAY * 0.9) : 0;
        return gone < 1 ? <MysterySlot key={s.id} j={j} opacity={1 - gone} numberOpacity={1 - numberGone} geo={geo} /> : null;
      })}
      {steps.map((s, j) => {
        if (j >= nRevealed) return null;
        const at = revealAt[j];
        const raw = at === null ? 1 : prog(t, at + CARD_DELAY, CARD_DUR);
        if (raw <= 0) return null;
        // Settled (white, check) once a later step has arrived. A step that was already there at the
        // cut, with a newer one after it, starts settled.
        const next = j + 1 < nRevealed ? revealAt[j + 1] : undefined;
        const done = next === undefined ? 0 : next === null || at === null ? 1 : easeInOutCubic(prog(t, next + SETTLE_DELAY, SETTLE_DUR));
        const rise = easeOutCubic(raw);
        const scale = 0.88 + 0.12 * easeOutBack(raw);
        const count = `${j + 1} / ${steps.length}`;
        return (
          <div key={s.id} style={{ position: 'absolute', left: slotX(j), top: S.y, width: CARD_W, height: S.h, opacity: Math.min(1, raw * 2.6), transform: `translateY(${((1 - rise) * 18).toFixed(2)}px) scale(${scale.toFixed(4)})`, zIndex: done < 1 ? 2 : 1 }}>
            <div style={{ position: 'absolute', inset: 0, borderRadius: CARD_R, background: C.ground }} />
            {done > 0 ? <CardFace step={s} active={false} count={count} titleSize={fitTitle(s.title)} subSize={fitSub(s.sub)} opacity={SETTLED_OPACITY} pad={PAD} /> : null}
            {done < 1 ? <CardFace step={s} active count={count} titleSize={fitTitle(s.title)} subSize={fitSub(s.sub)} opacity={1 - done} pad={PAD} /> : null}
          </div>
        );
      })}

      <FaceCircle spec={faceSpec} />
    </AbsoluteFill>
  );
};
