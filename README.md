# Kaye video edit: a Claude skill for editorial YouTube tutorials, idea to upload

A complete production system for editorial YouTube tutorials: **Idea -> Packaging -> Script -> Edit -> Publish**.

- **Packaging.** Scored titles with a 60-character mobile check, 7 editorial thumbnail archetypes, creative briefs with A/B/C concepts and image prompts, a real-type thumbnail typesetter with readability checks, and feed previews at desktop, mobile and sidebar size.
- **Script.** A 6-act, proof-first tutorial arc with analogy-first concepts, written in teleprompter format with inline edit markers, so the script is also the edit blueprint.
- **Edit.** A bundled Remotion engine that turns a talking-head recording into a clean editorial motion-graphics video: coral serif lower-thirds, warm cream cards, dot-matrix diagrams, tactile paper step cards, and a progress roadmap that reveals one step at a time.
- **Sound and master.** Auphonic voice mastering, music kept well under the voice, a deterministic chapter remix, and a frame-exact master with 0 ms drift.
- **Publish.** Description, timestamps, pinned comment, end screen, subtitles and disclosures, uploaded Unlisted first.

It is the written-down version of a real 17-minute, 7-chapter build. Use the whole pipeline from an idea, or start from footage you already have.

## What it looks like

![Feed preview: one editorial thumbnail at desktop, mobile and sidebar size with the duration badge](examples/preview_packaging_feed.png)

**Packaging.** A thumbnail typeset by `packaging/kaye_packaging.py compose` on an abstract test plate, then checked by `preview` at the three sizes viewers actually see: desktop 360px, mobile 390px and the 168px sidebar, with the duration badge where YouTube draws it.

The four edit previews below were rendered by the engine in this repo from `examples/showcase_chapter.json`.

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

## The ten stages

Full production runs all ten. Edit-only starts at stage 4 with existing A-roll and still ships with a checked title and thumbnail.

1. **Packaging.** Title, thumbnail concept and cold-open promise, locked before the script.
2. **Script.** The 6-act arc in teleprompter format, with edit markers on the words.
3. **Filming and asset pack.** Shot list, clean screen recordings, real icons, screenshots and numbers.
4. **Ingest and tight cut.** Transcript with word times, silences and stumbles cut at whole frames, chapters agreed.
5. **Auphonic voice stem.** The voice mastered alone, then aligned to 0 ms and leveled to -14.7 LUFS.
6. **Grade and chapter split.** One graded A-roll per chapter.
7. **Chapter authoring.** One JSON per chapter across the 11 kinds, checked, with stills reviewed before any render.
8. **Remix and master.** Music at -26 dB (-28 in the cold open), effects on the graphics, then a frame-exact join that verifies every chapter at 0 samples of drift.
9. **Optional Borumi sync and QA.** A working edit in Borumi, with the original project hashed and refused on every call.
10. **Publish packaging.** Description with exact timestamps, pinned comment, end screen, subtitles, disclosures. Unlisted first.

## Packaging CLI

One command line covers titles to feed preview. Every command has `--help`.

```bash
python3 packaging/kaye_packaging.py titles  --topic "Build a 45-second AI short film with one skill"
python3 packaging/kaye_packaging.py list
python3 packaging/kaye_packaging.py brief   --topic "..." --archetype auto --face-sheet my_face_sheet.png --out brief.json
python3 packaging/kaye_packaging.py compose --plate plate.jpg --archetype editorial_split_serif --text "AI / Cinema" --out thumb_a.png --check
python3 packaging/kaye_packaging.py preview --thumb thumb_a.png --title "How I Built a 45-Second AI Short Film" --duration "17:05" --out feed_preview.png
```

