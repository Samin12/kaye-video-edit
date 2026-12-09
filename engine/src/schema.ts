// Chapter timeline schema for the Kaye editorial engine.
//
// One chapter = one JSON file. Every time in it is ABSOLUTE CHAPTER SECONDS (0 = first frame of the
// chapter), including every `at` inside a segment's props. Every x / y is a pixel in the 1920x1080 frame
// unless the field says otherwise.
//
// This file is pure TypeScript + zod (no React, no node imports) so the CLI runner can import it
// directly. The runner calls setResolver() before parsing: every `mediaPath` field is then checked on
// disk and rewritten to a URL the renderer can load, and every `textPath` field is replaced by the
// file's contents. Unknown keys are rejected everywhere (strict objects).

import { z } from 'zod';

// ---------- path resolution (filled in by render_chapter.mjs) ----------

export type Resolver = { media: (p: string) => string; text: (p: string) => string };
let resolver: Resolver = { media: (p) => p, text: (p) => p };
export const setResolver = (r: Resolver) => {
  resolver = r;
};

const viaResolver = (kind: 'media' | 'text') =>
  z
    .string()
    .min(1)
    .transform((p, ctx) => {
      try {
        return resolver[kind](p);
      } catch (e) {
        ctx.issues.push({ code: 'custom', message: (e as Error).message, input: p });
        return z.NEVER;
      }
    });

/** A local video / image / audio file. Absolute, `~/…`, or relative (see ENGINE_GUIDE "Paths"). */
const mediaPath = viaResolver('media');
/** A local text file whose contents are inlined at render time. */
const textPath = viaResolver('text');

/** Joiners allowed between the icons of a diagram icon row: "->" draws a coral arrow, "+" a plus. */
export const ICON_JOINERS = ['->', '+'] as const;
export const isIconJoiner = (v: string) => (ICON_JOINERS as readonly string[]).includes(v);
/** One entry of a diagram icon row: an icon file, or a joiner ("->" / "+") that is drawn, not loaded. */
const iconOrJoiner = z
  .string()
  .min(1)
  .transform((p, ctx) => {
    if (isIconJoiner(p)) return p;
    try {
      return resolver.media(p);
    } catch (e) {
      ctx.issues.push({ code: 'custom', message: (e as Error).message, input: p });
      return z.NEVER;
    }
  });

// ---------- small shared pieces ----------

const sec = z.number().min(0);
const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'expected a 6-digit hex colour like #DA7656');
const point = z.strictObject({ x: z.number(), y: z.number() });
const rect = z.strictObject({ x: z.number(), y: z.number(), w: z.number().positive(), h: z.number().positive() });

/** Face circle overlay. `true` = the house default for that segment kind. */
export const FaceCircleSchema = z.union([
  z.boolean(),
  z.strictObject({
    x: z.number().optional(), // centre x (default 1682, or 1635 on the cream showcase card)
    y: z.number().optional(), // centre y (default 864, or 772 on the cream showcase card)
    size: z.number().min(120).max(600).optional(), // diameter (default 314, or 340 on the cream showcase card)
    at: sec.optional(), // when it starts to appear (default: segment start + 0.15 s)
  }),
]);

/** Camera move over a screen (claudeDemo, proofSpotlight). The move STARTS at `at` and lands `glideSec` later. */
export const PanKeyframeSchema = z.strictObject({
  at: sec,
  scale: z.number().min(1).max(4),
  x: z.number(), // page point (page px) that sits at the frame centre
  y: z.number(),
  glideSec: z.number().min(0).max(3).default(0.45),
});

// ---------- 1. camera ----------

export const LowerThirdSchema = z.strictObject({
  variant: z.enum(['default', 'whiteAbove', 'threeLine', 'stat', 'bottomLeftSmall']).default('default'),
  /** 1-3 words. An array of two strings gives two coral lines. */
  coralText: z.union([z.string().min(1), z.array(z.string().min(1)).min(1).max(2)]),
  typedLine: z.string().optional(), // white typed line under the title (variant "default")
  topWhiteLine: z.string().optional(), // small white line above (whiteAbove / threeLine / stat)
  bottomWhiteLine: z.string().optional(), // small white line below (threeLine / stat)
  at: sec.optional(), // title starts rising (default: segment start + 0.083 s)
  outAt: sec.optional(), // exit has finished by here (default: segment end - 0.1 s)
  x: z.number().optional(), // left edge (default 222; 55 for bottomLeftSmall)
  baselineY: z.number().optional(), // baseline of the last coral line (default 728; 1035 for bottomLeftSmall)
  size: z.number().min(40).max(220).optional(), // coral font size (default 128; 75 for bottomLeftSmall; 168 for stat)
  color: hex.optional(), // title colour (default #DA7656)
});

/** Floating app icon. Default size is 156 on camera and 160 on B-roll (v1 was 100: too small on a phone). */
const iconPop = (defaultSize: number) =>
  z.strictObject({
    src: mediaPath, // png / svg / jpg icon
    label: z.string().optional(), // pill badge under the icon (drawn only when set)
    labelTone: z.enum(['cream', 'coral']).default('cream'), // pill colour: cream with ink text, or coral with dark text
    x: z.number(), // centre
    y: z.number(),
    rotate: z.number().min(-45).max(45).default(0), // degrees
    at: sec,
    size: z.number().min(40).max(400).default(defaultSize), // house range 140-220
    radius: z.number().min(0).max(0.5).default(0.22), // corner radius as a share of size (0 = square, 0.5 = circle)
  });
export const IconPopSchema = iconPop(156);
export const BrollIconPopSchema = iconPop(160);

export const HandwrittenSchema = z.strictObject({
  text: z.string().min(1),
  x: z.number(), // left edge of the text
  y: z.number(), // baseline
  at: sec,
  arrowTo: point.optional(), // where the curved arrow points
  size: z.number().min(16).max(90).default(38),
  rotate: z.number().min(-20).max(20).default(-4),
});

export const CameraProps = z.strictObject({
  /** Fixed punch-in. House sizes: 1.0, 1.08, 1.12, 1.15. Do not combine with `zoom`. */
  scale: z.number().min(1).max(2).optional(),
  /** Slow eased push-in across the whole segment, e.g. { from: 1.0, to: 1.05 }. */
  zoom: z.strictObject({ from: z.number().min(1).max(2), to: z.number().min(1).max(2) }).optional(),
  originX: z.number().min(0).max(1).default(0.5), // zoom anchor, share of frame width
  originY: z.number().min(0).max(1).default(0.5),
  vignette: z.number().min(0).max(0.4).default(0), // optional, scales with the punch-in (the reference adds none)
  lowerThird: LowerThirdSchema.optional(),
  iconPops: z.array(IconPopSchema).default([]),
  handwritten: z.array(HandwrittenSchema).default([]),
});

// ---------- 2. stepCard ----------

export const StepCardProps = z.strictObject({
  label: z.string().min(1), // "Step #1", "Why This Matters"
  title: z.string().min(1), // bold sans on the paper strip: "Claude Code"
  typedText: z.string().min(1), // types into the paper search bar
  badge: z.union([z.literal('starburst'), z.strictObject({ src: mediaPath })]).default('starburst'),
  typeAt: sec.optional(), // typing starts (default: segment start + 0.45 s)
  cps: z.number().min(4).max(60).default(15), // typing speed, characters per second
  keyboard: z.boolean().default(true), // paper keyboard whose keys press as the text types
  labelSize: z.number().min(60).max(220).optional(), // default: 160, shrinks automatically for long labels
});

// ---------- 3. editorialTitleCard ----------

