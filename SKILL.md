---
name: kaye-video-edit
description: Edit a talking-head YouTube tutorial into a clean editorial motion-graphics video in the Kaye.creatives style, end to end. Warm cream and white canvases, coral dot-matrix diagrams (flow, visual cards, crossed logos), Fraunces coral italic lower-thirds with a typed white line, tactile paper Step cards with a typing keyboard, progressive one-at-a-time tutorial roadmaps that never spoil the next step, comparison tables, cream showcase cards, Claude chat and connector demos, proof spotlights and B-roll, all rendered from one JSON file per chapter by a bundled Remotion 4 engine. Covers the audio too, with Auphonic voice-only mastering, music at -26 to -28 dB under the voice, a deterministic chapter remix, a frame-exact master with 0 ms drift and YouTube chapters, plus optional Borumi working-edit sync that never touches the original project. Use whenever someone asks to edit a YouTube tutorial or talking-head video "like Kaye", "kaye.creatives style", "editorial style", "coral lower-thirds", "dot-matrix diagrams", "step cards", "a progress roadmap", or to remix, master or assemble chapters with zero drift, even if they do not name the style.
---

# Kaye video edit

Turn a raw talking-head recording into a finished, editorial YouTube tutorial: tight, fast, warm, and never on one picture for long. The speaker is on camera about a third of the time; the rest is coral titles, cream cards, dot-matrix diagrams, real proof and screen demos, each landing on the spoken word.

Read these when you need them:

- `references/STYLE_BIBLE.md`: the look, measured (cadence, camera, lower-third, cards, palette, type, music, effects).
- `references/style_spec.json`: the same as exact tokens.
- `references/ENGINE_GUIDE.md`: every field of every segment kind, render commands, recipes.
- `references/AUDIO_AND_MIX_SPEC.md`: levels, the remix, the 0 ms drift master, the audio checklist.
- `examples/showcase_chapter.json`: a complete chapter that needs no footage.

## Setup (once)

```bash
cd <this skill>/engine && npm install        # Remotion 4, React, zod (Node 22.18+)
```

Also needed: `ffmpeg` and `ffprobe` on PATH, Python 3.9+ with `numpy`. Optional: an Auphonic account (`AUPHONIC_API_KEY` or `~/.config/auphonic/api_key`), Borumi with its MCP bridge.

Smoke test, from the skill folder:

```bash
node engine/render_chapter.mjs examples/showcase_chapter.json --check
node engine/render_chapter.mjs examples/showcase_chapter.json --still 29.6 /tmp/roadmap.png
```

Work inside the user's project folder, never inside the skill folder. Suggested layout:

```
project/
  raw/          the original recording(s), never modified
  aroll/        the tight cut, per-chapter A-roll files
  audio/        voice stem, Auphonic output, per-chapter voice stems
  music/ sfx/   cleared beds and soft, papery effects (sfx/<alias>.wav)
  assets/       icons, logos, screenshots, proof, B-roll
  chapters/     one JSON per chapter
  out/          engine renders, remixes, the master
```

## The seven stages

Do them in order. Stop at the two gates (end of stage 1 and end of stage 5) and show the user what you have.

### 1. Ingest and tight cut

- Transcribe with word times (whisper or similar). Keep the transcript next to the A-roll; every `at` in a chapter comes from it.
- Cut silences, breaths, false starts and repeated lines **at whole frames** (30 fps). Cut a stumble only after listening to it: transcripts mislabel words, and a "stray" word can be a real one.
- Split the video into chapters (5 to 8 for a 15-minute tutorial) at clean sentence boundaries. Write the chapter list with start and end frames.
- **Gate:** show the chapter list with timestamps and the list of cuts. Wait for an OK.

### 2. Auphonic voice stem

- Export the voice-only stem of the tight cut (48 kHz). No music, no effects.
- Master it alone, then align, level and verify in one go:

