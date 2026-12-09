# Engine guide

A data-driven Remotion 4 engine that draws the Kaye editorial grammar (`STYLE_BIBLE.md`, `style_spec.json`) from one JSON file per chapter. You write `chapters/ch03.json`; the engine renders `out/ch03.mp4` at 1920x1080, 30 fps.

The schema in `engine/src/schema.ts` is the source of truth. This guide describes it; if the two ever disagree, the schema wins, and the runner tells you exactly which field it rejected.

A complete, self-contained example that needs no footage: `examples/showcase_chapter.json` (a title card, a step card, a visual-cards diagram, a flow diagram, two roadmap visits with a custom catalog, a comparison table and a Claude chat demo).

## Contents

1. [Render commands](#1-render-commands)
2. [The five rules that prevent most errors](#2-the-five-rules-that-prevent-most-errors)
3. [Chapter file](#3-chapter-file)
4. [The talking head: `arollMode` and the time model](#4-the-talking-head-arollmode-and-the-time-model)
5. [Music and sound effects](#5-music-and-sound-effects)
6. [Segment kinds](#6-segment-kinds) (eleven kinds)
7. [Shared pieces: face circle, pan keyframes, cursor](#7-shared-pieces)
8. [Recipes](#8-recipes)
9. [What the engine does not do](#9-what-the-engine-does-not-do)
10. [Files](#10-files)

---

## 1. Render commands

Install once (Node 22.18 or newer, ffmpeg and ffprobe on PATH):

```bash
cd engine && npm install
```

Then, from anywhere:

```bash
# Check a chapter without rendering (about 1 second). Do this after every edit.
node engine/render_chapter.mjs chapters/ch03.json --check

# Stills at exact chapter times (about 0.5 s each). Look at them before a full render.
node engine/render_chapter.mjs chapters/ch03.json --still 14.2 stills/ch03_a.png --still 31 stills/ch03_b.png

# The video.
node engine/render_chapter.mjs chapters/ch03.json out/ch03.mp4 --concurrency 6

# Part of the video (seconds), for a quick look at one move.
node engine/render_chapter.mjs chapters/ch03.json out/ch03_part.mp4 --from 40 --to 52
```

| Option | Default | Meaning |
|---|---|---|
| `--check` | off | Validate only. Exit code 1 on any error. |
| `--still <sec> <out.png>` | none | Render one PNG. Repeatable. When any `--still` is given, **no video is rendered**, even if an `.mp4` path is also on the command line (the runner prints a "stills only" line). Run again without `--still` for the video. |
| `--concurrency <n>` | 6 | Browser tabs used for the video. |
| `--from <sec>` / `--to <sec>` | whole chapter | Render only this window. |
| `--crf <n>` | 18 | H.264 quality. |
| `--project-root <dir>` | the chapter's folder | Extra base folder for relative media paths (see Paths). |
| `--sfx-dir <dir>` | `$KAYE_SFX_DIR`, then `<project-root>/sfx` | Where `@name` sound aliases are found. |
| `--quiet` | off | Only errors and the final line. |

| Environment | Meaning |
|---|---|
| `KAYE_NODE_MODULES` | An existing `node_modules` that already has Remotion 4, React and zod. When `engine/node_modules` is missing, the runner links it there, so several projects can share one install. |
| `KAYE_SFX_DIR` | Default folder for sound aliases. |

Output: H.264, yuv420p, BT.709, AAC 320 kb/s. After rendering, the runner re-reads the file and fails if the frame count, size or frame rate is wrong.

**Rendering every chapter in parallel is safe.** The bundle is built once into `.cache/bundle` and shared (a lock stops two processes building it at once). It is rebuilt only when a file under `engine/src/` or `engine/public/` changes, so do not edit `src/` while renders are running. With 7 chapters at once, use `--concurrency 4` each.

Measured on an Apple Silicon desktop: stills 0.3 to 1.5 s each; bundling 4 s, once; video 40 to 60 frames a second (a 98.5 s chapter renders in about 75 s). Exit code is 0 on success and 1 on any error, so an orchestrator can key off it.

Fonts ship in `engine/public/fonts` (no network at render time). Remotion downloads its own headless Chrome on the first render if none is found.

---

## 2. The five rules that prevent most errors

1. **Every time is absolute chapter seconds.** `from`, `to`, and every `at` inside `props` count from the first frame of the chapter, not from the start of the segment. An `at` outside its own segment is an error.
2. **Segments tile the chapter.** In order, no overlaps, no gaps, first one starts at 0, last one ends at `durationSec`. Cuts between segments are hard cuts.
3. **Every x and y is a pixel in the 1920x1080 frame**, origin top left. Two exceptions, both named where they occur: `proofSpotlight` rectangles are in the screenshot's own pixels, and `claudeDemo` cursor / pan points are in page pixels (the page is 1920x1080 before the camera zooms).
4. **Unknown keys are errors.** A typo such as `"zoomm"` stops the render with the path of the bad key. Nothing is silently ignored.
5. **A clip that plays its own sound needs `arollMode`** (see section 4). The runner refuses to guess.

Times are snapped to the nearest frame (1/30 s).

---

## 3. Chapter file

```jsonc
{
  "chapterId": "ch03",
  "fps": 30, "width": 1920, "height": 1080,   // fixed
  "durationSec": 188.3,
  "arollVideo": "aroll/ch03_aroll.mp4",    // or null for a film-only chapter
  "music": { "src": "music/bed.wav", "volumeDb": -26, "ducks": [] },
  "sfx": [ { "src": "@swish", "at": 0.08, "volumeDb": -20 } ],
  "segments": [ { "from": 0, "to": 4.6, "kind": "camera", "props": { } } ]
}
```

| Field | Type | Default | Notes |
|---|---|---|---|
| `chapterId` | string | required | Free label. |
| `fps`, `width`, `height` | 30, 1920, 1080 | required | Only these values are accepted. |
| `durationSec` | number | required | Must equal the end of the last segment. |
| `arollVideo` | path or `null` | required | The cut talking head with the speaker's voice. `null` for a chapter with no talking head (all cards and playback). |
| `arollStartSec` | number | 0 | Where this chapter starts inside `arollVideo` (use it when all chapters share one long A-roll file). |
| `arollEndSec` | number | none | Set only when the chapter deliberately stops before the end of `arollVideo`. See section 4. |
| `arollVolumeDb` | number | 0 | Gain on the voice. |
| `faceCrop` | `{cx, cy, size}` | `{900, 372, 700}` | The square of the A-roll frame (source pixels) shown in the face circle. Set it once per camera setup. |
| `music` | object or `null` | `null` | Section 5. |
| `sfx` | array | `[]` | Section 5. |
| `roadmapLevels` | array or `null` | `null` | The roadmap catalog for every `roadmap` segment in this chapter (section 6.11). |
| `segments` | array | required | Section 6. |

### Paths

Any field documented as a *path* accepts:

- an absolute path, or `~/…`
- a relative path, looked up in this order: next to the chapter JSON, then `--project-root` (default: the chapter's folder), then the current directory, then `engine/`.
- for `sfx.src` only, a sound alias (section 5).

Spaces in names are fine. A missing file is an error that lists every place it looked. Images, video and audio are told apart by extension; the runner measures every file with `ffprobe` (duration, size, whether it has sound) and uses that for layout and checks.

In `claudeDemo`, `attachments[].name` is a **label**, not a path. Nothing is loaded for it.

### Segment wrapper

```jsonc
{ "id": "step1", "from": 62.6, "to": 66.1, "kind": "stepCard", "arollMode": "play", "props": { … } }
```

| Field | Default | Notes |
|---|---|---|
| `id` | none | Shows in error messages. Use it. |
| `from`, `to` | required | Chapter seconds. |
| `kind` | required | One of the eleven kinds in section 6. |
| `arollMode` | `"play"` | Section 4. |
| `note` | none | Ignored by the engine. For your own comments (JSON has none). |
| `props` | required | Depends on `kind`. |

---

## 4. The talking head: `arollMode` and the time model

The voice comes from `arollVideo` and runs under every segment, whatever is on screen. Each segment says what the A-roll does while it is up:

| `arollMode` | Picture and voice | Use it for |
|---|---|---|
| `"play"` (default) | The A-roll keeps running and is heard. | Camera shots, and every card, diagram, table and demo the speaker talks over. |
| `"pause"` | The A-roll **stops**. It resumes from the same word when the segment ends. | Inserts that are **not in the recording**: a cold-open clip, a full playback of the finished result, a demo clip the speaker did not leave a gap for. |
| `"mute"` | The A-roll keeps running, silent. | Only when the A-roll file already contains a hold of exactly this length. |

The A-roll is a tight cut with the silences removed, so inserts are almost always `"pause"`.

A-roll position at chapter time `t` = `arollStartSec + t - (total length of paused segments before t)`. Camera shots and the face circle read the same clock, so picture, voice and face can never drift.

**The runner checks the arithmetic and fails loudly:**

- If the timeline would run past the end of `arollVideo`: error. You forgot a `"pause"`, or the chapter is too long.
- If the timeline stops more than 0.1 s before the end of `arollVideo`: error, because the last words would be cut. If that is what you want (one shared A-roll file, or a deliberate early out), set `"arollEndSec"` to the value the message prints.
- A segment with `playVideoAudio: true` (or `sideBySide.audio`) and `arollMode: "play"`: error. Choose `"pause"` or `"mute"`.
- A `camera` segment or a `faceCircle` on a segment that is not `"play"`: error.

Worked example: chapter 98.5 s, one 5 s film insert on `"pause"`, `arollStartSec` 0. The chapter consumes 93.5 s of A-roll.

---

## 5. Music and sound effects

### Music

```jsonc
"music": {
  "src": "music/bed.wav",
  "volumeDb": -26,
  "ducks": [
    { "from": 62.6, "to": 66.1, "volumeDb": -99 },   // out under a step card
    { "from": 120.0, "to": 131.5, "volumeDb": -24 }  // down under a dense explanation
  ]
}
```

| Field | Default | Notes |
|---|---|---|
| `src` | required | Path. |
| `volumeDb` | -14 | Gain applied to the file. **House level for a mastered bed (about -14 LUFS) under an Auphonic voice: -26, and -28 for the cold open.** At -14 a typical lo-fi bed sits only about 11 LU under the voice, which reads as loud on phone speakers. Beds differ, so listen once per bed. |
| `startSec` | 0 | Start this far into the track. |
| `loop` | true | Loops when the chapter outlasts the track. Level and ducks carry on correctly across the loop point; the loop itself is a straight restart, not a crossfade, so pick a bed that starts and ends cleanly. |
| `fadeInSec` | 0 | Fade in at the chapter start. |
| `fadeOutSec` | 0.6 | Fade out at the chapter end. |
| `ducks[]` | `[]` | `{from, to, volumeDb, fadeSec?}`. |

Ducks: the bed fades down over `fadeSec` (default 0.35 s) **finishing at `from`**, holds `volumeDb` until `to`, then fades back up over `fadeSec`. `-99` (anything under -60) is silence. A `volumeDb` above the base level raises the bed, for a moment with no voice.

**Automatic:** any segment that plays a clip's own sound (`creamShowcase.playVideoAudio`, `sideBySide.audio`) mutes the bed for its whole length, with the same 0.35 s fades. You do not write a duck for those.

House rule from the reference: the bed drops out for the step card (typing is heard alone) and is muted under any finished clip.

### Sound effects

```jsonc
"sfx": [
  { "src": "@swish", "at": 12.08, "volumeDb": -20 },
  { "src": "@typing", "at": 63.05, "volumeDb": -14, "durationSec": 2.1 }
]
```

| Field | Default | Notes |
|---|---|---|
| `src` | required | Path or alias. |
| `at` | required | Chapter seconds. |
| `volumeDb` | -20 | 18 to 24 dB under the voice is the house range. |
| `startSec` | 0 | Skip into the file. |
| `durationSec` | whole file | Cut it short; the last 0.08 s fades. |

Aliases: `@name` is the file `name.wav` (or `.mp3`, `.m4a`, `.aiff`, `.flac`, `.ogg`) in the first sfx folder that has it: `--sfx-dir`, then `$KAYE_SFX_DIR`, then `<project-root>/sfx`. The repo ships no audio, so bring a cleared, soft, papery set under these house names:

| Alias | Use on |
|---|---|
| `@swish`, `@swish2`, `@swish3` | Every coral title (lower-third, title card). Place at the title start: segment `from` + 0.08. |
| `@pop`, `@pop2` | Icon pops, small graphics arriving. |
| `@click`, `@click2` | Each cursor click in `claudeDemo` (at `sendAt`, `openAt`, `addAt`, `connectAt`). |
| `@typing` | Step card typing, prompt typing. Trim with `durationSec`. |
| `@key` | A single key press. |
| `@paper` | Paper move on the step card. |
| `@ding` | Success ("Connected"). |
| `@riser` | Soft riser into a film playback (about 1.2 s before the cut). |
| `@tap`, `@thud` | Table cells landing; the red X strokes. |

Effects go on graphics, never on camera cuts or punch-ins. No meme sounds, booms or bass drops.

---

## 6. Segment kinds

`camera` · `stepCard` · `editorialTitleCard` · `dotMatrixDiagram` · `comparisonTable` · `creamShowcase` · `sideBySide` · `claudeDemo` · `proofSpotlight` · `broll` · `roadmap`

Motion timings are fixed to the reference and are not props: title words rise over 0.21 s each, 0.17 s apart; typed lines run at 24 characters a second; the lower-third exits over 0.17 s and is gone 0.1 s before the cut; the face circle fades and scales in over 0.33 s, starting 0.15 s after the cut. (The reference was measured at 24 fps; the engine keeps those timings in seconds and renders at 30 fps.)

### 6.1 `camera`

Full-frame talking head from `arollVideo`.

```jsonc
{ "from": 0, "to": 5, "kind": "camera", "props": {
  "zoom": { "from": 1.0, "to": 1.05 },
  "lowerThird": { "coralText": "What if", "typedLine": "you could direct a whole film without touching a camera" },
  "iconPops": [ { "src": "assets/icons/app.png", "x": 715, "y": 150, "rotate": -8, "at": 2.2 } ],
  "handwritten": [ { "text": "the director", "x": 1330, "y": 420, "at": 3.2, "arrowTo": { "x": 1090, "y": 330 } } ]
} }
```

| Prop | Default | Notes |
|---|---|---|
| `scale` | 1 | Fixed punch-in. House sizes: 1.0, 1.08, 1.12, 1.15. Changes only at cuts. The camera file is 9.3 Mb/s, so stay at or under 1.15. Up to 2 is allowed for a fake B-cam with `originX/Y`. |
| `zoom` | none | `{from, to}`: slow push across the whole segment, lightly eased. Use `{1.0, 1.05}`. Not with `scale`. The reference uses a push on the hook line and one or two key lines only. |
| `originX`, `originY` | 0.5, 0.5 | Zoom anchor as a share of the frame. |
| `vignette` | 0 | 0 to 0.4. Scales with the punch-in. The reference adds none; 0.15 to 0.2 if you want one. |
| `lowerThird` | none | Below. |
| `iconPops[]` | `[]` | `{src, x, y, at, rotate=0, size=156, radius=0.22, label?, labelTone="cream"}`. Below. |
| `handwritten[]` | `[]` | `{text, x, y, at, arrowTo?, size=38, rotate=-4}`. `x` is the left edge, `y` the baseline. White script that writes on; `arrowTo` draws a curved arrow to that point. |

#### `iconPops`

Floating app icons around the speaker's head. Each is a rounded tile with a deep soft shadow (`0 18px 36px rgba(15,14,14,0.28)`) and a hairline edge, so a white icon such as Shorts still reads on a bright wall. Pops in with a small overshoot. The same field works on `broll`.

```jsonc
"iconPops": [
  { "src": "assets/icons/app_one_1024.png",          "x": 455,  "y": 250, "rotate": -9, "at": 39.75, "size": 165, "label": "Studio" },
  { "src": "assets/icons/app_two_1024.png",          "x": 1265, "y": 205, "rotate": 6,  "at": 40.5,  "size": 165, "label": "Editor" },
  { "src": "assets/icons/app_three_1024.png",        "x": 1545, "y": 455, "rotate": -5, "at": 41.05, "size": 165, "label": "Publish", "labelTone": "coral" }
]
```

| Field | Default | Notes |
|---|---|---|
| `src` | required | Icon image (png, jpg, svg). Use 1024 px sources; 512 px upscales go soft past about 170 px. |
| `x`, `y` | required | Centre of the tile, frame pixels. |
| `at` | required | When it pops. |
| `size` | **156** (160 on `broll`) | Tile size in px. House range **140 to 220**. 100 px vanishes on a phone. Up to 400 is accepted. |
| `rotate` | 0 | Degrees. Tilt -10 to +10, alternating sides. |
| `radius` | 0.22 | Corner radius as a share of size (0.5 = circle). |
| `label` | none | Drawn as a pill under the tile, **only when set**. Keep it to one or two words. |
| `labelTone` | `"cream"` | `"cream"` (cream pill, ink text) or `"coral"` (coral pill, dark text). Use coral for the one icon the line is about. |

Placing them at 165 px, with the camera at `scale` 1.0 to 1.08: the head takes roughly x 650 to 1010, y 40 to 560. Clear spots are left of it around (455, 250) and right of it around (1265, 205) and (1545, 455). Keep a tile's centre at least half its size plus 20 px from the frame edge and from his hair, and leave 60 px under a tile for its pill. The checker warns when two tiles overlap or one leaves the frame; it cannot see his head, so render a still.

#### `lowerThird`

Text sits straight on the footage: no box, no bar. It stays fixed while the camera pushes behind it.

| Field | Default | Notes |
|---|---|---|
| `variant` | `"default"` | See the table below. |
| `coralText` | required | 1 to 3 words. Fraunces Italic 600, `#DA7656`, tracking -0.02em. An array of two strings gives two coral lines. |
| `typedLine` | none | `default` only. White Outfit Medium 40 px, types on, wraps at 620 px, two lines at most (keep it under about 60 characters). |
| `topWhiteLine` | none | Small white line above the coral. |
| `bottomWhiteLine` | none | Small white line below the coral. |
| `at` | `from` + 0.083 | When the first word starts to rise. |
| `outAt` | `to` - 0.1 | When the exit has finished. |
| `x` | 222 (55) | Left edge. |
| `baselineY` | 728 | Baseline of the last coral line. 760 for `threeLine`/`stat`, 770 for `whiteAbove`, 1035 for `bottomLeftSmall`. |
| `size` | 128 | Coral font size. 168 for `stat`, 75 for `bottomLeftSmall`. |
| `color` | `#DA7656` | Title colour. |

The line under the coral sits 58 px below its baseline, as measured. When the last coral line has a deep descender (g, j, p, q, y) it gets 8 px more, so the tail never touches the white text.

| `variant` | Needs | Looks like |
|---|---|---|
| `default` | `coralText`, optional `typedLine` | **Real test** / On my own content |
| `whiteAbove` | `topWhiteLine`, `coralText` | And that's where creators / **get stuck** |
| `threeLine` | `topWhiteLine`, `coralText`, `bottomWhiteLine` | I want to / **break down** / how the prompt works |
| `stat` | `topWhiteLine`, `coralText`, `bottomWhiteLine` | only / **10%** / are subscribed (coral at 168 px) |
| `bottomLeftSmall` | `coralText` only | **In this video...** small, bottom left, for over a screen recording |

Give a wrong combination and the runner says which fields that variant takes. House rhythm: one coral title every 25 to 40 s.

### 6.2 `stepCard`

The tactile paper chapter card. Paper ground `#ECE1D3` with grain, a black serif-italic label, a cream badge tile and peach tag `#F0AE8F` carrying the title on a paper strip, a paper search bar `#F2E3D0` where text types with a peach highlight `#EBB392` and an I-beam caret, and a paper keyboard whose keys press as each character lands. All drawn; no footage needed.

```jsonc
{ "from": 62.6, "to": 66.1, "kind": "stepCard", "props": { "label": "Step #1", "title": "Claude Code", "typedText": "install the editing skill" } }
```

| Prop | Default | Notes |
|---|---|---|
| `label` | required | "Step #1", "Step #2", "Step #3", "Why This Matters", "Making Money". Long labels shrink so label and badge share the row. |
| `title` | required | Bold sans on the paper strip: "Claude Code", "Storyboard", "Build the Video". The tag widens to fit. |
| `typedText` | required | What types into the bar. Under about 40 characters. |
| `badge` | `"starburst"` | Or `{ "src": "path/to/logo.png" }`. |
| `typeAt` | `from` + 0.45 | Typing starts. |
| `cps` | 15 | Typing speed. `typedText.length / cps` should end at least 0.5 s before `to`. |
| `keyboard` | true | `false` hides the keyboard. |
| `labelSize` | automatic | Force a label size (the reference "Step #1" is 164). |

Use 2.9 to 3.5 s. Pair it with a music duck to -99 over the card and `@typing` at `typeAt` (`durationSec` = `typedText.length / cps`). The speaker says the step title over the card, so keep `arollMode: "play"`.

### 6.3 `editorialTitleCard`

Coral title over full-screen dark B-roll for a bigger idea: "The catch", "Meta-prompting".

```jsonc
{ "from": 81, "to": 85, "kind": "editorialTitleCard", "props": { "src": "broll/ink_macro.mp4", "title": "The catch", "subtitle": "Every clip stops at fifteen seconds" } }
```

| Prop | Default | Notes |
|---|---|---|
| `src` | none | Image or video, fills the frame. Omit for a flat `background`. Video loops. |
| `videoStartSec` | 0 | |
| `background` | `#0B0B0C` | Used when there is no `src`. |
| `darken` | 0.28 | Black overlay over the B-roll, a little stronger at the top where the title sits. Raise to 0.45 on bright footage. |
| `drift` | 0.05 | Slow scale-up across the segment (+5%). 0 to hold still. |
| `title` | required | Coral, words rise. `\n` forces a second line. Long titles shrink to fit 1640 px. |
| `subtitle` | none | White typed line, left-aligned to the title's left edge. |
| `eyebrow` | none | Mono caps line above the title, for derived chapter cards ("PART 2"). |
| `titleColor` | `#DA7656` | The reference switches to teal or navy on a cream background. |
| `subtitleColor` | `#FFFFFD` | |
| `titleAt` | `from` + 0.083 | |
| `titleBaselineY` | 322 | |
| `size` | 135 | |
| `scrim` | 0.38 over a video, 0 over a still or flat ground | Soft dark pool behind the title block only (0 to 0.9), on top of `darken`. Moving footage changes under the title, so video gets one by default. Set it on a bright still too. |
| `faceCircle` | none | Section 7. The speaker in a circle, bottom right, over the B-roll. Needs `arollMode: "play"`. |

Use 1.2 to 7.5 s. Pick real dark macro footage: the engine darkens, it does not grade.

`src` takes an **MP4 as well as a PNG**: video plays silent, loops, and drifts 1.00 to 1.05 like a still. With `darken` 0.28 and the default `scrim`, the coral title and the white typed line hold their contrast over a bright, moving shot. For B-roll with the title at the lower left instead of the centre, use `broll` with a `lowerThird` (6.10).

### 6.4 `dotMatrixDiagram`

White ground, drifting pale-coral dot-matrix globe, serif headline. Three layouts.

Common props: `headline` (required; end it with a full stop, the runner warns otherwise), `eyebrow` (mono coral caps), `headlineAt` (default: on from the first frame), `layout`.

**`layout: "flow"`**: boxes in columns, dashed coral connectors.

```jsonc
"props": {
  "headline": "Your idea. A finished film.", "layout": "flow",
  "nodes": [
    { "id": "brief",  "title": "Your idea", "caption": "One sentence", "col": 0, "at": 12.9 },
    { "id": "claude", "title": "Claude\nDirector", "caption": "writes + directs", "hero": true, "col": 1, "at": 13.8 },
    { "id": "board",  "title": "Storyboard", "caption": "14 frames", "col": 2, "at": 15.0, "meter": "segments" },
    { "id": "film",   "title": "The film", "caption": "45 seconds", "col": 2, "at": 16.0, "meter": "line" }
  ],
  "edges": [ { "from": "brief", "to": "claude" }, { "from": "claude", "to": "board" }, { "from": "claude", "to": "film" } ],
  "brace": { "at": 17.0 }
}
```

| Node field | Default | Notes |
|---|---|---|
| `id` | required | Unique. |
| `title` | required | Upright serif. `\n` breaks the line. |
| `caption` | none | Sans under the title; monospace on the hero. |
| `hero` | false | The one solid coral `#D26E50` box. Use exactly one. |
| `col` | required | Column, 0 to 4, left to right. |
| `row` | order written | Position inside the column. |
| `at` | required | Arrives here. |
| `meter` | `"none"` | `"segments"` or `"line"`: the small decorative bar. |

Every node also takes `media`, `icons`, `iconSize` and `accentBadge`: see **Proof inside a box** below.

`edges[]`: `{from, to, at?}` between node ids; draws left to right. Default `at` is 0.3 s before the target arrives. `brace`: `{at}` draws the curly brace that gathers the last column. Layout is automatic: columns centre on the frame and everything shrinks together if the row is too wide. Up to about 5 columns, 3 nodes in a column (2 when both carry a picture).

**`layout: "cards"`**: 2 to 4 cards in a row.

`cards[]`: `{title, at, caption?, body?, hero=false, src?, media?, icons?, iconSize?, accentBadge?}`. `caption` is a mono caps line above the title, `body` a sans paragraph. `src` is the shorthand for `media.src` (a plain picture at the top); use `media` in new work, and never both on one card.

#### Proof inside a box

House rule: **when a box makes a claim, show the proof in the box.** A picture, the real apps, the real number. Three optional fields, on flow nodes and on cards alike (see `examples/preview_visual_cards.png` and `examples/preview_flow_diagram.png`):

```jsonc
"props": {
  "eyebrow": "THE PROOF", "headline": "Two ways it pays.", "layout": "cards",
  "cards": [
    { "caption": "Way 1", "title": "Views + ads", "body": "A real screenshot of the analytics page, cropped to the number.", "at": 48.0,
      "media": { "src": "proof/analytics_screenshot.png",
                 "crop": { "x": 2566, "y": 372, "w": 708, "h": 940 }, "fit": "contain" },
      "accentBadge": "1.2M views" },
    { "caption": "Way 2", "title": "The community", "body": "Free episodes stop before the reveal. The finale lives in your community.", "hero": true, "at": 49.0,
      "media": { "src": "films/short_film_9x16.mp4", "videoStartSec": 20,
                 "crop": { "x": 0, "y": 330, "w": 1080, "h": 600 }, "caption": "My Short Film" },
      "icons": [ "assets/icons/app_one_1024.png", "assets/icons/app_two_1024.png", "->", "assets/icons/community_1024.png" ],
      "accentBadge": "Members only" }
  ]
}
```

| Field | Default | Notes |
|---|---|---|
| `media` | none | `{src, fit?, height?, caption?, crop?, position?, videoStartSec?}`. A picture or a **muted looping video** inside the top of the box: 14 px corners, `#E3E3E1` hairline, arrives zoomed in 9% and settles over 0.9 s, then drifts a further 2.5%. |
| `media.src` | required | Image or video path. Video never plays its sound here. |
| `media.fit` | `"cover"` | `"cover"` fills the picture box. `"contain"` shows the whole picture on a pale plate. |
| `media.crop` | none | `{x, y, w, h}` in the picture's **own pixels** (as in `proofSpotlight`). With `"cover"` the box zooms in until that region just fits and the picture around it fills the rest: right for a screenshot, whose whole page is unreadable at card size. With `"contain"` you get exactly that region and nothing else, centred on the plate: right for a poster or one stat line. Works on video too (a vertical film in a landscape box: crop to the faces). |
| `media.position` | `"center"` | `"top"`, `"bottom"`, `"left"`, `"right"`: which part survives a `"cover"` crop when there is no `crop`. |
| `media.height` | automatic | Picture height in px (80 to 560). Automatic is about 56% of the box width. It shrinks on its own if the box would not fit under the headline. |
| `media.caption` | none | Small dark source chip on the picture's bottom-left corner: `"example.com"`, a film title. |
| `media.videoStartSec` | 0 | Where the clip starts. It loops from there. |
| `icons` | `[]` | Up to 7 entries. Each is an icon **path**, or a joiner drawn in its place: `"->"` (coral arrow) or `"+"`. Icons pop one after another, 0.07 s apart. A row reads as a sentence: three platforms, arrow, the community. |
| `iconSize` | 64 | 40 to 96 px. House range 56 to 72. The row shrinks by itself when it is wider than the box (a 4-card row has about 330 px). |
| `accentBadge` | none | A stat or tag pill, up to 40 characters: `"1.2M views"`, `"Free skill"`, `"14 frames"`. Solid coral on a white box, cream on the coral hero box. Real numbers only, and the picture above it should be where the number comes from. |

How a box lays itself out, top to bottom: picture, icon row, caption / title / body, pill. On **cards** the pill is pinned to the bottom so the pills of a row line up. You never set a box height:

- A box grows by exactly what it carries. A box with none of these fields is laid out as a plain text box.
- A diagram that carries proof stays between y 286 (under the headline) and y 1040. It gets there in this order, stopping as soon as it fits:
  1. the gaps between the boxes of a column tighten (74 px down to 34);
  2. the pictures get shorter, but never under 110 px;
  3. **flow only:** a column that still does not fit, which in practice means **three picture boxes in one column**, switches to compact boxes: the picture sits on the left as a thumbnail, the text on the right (`v3_flow_3col_compact.png`, the real ch03 "14 references. One cast." diagram with a picture in every box). `media.caption` is not drawn on a thumbnail;
  4. last resort: the whole diagram is scaled down about the centre of the band. Nothing is clipped, but the text gets smaller. The checker warns when a flow column has more than 3 boxes, which is the case that ends here; so does a card with far too much body text.
- In a row of cards where only some have an icon row under their picture, the others give that strip to their picture, so every card's text starts on the same line.
- A card with `icons` and no `media`, sitting next to cards that have pictures, shows its icons large on a pale plate the height of the pictures.
- A row where no card has a picture puts the icon row at the top of each card.

Which to reach for:

| The box says | Put in it |
|---|---|
| A number ("700 million views") | `media` = the screenshot it comes from with a `crop`, `media.caption` = the site, `accentBadge` = the number |
| A film, a frame, a storyboard | `media` = the clip or the still |
| A tool or a platform | `icons` = its app icon |
| A handoff between tools ("Claude writes, the video model shoots") | `icons` with `"->"` or `"+"` between them |
| A free thing, a limit, a label | `accentBadge` |

With pictures, 2 or 3 cards read best; 4 works with short titles. In a flow, give pictures to the boxes that are *things* (the references, the storyboard, the film) and icons to the box that is a *tool* (the hero). One or two picture boxes in a column show the picture large, on top; three show thumbnails; keep it to three.

A screenshot of a whole page is unreadable inside a box. Either `crop` to the one thing worth seeing (the poster, the headline, the stat line), or keep the screenshot for a `proofSpotlight` and put only the number in an `accentBadge` here.

**`layout: "crossedLogos"`**: 1 to 3 logos, each struck by a hand-drawn red X.

`logos[]`: `{src? | text?, label?, at, crossAt?}`. Give an image `src` or a `text` wordmark. The logo arrives at `at`; the X is drawn in two strokes from `crossAt`. Pair each X with `@thud` at `crossAt` and `crossAt` + 0.16.

Use 8 to 19 s. Every box arrives as it is said; nothing is on screen before it is spoken.

### 6.5 `comparisonTable`
White ground, globe behind the top of the panel, mono eyebrow, serif headline, one rounded `#FEFEFB` panel.

```jsonc
"props": {
  "eyebrow": "Two ways to generate", "headline": "The real trade-off.",
  "columns": [ { "label": "With a plan", "winner": true }, { "label": "Prompt and pray" } ],
  "rows": [
    { "label": "Clip length", "cells": [ { "text": "45 seconds", "at": 27.2 }, { "text": "15 seconds", "at": 28.0 } ] },
    { "label": "Cost per film", "cells": [
      { "text": "236 credits",  "at": 30.2, "bar": { "value": 0.42, "tone": "coral" } },
      { "text": "500+ credits", "at": 31.0, "bar": { "value": 1,    "tone": "dark" } } ] },
    { "label": "Lip sync", "cells": [ null, null ] }
  ]
}
```

| Prop | Notes |
|---|---|
| `columns[]` | 2 or 3. `{label, winner=false}`. The winner gets the solid coral header chip. |
| `rows[]` | 1 to 6. `{label, at?, cells[]}`. Row labels are on from the start unless `at` is set. |
| `cells[]` | One per column: `{text?, at, bar?}` or `null` for a cell that stays empty. |
| `bar` | `{value 0..1, tone "coral" | "dark"}`. Track `#CECEC1`; coral fill `#D26E50`; dark fill `#6C6D65`. The bar grows over 0.65 s. |

A cell arrives at its `at` in deep coral `#B14B38`, holds 0.9 s, then settles to ink. Put real numbers only: every figure on screen needs a source.

### 6.6 `creamShowcase`

The house frame for finished work: a rounded-40 card on the cream `#F7F7F0` canvas with drifting grey ASCII.

```jsonc
{ "from": 0, "to": 14, "kind": "creamShowcase", "arollMode": "pause", "props": {
  "mediaType": "verticalPhone", "src": "films/short_film_9x16.mp4",
  "playVideoAudio": true, "credit": "\"My Short Film\"" } }
```

| `mediaType` | Card | Use for |
|---|---|---|
| `"video"` | Chosen from the clip's shape: 16:9 gets 1440x810, 4:3 gets the house 1200x900, wider than 2:1 gets 1560 wide and its own height, portrait gets 900 tall. | Landscape clips. |
| `"image"` | Same rule. | Stills, sheets, storyboards. |
| `"verticalPhone"` | 540x960 dark card, centred. | One 9:16 film or Short. |
| `"multiVertical"` | 2 or 3 vertical cards side by side, optional label under each. | Three Shorts at once. Uses `items`, not `src`. |

| Prop | Default | Notes |
|---|---|---|
| `src` | none | Required except for `multiVertical`. |
| `items[]` | `[]` | `multiVertical` only: `{src, label?, videoStartSec=0, audio=false, at?}`. `at` makes that card arrive later. |
| `videoStartSec` | 0 | Start this far into the clip. |
| `playVideoAudio` | false | `true`: the clip's own sound at full level, and the music bed is muted for the segment. Needs `arollMode` `"pause"` or `"mute"`. With `multiVertical`, mark exactly one item `"audio": true`. |
| `videoVolumeDb` | 0 | Gain on the clip's sound. |
| `loop` | false | Loop a clip shorter than the segment. Otherwise it holds its last frame in silence (the sound fades over the last three frames before the hold), and the runner warns by how long. |
| `fit` | `"cover"` | `"cover"` fills the card and may crop the edges. `"contain"` shows the whole picture: the card then takes the picture's own shape (up to 1560 wide, 900 tall). Use `"contain"` for storyboards and sheets. |
| `cardAspect` | `"auto"` | Force `"4:3"` (1200x900) or `"16:9"` (1440x810). |
| `credit` | none | Small grey credit under the card's left edge: creator and title in quotes. |
| `canvas` | `"ascii"` | `"specks"` (off-white, grey digit specks) or `"pink"` (warm, coral specks). |
| `faceCircle` | none | Section 7. Default spot overlaps the card's bottom-right corner, 340 px. |

Clips are 24 fps and play at their own speed in the 30 fps timeline. A showcased clip counts as one unit and can hold 10 to 23 s.

### 6.7 `sideBySide`
Off-white `#FAFAF8` canvas, two `#F3F0EF` plates, a label above each, a coral value below, a coral outline on the plate being discussed.

```jsonc
"props": {
  "left":  { "label": "480p rehearsal", "src": "…/draft_480p.mp4", "videoStartSec": 10, "value": "28 credits" },
  "right": { "label": "1080p final",    "src": "…/final_1080p.mp4",        "videoStartSec": 10, "value": "236 credits" },
  "highlights": [ { "side": "left", "at": 48.3 }, { "side": "right", "at": 50.8 } ]
}
```

| Prop | Default | Notes |
|---|---|---|
| `left`, `right` | required | `{label, src, value?, videoStartSec=0, fit="contain"}`. `src` is a video or an image, in any mix. |
| `highlight` + `highlightAt` | none | One plate outlined from `highlightAt` (default: segment start). |
| `highlights[]` | `[]` | Or move the outline over time: `{side: "left" | "right" | "none", at}`. Do not use both forms. |
| `valueAt` | `from` + 1.2 | Values fade in. |
| `audio` | `"none"` | `"left"` or `"right"` plays that plate's sound, mutes the bed, and needs `arollMode`. |
| `orientation` | `"auto"` | `"auto"` turns the plates portrait when both sources are portrait. Force with `"landscape"` or `"portrait"`. |
| `loop` | true | |
| `faceCircle` | none | Section 7. |

Landscape plates are 845x480 at x 78 and 998, y 292. Portrait plates are 560x760 at x 220 and 1140, y 158, which leaves the centre column free: `"faceCircle": { "x": 960, "y": 880, "size": 260 }` sits between them. Works for video against video (480p against 1080p), image against video (a storyboard frame against the finished shot) and image against image (before and after a mask fix; one cast sheet against another).

### 6.8 `claudeDemo`

Full-bleed light-mode Claude: `#FCFCFC` ground, `#252625` text, no tabs, no window. Three modes, chosen by `props.mode`. Each draws a 1920x1080 page; a camera moves over it (`panKeyframes`, section 7), a large black cursor clicks, and text is highlighted with a real `#B4D7FE` selection.

#### `mode: "chat"`

Sidebar (Claude, New chat, Recents, user), a greeting, and a composer holding file cards and the prompt. The prompt types; a phrase is selected; the cursor clicks send; the prompt becomes a message bubble; Claude "thinks", then the response blocks arrive and the conversation scrolls by itself.

```jsonc
"props": {
  "mode": "chat",
  "attachments": [
    { "name": "Director_Skill.md" },
    { "name": "Cast_Photo.jpg", "thumb": "assets/cast_photo.png" },
    { "name": "Storyboard_14_Frames.png", "thumb": "assets/storyboard.png", "at": 65.9 },
    { "name": "Noah_Voice.wav", "at": 66.2 }
  ],
  "prompt": { "text": "Use the skill. Turn this storyboard into one 45-second video prompt: fourteen shots, thirteen hard cuts, every line of dialogue in braces.", "at": 66.4, "cps": 48 },
  "selections": [ { "text": "fourteen shots, thirteen hard cuts", "at": 69.3 } ],
  "sendAt": 70.4,
  "response": [
    { "type": "text",  "text": "Here is the shot plan…", "at": 71.4 },
    { "type": "beats", "title": "Shot plan · 14 shots", "items": ["Wide, dolly back: two characters walk in", "…"], "at": 72.6 },
    { "type": "grid",  "items": ["…/frame01.png", "…"], "columns": 7, "caption": "Storyboard · 14 frames", "at": 74.4 }
  ],
  "panKeyframes": [
    { "at": 65.5, "scale": 1.0,  "x": 960,  "y": 540 },
    { "at": 65.8, "scale": 1.42, "x": 1120, "y": 610 },
    { "at": 70.6, "scale": 1.22, "x": 1120, "y": 500 }
  ],
  "faceCircle": true
}
```

| Prop | Default | Notes |
|---|---|---|
| `sidebar` | 4 generic recents, "Your Name", "Max plan" | `{recents[], user, plan}`. |
| `model`, `effort` | "Opus 5.5", "Medium" | The line beside the send button. |
| `attachments[]` | `[]` | Up to 6. `{name, at?, thumb?}`. `name` is a label; the badge shows its extension. `thumb` is a real image path shown on the card. `at` pops the card in; without it the card is there from the start. |
| `prompt` | none | `{text, at, cps=28}`. Types from `at`. It must finish before `sendAt`, or the runner tells you the `cps` you need. |
| `selections[]` | `[]` | `{text, at, sweepSec=0.5, until?}`. `text` must be an exact phrase of the prompt, of a `text` block or of a `beats` item. The selection sweeps across it from `at`. `until` clears it. It follows the prompt into the bubble. |
| `sendAt` | none | The cursor arrives and clicks send. Needed if there is a `response`. |
| `response[]` | `[]` | Blocks, each with its own `at` (after `sendAt`). Below. |
| `cursor[]` | `[]` | Extra cursor stops in page pixels: `{at, x, y, click=false}`. The cursor **arrives** at `at`. The glide to the send button is added for you. |
| `panKeyframes[]` | `[]` | No keyframes = the whole page at 1x. |
| `faceCircle` | none | |

Response blocks:

| `type` | Fields | Looks like |
|---|---|---|
| `text` | `text`, `at`, `cps=90` | Streams in. `\n` allowed. |
| `beats` | `items[]` (1 to 16), `at`, `title?`, `stagger=0.22` | A card with numbered lines arriving one by one: beat sheets, shot lists. |
| `image` | `src`, `at`, `caption?`, `width=640` | A character sheet or location plate. |
| `grid` | `items[]` (2 to 28 image paths), `at`, `columns=7`, `caption?`, `stagger=0.06` | A storyboard: thumbnails popping in. |
| `video` | `src`, `at`, `caption?`, `videoStartSec=0`, `width=420` | A generated clip playing in the reply (silent). |
| `file` | `name`, `at`, `detail?` | A file card Claude hands back. |

Page landmarks for pans and cursor stops (page pixels):

| Thing | Where |
|---|---|
| Sidebar | x 0 to 320 |
| Chat column | x 700 to 1540, centre x 1120 |
| Composer before send | bottom edge y 800, grows upward; with file cards and a two-line prompt its centre is near (1120, 600) |
| Send button | (1504, 766) |
| Conversation after send | y 40 to 906; composer docks at y 940 to 1036 |

Good pans: `scale` 1.4 at `(1120, 610)` while the prompt types; `scale` 1.2 at `(1120, 500)` for the reply. Text reads at about 23 to 30 px in frame at 1.25x to 1.5x, the reference range.

#### `mode: "connectors"`

Settings, Connectors, Add custom connector. The cursor clicks the button, the dialog opens, the name types, the URL is pasted (a brief blue flash), Add is clicked, the dialog closes, the new row appears, Connect is clicked, a spinner, then "Connected".

```jsonc
"props": { "mode": "connectors", "openAt": 78.7, "pasteAt": 80.7, "addAt": 82.0, "connectAt": 83.7, "connectedAt": 84.9 }
```

| Prop | Default | Notes |
|---|---|---|
| `connectorName` | "My Connector" | |
| `url` | `https://mcp.example.com/mcp` | |
| `existing[]` | Google Drive, Gmail, GitHub | `{name, detail="Connected"}`, up to 5. |
| `openAt` | required | Click on "Add custom connector". |
| `nameAt` | `openAt` + 0.5 | Name starts typing (16 characters a second). |
| `pasteAt` | required | URL appears at once. |
| `addAt` | required | Click on "Add". |
| `connectAt` | none | Click on "Connect" on the new row. |
| `connectedAt` | `connectAt` + 1.2 | Row turns to "Connected". |
| `panKeyframes[]` | automatic | Leave empty: the camera goes page, button, dialog, new row by itself. |
| `faceCircle` | none | |

The times must be in that order. Leave 1 s before `openAt` for the cursor to travel. Put `@click` at `openAt`, `addAt`, `connectAt` and `@ding` at the connected time.

#### `mode: "promptBreakdown"`

A clean document view of the real prompt file. The view glides to each part as it is named, a blue selection sweeps over the exact text, and a coral tag with a serif title appears on the right, joined to the text by a dashed line.

```jsonc
"props": {
  "mode": "promptBreakdown",
  "textSrc": "prompts/final_prompt.txt",
  "parts": [
    { "label": "Part 1", "title": "Timestamps & camera", "at": 87.2,
      "match": "1 (0-3s). Wide at chest height; camera on a dolly moving backward ahead of them." },
    { "label": "Part 2", "title": "Character sheets & screen sides", "at": 90.0,
      "match": "Each of these is a character sheet: one person shown three times on grey (front, back, face close-up)." }
  ],
  "faceCircle": true
}
```

| Prop | Default | Notes |
|---|---|---|
| `textSrc` | required | Path to the `.txt`. Read at render time; shown exactly. |
| `fileName` | `prompt.txt` | Shown in the header. |
| `parts[]` | required | 1 to 8, in time order. |
| `parts[].label` | required | The coral tag: "Part 1". |
| `parts[].title` | required | Serif title beside it. About 30 characters. |
| `parts[].at` | required | The glide starts (0.75 s); the sweep and tag start 0.4 s after. |
| `parts[].match` | required | Text **copied exactly** from the file: same spaces, same punctuation, inside one paragraph. The first occurrence is used. The runner errors if it is not found. |
| `parts[].sweepSec` | 0.7 | How long the selection takes. |
| `zoom` | 1.18 | Push-in from the first part onward. |
| `panKeyframes[]` | automatic | |
| `faceCircle` | none | Sits bottom right; older, dimmed tags can scroll behind it. |

The matched line lands about a third of the way down the frame. Parts can be anywhere in the file, in any order; the view glides up or down. Leave at least 2 s between parts. Body is monospace 22 px; lines of all capitals ("SHOTS", "STYLE") are set as headings.

### 6.9 `proofSpotlight`

A real screenshot as proof.

```jsonc
{ "from": 57.5, "to": 61.5, "kind": "proofSpotlight", "props": {
  "src": "proof/variety_microdrama.png",
  "highlights": [ { "x": 120, "y": 180, "w": 900, "h": 150, "at": 58.6 } ],
  "caption": "variety.com · Mar 2026", "faceCircle": true } }
```

| Prop | Default | Notes |
|---|---|---|
| `src` | required | Image, or a screen-capture video. |
| `theme` | `"cream"` | `"cream"`: the screenshot in a rounded-24 card on the cream ASCII canvas. `"dark"`: full bleed on `#0B0B0C`, for dark pages (dark-mode apps and sites), with the spotlight blur of `k_0125_50.png`. |
| `zoom` | `{from: 1, to: 1.04}` | Slow push across the segment. |
| `highlights[]` | `[]` | `{x, y, w, h, at, color="coral" | "blue", style="box" | "fill"}` in **source-image pixels**. `box` is an outline that lands with a small settle; `fill` is a marker sweep that lets text show through (`blue` + `fill` reads as a text selection on a light page). |
| `focus` | none | Dark theme only: `{x, y, w, h, at?}` in source-image pixels. That block stays sharp while the rest dims and blurs. |
| `caption` | none | Source line: under the card (cream) or bottom left (dark). |
| `panKeyframes[]` | `[]` | Dark theme only. The page is the screenshot fitted to 1920 wide; a tall page can be panned. |
| `videoStartSec` | 0 | |
| `faceCircle` | none | |

To find rectangle coordinates, open the screenshot in Preview and read the selection's position and size, or render a still and adjust. A rectangle outside the image is an error that prints the image size.

### 6.10 `broll`

Full-bleed 1920x1080 B-roll, video or still, with the camera's overlays on top. Made for generated or filmed B-roll of the speaker and for frames from the finished result. The clip is **silent**; the voice carries on over it.

```jsonc
{ "id": "broll-hooked", "from": 16, "to": 20.5, "kind": "broll", "props": {
  "src": "broll/phone_hooked.mp4",
  "lowerThird": { "coralText": "Hooked", "typedLine": "one more episode, then one more" },
  "faceCircle": true
} }
```

Generated B-roll clips are often about 5 s long: keep a `broll` segment at or under the clip's length, or the loop point shows. A keyframe PNG also works as `src` (the slow push keeps a still alive).

| Prop | Default | Notes |
|---|---|---|
| `src` | required | Video or image. Fills the frame. |
| `startSec` | 0 | Where in the video to start. |
| `loop` | true | Loop a clip shorter than the segment (a hard jump back to `startSec`, so prefer a segment no longer than the clip). `false` holds its last frame instead, and the runner warns by how long. |
| `fit` | `"cover"` | `"contain"` letterboxes on black. |
| `zoom` | `{ "from": 1.0, "to": 1.05 }` | Slow push across the whole segment, the same curve as the camera. `{1, 1}` holds still. A still needs the push; a clip with its own camera move can take `{1, 1.02}`. |
| `originX`, `originY` | 0.5, 0.5 | Zoom anchor as a share of the frame. Aim it at the subject. |
| `vignette` | true | Subtle edge darkening (34% at the corners). `false` for bright, flat shots. |
| `darken` | 0 | Flat black overlay, 0 to 0.9, for footage that is too bright everywhere. |
| `scrim` | 0.5 | Dark gradient from the bottom and the left, drawn **only when there is a `lowerThird` or a `caption`**, so the text keeps its contrast on any footage. 0 turns it off. |
| `lowerThird` | none | The same object as on `camera` (6.1): all five variants, same timing, same position. |
| `iconPops[]` | `[]` | As on `camera`, default size **160**. |
| `handwritten[]` | `[]` | As on `camera`. |
| `faceCircle` | none | Section 7. Bottom right, 314 px. Needs `arollMode: "play"`. |
| `caption` | none | Small white mono caps label at the bottom left: the source or the tool (`"AI B-roll"`). Not together with a `bottomLeftSmall` lower-third (same corner). |

Use 2 to 7 s. Keep `arollMode: "play"`: the B-roll covers the speaker while they keep talking. A clip that must play **its own sound** is not B-roll: use `creamShowcase` with `playVideoAudio`. The lower-third sits at the lower left and the face circle at the lower right, so they never meet; keep icon pops in the upper half.

### 6.11 `roadmap`

The progress card for a tutorial built in levels: which level the viewer is in, and which steps of that level are unlocked so far (`examples/preview_roadmap.png`). It uses the same light look as `dotMatrixDiagram`: white ground, the drifting coral dot-matrix globe, tracked coral eyebrow, serif headline. Bring it back at the start of each level and for each new step. Nothing moves between visits; only the states change.

**Steps are revealed one at a time and nothing ahead is ever named.** Only the active level's steps are drawn, and only the ones in `revealedSteps`. A step that is still locked is a dashed outline with a faint `02` / `03` and no words, so the roadmap never spoils what is coming.

**Define your own catalog once per chapter** with the top-level `roadmapLevels` (2 to 4 levels, 1 to 4 steps each, step ids unique across all levels). A segment can override it with its own `props.levels`. Without either, the built-in generic three-level catalog (`DEFAULT_ROADMAP_LEVELS` in `engine/src/schema.ts`) is used.

```jsonc
"roadmapLevels": [
  { "label": "Level 1 · Setup", "steps": [
    { "id": "install", "tag": "STEP 1", "title": "Install the skill", "sub": "One command, two minutes" },
    { "id": "connect", "tag": "STEP 2", "title": "Connect tools",     "sub": "Paste one link" },
    { "id": "brief",   "tag": "STEP 3", "title": "Write the brief",   "sub": "One sentence is enough" } ] },
  { "label": "Level 2 · Hacks", "steps": [
    { "id": "plan",       "tag": "HACK 1", "title": "Plan first",     "sub": "Pictures before video" },
    { "id": "references", "tag": "HACK 2", "title": "Reference pack", "sub": "Same faces every shot" },
    { "id": "metaprompt", "tag": "HACK 3", "title": "Meta-prompting", "sub": "Let Claude write it" } ] },
  { "label": "Level 3 · Ship", "steps": [ … ] }
]
```

Then each visit is one small segment:

```jsonc
{ "id": "map-hack1", "from": 4, "to": 8, "kind": "roadmap", "props": {
  "headline": "Level 2: Plan first.",
  "subhead": "Hack 1 of 3: plan every shot before you spend a credit.",
  "activeLevel": 2,
  "revealedSteps": ["plan"]
} }
```

The next visit adds one id: `"revealedSteps": ["plan", "references"]`. The last id is always the new coral card.

| Prop | Default | Notes |
|---|---|---|
| `eyebrow` | `YOUR PROGRESS · <n> LEVELS` | Outfit caps, 18 px, tracked 0.22em, muted coral `#B67B67`. |
| `headline` | required | Fraunces, 78 px, ink `#1C1A19`, centred, one line. About 40 characters at full size, then it shrinks to fit 1640 px (the checker warns past 60). |
| `subhead` | none | One short line under the headline, Outfit 26 px. |
| `levels` | the chapter's `roadmapLevels` | A catalog for this segment only. Same shape as `roadmapLevels`. |
| `activeLevel` | required | 1 to the number of levels. That level is the coral pill on the rail; the levels before it get the coral check and a coral rail line; the levels after it stay soft outline pills. |
| `revealedSteps` | required | The steps of `activeLevel` unlocked so far, in order, with no gaps: `[]`, `["plan"]`, `["plan", "references"]` or all of them. The **last** one is the coral card that springs in; the earlier ones are settled white cards with a check. `[]` shows the level with every slot locked. |
| `revealAt` | segment start + 0.25 s | Absolute chapter seconds. When the newest step's connector starts to draw; its card springs in 0.2 s later. Put it on the word. |
| `revealSteps` | `[]` | Two or more steps popping in one after another inside this one segment: `[{ "id": "references", "at": 9.5 }, { "id": "metaprompt", "at": 11.5 }]`. They must be the last steps of `revealedSteps`, in order, at least 0.5 s apart. Each coral card turns into a white checked card as the next one lands. Not together with `revealAt`. |
| `futureSlots` | `true` | The dashed, numbered, untitled outlines for locked steps. `false` leaves that space empty. |
| `allComplete` | `false` | Finale: every level on the rail gets the check (the active one stays coral). Use it with every step of the last level revealed. |
| `steps` | `[]` | Reword a card for this one segment: `[{ "id": "references", "sub": "14 reference images" }]`. Give only the fields you change. Keep titles under about 18 characters and sub lines under about 32, or that card's text shrinks (the checker warns). |
| `faceCircle` | on when the A-roll is playing | 314 px at (1682, 864), as in section 7. `false` turns it off. An object moves or resizes it; the checker warns if it would come within 24 px of the cards, or cover the headline or the rail. |
| `arollMode` | none | Same as the segment's own `arollMode` (section 4), which is the canonical place. Accepted here as well; if both are set they must agree. |

The checker rejects an unknown step id, a step from another level, steps out of order, an `activeLevel` past the end of the catalog, duplicate step ids, and any em or en dash in roadmap text (use a colon or a middle dot).

**The looks**

- **Level rail** (under the headline, centred, y 278 to 330): done = white pill, coral disc with a white check, solid coral line into the next level. Now = solid coral `#DA7656` pill, white text. Ahead = white pill, hairline `#E6E0D5` edge, muted `#8C857B` text. With four long labels the rail lines shorten so the rail stays inside 1760 px.
- **Newly revealed step**: solid coral `#DA7656` card, white Fraunces title, white tag pill (`HACK 1`), a `1 / 3` count, coral shadow `0 18px 40px rgba(218,118,86,0.28)`.
- **Completed step**: warm white `#FAF8F3` card at 92% opacity, 24 px corners, 1.5 px `#E6E0D5` edge, soft warm shadow, ink title, coral check badge.
- **Locked step**: dashed outline, faint number, no text.

**Motion**: completed cards are on screen and settled from the first frame. At `revealAt` the dashed coral connector arrow draws from the last completed card (from the left edge of the frame for the first step of a level) over 0.3 s, the faint number in the slot fades, then the new card springs in over 0.45 s (scale 0.88 to 1 with a small overshoot, opacity 0 to 1, 18 px rise). On a card that enters a level (`revealedSteps` has one step, or none), the rail line also runs into that level's pill and the pill turns coral in the first half second. Take stills at least 1 s after the reveal.

**Where things sit**: eyebrow baseline y 92, headline baseline y 204 (188 with a subhead, which sits at 242), rail y 278 to 330, the card row y 372 to 668 across x 120 to 1800 (`ROADMAP_RAIL` / `ROADMAP_STAGE` in `engine/src/schema.ts`). The slot count is the longest level in the catalog: 3 slots are 508 px wide, 4 slots are 361 px. The face circle covers x 1525 to 1839, y 707 to 1021, so there are 39 px of clear ground between the card row and the speaker, and nothing is drawn below y 668.

Use 2.5 to 5 s for one step, and about 2 s per step with `revealSteps`. Keep `arollMode: "play"` so the speaker talks over it. With `"pause"` or `"mute"`, or with no `arollVideo`, the circle turns itself off.

---

## 7. Shared pieces

### Face circle

`faceCircle` is accepted by `creamShowcase`, `sideBySide`, `claudeDemo`, `proofSpotlight`, `broll`, `editorialTitleCard` and `roadmap`. On `roadmap` it is **on by default** (6.11); everywhere else it is off until you set it.

```jsonc
"faceCircle": true
"faceCircle": { "x": 960, "y": 880, "size": 260, "at": 51.2 }
```

A circle cropped from `arollVideo` at the moment being heard. No border, no shadow. Default 314 px at (1682, 864): 82 px from the right edge, 58 px from the bottom. On the `creamShowcase` video and image card it is 340 px and overlaps the card's bottom-right corner. `at` delays its entrance (default: segment start + 0.15 s). What it shows is set once per chapter by `faceCrop`. The segment must be on `arollMode: "play"`.

The reference uses the circle on only 4 screen sections. Most screen recordings have none.

### Pan keyframes

```jsonc
"panKeyframes": [
  { "at": 65.5, "scale": 1.0,  "x": 960,  "y": 540 },
  { "at": 65.8, "scale": 1.42, "x": 1120, "y": 610 },
  { "at": 70.6, "scale": 1.22, "x": 1120, "y": 500, "glideSec": 0.5 }
]
```

`x, y` is the page point that sits at the centre of the frame; `scale` is the zoom (1 to 4). The **first** keyframe is the opening framing: the segment starts already on it. Each later keyframe **starts moving at `at`** and lands `glideSec` later (default 0.45 s, eased), then holds. The view is clamped so it never shows past the page edge. Reference habit: whole app for under a second, push in to the prompt, hold while it types, slide to the next thing.

### Cursor

In `claudeDemo` only. A black macOS arrow at 1.75x that glides ahead of each stop and **arrives at `at`**; `click: true` adds a press and a ring. The chat send click and all connector clicks are built in. Add a sound for each click yourself.

---

## 8. Recipes

**Cold open: the finished result before anyone speaks.** The clip is not in the recording, so pause the A-roll. The bed mutes itself. Cover any mic adjustment or false start at the top of the A-roll by holding on the cold open (a cliffhanger frame) until the first clean line.

```jsonc
{ "id": "cold-open", "from": 0, "to": 33.5, "kind": "creamShowcase", "arollMode": "pause",
  "props": { "mediaType": "verticalPhone", "src": "films/short_film_9x16.mp4", "playVideoAudio": true } },
{ "id": "hook", "from": 33.5, "to": 38.9, "kind": "camera",
  "props": { "zoom": { "from": 1.0, "to": 1.04 }, "lowerThird": { "coralText": "What if", "typedLine": "one prompt made that whole film" } } }
```

**Step card with the music out and typing foley.**

```jsonc
"music": { "src": "music/bed.wav", "volumeDb": -26, "ducks": [ { "from": 62.6, "to": 66.1, "volumeDb": -99 } ] },
"sfx":   [ { "src": "@typing", "at": 63.05, "volumeDb": -14, "durationSec": 1.5 } ],
…
{ "id": "step1", "from": 62.6, "to": 66.1, "kind": "stepCard",
  "props": { "label": "Step #1", "title": "Claude Code", "typedText": "install the editing skill" } }
```

**Full playback, then straight back to the speaker.** Add a riser 1.2 s before the cut.

```jsonc
"sfx": [ { "src": "@riser", "at": 853.3, "volumeDb": -20, "durationSec": 1.2 } ],
…
{ "id": "full-film", "from": 854.5, "to": 899.5, "kind": "creamShowcase", "arollMode": "pause",
  "props": { "mediaType": "verticalPhone", "src": "films/short_film_9x16.mp4", "playVideoAudio": true } }
```

**Three Shorts side by side, each arriving as it is named.**

```jsonc
{ "from": 43.5, "to": 47.5, "kind": "creamShowcase", "props": { "mediaType": "multiVertical", "items": [
  { "src": "films/short_one.mp4",   "label": "Short one",   "videoStartSec": 5 },
  { "src": "films/short_two.mp4",   "label": "Short two",   "videoStartSec": 5, "at": 44.2 },
  { "src": "films/short_three.mp4", "label": "Short three", "videoStartSec": 5, "at": 44.9 } ] } }
```

**A claim with its proof.** Instead of a text card that says "massive views", show the page and the number (section 6.4, "Proof inside a box").

**B-roll over a line, then back to the speaker.** Two segments, no `arollMode` change: the voice runs through both.

```jsonc
{ "from": 20.4, "to": 23.5, "kind": "broll",  "props": { "src": "broll/storyboard_wall.png", "lowerThird": { "coralText": "Draw first" }, "faceCircle": true } },
{ "from": 23.5, "to": 27.0, "kind": "camera", "props": { "scale": 1.08 } }
```

**A roadmap visit per step.** One `roadmap` segment each time a new step starts, with one more id in `revealedSteps`. Never list a step before it is taught.

**A chapter with no talking head**: `"arollVideo": null`, then cards, diagrams and playback only (`examples/showcase_chapter.json` is one).

**Working order for a chapter:** write the segments from the transcript's word times, run `--check`, render a still in the middle of every segment and one a few frames after each `at`, look at them, then render the video.

---

## 9. What the engine does not do

- **Dissolves or wipes.** Cuts are hard cuts, as in the reference.
- **A second camera.** One A-roll. For a close-up feel use `scale` 1.6 to 1.8 with `originX/Y`, knowing the 9.3 Mb/s source goes soft.
- **More than one music bed in a chapter.** One bed per chapter; a new bed starts with the next chapter.
- **Running captions.** The reference has none.
- **The subscribe bar, comment pill and "VS." card** from the reference. They are not among the eleven kinds.
- **Sound from B-roll or from a picture inside a diagram.** Both are always silent. A clip that plays its own sound goes in `creamShowcase` or `sideBySide`.
- **Loudness mastering.** Levels are relative gains. The voice is mastered by Auphonic before the remix, and `scripts/remix_audio.py` levels each chapter to about -14.75 LUFS (see `AUDIO_AND_MIX_SPEC.md`).
- **Grading.** The camera is used as recorded; B-roll is only darkened.
- **Inventing proof.** Tables, values and screenshots show what you give them.

Faithfulness notes:

- Fonts are the bible's closest matches (Fraunces Italic 600, Outfit Medium, Newsreader Medium, DM Sans, JetBrains Mono). Fraunces is a little wider than her title face, so at the measured cap height a label such as "Step #1" runs about a third wider than hers.
- The step card is drawn paper, not her top-down footage of hands.
- A faint shadow (20% black, 16 px blur) sits under lower-third text. The reference has none, but it keeps the title readable on a brighter set and is invisible on dark areas.
- The Claude views are recreations, built for clarity at video size, not pixel copies of the app.

---

## 10. Files

| Path | What it is |
|---|---|
| `engine/render_chapter.mjs` | The CLI. |
| `engine/src/schema.ts` | The schema and every check. Start here when a message is unclear. |
| `engine/src/theme.ts` | Colours and motion timings from the bible. |
| `engine/src/Chapter.tsx` | Timeline, voice, music, sound effects. |
| `engine/src/segments/*.tsx` | One file per kind. |
| `engine/src/components/*.tsx` | Lower-third, rising words, typed line, face circle, media, ASCII canvas, dot globe, cursor, and `Overlays.tsx` (icon pops and handwritten notes, shared by `camera` and `broll`). |
| `engine/public/fonts/` | Font files, bundled for offline renders (`npm run fonts` re-downloads them). |
| `engine/.cache/bundle/` | The shared bundle, built on the first render. Safe to delete. |
| `examples/showcase_chapter.json` | A footage-free chapter that exercises eight segments, including two roadmap visits with a custom catalog. |
| `examples/assets/icons/` | Plain SVG icons used by the showcase. |

Type check: `cd engine && npx tsc --noEmit`.
