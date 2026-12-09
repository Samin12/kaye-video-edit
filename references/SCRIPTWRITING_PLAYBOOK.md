# Scriptwriting playbook

How to write, film and package an editorial tutorial that holds viewers to the end. The script is written in teleprompter format with inline edit markers, so the finished script is also the edit blueprint for the chapter JSON files.

Write the script only after packaging is locked (`references/PACKAGING_AND_THUMBNAILS.md`): the title, the thumbnail concept and the cold-open promise. A complete annotated example lives in `examples/example_script_outline.md`.

## Contents

1. The 6-act editorial tutorial arc
2. The 4-beat concept cadence
3. Teleprompter format and inline edit markers
4. Filming and pre-production shot list
5. Publish packaging checklist
6. Script review checklist

## 1. The 6-act editorial tutorial arc

Timings are for a 15 to 18 minute tutorial. Scale the middle, never the first minute.

### Act 1. Proof-first cold open and hook (0:00 to 1:00)

1. **Open on the finished artifact.** The first frame is the thing the title promised: the finished film, the working app, the real result. Or a dramatic 10 to 20 second mini-story built with it.
2. **Cliffhanger freeze.** Stop the artifact at its most interesting frame and hold it. Put `To be continued.` on screen.
3. **Voice enters over the hold.** "I'll show you how that ends in a bit." This hold also covers any mic adjustment or false start at the top of the recording.
4. **Bold core claim.** One sentence: what the viewer will be able to do by the end.
5. **3-level roadmap teaser.** Show the roadmap with every level named and every step locked. "We'll go in three levels: set it up, learn the three ideas that make it work, then build the whole thing."

Never open with a greeting, a channel intro or "in this video". The promise, then the proof, then the plan.

### Act 2. Why this matters (1:00 to 3:00)

1. **Two lines of credibility.** "If you don't know who I am, I [one line of relevant proof]." Then move on.
2. **Let the visuals carry the stats.** Headlines, charts and announcements go on screen as proof cards. The host says the point, never reads a headline aloud word for word.
3. **The tension or the opportunity.** Why this is worth learning now.
4. **The Catch.** What stopped people until now (cost, quality, effort). An `editorialTitleCard` reading "The catch." works well here.
5. **What Changed.** The new tool, model or method that removes the catch.
6. **Bridge to Level 1.** "So let's set it up."

### Act 3. Level 1: setup and the first quick win

1. Introduce the core tool or model and say in one line why it is different.
2. Show the **real** setup, step by step, on clean screen recordings.
3. Get one quick win in a single sentence: the first result on screen within about 90 seconds of starting the level.
4. **Reveal the limitation** that makes Level 2 necessary. "This works, but every shot looks like a different movie." The limitation is the hook into the next level.

### Act 4. Level 2: the 3 core concepts

Three concepts, each taught with the 4-beat cadence in section 2. One roadmap step unlocks per concept, on the word it is taught. Three is the number: two feels thin, four blurs.

### Act 5. Level 3: build and the full uninterrupted payoff

1. **The final hack.** The rehearsal or quality-saving trick that makes the final build cheap and reliable (test at low resolution first, lock the look before spending credits, and so on).
2. **Draft versus final.** A `sideBySide` of the rough draft and the finished version, so the viewer sees what the three concepts bought.
3. **Uninterrupted playback.** Play the finished artifact in full, with no talking over it. This pays off the cold-open cliffhanger. Say so before it plays: "Here's how that story ends."

### Act 6. Real-world playbook, soft CTA and next-video handoff

1. **Two concrete application paths.** How the viewer can use or earn with this: a service they can sell, a workflow they can apply at work. Real examples only.
2. **Soft CTA.** One line and one clean visual. If you show a community or product page, show the join button, never a raw checkout or pricing screenshot.
3. **Explicit bridge into the end-screen video.** Name it and give the reason to watch it: "If you want to turn this into a full series, watch this one next, where I [specific thing]." The end screen starts during this line, in the last 15 to 20 seconds.

## 2. The 4-beat concept cadence

Every Level 2 concept (and any concept elsewhere) follows the same four beats, in this order:

1. **Viewer-question bridge.** Say the question the viewer is thinking. "Okay, consistent characters sound great, but how do we actually do it, and what tool should we use?"
2. **Analogy first.** A real-world picture before any jargon. "Think of it like a casting sheet on a film set: every department works from the same photos."
3. **Plain-English explanation.** Why it works, plus the cost or time math. "Because every shot starts from the same reference, the model stops guessing. One sheet costs one generation and saves about ten retries."
4. **Live proof and application.** The real prompt, the real output, on screen. `[DEMO]` and `[PROOF]` beats live here.

Analogy before explanation, every time. The analogy gives the viewer a hook to hang the technical part on; the reverse order loses them on the first term.

## 3. Teleprompter format and inline edit markers

### Format

- One spoken beat per paragraph, with a blank line between paragraphs.
- Bold headings for the major acts only (`**Act 2. Why this matters**`).
- A short spoken transition before every new point and every new act: "Now here's where it gets interesting." The viewer always knows where they are.
- Plain, direct sentences. Say what we are doing and why. Cut throat-clearing.
- No dashes as pauses. Use a full stop or a colon.

### Edit markers