export const EditorialTitleCardProps = z.strictObject({
  src: mediaPath.optional(), // dark macro B-roll image or video; omitted = flat `background`
  videoStartSec: sec.default(0),
  background: hex.default('#0B0B0C'),
  darken: z.number().min(0).max(0.9).default(0.28), // black overlay strength over the B-roll
  drift: z.number().min(0).max(0.2).default(0.05), // slow scale-up over the segment (0.05 = +5%)
  title: z.string().min(1),
  subtitle: z.string().optional(), // white typed line, left-aligned to the title's left edge
  eyebrow: z.string().optional(), // small mono caps line above the title ("PART 2")
  titleColor: hex.default('#DA7656'),
  subtitleColor: hex.default('#FFFFFD'),
  titleAt: sec.optional(), // default: segment start + 0.083 s
  titleBaselineY: z.number().default(322),
  size: z.number().min(60).max(220).default(135),
  /** Soft dark pool behind the title block only. Default: 0.38 over a video, 0 over a still or a flat ground. */
  scrim: z.number().min(0).max(0.9).optional(),
  faceCircle: FaceCircleSchema.optional(),
});

// ---------- 4. dotMatrixDiagram ----------

/** Picture or muted looping video inside the top of a diagram box / card. */
const DiagramMedia = z.strictObject({
  src: mediaPath, // image or video (video plays muted and loops)
  fit: z.enum(['cover', 'contain']).default('cover'),
  height: z.number().min(80).max(560).optional(), // px; default: about half the box width. Shrinks if the box would not fit
  caption: z.string().optional(), // small source chip over the bottom-left corner ("example.com")
  position: z.enum(['center', 'top', 'bottom', 'left', 'right']).default('center'), // which part survives a "cover" crop
  /**
   * The part of the picture to show, in SOURCE pixels (like proofSpotlight rectangles). For proof
   * screenshots, where the whole page would be unreadable at card size.
   *   fit "cover"   the box zooms in until this region just fits; the picture around it fills the rest
   *   fit "contain" exactly this region and nothing else, centred on the plate
   */
  crop: rect.optional(),
  videoStartSec: sec.default(0),
});

/** Proof inside a box / card: a picture, a row of app icons, a stat pill. All optional. */
const diagramVisuals = {
  media: DiagramMedia.optional(),
  /** Icon row. Each entry is an icon file, or a joiner: "->" (coral arrow) or "+". */
  icons: z.array(iconOrJoiner).max(7).default([]),
  iconSize: z.number().min(40).max(96).default(64), // px; shrinks automatically if the row is wider than the box
  accentBadge: z.string().min(1).max(40).optional(), // pill: "703.5M views", "Free skill"
};

const DiagramNode = z.strictObject({
  id: z.string().min(1),
  title: z.string().min(1), // serif; "\n" forces a line break
  caption: z.string().optional(), // sans under the title (mono on the hero box)
  hero: z.boolean().default(false), // the one solid coral box
  col: z.number().int().min(0).max(4), // column, left to right
  row: z.number().int().min(0).max(3).optional(), // position inside the column (default: order of appearance)
  at: sec,
  meter: z.enum(['none', 'segments', 'line']).default('none'), // small decorative bar at the bottom of the box
  ...diagramVisuals,
});

const DiagramCard = z.strictObject({
  title: z.string().min(1),
  caption: z.string().optional(), // mono caps line above the title
  body: z.string().optional(), // sans paragraph
  hero: z.boolean().default(false),
  at: sec,
  src: mediaPath.optional(), // v1 shorthand for media.src (picture at the top of the card). Not with `media`
  ...diagramVisuals,
});

const DiagramLogo = z.strictObject({
  src: mediaPath.optional(), // logo image; or use `text`
  text: z.string().optional(), // wordmark drawn in type when there is no image
  label: z.string().optional(), // small caption under the logo
  at: sec, // logo appears
  crossAt: sec.optional(), // red X is drawn (omit = never crossed)
});

export const DotMatrixDiagramProps = z.strictObject({
  eyebrow: z.string().optional(), // mono coral caps
  headline: z.string().min(1), // upright serif, should end with a full stop
  layout: z.enum(['flow', 'cards', 'crossedLogos']),
  nodes: z.array(DiagramNode).default([]), // layout "flow"
  edges: z.array(z.strictObject({ from: z.string(), to: z.string(), at: sec.optional() })).default([]),
  brace: z.strictObject({ at: sec }).optional(), // curly brace gathering the last column (layout "flow")
  cards: z.array(DiagramCard).default([]), // layout "cards" (2-4)
  logos: z.array(DiagramLogo).default([]), // layout "crossedLogos" (2-3)
  headlineAt: sec.optional(), // default: on from the first frame
});

// ---------- 5. comparisonTable ----------

const TableCell = z.strictObject({
  text: z.string().optional(),
  at: sec, // appears here: flashes #B14B38, settles to ink
  bar: z.strictObject({ value: z.number().min(0).max(1), tone: z.enum(['coral', 'dark']).default('coral') }).optional(),
});

export const ComparisonTableProps = z.strictObject({
  eyebrow: z.string().optional(),
  headline: z.string().min(1),
  columns: z.array(z.strictObject({ label: z.string().min(1), winner: z.boolean().default(false) })).min(2).max(3),
  rows: z
    .array(
      z.strictObject({
        label: z.string().min(1),
        at: sec.optional(), // row label appears (default: on from the first frame)
        cells: z.array(TableCell.nullable()), // one per column; null = stays empty
      }),
    )
    .min(1)
    .max(6),
});

// ---------- 6. creamShowcase ----------

export const CreamShowcaseProps = z.strictObject({
  mediaType: z.enum(['video', 'image', 'verticalPhone', 'multiVertical']),
  src: mediaPath.optional(), // video / image / verticalPhone
  items: z
    .array(
      z.strictObject({
        src: mediaPath,
        label: z.string().optional(), // caption under the card
        videoStartSec: sec.default(0),
        audio: z.boolean().default(false), // at most one item, and only with playVideoAudio
        at: sec.optional(), // card appears (default: segment start)
      }),
    )
    .default([]), // multiVertical: 2 or 3
  videoStartSec: sec.default(0),
  /** true = the clip's own sound plays at full level and the music bed is muted for the segment. */
  playVideoAudio: z.boolean().default(false),
  videoVolumeDb: z.number().min(-60).max(12).default(0),
  loop: z.boolean().default(false), // loop a clip shorter than the segment (otherwise it holds its last frame)
  fit: z.enum(['cover', 'contain']).default('cover'),
  cardAspect: z.enum(['auto', '4:3', '16:9']).default('auto'), // video / image only
  credit: z.string().optional(), // small grey credit, bottom left
  canvas: z.enum(['ascii', 'specks', 'pink']).default('ascii'),
  faceCircle: FaceCircleSchema.optional(),
});

// ---------- 7. sideBySide ----------

const Plate = z.strictObject({
  label: z.string().min(1),
  src: mediaPath, // video or image
  value: z.string().optional(), // coral takeaway under the plate
  videoStartSec: sec.default(0),
  fit: z.enum(['contain', 'cover']).default('contain'),
});

export const SideBySideProps = z.strictObject({
  left: Plate,
  right: Plate,
  highlight: z.enum(['left', 'right']).optional(), // plate that gets the coral outline…
  highlightAt: sec.optional(), // …from here (default: segment start)
  highlights: z.array(z.strictObject({ side: z.enum(['left', 'right', 'none']), at: sec })).default([]), // or switch over time
  valueAt: sec.optional(), // values fade in (default: segment start + 1.2 s)
  audio: z.enum(['none', 'left', 'right']).default('none'), // play one plate's sound (mutes the music bed)
  orientation: z.enum(['auto', 'landscape', 'portrait']).default('auto'),
  loop: z.boolean().default(true),
  faceCircle: FaceCircleSchema.optional(),
});

// ---------- 8. claudeDemo ----------

const ChatBlock = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('text'), text: z.string().min(1), at: sec, cps: z.number().min(10).max(400).default(90) }),
  z.strictObject({ type: z.literal('beats'), title: z.string().optional(), items: z.array(z.string().min(1)).min(1).max(16), at: sec, stagger: z.number().min(0).max(2).default(0.22) }),
  z.strictObject({ type: z.literal('image'), src: mediaPath, caption: z.string().optional(), at: sec, width: z.number().min(200).max(980).default(640) }),
  z.strictObject({ type: z.literal('grid'), items: z.array(mediaPath).min(2).max(28), columns: z.number().int().min(2).max(7).default(7), caption: z.string().optional(), at: sec, stagger: z.number().min(0).max(1).default(0.06) }),
  z.strictObject({ type: z.literal('video'), src: mediaPath, caption: z.string().optional(), at: sec, videoStartSec: sec.default(0), width: z.number().min(200).max(980).default(420) }),
  z.strictObject({ type: z.literal('file'), name: z.string().min(1), detail: z.string().optional(), at: sec }),
]);