| Command | What it does |
|---|---|
| `titles` | 10 scored titles, each with paired thumbnail words, a 60-character mobile check and the title/thumbnail overlap. Cliches are filtered; titles that need a number you did not give keep a `[slot]`. |
| `list` | The 7 archetypes: `editorial_split_serif`, `editorial_split_condensed`, `cinematic_bottom`, `masthead_depth`, `script_callout`, `split_compare`, `corner_banner`, with geometry and when to use each. |
| `brief` | An editable JSON brief: title, words, safe zones, the scene, three A/B/C concepts in different visual worlds, and native and hybrid prompts for any image model. Works for any creator through `--face-sheet`. |
| `compose` | Real type over a text-free plate at 1280x720 in about 2 seconds. `--check` verifies fit, the duration-badge zone, legibility at 168px and contrast, and exits 1 on a fail. |
| `preview` | Desktop, mobile and sidebar feed cards with the duration badge. Add `--benchmark img.jpg` to compare against any image you have the right to use. |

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
- Python 3.9+ with `numpy` and `Pillow`
- Chrome or Chromium for thumbnails (or `pip install playwright && playwright install chromium`)
- Optional: an [Auphonic](https://auphonic.com) account for voice mastering, and Borumi (a macOS editor) for the working-edit sync

Check the install:

```bash
node engine/render_chapter.mjs examples/showcase_chapter.json --check
node engine/render_chapter.mjs examples/showcase_chapter.json --still 29.6 /tmp/roadmap.png
python3 packaging/kaye_packaging.py titles --topic "Build a 45-second AI short film with one skill"
```

Already have Remotion 4 installed for another project? Set `KAYE_NODE_MODULES=/path/to/that/node_modules` and skip `npm install`; the runner links it.

## How to use it

**From an idea.** Open Claude Code in a new folder and paste:

```text
Use the kaye-video-edit skill for a full production. The video teaches: <your topic>.
Start with stage 1: give me titles, three thumbnail concepts and the cold-open promise, then stop so I can pick.
```

Claude packages the video, writes the script, gives you a shot list, then edits, mixes and masters what you film, stopping at each gate for your OK.

**From footage you already have.** Put your recording in a new folder and paste:

```text
Use the kaye-video-edit skill in edit-only mode. Edit raw/recording.mp4 into a Kaye-style tutorial.
Start with stage 4: transcribe it, propose the tight cut and the chapters, then stop so I can approve them.
```

Claude cuts, masters the voice, authors each chapter, shows you stills before rendering, remixes and joins the chapters, prepares the publish package, and reports what it checked. It does not upload or publish anything without your OK, and uploads go up Unlisted.

## What is inside

```
SKILL.md                  the 10-stage playbook Claude follows (full production or edit-only)
references/
  PACKAGING_AND_THUMBNAILS.md  titles, the 7 thumbnail archetypes, restraint rules, native vs hybrid
  SCRIPTWRITING_PLAYBOOK.md    the 6-act arc, concept cadence, edit markers, shot list, publish checklist
  STYLE_BIBLE.md          the look, measured frame by frame
  style_spec.json         the same as exact tokens
  ENGINE_GUIDE.md         every field of every segment kind, recipes
  AUDIO_AND_MIX_SPEC.md   levels, remix, 0 ms drift master, checklist
packaging/
  kaye_packaging.py       the titles / list / brief / compose / preview CLI
  archetypes.py           the 7 archetypes: geometry, type, safe zones, best-fit rules
  titles.py               title formulas, scoring, mobile check, cliche filter, thumbnail pairing
  brief.py                creative briefs, A/B/C concepts, image prompts
  compositor.py           HTML to PNG typesetter and the --check readability tests
  preview.py              desktop, mobile and sidebar feed previews
  segment.swift           optional macOS Vision cutout for masthead depth
  templates/              7 HTML templates, partials, two small OFL fonts
engine/                   the Remotion 4 engine (render_chapter.mjs, src/, bundled fonts)
scripts/
  auphonic_voice.py       voice-only Auphonic mastering, 0 ms align, level match, chapter split
  remix_audio.py          sample-exact chapter remix with the mastered voice
  concat_master.py        frame-exact master, drift verification, YouTube chapters
  sync_borumi.py          optional Borumi working-edit sync with a read-only guard on the original
examples/                 a footage-free showcase chapter, its icons, an annotated script outline, and the preview images
```

Every script explains itself:

```bash
python3 scripts/remix_audio.py --help
python3 packaging/kaye_packaging.py compose --help
node engine/render_chapter.mjs --help
```

## Credits

- Made by [Samin Yasar](https://github.com/Samin12) with Claude.
- The editing and thumbnail grammar is inspired by [kaye.creatives](https://www.youtube.com/watch?v=AsvN_feasyY). This project is not affiliated with or endorsed by its creator, and it ships none of their footage, thumbnails or assets.
- Fonts: Fraunces, Outfit, Newsreader, DM Sans, JetBrains Mono and Caveat, from Google Fonts, under the SIL Open Font License (see `engine/public/fonts/OFL.md`). Anton and Gochi Hand, for the thumbnail templates, under the same license (see `packaging/templates/fonts/OFL.md`).
- Built on [Remotion](https://www.remotion.dev). Remotion has its own license; check whether your company needs a Remotion company license.

## Licence

MIT, for the skill's text and code. See [LICENSE](LICENSE). The bundled fonts keep their own license (OFL). Product names and logos mentioned belong to their owners.