Markers sit on their own line, right above the spoken line they belong to. They are not read aloud. Each one maps to a segment kind in the engine (`references/ENGINE_GUIDE.md`):

| Marker | Meaning | Engine segment |
|---|---|---|
| `[COLD OPEN]` | the finished artifact or mini-story, before the host speaks | `creamShowcase` or `broll` |
| `[HOLD: To be continued.]` | freeze on the cliffhanger frame with the A-roll paused | `broll` or `creamShowcase` hold |
| `[ROADMAP: Level 2 · Step 1]` | open the roadmap and unlock exactly this step | `roadmap` (adds one step to `revealedSteps`) |
| `[STEP: Step #1 · Title]` | the tactile paper step card | `stepCard` |
| `[TITLE CARD: The catch.]` | big serif idea over dark B-roll | `editorialTitleCard` |
| `[ON SCREEN: ...]` | words or a lower-third on camera | `camera` with `lowerThird` |
| `[DIAGRAM: flow · A > B > C]` | an explanation diagram | `dotMatrixDiagram` |
| `[COMPARE: ...]` | a trade-off table | `comparisonTable` |
| `[PROOF: ...]` | a real screenshot, number or headline | `proofSpotlight` |
| `[B-ROLL: ...]` | footage or AI B-roll illustrating the spoken line | `broll` |
| `[DEMO: ...]` | a screen recording or a recreated chat | `broll` or `claudeDemo` |
| `[SIDE BY SIDE: draft / final]` | before and after | `sideBySide` |
| `[PAYOFF]` | uninterrupted playback of the finished artifact | `creamShowcase` or `broll` |
| `[END SCREEN]` | the last 15 to 20 seconds, with the next video named | `camera` |

Because the markers sit on the words, the transcript timings from the tight cut become the `at` times in the chapter JSON almost directly.

## 4. Filming and pre-production shot list

### Studio framing (A-roll)

- Frame for the graphics. Leave headroom and keep a clean margin on both sides of the head, so lower-thirds and 165px icon pops have space and the face circle crops cleanly.
- Keep the background calm and warm. The graphics bring the colour.
- Do not touch or adjust the mic during the first line. If it happens anyway, cover it on purpose with the cold-open cliffhanger hold instead of leaving it in.
- Record every act in one take if you can. Pick-ups break the light and the energy.
- Clap or count at the start for sync, and record room tone for 10 seconds.

### Screen recordings

- Record at the native resolution and crop in post. Zoom the crop so the action is readable on a phone.
- Close promo banners, notifications and unrelated tabs. Use a clean browser profile.
- No burned-in face camera on the recording. The edit adds the face circle, so it stays consistent across the whole video.
- Move the cursor slowly and pause on every click.

### Proof captures

- Capture live pages at 4K, logged out where possible, so no private data shows.
- Use official app icons at 1024px. Never redraw or invent a logo.
- Save the real numbers (views, revenue, time saved) as screenshots with the source visible, and write where each came from in `assets/SOURCES.md`.
- For spoken analogies, prepare AI B-roll that shows the analogy literally (a film-set casting sheet, a relay race, a recipe card).

### Asset pack

```
assets/
  icons/        official app icons, 1024px
  proof/        real screenshots and numbers, with sources
  screens/      clean screen recordings
  broll/        analogy B-roll and the finished artifact
  SOURCES.md    where every file came from
```

## 5. Publish packaging checklist

Do this after the master is verified (stage 8) and before any upload.

- **Description.** Tools and links used in the video first, then a 2 to 3 sentence summary, then the exact final timestamps as `MM:SS Name` lines starting at `00:00`. Take the timestamps from the final master (`concat_master.py` writes `<master>.chapters.txt`); if the cut changed after mastering, rebuild them from a fresh transcript.
- **Pinned comment.** The one or two links that matter most, one per line, plus the question you want answered in the comments.
- **End screen.** Starts about 15 seconds before the end, during the spoken bridge to the next video. One video element (the one you named) plus subscribe.
- **Subtitles.** Upload an `.srt` from the final master's transcript, proofread for product names.
- **Disclosures.** Tick Paid Promotion if the video includes a sponsor or paid placement. Tick Altered or Synthetic Content when realistic AI-generated people, places or events appear.
- **Thumbnail.** The winner from `kaye_packaging.py preview`, exported at 1280x720 under 2 MB.
- **Unlisted first.** Upload as Unlisted, watch the processed HD version end to end on a phone and a desktop, check the chapters, end screen and pinned comment, and only then make it public. Never publish without the creator's explicit OK.

## 6. Script review checklist

- [ ] The first frame is the finished artifact, and the cold open matches the title and thumbnail.
- [ ] A cliffhanger hold that pays off in Act 5.
- [ ] A 3-level roadmap teased in Act 1, with one step unlocked per concept, never ahead.
- [ ] The catch and what changed, stated plainly in Act 2.
- [ ] A quick win inside Level 1, and a limitation that leads into Level 2.
- [ ] Every concept follows bridge, analogy, explanation, proof.
- [ ] No number on screen or in the voice that you cannot show the source for.
- [ ] Two real application paths, one soft CTA, and the next video named out loud.
- [ ] Teleprompter format: one beat per paragraph, transitions before every point, no dashes.