const ChatMode = z.strictObject({
  mode: z.literal('chat'),
  sidebar: z
    .strictObject({
      recents: z.array(z.string()).max(8).default(['Video outline', 'Director skill', 'Storyboard: 14 frames', 'Beat sheet']),
      user: z.string().default('Your Name'),
      plan: z.string().default('Max plan'),
    })
    .default({ recents: ['Video outline', 'Director skill', 'Storyboard: 14 frames', 'Beat sheet'], user: 'Your Name', plan: 'Max plan' }),
  model: z.string().default('Opus 5.5'),
  effort: z.string().default('Medium'),
  /** File cards in the composer. `name` is a label only (not loaded); `thumb` is an optional real picture. */
  attachments: z.array(z.strictObject({ name: z.string().min(1), at: sec.optional(), thumb: mediaPath.optional() })).max(6).default([]),
  prompt: z.strictObject({ text: z.string().min(1), at: sec, cps: z.number().min(5).max(200).default(28) }).optional(),
  /** Real text selection (#B4D7FE) swept over an exact phrase of the prompt or of a response text block. */
  selections: z.array(z.strictObject({ text: z.string().min(1), at: sec, sweepSec: z.number().min(0.05).max(3).default(0.5), until: sec.optional() })).default([]),
  sendAt: sec.optional(), // cursor clicks send; the prompt becomes a message bubble
  response: z.array(ChatBlock).default([]),
  /** Extra cursor stops in PAGE px. The cursor ARRIVES at `at`. The send click is added automatically. */
  cursor: z.array(z.strictObject({ at: sec, x: z.number(), y: z.number(), click: z.boolean().default(false) })).default([]),
  panKeyframes: z.array(PanKeyframeSchema).default([]),
  faceCircle: FaceCircleSchema.optional(),
});

const ConnectorsMode = z.strictObject({
  mode: z.literal('connectors'),
  connectorName: z.string().default('My Connector'),
  url: z.string().default('https://mcp.example.com/mcp'),
  existing: z.array(z.strictObject({ name: z.string(), detail: z.string().default('Connected') })).max(5).default([
    { name: 'Google Drive', detail: 'Connected' },
    { name: 'Gmail', detail: 'Connected' },
    { name: 'GitHub', detail: 'Connected' },
  ]),
  openAt: sec, // click "Add custom connector": the dialog opens
  nameAt: sec.optional(), // name types in (default: openAt + 0.5 s)
  pasteAt: sec, // URL is pasted
  addAt: sec, // click "Add": dialog closes, the new row appears
  connectAt: sec.optional(), // click "Connect" on the new row (sign-in spinner)
  connectedAt: sec.optional(), // row turns to "Connected" (default: connectAt + 1.2 s)
  panKeyframes: z.array(PanKeyframeSchema).default([]), // omitted = automatic glide: page, dialog, new row
  faceCircle: FaceCircleSchema.optional(),
});

const PromptBreakdownMode = z.strictObject({
  mode: z.literal('promptBreakdown'),
  textSrc: textPath, // the real prompt .txt
  fileName: z.string().default('prompt.txt'),
  parts: z
    .array(
      z.strictObject({
        label: z.string().min(1), // "Part 1"
        title: z.string().min(1), // "Timestamps & Camera"
        at: sec, // the view glides here and the selection sweeps
        match: z.string().min(1), // exact text from the file to highlight (first occurrence)
        sweepSec: z.number().min(0.1).max(4).default(0.7),
      }),
    )
    .min(1)
    .max(8),
  zoom: z.number().min(1).max(2).default(1.18), // how far the view pushes in on a part
  panKeyframes: z.array(PanKeyframeSchema).default([]), // overrides the automatic push-in when given
  faceCircle: FaceCircleSchema.optional(),
});

export const ClaudeDemoProps = z.discriminatedUnion('mode', [ChatMode, ConnectorsMode, PromptBreakdownMode]);

// ---------- 9. proofSpotlight ----------

export const ProofSpotlightProps = z.strictObject({
  src: mediaPath, // real screenshot (image) or screen capture (video)
  theme: z.enum(['cream', 'dark']).default('cream'),
  videoStartSec: sec.default(0),
  zoom: z.strictObject({ from: z.number().min(1).max(3), to: z.number().min(1).max(3) }).default({ from: 1, to: 1.04 }),
  /** Highlight boxes in SOURCE-IMAGE pixels. */
  highlights: z.array(z.strictObject({ x: z.number(), y: z.number(), w: z.number().positive(), h: z.number().positive(), at: sec, color: z.enum(['coral', 'blue']).default('coral'), style: z.enum(['box', 'fill']).default('box') })).default([]),
  /** Dark theme: this block (SOURCE-IMAGE px) stays sharp while the rest dims and blurs. */
  focus: rect.extend({ at: sec.optional() }).optional(),
  caption: z.string().optional(), // source line, e.g. "variety.com · Mar 2026"
  panKeyframes: z.array(PanKeyframeSchema).default([]), // dark theme: page px = frame px of the fitted screenshot
  faceCircle: FaceCircleSchema.optional(),
});

// ---------- 10. broll ----------

export const BrollProps = z.strictObject({
  src: mediaPath, // full-bleed video (plays silent) or still
  startSec: sec.default(0), // where in the video to start
  loop: z.boolean().default(true), // loop a clip shorter than the segment (false = hold its last frame)
  fit: z.enum(['cover', 'contain']).default('cover'),
  zoom: z.strictObject({ from: z.number().min(1).max(2), to: z.number().min(1).max(2) }).default({ from: 1, to: 1.05 }),
  originX: z.number().min(0).max(1).default(0.5), // zoom anchor, share of frame width
  originY: z.number().min(0).max(1).default(0.5),
  vignette: z.boolean().default(true), // subtle studio edge darkening
  darken: z.number().min(0).max(0.9).default(0), // flat black overlay over the whole picture
  /** Corner gradient under the lower-third / caption so the text keeps its contrast. Drawn only when one of them is set. */
  scrim: z.number().min(0).max(0.9).default(0.5),
  lowerThird: LowerThirdSchema.optional(),
  iconPops: z.array(BrollIconPopSchema).default([]),
  handwritten: z.array(HandwrittenSchema).default([]),
  faceCircle: FaceCircleSchema.optional(),
  caption: z.string().optional(), // small mono label, bottom left
});

// ---------- 11. roadmap ----------

/** One step card of the roadmap. `id` is what revealedSteps / revealSteps / steps[] refer to. */
export const RoadmapStepSchema = z.strictObject({
  id: z.string().min(1),
  tag: z.string().min(1), // small tracked caps chip: "STEP 1", "HACK 2", "BONUS"
  title: z.string().min(1), // serif card title, about 18 characters max
  sub: z.string().min(1), // one sans line under the title, about 32 characters max
});
/** One level of the roadmap: a pill on the rail, and 1 to 4 step cards that unlock one at a time. */
export const RoadmapLevelSchema = z.strictObject({
  label: z.string().min(1), // rail pill: "Level 1 · Setup"
  steps: z.array(RoadmapStepSchema).min(1).max(4),
});
export const RoadmapLevelsSchema = z.array(RoadmapLevelSchema).min(2).max(4);
export type RoadmapStep = z.output<typeof RoadmapStepSchema>;
export type RoadmapLevel = z.output<typeof RoadmapLevelSchema>;

/**
 * The default catalog: a generic three-level tutorial. Every real video should define its own, once,
 * in the chapter's top-level `roadmapLevels` (or per segment in `props.levels`).
 */