```bash
python3 scripts/auphonic_voice.py master --input audio/voice_tight.wav --out audio/voice_auphonic.wav
python3 scripts/auphonic_voice.py split --voice audio/voice_auphonic.wav --chapters audio/chapters.json --out-dir audio/chapters
```

- Accept only `samples_match: true`, `lag_all_zero: true` and about -14.7 LUFS. Never run Auphonic on a file that already has music or effects in it.

### 3. Studio grade and chapter split

- Grade the A-roll once, before splitting: warm, low-key, blacks lifted to about 10 to 12 of 255, no added vignette, no glow (bible section 5).
- Encode one A-roll file per chapter at constant 30 fps, its sound matching the chapter's voice stem frame for frame. Set `faceCrop` once for the camera framing.
- Punch-ins are fixed sizes swapped at cuts (1.00, 1.08, 1.12, 1.15), not slow zooms.

### 4. Visual assets and proof pack

- Gather the **real** things: official app icons at 1024 px, real screenshots of real numbers, the finished results being taught, B-roll. Never invent a logo, a stat or a screenshot.
- Crop proof in source pixels (`media.crop`) so the number is readable at card size.
- Write where every file came from in `assets/SOURCES.md`.
- If something essential is missing, say so and ask. Do not fake it.

### 5. Kaye chapter authoring (all 11 segment kinds)

One JSON per chapter. Every time is absolute chapter seconds; segments tile the chapter with no gaps; every x and y is a frame pixel. Pick kinds by what is being said:

| Kind | Use it for |
|---|---|
| `camera` | The speaker, with the coral lower-third (1 to 3 words plus a typed line), icon pops and handwritten notes. |
| `stepCard` | "Step #1" moments: the tactile paper card, a starburst badge, the title strip, text typing on a paper keyboard. 2.9 to 3.5 s, music out, typing foley. |
| `editorialTitleCard` | A big idea: coral serif title over dark B-roll ("The catch"). |
| `dotMatrixDiagram` | Explanations on white with the coral dot globe: `flow` (boxes and dashed connectors, one coral hero), `cards` (2 to 4 visual cards with pictures, icon rows, stat pills), `crossedLogos` (red X). |
| `comparisonTable` | Trade-offs: a winner column, cells that flash in, bars. |
| `creamShowcase` | Finished work on the cream ASCII canvas: a video, an image, a 9:16 phone, or 2 to 3 verticals. |
| `sideBySide` | Before and after, draft and final, A against B. |
| `claudeDemo` | Recreated Claude: `chat` (prompt typing, selections, response), `connectors` (add a custom connector), `promptBreakdown` (walk a real prompt file part by part). |
| `proofSpotlight` | A real screenshot with highlight boxes (cream) or a spotlight blur and camera moves (dark). |
| `broll` | Full-bleed B-roll with the lower-third, icons and the face circle over it. |
| `roadmap` | The progress card: levels on a rail, steps revealed one at a time. |

Rules that matter most:

- **When a box makes a claim, show the proof in the box** (a picture, the real apps, the real number).
- **Never spoil the roadmap.** Define the catalog once in the chapter's `roadmapLevels`. Each visit adds exactly one step to `revealedSteps`, on the word it is taught. Locked steps are dashed, numbered and untitled.
- **Cover intro mic adjustments and false starts visually.** Hold the cold open (a cliffhanger frame of the finished result) over them with the A-roll paused, and cut to camera on the first clean line.
- Something new on screen about every 1.2 to 1.8 s. Talking head about a third of the runtime.
- Headlines on white end with a full stop. No em or en dashes in on-screen text (the checker rejects them on the roadmap); use a colon or a middle dot.
- Effects go on graphics, never on camera cuts.

Then, for each chapter:

```bash
node engine/render_chapter.mjs chapters/ch02.json --check                 # 0 errors; read every warning
node engine/render_chapter.mjs chapters/ch02.json --still 14.2 out/stills/ch02_a.png --still 31 out/stills/ch02_b.png
node engine/render_chapter.mjs chapters/ch02.json out/render/ch02.mp4 --concurrency 6
```

