# Style Bible: the Kaye editorial look

A frame-by-frame study of the editing in "How To Make Insane Motion Graphics With Opus 5.5 (Claude Motion)" by
kaye.creatives (https://www.youtube.com/watch?v=AsvN_feasyY). This repo is inspired by that public edit and is
not affiliated with or endorsed by its creator. It copies the editing grammar (cadence, type, colour, motion,
sound), never her footage, idents, clips or brand assets. Machine-readable version: `style_spec.json`.

All pixel values are for a 1920x1080 frame.

## How to read the confidence tags

| Tag | Meaning |
|---|---|
| **[M]** | Measured from the reference file with a script. |
| **[E]** | Estimated by eye from native 1920 px frames. Good to about 5%. |
| **[I]** | Inferred. A best guess that cannot be confirmed from the file (for example a font name). |
| **[L]** | Heard on AI listening passes over the public video, not confirmed by measurement. Two listening passes disagreed on details, so treat these as leads. |

Timestamp accuracy: cut times and anything with decimals are frame-accurate; rounder times are within a second.

---

## 1. The style in one page

1. **Tight, fast, and never on one picture for long.** Her own edit decisions come about every 1.8 s (median; 203 of them, 16.4 a minute). Counting every picture change, including the cuts inside the clips she plays back, it is every 1.2 s (308 shots, 24.8 a minute). [M]
2. **Her face is only a third of the video.** Talking head 32% (wide 25%, close-up 7%), her graphics and screen recordings 22%, B-roll and dark screens 27%, finished clips played back and compared 19%. [M]
3. **Two real cameras, locked off.** A wide front camera and a second camera at about 45 degrees for the close-up. The "zoom" feeling on the wide is four fixed punch-in sizes (1.00x, 1.10x, 1.15x, 1.20x) swapped at cuts. Only 2 of 45 wide shots have a confirmed moving zoom. [M]
4. **One signature text device: a big coral serif-italic word or two at lower left, with a small white typed line under it.** It appears about every 31 s (24 times) and does the job of chapter titles. [M]
5. **Screen recordings fill the whole frame.** No browser frame, no desktop, no background canvas. They are zoomed in, they glide to the next spot, and her face sometimes sits in a circle at bottom right. [M/E]
6. **Other people's finished videos sit in a rounded card on a cream "ASCII" canvas.** That canvas is the house frame for showing work. [M]
7. **Sound: voice is loud and flat, music sits roughly 12 dB under it and almost never stops, and sound effects go on graphics, not on camera cuts.** [M for levels, L for the effects]

### Three common assumptions the file does not support

- **Slow zooms on her face: rare.** Of the 40 wide shots I could measure, 36 are locked off (under 0.15% zoom per second, most exactly 0.00%). Two of the other four are real push-ins and two are unreadable (a hand covers a lamp). The two real push-ins are the opening line (0:10 to 0:16, 1.10x to 1.146x, about +4% in 6.5 s) and one emphasis line at 10:50 (1.15x to about 1.25x in 2.7 s). Smooth zooms happen in the screen recordings instead.
- **Vignette: none is added in the edit.** The same patch of wall is exactly as bright when it sits mid-frame (1.00x) as when the punch-in pushes it to the frame edge (1.15x and 1.20x): the brightness ratio is 1.000 at every distance from the centre, out to the corners. A vignette laid over the edit would darken it at the edge. [M] What I cannot rule out is a vignette or lens falloff baked into the camera file before the punch-in, because that looks the same as the lighting. The room itself is lit dark at the edges (dark curtain on the right, lamps as practical lights), and the close-up camera falls off at the corners (luma 30 to 37 against a mean of 76).
- **Numbered chapter title cards: only two, and they are B-roll.** "Step #1" (2:06) and "Step #2" (7:38). Everything else is the coral lower-third or a coral title over B-roll.

---

## 2. What is hers and what is not

Do not copy these as "her style". They are content she is showing:

| Time | What it is |
|---|---|
| 0:00 to 0:10 | Her torn-paper channel ident (pink, navy, lime, yellow). It is the result of Test 2. |
| 0:17 to 0:27 | Generated "VS" battle teaser (teal against orange, comic style). |
| 0:49 to 0:59 | Her viral AI clips as B-roll. |
| 1:00 to 1:21 | Other creators' motion reels, each with a small grey credit at bottom left (for example `trikstr "Spotify"`, `aflow "MASH"`, `"Google"`). |
| 5:02 to 5:20, 6:13 to 6:40 | The edit Claude made of her older video (archival black and white, serif numbers). |
| 9:23 to 9:40 | The finished ident again. |

Her own edit is the frame around all of that: the cuts, the coral titles, the cream canvas, the face circle, the credits, the diagrams and the sound.

---

## 3. Sectioning: how the video is chunked

### YouTube chapters (from the video's metadata) [M]

| Start | Chapter | What is on screen at that moment |
|---|---|---|
| 0:00 | Intro: No After Effects? I Challenged Claude Motion | 10 s ident, then hook on the wide shot with "What if" |
| 2:00 | Test 1: Editing Motion Graphics on Top of Raw Footage | Guide page B-roll, then the **"Step #1" card at 2:06.25** |
| 6:40 | Claude vs My Designer: 34 Minutes vs 5 Hours | Wide shot, then **"VS." card at 6:44.5**, then comparison card at 6:49.5 |
| 7:15 | Test 2: 5-Sec Launch Intro From Scratch in 20 Minutes | Close-up with "Footage / That was the first test." at 7:17, then **"Step #2" card at 7:38.4** |
| 9:50 | Verdict: Can Claude Replace a Pro Designer? | "AI or pro?" lower-third at 9:41, comparison card at 9:55, "The math" at 10:29 |

So the YouTube chapters are not marked with a dedicated card. Each one lands on a section device that was already there.

### Script shape [M from transcript,]

- 0:00 ident, 0:10 hook question, 0:16 the claim, 0:23 the test, 0:30 "Hey, I'm ..." intro, 0:34 promise, 0:49 proof she is credible, 1:10 why it matters, 1:40 plan ("two tests"), 1:55 "stick around until the end", 2:03 "let's get into it".
- Each test follows the same loop: explain, prompt on screen, "while Claude works" side thought, result, iterate, result, compare against the human.
- Subscribe ask sits mid-video at 6:00, at the moment of highest curiosity ("before we reveal the results").
- Two comment prompts (7:06, 10:27), each with an on-screen pill.
- Ends on cost maths (table), verdict, free guide, outro.

### Section devices, in order of weight

| Device | Count | Length | Use |
|---|---|---|---|
| Coral lower-third (title + typed line) | 19 | 2.3 to 6.5 s | New point, new beat. The default. |
| Coral title over B-roll (full screen) | 5 | 1.2 to 7.5 s | A bigger idea: "The hurdle", "Direct it", "The rule", "This is why we test", "Is Claude replacing motion designers?" |
| Step card (tactile B-roll + black serif italic "Step #n") | 2 | 3.5 s and 2.9 s | Start of each test |
| "VS." card | 1 | 5.0 s | Start of the head-to-head |
| Diagram / table card on off-white | 5 | 8 to 19 s | Explaining a system or the maths |

---

## 4. Cut cadence [M]


Two counts, because a lot of the cutting on screen is inside clips she is showing:

- **Her editorial cuts (use this one).** Each showcased clip counts as one unit: the ident, each borrowed reel, each playback of a finished video, each comparison card. 12 such units cover 140 s. That leaves **203 units, 16.4 a minute, median 1.84 s, mean 3.66 s.**
- **All picture changes.** 308 shots, 24.8 a minute, median 1.21 s, mean 2.41 s. 117 of those are inside the showcased clips.

| Section | Her cuts per minute | Median | Mean | All picture changes per minute | Share on her face |
|---|---|---|---|---|---|
| Intro (0:00 to 2:00) | 26.5 | 1.50 s | 2.38 s | 36.5 | 37% |
| Test 1 (2:00 to 6:40) | 13.3 | 2.65 s | 4.45 s | 21.0 | 28% |
| Claude vs designer (6:40 to 7:15) | 6.9 | 6.88 s | 8.30 s | 15.4 | 33% |
| Test 2 (7:15 to 9:50) | 20.5 | 1.42 s | 2.95 s | 31.4 | 40% |
| Verdict (9:50 to 12:24) | 12.1 | 2.96 s | 4.91 s | 18.3 | 30% |
| **Whole video** | **16.4** | **1.84 s** | **3.66 s** | **24.8** | **32%** |

By shot type (her editorial units):

| Type | Units | Time | Median | p90 | Longest |
|---|---|---|---|---|---|
| Wide camera | 45 | 189 s (25.4%) | 3.71 s | 7.57 s | 13.26 s |
| Close-up camera | 16 | 52 s (7.0%) | 3.35 s | 5.36 s | 6.38 s |
| Her light graphics and light UI | 45 | 161 s (21.7%) | 1.17 s | 12.69 s | 29.82 s |
| B-roll, dark UI, dark graphics | 85 | 201 s (27.0%) | 0.96 s | 6.19 s | 22.73 s |
| Showcased clip (ident, reel, playback, comparison) | 12 | 140 s (18.9%) | 10.53 s | 21.12 s | 22.86 s |

The B-roll count still includes her fast montages (the VS teaser at 0:17, her own clips at 0:49, the four-background title cards). Those are her cuts, and they are why the B-roll median is under a second.

Rules that fall out of the numbers:

- A single camera angle rarely holds past 7.5 s. The one 13.3 s hold is the subscribe ask (6:00).
- A run on her face (several camera shots back to back) lasts a median 6.5 s, 90% are under 12.4 s, the longest is 21.7 s.
- Time away from her face is a median 10.4 s, the longest 71 s (the first prompt walkthrough).
- **There are almost no pauses in the speech.** Only 46 gaps longer than 0.45 s in 12.4 minutes. Every breath is cut out.
- A showcased clip plays for a median 10.5 s and up to 23 s without her cutting away. Its own internal cuts keep the picture moving.
- Transitions are hard cuts. No dissolves, no whip pans. Leaving a screen recording sometimes has a 1 to 2 frame fade.

---

## 5. Camera

### Setup [M/E]

- **A-cam (wide, front, eye level).** She sits cross-legged on a floor cushion, centred, full body in frame, with a low green table and books soft in the foreground. Head sits at about 33% from the top. (1.00x), (1.10x).
- **B-cam (close-up, about 45 degrees to her left, head and shoulders).** Shallow depth of field, background lamps turn into soft blobs, her face sits right of centre, looking across the frame.
- The B-cam is a separate camera, not a crop: the monitor and lamp sit in different places and the background is far more blurred. A one-camera shoot cannot reproduce it exactly. On one camera, fake the second angle with a tighter punch-in (1.15x to 1.20x) on a slightly different crop.
- 16:9, full frame, no letterbox, no border, no rounded corners on camera shots.

### Punch-in sizes on the A-cam [M]

Measured by tracking the distance between two lamps in every wide shot. The distances fall into four tight groups:

| Size | Lamp distance (px) | Shots | Time |
|---|---|---|---|
| 1.00x | 1290 | 19 | 94.3 s |
| 1.10x | 1420 | 7 | 19.1 s |
| 1.15x | 1482 | 8 | 32.3 s |
| 1.20x | 1545 | 4 | 13.9 s |

- All four zoom about the exact frame centre (960, 540). [M]
- Sizes change only at cuts. Typical move: 1.00x to 1.10x or 1.15x on the next sentence, then back to 1.00x or over to the B-cam.
- Order of camera states through the video (A = wide, B = close): `A1.10 B A1.10 A1.00 B A1.00 B A1.20 A1.20 A1.10 A1.00 B A1.00 A1.15 B A1.00 A1.10 B ... A1.00 B A1.00 A1.00 A1.20 A1.20 B A1.00 A1.10 B A1.00 A1.15 A1.00 B A1.10 A1.00 B A1.15 B A1.15 B A1.15 A1.15`
- B-cam framing never changes between shots (lamp to monitor distance stays 934 to 947 px). Inside a shot it is locked off too: a whole-frame match of the first and last frame gave a scale of exactly 1.000 on all 14 close-up shots long enough to test. The lamp tracker is too noisy on this camera to add anything, because her hands and the soft background move the blobs. [M]

### Real moving zooms [M]

| Shot | Move | Speed |
|---|---|---|
| 0:09.97 to 0:16.47 (opening line) | 1.10x to 1.146x, centred | about +4% in 6.5 s, roughly 0.6 to 0.9% per second |
| 10:50.9 to 10:53.6 ("Just think about it") | 1.15x to about 1.25x | about +8.7% in 2.7 s |

Every other measured wide shot is locked off (drift under 0.15% per second), and so are the close-ups (see above).

### Colour and look [M/E]

Measured on averaged frames.

- Mean colour of the wide shot: RGB (88, 76, 65), so warm. Close-up: (86, 74, 58), warmer still.
- Blacks sit at luma 10 to 12 out of 255 (not crushed to zero). Median luma 57 to 59. A dark, low-key picture with bright practical lamps.
- Set palette: olive green throw, mustard yellow cushion, deep green velvet cushion, orange dome lamp, teal monitor and teal record, walnut wood, warm off-white wall.
- No visible film grain, no glow or bloom added in post. [E]
- Vignette: none added in the edit (see section 1). The dark edges are the set. If you want the same mood on a brighter set, use a light one.

---

## 6. The coral lower-third (her signature)


### Look

| Part | Spec |
|---|---|
| Title colour | `#DA7656` [M, same on wide, close-up and title cards] |
| Title font | Serif italic, heavy-ish, high contrast, tight. Closest match: **Fraunces Italic, weight about 600** [I]. Her own prompt at 8:50 names "Fraunces Black Italic", so she uses the family. |
| Title size | Cap height about 90 px, so font size about 128 to 135 px [E] |
| Title spacing | Very tight. Words nearly touch ("Whatif", "AImyth"). Letter spacing about -0.02em, word gap about 0.12em [E] |
| Title position | Left edge x = 222, baseline y = 728 on the wide shot [E]. On the close-up: x = 220, baseline about 672. |
| Typed line colour | `#FFFFFD` (white) [M] |
| Typed line font | Geometric sans, medium weight. Closest match: **Outfit Medium** or Poppins Medium [I] |
| Typed line size | About 40 px, line height about 48 px, sentence case, left aligned to the title [E] |
| Typed line position | First baseline about 58 px under the title baseline (y = 786), second at y = 834 [E] |
| Max width | About 620 px, then it wraps. Max two lines. [E] |
| Background | None. No box, no bar, no stroke. Text sits straight on the footage, always over the darker left third. |
| Words | Title is 1 to 3 words. Typed line is 3 to 10 words and paraphrases what she is saying. |

### Motion [M from frame strips]

- The title starts 2 frames after the cut.
- **Each word rises from behind a mask at its own baseline.** About 5 frames (0.2 s) per word, next word starts about 4 frames later. A two-word title is fully in by 0.4 s.
- **The white line types on, one character per frame (about 24 characters per second),** starting about 0.7 s after the cut. The newest character is half faded.
- It holds for the rest of the shot. It stays fixed on screen even when the camera pushes in behind it.
- **Out:** it slides down and fades over about 4 frames, ending 2 to 3 frames before the cut.
- Sound: a soft swish or pop on the title [L].

### Variants

| Variant | Example | Time |
|---|---|---|
| Title + typed line (default) | "Real test / On my own content" | 1:07 |
| Small white line above, coral below | "And thats where creators / **get stuck**" | 1:23 |
| White, coral, white (three lines) | "I want to / **breakdown** / how Claude works" | 2:11 |
| Two coral lines + white | "**that changes everything** / for creators" | 8:12 |
| Stat | "only / **10%** / are subscribed" | 6:02 |
| Title only, over a screen recording, bottom left, smaller | "**In this video...**" (about 75 px, x = 55, baseline 1035) | 0:34 |
| Title only on the close-up | "**Secret skill**" | 2:53 |

### Full list [M for times, read from frames]

0:10 What if · 0:34 In this video... · 0:45 Saving you · 1:07 Real test · 1:23 get stuck · 1:25 The hurdle (card) · 1:42 Two tests · 1:51 Direct it (card) · 2:06 Step #1 (card) · 2:11 breakdown · 2:28 The rule (card) · 2:53 Secret skill · 3:00 Prompting · 4:39 AI myth · 5:25 This is why we test (card) · 6:02 10% · 6:32 Look close · 7:17 Footage · 7:31 Compare · 7:38 Step #2 (card) · 8:12 that changes everything · 9:18 Round two · 9:41 AI or pro? · 10:20 20 minutes · 10:29 The math · 11:14 Is Claude replacing motion designers? (card)

---

## 7. Title cards and section dividers

### A. Coral title over B-roll (5 uses)


- Hard cut to a full-screen slow macro or abstract clip (backlit orange leaf on black, drops on amber glass, bleeding ink on paper, striped fabric).
- Same coral title and white typed line as the lower-third, but centred in the upper half. Title cap height about 95 px, baseline about y = 322. The typed line is left aligned to the title's left edge, baseline about y = 388. [E]
- Same motion: words rise 0.2 s each, typed line starts about 0.75 s after the cut. [M]
- Length: 1.2 s ("Direct it" per background) up to 7.5 s ("The hurdle").
- **"Direct it" (1:50 to 1:55) cuts through four backgrounds, one per second, and the title colour changes to suit each one:** coral on dark, teal on cream, navy on teal ink, coral on stripes. "Is Claude replacing motion designers?" (11:14) does the same in upright serif.
- "This is why we test" (5:25) uses a two-tone title: navy and coral words mixed.

### B. Step cards (2 uses)


| | Step #1 (2:06.25, 3.5 s) | Step #2 (7:38.4, 2.9 s) |
|---|---|---|
| Picture | Top-down paper-craft shot: hands typing on a cream keyboard, a paper search bar where "editing on top of raw footage" types in | A magnifying glass sliding over a printed page onto the words "Launch Style Motion Graphics" |
| Label | "Step #1", black serif italic, top left (x = 155, cap height about 115 px), colour `#23201C` | "Step #2", same, smaller (cap height about 60 px) |
| Colours | Paper `#ECE1D3`, tag `#F0AE8F`, bar `#F2E3D0`, highlight `#EBB392` [M] | Cream page, navy and dusty pink blocks |
| Sound | Music drops out, keyboard typing foley [L] | Music dips [L] |

The step title is spoken over the card ("Step one, editing on top of raw footage").

### C. "VS." card (6:44.5, 5.0 s)

Generated split picture: the human designer on the left, the Claude block mascot on the right, a thin purple vertical line down the middle, a large purple serif italic "VS." in the centre. UI windows pop in around the designer during the shot.

---

## 8. Screen recordings and demos


### Framing [M/E]

- **Full bleed.** The app fills the frame edge to edge. No browser tabs, no address bar, no macOS window, no wallpaper, no rounded corners, no shadow.
- **Zoomed in so text is readable on a phone.** Chat text renders at about 23 to 28 px, roughly 1.25x to 1.5x the fit-to-frame size. Small dialogs go to about 2x. [E]
- **The view glides.** It pushes in and pans to the next thing she talks about, in about 0.2 to 0.5 s with easing, then holds still. Measured push-ins inside a single shot: +17% at 0:34, and +20% or more at 4:09, 8:39 and 9:15 (my search stopped at 20%, so those three may be larger). [M]
- A typical pattern: start on the whole app for under a second, push in to the prompt box, hold while it types, slide to the button, cut.
- Long holds are fine here: the longest single screen shot is 29.8 s (4:09 to 4:39, writing the prompt), because the text and highlights keep changing.

### What shows what she means

| Device | Detail |
|---|---|
| Cursor | Black macOS arrow at about 1.5x to 2x size. Turns into the hand over buttons. [E] |
| Phrase highlight | She drags a real text selection over the words as she says them ("kinetic typography", "Use Higgsfield", "archival style", "lighter grain", "new references"). Selection colour `#B4D7FE`. [M] |
| Typing | Prompts type on in real time or slightly sped up. |
| Spotlight on dark pages | The focus block stays sharp, everything around it is dimmed and blurred. See [E] |
| Section label | "In this video..." coral title at bottom left during the preview montage (0:34 to 0:45). |
| Click sounds | Mouse click on each button press [L]. |

### Face circle (picture in picture)

Used on 4 screen sections: 4:09, 5:20, 7:20, 9:00.

| | On a full-bleed recording | On the cream canvas card |
|---|---|---|
| Shape | Circle, no border, no visible shadow | Same |
| Diameter | about 314 px (16.4% of frame width) [M/E] | about 340 px [E] |
| Centre | about (1682, 864) [M/E] | about (1635, 772), overlapping the card's bottom-right corner [E] |
| Margins | 82 px from the right edge, 58 px from the bottom | |
| Source | The close-up camera, cropped to her face | Same |
| In | Fades and scales up over about 8 frames (0.33 s), starting 0.15 s after the cut [M] | |

Most screen recordings have no face circle at all. Her voice carries them.

### Light UI colours [M]

App background `#FCFCFC`, text `#252625`. She records in light mode. The guide page and the Higgsfield site are dark (near `#0B0B0C`).

---

## 9. The cream canvas card (how she shows a finished video)


| Part | Spec |
|---|---|
| Canvas colour | `#F7F7F0` [M] |
| Canvas texture | Rows of small grey ASCII characters (digits, dashes, equals signs, slashes) that also draw big loose curves. Colour `#999992`. They drift slowly. [M colour, E motion] |
| Card | 1200 x 900 px (4:3), centred: x 360 to 1560, y 90 to 990 [M] |
| Corner radius | 40 px [M] |
| Border and shadow | None visible [E] |
| Margins | 360 px left and right, 90 px top and bottom |
| Captions inside the card | The showcased video's own captions (small white sans, bottom centre) |
| Face circle | Optional, bottom right, overlapping the card corner |

A second canvas appears from 6:15 on: same cream, but with scattered grey digit specks instead of line art, and at 9:55 a warm pink-tinted version with coral specks.

---

## 10. Motion graphics vocabulary

| Type | Where | Spec |
|---|---|---|
| **Flow diagram** | 2:44 to 2:52, 4:00 to 4:08 | White ground with a coral dot-matrix globe behind. Serif headline at top centre (cap height about 62 px, ink `#0F0E0E`). Rounded boxes (radius about 20 px, fill `#FFFEFE`, hairline border). One solid coral hero box `#D26E50` with dark serif text and a small monospace caption. Dashed coral connectors. Boxes arrive one at a time as she names them. [M colours] |
| **Crossed-out logos** | 2:18 | Same ground and headline ("No technical setup required."). Two logos, each struck with a thick hand-drawn red X. |
| **Side-by-side comparison** | 6:49 to 7:03, 9:55 to 10:18 | Cream canvas `#FAFAF8`. Two video plates `#F3F0EF` (about 845 x 480 px, radius about 14 px) each holding a 4:3 video. Sans labels above ("Claude", "Designer", cap height about 48 px, ink `#1D1B19`). Coral value under each (`#C8623B`, "34 minutes", "5 hours") that fades in about 1.2 s later. The plate being discussed gets a 2 px coral outline `#C06546`. Both videos play at once., strip [M colours] |
| **Comparison table** | 10:33 to 11:08 | White ground, coral globe. Monospace coral eyebrow in caps ("TWO WAYS TO CREATE", `#CC7E60`). Serif headline. One big rounded panel (x 120 to 1800, y 325 to 965, radius about 24 px, fill `#FEFEFB`, rules `#E3E3E1`). Column header "Claude" is a solid coral chip `#D26E50`. Rows fill in one cell at a time as she says them. The newest cell is coral `#B14B38`, then settles to black. Tiny progress bars show 34 min against 5 hours (track `#CECEC1`, fill coral, long bar `#6C6D65`). [M] |
| **App icon pops** | 0:13 | Software icons pop in around her head on the wide shot as she names them, about 100 px, slightly tilted. |
| **Handwritten notes** | 0:27, 0:31 | Small white handwritten serif words with a curved arrow ("motion designer friend", "hey!"). |
| **Subscribe bar** | 6:09 | Avatar circle, channel name in white, pink pill `#FA7A7A` with a bell and "Subscribe", an animated hand cursor clicks it. Bottom centre, baseline about y = 893. |
| **Comment pill** | 7:06, 12:07 | Pink pill "Comment" at bottom centre, and a white outlined pill where a comment types itself ("Can't wait for the next one!"). |
| **Credits on borrowed clips** | 1:00 to 1:21 | Small grey sans text, bottom left: creator name and title in quotes. |
| **Literal B-roll** | throughout | Every abstract idea gets a literal picture: a pink piggy bank cracking (1:35), a mascot painting at an easel (4:49), a phone chat with the designer (9:48), laptops on green hills (11:30). |
| **Recurring mascot** | 0:21, 3:20, 4:49, 6:44, 11:35 | A coral block creature standing for Claude. It gives the video a running character. |

Rule for all of them: **things appear at the moment she says them.** Nothing is on screen before it is spoken.

---

## 11. Colour palette [M unless noted]

### Core

| Role | Hex | Where |
|---|---|---|
| Signature coral (text on footage) | `#DA7656` | Lower-thirds, title cards |
| Coral (solid blocks) | `#D26E50` | Diagram hero box, table header chip, bars |
| Coral, darker (text on white) | `#C8623B` | Comparison values |
| Coral, deep (new table value) | `#B14B38` | Freshly filled cell |
| Coral outline | `#C06546` | Active comparison plate |
| Coral, pale (dot-matrix globe) | `#EA8F84` | Background art on white |
| White text | `#FFFFFD` | Typed line under titles |
| Ink | `#0F0E0E` | Serif headlines |
| Ink, softer | `#1D1B19` | Sans labels |
| Secondary text | `#585854` | Small captions in diagram boxes |

### Grounds

| Role | Hex |
|---|---|
| Cream canvas | `#F7F7F0` |
| Off-white canvas | `#FAFAF8` |
| White diagram ground | `#FFFFFF` |
| Box and panel fill | `#FEFEFB` |
| Video plate | `#F3F0EF` |
| Hairline rule | `#E3E3E1` |
| ASCII texture | `#999992` |
| Sage (inactive bar) | `#C5CAB2` |
| Bar track | `#CECEC1` |
| Bar, dark | `#6C6D65` |

### Accents

| Role | Hex |
|---|---|
| Paper card ground | `#ECE1D3` |
| Paper tag peach | `#F0AE8F` |
| Subscribe pink | `#FA7A7A` |
| Text selection blue | `#B4D7FE` |
| Title on cream B-roll | teal and navy (by eye, not sampled) [E] |
| "VS." | deep purple (by eye) [E] |

This sits very close to the light Anthropic look (off-white and clay). Her coral `#DA7656` is one step from Claude's `#D97757`.

---

## 12. Typography

Font names are closest matches, not confirmed. [I]

| Use | Look | Closest free match | Size at 1080p |
|---|---|---|---|
| Lower-third and title-card titles | Serif italic, weight about 600, tight | Fraunces Italic | 128 to 135 px |
| Typed line under titles | Geometric sans, medium | Outfit Medium / Poppins Medium | 40 px, line height 48 px |
| Step card label | Serif italic, black ink | Fraunces Italic | about 160 px (Step #1) |
| Diagram and table headlines | Upright serif, medium, tight tracking, ends with a full stop | Newsreader Medium / Source Serif 4 | about 88 px |
| Diagram box titles and table row labels | Same upright serif | same | 40 to 56 px |
| Table cells, small captions | Humanist sans, regular | DM Sans / Figtree | 28 to 32 px |
| Comparison labels and values | Grotesque sans, medium | DM Sans Medium / Figtree Medium | about 66 px |
| Eyebrows, tiny captions in boxes | Monospace, caps, wide tracking | JetBrains Mono / IBM Plex Mono | 18 to 20 px, tracking about 0.12em |
| Handwritten notes | Small white script-like serif | any light handwritten serif | about 22 px |

Rules:

- Two voices only: **serif for meaning, sans for detail.** Italic serif on footage, upright serif on white.
- Sentence case everywhere except the monospace eyebrows.
- Headlines on white end with a full stop ("Your idea. A finished video.", "The real trade-off.").
- No all-caps shouting, no outlines, no drop-shadow boxes, no emoji in her own graphics.
- **No burned-in running captions.** The typed line under the coral title is the only on-screen speech text, and it shows only at those moments.

---

## 13. Music

### Measured [M]

| | Value |
|---|---|
| Programme loudness | -14.7 LUFS integrated |
| Loudness range | 1.4 LU (extremely flat) |
| True peak | -0.7 dBFS |
| Stereo | Nearly mono (left and right 98% correlated, side channel about 20 dB under mid) |
| Voice level | Median -17.2 dBFS RMS, loud passages -14.1 |
| **Music level in speech gaps** | **Median -29.5 dBFS RMS (middle half: -33.5 to -27.6)** |
| **Music under voice** | **about 12 dB under the voice median, about 15 dB under the loud passages** |
| Opening ident with no voice | about -16.7 dBFS, so music at full level |
| First bed tempo | 120.0 BPM, steady kick (0:15 to 1:10, strong autocorrelation) |
| Later beds | Weak readings between about 95 and 130 BPM. Low confidence. |

A bass-energy map per second shows music with a clear low end at: 0:00 to 1:13, 3:50 to 5:39, 6:01 to 6:50, 7:01 to 7:19, 8:19 to 8:31, 9:09 to 9:52, 10:17 to 11:07, 11:30 to 12:19. Between those the bed is thinner or quieter, not necessarily off.

The bed floor never falls to silence for more than 0.3 s anywhere (only 4 moments under -42 dBFS: 5:52.8, 6:54.0, 8:42.4, 10:11.2).

Caveat on the 12 dB figure: my gap finder only kept stretches quieter than -21.5 dBFS that lasted 0.45 s, so it could not see any gap where the music was louder than that, and it measures the music between words, not under them. Read it as "roughly 12 dB, give or take a few". Gemini said the bed sits 18 to 22 dB under the voice [L]. If the music is side-chained it would be lower under words than in gaps, so both can be true. Aim for 14 dB under and adjust by ear.

### Heard [L]

- Genre: warm, upbeat lo-fi house and chill-hop for talking sections (electric piano chords, soft four-on-the-floor kick, light hats), a lighter plucked-synth "tutorial" bed for the walkthroughs.
- About 6 to 8 different tracks. A new bed starts at each big section: ident (0:00), hook (0:10), VS teaser (0:17), main bed (0:27 to 2:05), Test 1 bed (2:10), Step 2 bed (7:40), verdict and outro bed (about 9:41 or 11:15, the two passes disagree).
- **The music drops out for the "Step #1" card (2:06 to 2:09)** so the typing sound is heard alone. Both passes agree.
- **When a finished video is played back (5:02, 6:13, 9:01, 9:23) the bed is muted and the clip's own soundtrack plays at full level.** Both passes agree, and the level map is consistent with it.
- Short whoosh or reverse-cymbal riser before a playback (4:59, 9:21).

---

## 14. Sound effects

I cannot isolate individual effects by measurement: the mix is close to mono and the voice never stops. What I can say from the numbers:

- **Camera cuts carry no effect.** [L] The listening passes heard none on the cuts between the wide and the close-up. My own check does not prove it: high-frequency energy within 0.15 s of a cut is no higher than at random moments (median +11.7 dB over local level in both cases), but that test ran on every cut, not only camera cuts, and it cannot tell an effect from an "s" sound in her speech. It found nothing against the claim, and nothing stronger than that.
- Stereo bursts line up with a cut only 43% of the time. That fits effects following graphics more than edits, but it is weak evidence. [M]

Heard on listening passes, 30 timestamped examples [L]:

| Effect | Tied to | Examples |
|---|---|---|
| Soft swish, paper rustle or muted pop | Every coral title | 0:10, 0:45, 1:06, 1:25, 1:42 |
| Bubble pop | Icons and small graphics popping in | 0:13, 0:31 |
| Mouse click | Each button press in a screen recording | 0:37, 0:40, 3:28 to 3:37, 4:33 |
| Keyboard clatter | Typing shots, the Step #1 card | 2:06 |
| Bell ding with a click | Subscribe animations | 0:09, 6:09, 12:12 |
| Literal foley | Picture-matched: piggy bank cracking, coins, brush on canvas, sword ring, cat hiss, finger snap doubled on her real snap | 0:30, 0:49, 1:34, 1:37, 4:49 |
| Pen squeak | Handwritten arrow | 0:27 |
| Whoosh or riser | Into a full-screen playback | 4:59, 9:21 |
| Thud or glitch | Red X stamps | 2:18 |

Density [L]: about 12 to 18 effects a minute in talking-head and graphics sections, about 3 to 6 a minute in screen recordings (mostly clicks).

Character: soft, tactile, papery. No cinematic booms, no bass drops, no meme sounds.

---

## 15. Voice

- Very dry, close mic, no audible room. [L]
- Heavily compressed and limited: the whole video stays inside a 1.4 LU range. [M]
- Bright top end. [L]
- All breaths and pauses removed. [M]

---