export const DEFAULT_ROADMAP_LEVELS: readonly RoadmapLevel[] = [
  {
    label: 'Level 1 · Setup',
    steps: [
      { id: 'install', tag: 'STEP 1', title: 'Install the tool', sub: 'Two minutes, free tier' },
      { id: 'connect', tag: 'STEP 2', title: 'Connect it', sub: 'One link, no code' },
      { id: 'skill', tag: 'STEP 3', title: 'Add the skill', sub: 'Free playbook' },
    ],
  },
  {
    label: 'Level 2 · Hacks',
    steps: [
      { id: 'plan', tag: 'HACK 1', title: 'Plan first', sub: 'Pictures before video' },
      { id: 'references', tag: 'HACK 2', title: 'Reference pack', sub: 'Consistent characters' },
      { id: 'metaprompt', tag: 'HACK 3', title: 'Meta-prompting', sub: 'Let the AI write prompts' },
    ],
  },
  {
    label: 'Level 3 · Build',
    steps: [
      { id: 'draft', tag: 'STEP 7', title: 'Draft rehearsal', sub: 'Low-res test first' },
      { id: 'final', tag: 'STEP 8', title: 'Final render', sub: 'One clean take' },
      { id: 'ship', tag: 'BONUS', title: 'Ship it', sub: 'Publish and share' },
    ],
  },
];
/** Back-compat alias: the built-in catalog. */
export const ROADMAP_LEVELS = DEFAULT_ROADMAP_LEVELS;

/** The catalog a roadmap segment draws: its own `levels`, else the chapter's `roadmapLevels`, else the default. */
export const effectiveRoadmapLevels = (props: { levels?: RoadmapLevel[] }, chapterLevels?: RoadmapLevel[] | null): readonly RoadmapLevel[] =>
  props.levels ?? chapterLevels ?? DEFAULT_ROADMAP_LEVELS;

/**
 * Where the roadmap draws (frame px). Nothing moves between visits, so the card looks the same every
 * time it returns. The card row ends at y 668: the 314 px face circle (x 1525-1839, y 707-1021) starts
 * 39 px below it, so the last card can run to the right margin without ever touching the speaker.
 */
export const ROADMAP_RAIL = { cy: 304, h: 52 } as const;
export const ROADMAP_STAGE = { x: 120, y: 372, w: 1680, h: 296, gap: 78 } as const;

export const RoadmapProps = z.strictObject({
  eyebrow: z.string().min(1).optional(), // tracked caps line above the headline (default "YOUR PROGRESS · <n> LEVELS")
  headline: z.string().min(1), // "Level 2: Plan first."
  subhead: z.string().optional(), // one short line under the headline
  /** Custom catalog for this segment only. Usually set once for the chapter as top-level `roadmapLevels`. */
  levels: RoadmapLevelsSchema.optional(),
  activeLevel: z.number().int().min(1).max(4), // the coral pill on the level rail (1-based); lower levels get the check
  /**
   * Steps of `activeLevel` unlocked so far, in order. The last one is the coral card that springs in;
   * the earlier ones sit as settled white cards with a check. Steps not listed are never named on screen.
   */
  revealedSteps: z.array(z.string().min(1)).max(4),
  revealAt: sec.optional(), // when the newest step springs in (default: segment start + 0.25 s)
  /** Two or more steps popping in one after another inside this one segment. Replaces `revealAt`. */
  revealSteps: z.array(z.strictObject({ id: z.string().min(1), at: sec })).default([]),
  futureSlots: z.boolean().default(true), // dashed, numbered, untitled outlines for the steps still locked
  allComplete: z.boolean().default(false), // finale: every level on the rail gets the check
  /** Reword a step's card for one segment. The catalog is the default. */
  steps: z.array(z.strictObject({ id: z.string().min(1), tag: z.string().min(1).optional(), title: z.string().min(1).optional(), sub: z.string().min(1).optional() })).default([]),
  /** Default: on (314 px, bottom right) whenever the A-roll is playing under the card. `false` turns it off. */
  faceCircle: FaceCircleSchema.optional(),
  /** Same as the segment's own `arollMode`, which is the canonical place. Accepted here too; the two must agree. */
  arollMode: z.enum(['play', 'mute', 'pause']).optional(),
});

// ---------- segments ----------

const segBase = {
  id: z.string().optional(), // free label for error messages
  from: sec,
  to: sec,
  /**
   * What the talking-head track does under this segment:
   *   "play"  the voice keeps going (default; right for cards, diagrams and demos the speaker talks over)
   *   "mute"  the A-roll keeps running but silent (the A-roll file already has a hold baked in here)
   *   "pause" the A-roll stops and resumes after the segment (film playback that is not in the recording)
   */
  arollMode: z.enum(['play', 'mute', 'pause']).default('play'),
  note: z.string().optional(), // ignored by the engine
};

export const SegmentSchema = z.discriminatedUnion('kind', [
  z.strictObject({ ...segBase, kind: z.literal('camera'), props: CameraProps }),
  z.strictObject({ ...segBase, kind: z.literal('stepCard'), props: StepCardProps }),
  z.strictObject({ ...segBase, kind: z.literal('editorialTitleCard'), props: EditorialTitleCardProps }),
  z.strictObject({ ...segBase, kind: z.literal('dotMatrixDiagram'), props: DotMatrixDiagramProps }),
  z.strictObject({ ...segBase, kind: z.literal('comparisonTable'), props: ComparisonTableProps }),
  z.strictObject({ ...segBase, kind: z.literal('creamShowcase'), props: CreamShowcaseProps }),
  z.strictObject({ ...segBase, kind: z.literal('sideBySide'), props: SideBySideProps }),
  z.strictObject({ ...segBase, kind: z.literal('claudeDemo'), props: ClaudeDemoProps }),
  z.strictObject({ ...segBase, kind: z.literal('proofSpotlight'), props: ProofSpotlightProps }),
  z.strictObject({ ...segBase, kind: z.literal('broll'), props: BrollProps }),
  z.strictObject({ ...segBase, kind: z.literal('roadmap'), props: RoadmapProps }),
]);

/**
 * `roadmap` also takes `arollMode` inside its props. The segment's own field is what the timeline
 * reads, so a value given only in props is copied up before the shape check (after it, an omitted
 * field and "play" look the same).
 */
const liftRoadmapArollMode = (raw: unknown): unknown => {
  if (!raw || typeof raw !== 'object') return raw;
  const s = raw as { kind?: unknown; arollMode?: unknown; props?: unknown };
  if (s.kind !== 'roadmap' || s.arollMode !== undefined || !s.props || typeof s.props !== 'object') return raw;
  const mode = (s.props as { arollMode?: unknown }).arollMode;
  return mode === undefined ? raw : { ...s, arollMode: mode };
};

// ---------- chapter ----------

export const MusicSchema = z.strictObject({
  src: mediaPath,
  volumeDb: z.number().min(-60).max(6).default(-14), // gain on the file (beds are mastered near -14 LUFS, voice sits at -16)
  startSec: sec.default(0), // where in the track to start
  loop: z.boolean().default(true),
  fadeInSec: z.number().min(0).max(10).default(0),
  fadeOutSec: z.number().min(0).max(10).default(0.6),
  /** Dips. -99 (or anything under -60) = full mute. Fades are 0.35 s: down just before `from`, up just after `to`. */
  ducks: z.array(z.strictObject({ from: sec, to: sec, volumeDb: z.number().max(6), fadeSec: z.number().min(0.02).max(3).default(0.35) })).default([]),
});

export const SfxSchema = z.strictObject({
  src: mediaPath, // a file, or an alias like "@swish", "@pop", "@click", "@typing" (see ENGINE_GUIDE)
  at: sec,
  volumeDb: z.number().min(-60).max(6).default(-20),
  startSec: sec.default(0), // skip into the file
  durationSec: z.number().positive().optional(), // cut it short (fades out over the last 0.08 s)
});

