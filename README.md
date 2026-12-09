# Kaye video edit: a Claude skill for editorial YouTube tutorials

A skill and a bundled Remotion engine that edit a talking-head tutorial into a clean editorial motion-graphics video: coral serif lower-thirds, warm cream cards, dot-matrix diagrams, tactile paper step cards, and a progress roadmap that reveals one step at a time.

It covers the whole edit, not just the graphics: Auphonic voice mastering, music kept well under the voice, a deterministic chapter remix, and a frame-exact master with 0 ms drift. It is the written-down version of a real 17-minute, 7-chapter build.

## What it looks like

Every image here was rendered by the engine in this repo from `examples/showcase_chapter.json`.

| | |
|---|---|
| ![Progress roadmap, level 2, step 2 of 3](examples/preview_roadmap.png) | ![Three visual cards with icons and stat pills](examples/preview_visual_cards.png) |
| **Roadmap.** Levels on a rail. Each visit unlocks one step; locked steps stay numbered and untitled, so nothing is spoiled. | **Visual cards.** When a card makes a claim, the proof sits inside it: a picture, the real apps, the real number. |
| ![Dot-matrix flow diagram](examples/preview_flow_diagram.png) | ![Step card](examples/preview_step_card.png) |
| **Flow diagram.** Boxes and dashed coral connectors on a drifting dot globe, one solid coral hero. | **Step card.** Paper, a starburst badge, the title on a strip, text typing on a paper keyboard. |

## The 11 segment kinds

Each chapter is one JSON file. The engine checks it (unknown keys, overlaps, times outside their segment, missing files, A-roll arithmetic) and renders it at 1920x1080, 30 fps.

| Kind | What it draws |
|---|---|
| `camera` | The speaker, with the coral lower-third, icon pops and handwritten notes |
| `stepCard` | The tactile paper "Step #1" card with a typing keyboard |
| `editorialTitleCard` | A coral serif title over dark B-roll |
| `dotMatrixDiagram` | Flow diagrams, visual cards, crossed-out logos on the coral dot globe |
| `comparisonTable` | A trade-off table with a winner column and bars |
| `creamShowcase` | Finished work in a card on the cream ASCII canvas (video, image, phone, 2 to 3 verticals) |
| `sideBySide` | Two plates, before and after, with a coral highlight |
| `claudeDemo` | Recreated Claude: chat, adding a connector, walking through a prompt |
| `proofSpotlight` | A real screenshot with highlights or a spotlight blur |
| `broll` | Full-bleed B-roll with the lower-third and face circle |
| `roadmap` | The progress card, 2 to 4 levels of your own, one step at a time |

## The seven stages

1. **Ingest and tight cut.** Transcript with word times, silences and stumbles cut at whole frames, chapters agreed.
2. **Auphonic voice stem.** The voice mastered alone, then aligned to 0 ms and leveled to -14.7 LUFS.
3. **Grade and chapter split.** One graded A-roll per chapter.
4. **Assets and proof.** Real icons, real screenshots, real numbers.
5. **Chapter authoring.** One JSON per chapter across the 11 kinds, checked, with stills reviewed before any render.
6. **Remix and master.** Music at -26 dB (-28 in the cold open), effects on the graphics, then a frame-exact join that verifies every chapter at 0 samples of drift.
7. **Optional Borumi sync and QA.** A working edit in Borumi, with the original project hashed and refused on every call.

## Install

### Claude Code

```bash
git clone https://github.com/Samin12/kaye-video-edit ~/.claude/skills/kaye-video-edit
cd ~/.claude/skills/kaye-video-edit/engine && npm install
```

Start a new session. The skill is named `kaye-video-edit` and loads by itself when you ask for this kind of edit. To use it in one project only, clone it into that project's `.claude/skills/kaye-video-edit` instead.

### Codex

```bash
git clone https://github.com/Samin12/kaye-video-edit ~/.agents/skills/kaye-video-edit
cd ~/.agents/skills/kaye-video-edit/engine && npm install
```

### Antigravity and other agents

Clone the repo into your agent's skills folder (any agent that reads a `SKILL.md` folder works), then run `npm install` in `engine/`.

### What it needs

- Node 22.18 or newer (the engine runs TypeScript directly)
- `ffmpeg` and `ffprobe`
- Python 3.9+ with `numpy`
- Optional: an [Auphonic](https://auphonic.com) account for voice mastering, and Borumi (a macOS editor) for the working-edit sync

Check the install:

```bash
node engine/render_chapter.mjs examples/showcase_chapter.json --check
node engine/render_chapter.mjs examples/showcase_chapter.json --still 29.6 /tmp/roadmap.png
```

Already have Remotion 4 installed for another project? Set `KAYE_NODE_MODULES=/path/to/that/node_modules` and skip `npm install`; the runner links it.

## How to use it

Put your recording in a new folder, open Claude Code there, and paste:

```text
Use the kaye-video-edit skill. Edit raw/recording.mp4 into a Kaye-style tutorial.
Start with stage 1: transcribe it, propose the tight cut and the chapters, then stop so I can approve them.
```

Claude cuts, masters the voice, authors each chapter, shows you stills before rendering, remixes and joins the chapters, and reports what it checked. It does not upload or publish anything.

## What is inside

```
SKILL.md                  the 7-stage playbook Claude follows
references/
  STYLE_BIBLE.md          the look, measured frame by frame
  style_spec.json         the same as exact tokens
  ENGINE_GUIDE.md         every field of every segment kind, recipes
  AUDIO_AND_MIX_SPEC.md   levels, remix, 0 ms drift master, checklist
engine/                   the Remotion 4 engine (render_chapter.mjs, src/, bundled fonts)
scripts/
  auphonic_voice.py       voice-only Auphonic mastering, 0 ms align, level match, chapter split
  remix_audio.py          sample-exact chapter remix with the mastered voice
  concat_master.py        frame-exact master, drift verification, YouTube chapters
  sync_borumi.py          optional Borumi working-edit sync with a read-only guard on the original
examples/                 a footage-free showcase chapter, its icons, and the preview images
```

Every script explains itself:

```bash
python3 scripts/remix_audio.py --help
node engine/render_chapter.mjs --help
```

## Credits

- Made by [Samin Yasar](https://github.com/Samin12) with Claude.
- The editing grammar is inspired by [kaye.creatives](https://www.youtube.com/watch?v=AsvN_feasyY). This project is not affiliated with or endorsed by its creator, and it ships none of her footage or assets.
- Fonts: Fraunces, Outfit, Newsreader, DM Sans, JetBrains Mono and Caveat, from Google Fonts, under the SIL Open Font License (see `engine/public/fonts/OFL.md`).
- Built on [Remotion](https://www.remotion.dev). Remotion has its own license; check whether your company needs a Remotion company license.

## Licence

MIT, for the skill's text and code. See [LICENSE](LICENSE). The bundled fonts keep their own license (OFL). Product names and logos mentioned belong to their owners.