Render a still in the middle of every segment and one second after each reveal, and **look at them** before any video render: crisp type, balanced margins, nothing clipped, no broken icons, the face circle clear of the cards.

**Gate:** show the stills (or a contact sheet) and wait for an OK before rendering every chapter.

### 6. Deterministic audio remix and frame-exact master

```bash
python3 scripts/remix_audio.py mix --chapter chapters/ch02.json --voice audio/chapters/ch02_voice.wav \
    --video out/render/ch02.mp4 --out-dir out/final --music-db -26
python3 scripts/concat_master.py render --manifest out/master.json --out "out/My Video.mp4"
```

- Music at **-26 dB** under the voice, **-28 dB** in the cold open. Quieter music is never the complaint; louder music is.
- `remix_audio.py null` first if the chapter has anything unusual: it proves the replica matches the engine.
- The manifest lists each chapter's MP4, its lossless `_mix.wav`, and its YouTube chapter title.
- `concat_master.py` cuts each chapter to its exact frame count (`trim=end_frame=N`), builds the sound from the lossless WAVs, and verifies itself. Accept only `frames_ok: true` and `drift_all_zero: true` (every probe 0 samples). It also writes `<master>.chapters.txt` for the description.

### 7. Optional Borumi sync, then QA

Only if the user edits in Borumi. The original project is **read-only**: it is hashed at the start and before and after every call, and any call that names it is refused.

```bash
python3 scripts/sync_borumi.py preflight --protect "~/Borumi Projects/<Original>.bmprojbundle" --protect-id <orig id>
python3 scripts/sync_borumi.py create   --protect ... --name "<Video> - Working Edit" --path "~/Borumi Projects/<Video> - Working Edit.bmprojbundle"
python3 scripts/sync_borumi.py sync     --protect ... --project <working id> --scenes out/scenes.json --dry
python3 scripts/sync_borumi.py sync     --protect ... --project <working id> --scenes out/scenes.json
python3 scripts/sync_borumi.py readback --protect ... --project <working id> --scenes out/scenes.json --master "out/My Video.mp4"
```

Always `--dry` first. Never create, edit, or re-import into the original project.

**Final QA checklist**

- [ ] Every chapter: `--check` with 0 errors, stills reviewed.
- [ ] Voice: Auphonic on the voice-only stem, 0 ms lag, exact length.
- [ ] Music -26 / -28, out under step cards, muted under clips with their own sound.
- [ ] Master: exact frame count, every drift probe 0 samples, about -14.8 LUFS, true peak under -1.5 dBTP.
- [ ] Roadmap never shows a step before it is taught.
- [ ] No invented numbers, logos or screenshots. Third-party footage credited on screen.
- [ ] Watch the first 30 s, every chapter join and the last 30 s with headphones.

Report what you checked and what you could not check. Do not upload, post or publish anything without the user's explicit OK; when they do ask for an upload, default to Unlisted.

## Battle-tested lessons

- Auphonic on the voice-only stem, **before** music and effects. Its leveler pumps a bed and its denoiser eats it.
- Keep every Auphonic cutter off. The cut is already tight, and a changed length breaks sync.
- Music at -26 to -28 dB under the voice. At -14 it fights every word on a phone.
- Cover intro mic adjustments on a cliffhanger hold instead of leaving them in.
- Never spoil upcoming steps on the roadmap. One new step per visit, on the word.
- Trim exact frames in the concat (`trim=end_frame=N`, `atrim=end_sample`, `apad=whole_len`). Container durations lie by the AAC padding, and the error grows at every join.
- Build the master's sound from lossless chapter WAVs: one AAC generation, not two.
- Cut stumbles only after listening; the transcript can be wrong about which word is the stray one.
- Never touch the original Borumi project. Hash it, refuse it, and work in a copy.
- Look at the stills. The checker catches wrong data, not an ugly frame.