export const ChapterSchema = z.strictObject({
  chapterId: z.string().min(1),
  fps: z.literal(30),
  width: z.literal(1920),
  height: z.literal(1080),
  durationSec: z.number().positive(),
  /** The cut talking head for this chapter (video with the voice), or null for a film-only segment. */
  arollVideo: mediaPath.nullable(),
  arollStartSec: sec.default(0), // where this chapter starts inside arollVideo
  /** Set when the chapter deliberately stops before the end of arollVideo. Otherwise the runner insists they line up. */
  arollEndSec: sec.optional(),
  arollVolumeDb: z.number().min(-30).max(12).default(0),
  /** Square of the A-roll frame that the face circle shows (source px). */
  faceCrop: z.strictObject({ cx: z.number(), cy: z.number(), size: z.number().min(200).max(1080) }).default({ cx: 900, cy: 372, size: 700 }),
  music: MusicSchema.nullable().default(null),
  sfx: z.array(SfxSchema).default([]),
  /** The roadmap catalog for every roadmap segment in this chapter (a segment's own `levels` wins). */
  roadmapLevels: RoadmapLevelsSchema.nullable().default(null),
  segments: z.array(z.preprocess(liftRoadmapArollMode, SegmentSchema)).min(1),
});

export type Chapter = z.output<typeof ChapterSchema>;
export type Segment = z.output<typeof SegmentSchema>;
export type SegmentKind = Segment['kind'];
export type SegmentOf<K extends SegmentKind> = Extract<Segment, { kind: K }>;
export type PropsOf<K extends SegmentKind> = SegmentOf<K>['props'];
export type LowerThird = z.output<typeof LowerThirdSchema>;
export type IconPop = z.output<typeof IconPopSchema>;
export type Handwritten = z.output<typeof HandwrittenSchema>;
export type FaceCircle = z.output<typeof FaceCircleSchema>;
export type PanKeyframe = z.output<typeof PanKeyframeSchema>;
export type Music = z.output<typeof MusicSchema>;
export type ClaudeChat = z.output<typeof ChatMode>;
export type ClaudeConnectors = z.output<typeof ConnectorsMode>;
export type ClaudePromptBreakdown = z.output<typeof PromptBreakdownMode>;
export type ChatBlockT = z.output<typeof ChatBlock>;

/** Facts the runner measures with ffprobe for every media file, keyed by the resolved URL. */
export type MediaInfo = { kind: 'video' | 'image' | 'audio'; durationSec: number; width: number; height: number; hasAudio: boolean; file: string };
export type MediaMap = Record<string, MediaInfo>;
export type RenderProps = { chapter: Chapter; media: MediaMap };

// ---------- semantic checks (things a shape check cannot see) ----------

const FRAME = 1 / 30;
const near = (a: number, b: number) => Math.abs(a - b) < FRAME / 2;

export type Diag = { level: 'error' | 'warn'; where: string; message: string };

/** A-roll time (seconds into arollVideo) at chapter time t. Paused segments do not advance it. */
export function arollTimeAt(ch: Chapter, t: number): number {
  let paused = 0;
  for (const s of ch.segments) {
    if (s.arollMode !== 'pause') continue;
    if (t >= s.to) paused += s.to - s.from;
    else if (t > s.from) paused += t - s.from;
  }
  return ch.arollStartSec + t - paused;
}

export function checkChapter(ch: Chapter, media: MediaMap): Diag[] {
  const out: Diag[] = [];
  const err = (where: string, message: string) => out.push({ level: 'error', where, message });
  const warn = (where: string, message: string) => out.push({ level: 'warn', where, message });
  const info = (url: string | null | undefined) => (url ? media[url] : undefined);
  const isVideo = (url: string | null | undefined) => info(url)?.kind === 'video';

  // --- timeline tiling ---
  let cursor = 0;
  ch.segments.forEach((s, i) => {
    const where = `segments[${i}] (${s.kind}${s.id ? ` "${s.id}"` : ''}, ${s.from}-${s.to}s)`;
    if (s.to <= s.from) err(where, `"to" (${s.to}) must be after "from" (${s.from})`);
    if (s.to - s.from < 2 * FRAME) err(where, 'shorter than 2 frames');
    if (s.from < cursor - FRAME / 2) err(where, `overlaps the previous segment (it ends at ${cursor}s). Segments must be in order and must not overlap`);
    else if (s.from > cursor + FRAME / 2) err(where, `gap: nothing is on screen from ${cursor}s to ${s.from}s. Every frame needs a segment`);
    cursor = Math.max(cursor, s.to);

    // every `at`-style time must fall inside its own segment
    const inRange = (name: string, v: number | undefined) => {
      if (v === undefined) return;
      if (v < s.from - FRAME / 2 || v > s.to + FRAME / 2) err(where, `${name} = ${v}s is outside this segment (${s.from}-${s.to}s). All times are absolute chapter seconds`);
    };
    const face = (fc: FaceCircle | undefined) => {
      if (!fc) return;
      if (!ch.arollVideo) err(where, 'faceCircle needs arollVideo');
      if (s.arollMode !== 'play') err(where, `faceCircle with arollMode "${s.arollMode}": the circle shows the speaker talking, so the A-roll must be playing`);
      if (typeof fc === 'object') inRange('faceCircle.at', fc.at);
    };
    const video = (name: string, url: string | undefined, startSec: number, loop: boolean, field = 'videoStartSec') => {
      const m = info(url);
      if (!m || m.kind !== 'video') return;
      if (startSec >= m.durationSec) err(where, `${name}: ${field} ${startSec}s is past the end of the clip (${m.durationSec.toFixed(2)}s)`);
      else if (!loop && startSec + (s.to - s.from) > m.durationSec + 0.2) warn(where, `${name}: the clip has ${(m.durationSec - startSec).toFixed(2)}s left but the segment is ${(s.to - s.from).toFixed(2)}s, so it will hold its last frame for ${(startSec + s.to - s.from - m.durationSec).toFixed(2)}s`);
    };
    const pans = (ks: PanKeyframe[]) => ks.forEach((k, j) => inRange(`panKeyframes[${j}].at`, k.at));
    /** Text and icons that sit over footage (camera, broll). */
    const overlays = (o: { lowerThird?: LowerThird; iconPops: IconPop[]; handwritten: Handwritten[] }) => {
      const lt = o.lowerThird;
      if (lt) {
        inRange('lowerThird.at', lt.at);
        inRange('lowerThird.outAt', lt.outAt);
        const need = (cond: boolean, msg: string) => cond || err(where, `lowerThird variant "${lt.variant}": ${msg}`);
        if (lt.variant === 'default') need(!lt.topWhiteLine && !lt.bottomWhiteLine, 'takes coralText and an optional typedLine only');
        if (lt.variant === 'whiteAbove') need(!!lt.topWhiteLine && !lt.bottomWhiteLine && !lt.typedLine, 'needs topWhiteLine, and takes no typedLine / bottomWhiteLine');
        if (lt.variant === 'threeLine' || lt.variant === 'stat') need(!!lt.topWhiteLine && !!lt.bottomWhiteLine && !lt.typedLine, 'needs topWhiteLine and bottomWhiteLine, and takes no typedLine');
        if (lt.variant === 'bottomLeftSmall') need(!lt.topWhiteLine && !lt.bottomWhiteLine && !lt.typedLine, 'is the coral title only');
        const words = (Array.isArray(lt.coralText) ? lt.coralText.join(' ') : lt.coralText).trim().split(/\s+/).length;
        if (words > 4 && lt.variant !== 'bottomLeftSmall') warn(where, `lowerThird coralText has ${words} words; the reference uses 1-3`);
        if (lt.typedLine && lt.typedLine.length > 62) warn(where, `lowerThird typedLine is ${lt.typedLine.length} characters; past about 60 it will not fit two lines of 620 px`);
      }
      o.iconPops.forEach((ic, j) => {
        inRange(`iconPops[${j}].at`, ic.at);
        const half = ic.size / 2;
        if (ic.x - half < 0 || ic.x + half > 1920 || ic.y - half < 0 || ic.y + half > 1080) warn(where, `iconPops[${j}] (${ic.size}px at ${ic.x},${ic.y}) runs off the frame`);
        const im = info(ic.src);
        if (im && im.kind !== 'image') err(where, `iconPops[${j}].src: ${im.file} is a ${im.kind}; an icon must be an image`);
      });
      for (let j = 0; j < o.iconPops.length; j++)
        for (let k = j + 1; k < o.iconPops.length; k++) {
          const a = o.iconPops[j];
          const b = o.iconPops[k];
          const reach = (a.size + b.size) / 2;
          if (Math.abs(a.x - b.x) < reach && Math.abs(a.y - b.y) < reach) warn(where, `iconPops[${j}] and iconPops[${k}] overlap (${a.size}px at ${a.x},${a.y} and ${b.size}px at ${b.x},${b.y}); move them apart`);
        }
      o.handwritten.forEach((h, j) => inRange(`handwritten[${j}].at`, h.at));
    };

    const p = s.props;
    switch (s.kind) {
      case 'camera': {
        if (!ch.arollVideo) err(where, 'a camera segment needs arollVideo');
        if (s.arollMode !== 'play') err(where, `a camera segment shows the speaker talking, so arollMode must be "play" (got "${s.arollMode}")`);
        if (s.props.scale !== undefined && s.props.zoom) err(where, 'use either "scale" or "zoom", not both');
        overlays(s.props);
        break;
      }
      case 'broll': {
        const b = s.props;
        const m = info(b.src);
        if (m && m.kind === 'audio') err(where, `src: ${m.file} is an audio file; broll needs a video or an image`);
        if (m && m.kind === 'image' && b.startSec > 0) warn(where, `startSec is set but ${m.file} is a still`);
        video('src', b.src, b.startSec, b.loop, 'startSec');
        overlays(b);
        face(b.faceCircle);
        if (b.caption && b.lowerThird?.variant === 'bottomLeftSmall') err(where, 'caption and a "bottomLeftSmall" lowerThird share the bottom-left corner; use one of them');
        break;
      }
      case 'stepCard':
        inRange('typeAt', s.props.typeAt);
        break;
      case 'editorialTitleCard':
        inRange('titleAt', s.props.titleAt);
        video('src', s.props.src, s.props.videoStartSec, true);
        face(s.props.faceCircle);
        break;
      case 'dotMatrixDiagram': {
        const d = s.props;
        inRange('headlineAt', d.headlineAt);
        const want = d.layout === 'flow' ? d.nodes.length : d.layout === 'cards' ? d.cards.length : d.logos.length;
        if (!want) err(where, `layout "${d.layout}" needs ${d.layout === 'flow' ? 'nodes' : d.layout === 'cards' ? 'cards' : 'logos'}`);
        if (d.layout === 'cards' && (d.cards.length < 2 || d.cards.length > 4)) err(where, 'layout "cards" takes 2 to 4 cards');
        if (d.layout === 'crossedLogos' && (d.logos.length < 1 || d.logos.length > 3)) err(where, 'layout "crossedLogos" takes 1 to 3 logos');
        const visuals = (name: string, v: { media?: { src: string; videoStartSec: number; crop?: { x: number; y: number; w: number; h: number } }; icons: string[]; src?: string }) => {
          if (v.media && v.src) err(where, `${name} has both "src" and "media"; "src" is the v1 shorthand for media.src, so keep one`);
          const mm = info(v.media?.src);
          if (mm && mm.kind === 'audio') err(where, `${name}.media.src: ${mm.file} is an audio file`);
          const cr = v.media?.crop;
          if (cr && mm && mm.width > 0 && (cr.x < 0 || cr.y < 0 || cr.x + cr.w > mm.width + 1 || cr.y + cr.h > mm.height + 1)) err(where, `${name}.media.crop (${cr.x},${cr.y} ${cr.w}x${cr.h}) is outside ${mm.file} (${mm.width}x${mm.height}). The crop is in source pixels`);
          if (v.media) video(`${name}.media`, v.media.src, v.media.videoStartSec, true);
          v.icons.forEach((ic, k) => {
            const im = isIconJoiner(ic) ? undefined : info(ic);
            if (im && im.kind !== 'image') err(where, `${name}.icons[${k}]: ${im.file} is a ${im.kind}; an icon must be an image`);
          });
          if (v.icons.length && v.icons.every(isIconJoiner)) err(where, `${name}.icons has only joiners ("->", "+") and no icon file`);
          if (v.icons.length && (isIconJoiner(v.icons[0]) || isIconJoiner(v.icons[v.icons.length - 1]))) warn(where, `${name}.icons starts or ends with a joiner; joiners go between icons`);
        };
        const ids = new Set<string>();
        d.nodes.forEach((n, j) => {
          visuals(`nodes[${j}]`, n);
          inRange(`nodes[${j}].at`, n.at);
          if (ids.has(n.id)) err(where, `nodes: duplicate id "${n.id}"`);
          ids.add(n.id);
        });
        if (d.nodes.filter((n) => n.hero).length > 1) warn(where, 'more than one hero node; the reference has exactly one solid coral box');
        if (d.nodes.some((n) => n.media || n.icons.length || n.accentBadge)) {
          const perCol = new Map<number, number>();
          for (const n of d.nodes) perCol.set(n.col, (perCol.get(n.col) ?? 0) + 1);
          for (const [col, count] of perCol) if (count > 3) warn(where, `column ${col} has ${count} boxes and the diagram carries pictures / icons / badges: past 3 in a column the whole diagram is scaled down to fit, so the text gets small. Split the column or drop a box`);
        }
        d.edges.forEach((e, j) => {
          if (!ids.has(e.from)) err(where, `edges[${j}].from "${e.from}" is not a node id`);
          if (!ids.has(e.to)) err(where, `edges[${j}].to "${e.to}" is not a node id`);
          inRange(`edges[${j}].at`, e.at);
        });
        inRange('brace.at', d.brace?.at);
        d.cards.forEach((c, j) => {
          inRange(`cards[${j}].at`, c.at);
          visuals(`cards[${j}]`, c);
        });
        d.logos.forEach((l, j) => {
          inRange(`logos[${j}].at`, l.at);
          inRange(`logos[${j}].crossAt`, l.crossAt);
          if (!l.src && !l.text) err(where, `logos[${j}] needs "src" or "text"`);
        });
        if (!/[.?!]$/.test(d.headline.trim())) warn(where, 'headline should end with a full stop (house rule for headlines on white)');
        break;
      }
      case 'comparisonTable': {
        const t = s.props;
        t.rows.forEach((r, j) => {
          inRange(`rows[${j}].at`, r.at);
          if (r.cells.length !== t.columns.length) err(where, `rows[${j}] has ${r.cells.length} cells but there are ${t.columns.length} columns`);
          r.cells.forEach((c, k) => {
            if (!c) return;
            inRange(`rows[${j}].cells[${k}].at`, c.at);
            if (!c.text && !c.bar) err(where, `rows[${j}].cells[${k}] needs "text" or "bar"`);
          });
        });
        if (t.columns.filter((c) => c.winner).length > 1) warn(where, 'more than one winner column');
        if (!/[.?!]$/.test(t.headline.trim())) warn(where, 'headline should end with a full stop (house rule for headlines on white)');
        break;
      }
      case 'creamShowcase': {
        const c = s.props;
        if (c.mediaType === 'multiVertical') {
          if (c.items.length < 2 || c.items.length > 3) err(where, 'mediaType "multiVertical" takes 2 or 3 items');
          if (c.src) err(where, 'mediaType "multiVertical" uses "items", not "src"');
          c.items.forEach((it, j) => {
            inRange(`items[${j}].at`, it.at);
            video(`items[${j}]`, it.src, it.videoStartSec, c.loop);
          });
          const withAudio = c.items.filter((it) => it.audio).length;
          if (withAudio > 1) err(where, 'only one item may have "audio": true');
          if (withAudio && !c.playVideoAudio) err(where, 'an item has "audio": true but playVideoAudio is false');
          if (c.playVideoAudio && !withAudio) err(where, 'playVideoAudio is true: mark the one item whose sound should play with "audio": true');
        } else {
          if (!c.src) err(where, `mediaType "${c.mediaType}" needs "src"`);
          if (c.items.length) err(where, `"items" is only for mediaType "multiVertical"`);
          const m = info(c.src);
          if (m && c.mediaType === 'image' && m.kind !== 'image') err(where, `mediaType "image" but ${m.file} is a ${m.kind}`);
          if (m && c.mediaType === 'video' && m.kind !== 'video') err(where, `mediaType "video" but ${m.file} is an ${m.kind}`);
          if (m && c.mediaType === 'verticalPhone' && m.width >= m.height) warn(where, `mediaType "verticalPhone" but ${m.file} is ${m.width}x${m.height} (not vertical); it will be cropped to 9:16`);
          video('src', c.src, c.videoStartSec, c.loop);
        }
        if (c.playVideoAudio) {
          const urls = c.mediaType === 'multiVertical' ? c.items.filter((it) => it.audio).map((it) => it.src) : [c.src];
          for (const u of urls) {
            const m = info(u);
            if (m && !m.hasAudio) err(where, `playVideoAudio is true but ${m.file} has no audio track`);
          }
          if (s.arollMode === 'play' && ch.arollVideo) err(where, 'playVideoAudio is true, so say what the talking head does: set this segment\'s arollMode to "pause" (the clip is an insert that is NOT in the recording, the voice resumes after it) or "mute" (the A-roll already has a hold here)');
        }
        face(c.faceCircle);
        break;
      }
      case 'sideBySide': {
        const b = s.props;
        inRange('highlightAt', b.highlightAt);
        inRange('valueAt', b.valueAt);
        b.highlights.forEach((h, j) => inRange(`highlights[${j}].at`, h.at));
        if (b.highlight && b.highlights.length) err(where, 'use either highlight/highlightAt or highlights[], not both');
        if (b.highlightAt !== undefined && !b.highlight) err(where, 'highlightAt needs "highlight": "left" | "right"');
        video('left', b.left.src, b.left.videoStartSec, b.loop);
        video('right', b.right.src, b.right.videoStartSec, b.loop);
        if (b.audio !== 'none') {
          const m = info(b[b.audio].src);
          if (m && !m.hasAudio) err(where, `audio is "${b.audio}" but ${m.file} has no audio track`);
          if (s.arollMode === 'play' && ch.arollVideo) err(where, `audio is "${b.audio}", so set this segment's arollMode to "pause" or "mute" (see creamShowcase.playVideoAudio)`);
        }
        face(b.faceCircle);
        break;
      }
      case 'claudeDemo': {
        const c = s.props;
        pans(c.panKeyframes);
        face(c.faceCircle);
        if (c.mode === 'chat') {
          c.attachments.forEach((a, j) => inRange(`attachments[${j}].at`, a.at));
          inRange('prompt.at', c.prompt?.at);
          inRange('sendAt', c.sendAt);
          c.response.forEach((b, j) => {
            inRange(`response[${j}].at`, b.at);
            if (c.sendAt !== undefined && b.at < c.sendAt) err(where, `response[${j}].at (${b.at}s) is before sendAt (${c.sendAt}s)`);
          });
          if (c.response.length && c.sendAt === undefined && c.prompt) err(where, 'there is a prompt and a response but no sendAt');
          if (c.prompt && c.sendAt !== undefined) {
            const typedBy = c.prompt.at + c.prompt.text.length / c.prompt.cps;
            if (typedBy > c.sendAt + 0.05) err(where, `the prompt finishes typing at ${typedBy.toFixed(2)}s (${c.prompt.text.length} characters at ${c.prompt.cps}/s) but sendAt is ${c.sendAt}s. Raise prompt.cps or move sendAt`);
          }
          const texts = [c.prompt?.text ?? '', ...c.response.map((b) => (b.type === 'text' ? b.text : b.type === 'beats' ? b.items.join('\n') : ''))];
          c.selections.forEach((sel, j) => {
            inRange(`selections[${j}].at`, sel.at);
            inRange(`selections[${j}].until`, sel.until);
            if (!texts.some((t) => t.includes(sel.text))) err(where, `selections[${j}].text ${JSON.stringify(sel.text)} is not an exact phrase of the prompt or of a response text/beats block`);
          });
          c.cursor.forEach((k, j) => inRange(`cursor[${j}].at`, k.at));
          for (const b of c.response) if (b.type === 'video') video('response video', b.src, b.videoStartSec, true);
        } else if (c.mode === 'connectors') {
          const order: [string, number | undefined][] = [['openAt', c.openAt], ['nameAt', c.nameAt], ['pasteAt', c.pasteAt], ['addAt', c.addAt], ['connectAt', c.connectAt], ['connectedAt', c.connectedAt]];
          let prev = -Infinity;
          let prevName = '';
          for (const [name, v] of order) {
            inRange(name, v);
            if (v === undefined) continue;
            if (v < prev) err(where, `${name} (${v}s) is before ${prevName} (${prev}s)`);
            prev = v;
            prevName = name;
          }
          if (c.connectedAt !== undefined && c.connectAt === undefined) err(where, 'connectedAt needs connectAt');
        } else {
          c.parts.forEach((part, j) => {
            inRange(`parts[${j}].at`, part.at);
            if (!c.textSrc.includes(part.match)) err(where, `parts[${j}].match is not in the file. It must be an exact run of text from ${c.fileName} (same spaces and punctuation, within one paragraph): ${JSON.stringify(part.match.slice(0, 80))}`);
            else if (part.match.includes('\n\n')) err(where, `parts[${j}].match spans a blank line; keep it inside one paragraph`);
          });
          for (let j = 1; j < c.parts.length; j++) if (c.parts[j].at < c.parts[j - 1].at) err(where, `parts[${j}].at is before parts[${j - 1}].at`);
        }
        break;
      }
      case 'proofSpotlight': {
        const q = s.props;
        pans(q.panKeyframes);
        face(q.faceCircle);
        const m = info(q.src);
        const inside = (name: string, r: { x: number; y: number; w: number; h: number }) => {
          if (m && (r.x < 0 || r.y < 0 || r.x + r.w > m.width + 1 || r.y + r.h > m.height + 1)) err(where, `${name} (${r.x},${r.y} ${r.w}x${r.h}) is outside ${m.file} (${m.width}x${m.height}). Rects are in source-image pixels`);
        };
        q.highlights.forEach((h, j) => {
          inRange(`highlights[${j}].at`, h.at);
          inside(`highlights[${j}]`, h);
        });
        if (q.focus) {
          inRange('focus.at', q.focus.at);
          inside('focus', q.focus);
          if (q.theme !== 'dark') err(where, '"focus" (spotlight blur) is for theme "dark"; on cream use "highlights"');
        }
        if (q.panKeyframes.length && q.theme !== 'dark') err(where, 'panKeyframes are for theme "dark" (full-bleed); on cream use "zoom"');
        video('src', q.src, q.videoStartSec, true);
        break;
      }
      case 'roadmap': {
        const r = s.props;
        if (r.arollMode !== undefined && r.arollMode !== s.arollMode) err(where, `arollMode is "${s.arollMode}" on the segment but "${r.arollMode}" in props. Set it once, on the segment`);
        const catalog = effectiveRoadmapLevels(r, ch.roadmapLevels);
        const allIds = catalog.flatMap((l) => l.steps.map((x) => x.id));
        const dup = allIds.find((id, j) => allIds.indexOf(id) !== j);
        if (dup) err(where, `roadmap catalog: step id "${dup}" is used twice. Step ids must be unique across all levels`);
        if (r.activeLevel > catalog.length) {
          err(where, `activeLevel ${r.activeLevel} but the roadmap catalog has only ${catalog.length} level(s)`);
          break;
        }
        const level = catalog[r.activeLevel - 1];
        const ids = level.steps.map((x) => x.id);
        // Steps unlock in order, so revealedSteps must be the first N steps of the active level.
        const stray = r.revealedSteps.find((id) => !ids.includes(id));
        if (stray) err(where, `revealedSteps has "${stray}", which is not a step of level ${r.activeLevel} (${ids.join(', ')}). Change revealedSteps or activeLevel`);
        else if (r.revealedSteps.some((id, j) => id !== ids[j])) err(where, `revealedSteps must be the first ${r.revealedSteps.length} step(s) of level ${r.activeLevel} in order: ${JSON.stringify(ids.slice(0, r.revealedSteps.length))} (got ${JSON.stringify(r.revealedSteps)})`);
        inRange('revealAt', r.revealAt);
        if (r.revealAt !== undefined && !r.revealedSteps.length) err(where, 'revealAt is set but revealedSteps is empty: there is no step to reveal');
        if (r.revealSteps.length) {
          if (r.revealAt !== undefined) err(where, 'use either revealAt (one step) or revealSteps[] (several), not both');
          // The steps that pop in during this segment are the LAST ones of revealedSteps, in the same order.
          const tail = r.revealedSteps.slice(-r.revealSteps.length);
          if (r.revealSteps.length > r.revealedSteps.length || r.revealSteps.some((x, j) => x.id !== tail[j])) err(where, `revealSteps must be the last ${r.revealSteps.length} step(s) of revealedSteps, in order (${JSON.stringify(tail)}); got ${JSON.stringify(r.revealSteps.map((x) => x.id))}`);
          r.revealSteps.forEach((x, j) => {
            inRange(`revealSteps[${j}].at`, x.at);
            if (j > 0 && x.at < r.revealSteps[j - 1].at + 0.5) err(where, `revealSteps[${j}].at (${x.at}s) must be at least 0.5 s after revealSteps[${j - 1}].at (${r.revealSteps[j - 1].at}s), so each card lands before the next one starts`);
          });
        }
        const lastReveal = r.revealSteps.length ? r.revealSteps[r.revealSteps.length - 1].at : r.revealedSteps.length ? (r.revealAt ?? s.from + 0.25) : undefined;
        if (lastReveal !== undefined && lastReveal > s.to - 0.9) warn(where, `the newest step springs in at ${lastReveal}s, less than 0.9 s before the cut (${s.to}s): it will barely be read`);
        r.steps.forEach((x, j) => {
          if (!ids.includes(x.id)) warn(where, `steps[${j}] rewords "${x.id}", which is not a step of level ${r.activeLevel}, so it is never drawn`);
          // The catalog's longest title is 16 characters and its longest sub line 26; a card is 436 px wide inside.
          if (x.title && x.title.length > 18) warn(where, `steps[${j}].title is ${x.title.length} characters: past about 18 it shrinks on its card, and past about 28 it is cut off`);
          if (x.sub && x.sub.length > 32) warn(where, `steps[${j}].sub is ${x.sub.length} characters: past about 32 it shrinks on its card, and past about 44 it is cut off`);
        });
        face(r.faceCircle); // only when set by hand: the default turns itself off when the A-roll is not playing
        if (typeof r.faceCircle === 'object') {
          const rad = (r.faceCircle.size ?? 314) / 2;
          const cx = r.faceCircle.x ?? 1682;
          const cy = r.faceCircle.y ?? 864;
          // Distance from the circle's centre to the nearest point of a box.
          const gap = (b: { x0: number; y0: number; x1: number; y1: number }) => Math.hypot(cx - Math.max(b.x0, Math.min(b.x1, cx)), cy - Math.max(b.y0, Math.min(b.y1, cy))) - rad;
          const railTop = ROADMAP_RAIL.cy - ROADMAP_RAIL.h / 2;
          if (gap({ x0: ROADMAP_STAGE.x, y0: ROADMAP_STAGE.y, x1: ROADMAP_STAGE.x + ROADMAP_STAGE.w, y1: ROADMAP_STAGE.y + ROADMAP_STAGE.h }) < 24) warn(where, `faceCircle (${rad * 2}px at ${cx},${cy}) touches the step cards (x ${ROADMAP_STAGE.x}-${ROADMAP_STAGE.x + ROADMAP_STAGE.w}, y ${ROADMAP_STAGE.y}-${ROADMAP_STAGE.y + ROADMAP_STAGE.h}). Keep it at least 24 px below y ${ROADMAP_STAGE.y + ROADMAP_STAGE.h}`);
          else if (gap({ x0: 300, y0: 60, x1: 1620, y1: railTop + ROADMAP_RAIL.h }) < 24) warn(where, `faceCircle (${rad * 2}px at ${cx},${cy}) covers the headline or the level rail (y 60-${railTop + ROADMAP_RAIL.h})`);
        }
        if (r.headline.length > 60) warn(where, `headline is ${r.headline.length} characters: it shrinks to fit one line and gets small past about 60 (full size up to about 40)`);
        const texts = [r.eyebrow ?? '', r.headline, ...catalog.flatMap((l) => [l.label, ...l.steps.flatMap((x) => [x.tag, x.title, x.sub])]), r.subhead ?? '', ...r.steps.flatMap((x) => [x.tag ?? '', x.title ?? '', x.sub ?? ''])];
        if (texts.some((x) => /[\u2013\u2014]/.test(x))) err(where, 'roadmap text has an em or en dash; the house rule is a colon or a middle dot');
        break;
      }
    }
    void p;
    void isVideo;
  });
  if (!near(cursor, ch.durationSec)) err('segments', `the last segment ends at ${cursor}s but durationSec is ${ch.durationSec}s`);

  // --- A-roll length ---
  const aroll = info(ch.arollVideo);
  if (ch.arollVideo && aroll) {
    if (aroll.kind !== 'video') err('arollVideo', `${aroll.file} is not a video`);
    if (!aroll.hasAudio) warn('arollVideo', `${aroll.file} has no audio track: the chapter will have no voice`);
    const end = arollTimeAt(ch, ch.durationSec);
    const paused = ch.durationSec - (end - ch.arollStartSec);
    const detail = `chapter ${ch.durationSec}s - paused ${paused.toFixed(2)}s + arollStartSec ${ch.arollStartSec}s = A-roll ${end.toFixed(2)}s`;
    if (end > aroll.durationSec + 0.05) err('arollVideo', `the timeline runs past the end of ${aroll.file} (${aroll.durationSec.toFixed(2)}s): ${detail}. Shorten the chapter, or mark inserts that are not in the recording with arollMode "pause"`);
    else if (ch.arollEndSec !== undefined) {
      if (Math.abs(end - ch.arollEndSec) > 0.05) err('arollVideo', `arollEndSec is ${ch.arollEndSec}s but the timeline uses the A-roll up to ${end.toFixed(2)}s (${detail})`);
    } else if (aroll.durationSec - end > 0.1) err('arollVideo', `the timeline stops ${(aroll.durationSec - end).toFixed(2)}s before the end of ${aroll.file} (${aroll.durationSec.toFixed(2)}s), so the last words would be cut: ${detail}. If that is intended, set "arollEndSec": ${end.toFixed(2)}`);
  }

  // --- music + sfx ---
  if (ch.music) {
    ch.music.ducks.forEach((d, i) => {
      if (d.to <= d.from) err(`music.ducks[${i}]`, `"to" (${d.to}) must be after "from" (${d.from})`);
      if (d.to > ch.durationSec + FRAME) err(`music.ducks[${i}]`, `"to" (${d.to}s) is past the end of the chapter (${ch.durationSec}s)`);
    });
    const m = info(ch.music.src);
    if (m && !ch.music.loop && ch.music.startSec + ch.durationSec > m.durationSec + 0.2) warn('music', `${m.file} is ${m.durationSec.toFixed(1)}s and loop is off: the bed ends ${(ch.music.startSec + ch.durationSec - m.durationSec).toFixed(1)}s before the chapter does`);
  }
  ch.sfx.forEach((x, i) => {
    if (x.at > ch.durationSec) err(`sfx[${i}]`, `"at" (${x.at}s) is past the end of the chapter (${ch.durationSec}s)`);
    const m = info(x.src);
    if (m && x.startSec >= m.durationSec) err(`sfx[${i}]`, `startSec ${x.startSec}s is past the end of ${m.file} (${m.durationSec.toFixed(2)}s)`);
  });
  return out;
}

/** Stretches of the chapter where the music bed must be silent because a clip plays its own sound. */
export function autoDucks(ch: Chapter): { from: number; to: number }[] {
  return ch.segments
    .filter((s) => (s.kind === 'creamShowcase' && s.props.playVideoAudio) || (s.kind === 'sideBySide' && s.props.audio !== 'none'))
    .map((s) => ({ from: s.from, to: s.to }));
}
