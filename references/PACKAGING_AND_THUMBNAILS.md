# Packaging and thumbnails

The title and the thumbnail decide whether anyone sees the edit. This playbook covers how to package an editorial tutorial before a single line of script exists, and how to use `packaging/kaye_packaging.py` to get from an idea to a checked thumbnail at true feed size.

## Contents

1. The packaging-first rule
2. Title engineering
3. The 7 editorial thumbnail archetypes
4. Editorial restraint and visual clarity
5. Native versus hybrid generation
6. The CLI, end to end
7. Ship checklist

## 1. The packaging-first rule

Lock three things before you script:

1. **The title.** One promise, one visible result, under 60 characters.
2. **The thumbnail concept.** The one transformation the image shows and the 2 to 4 words on it.
3. **The cold-open promise.** The first 5 seconds of the video must show or say the thing the title and thumbnail promised. If the thumbnail shows a sketch turning into a film, the cold open shows the finished film.

Why first: the script's hook, the roadmap teaser and the final payoff all hang off this promise. A script written before the packaging ends up promising something the thumbnail does not show, and the viewer leaves in the first 30 seconds.

If you cannot write a title and a thumbnail concept you would click yourself, the video idea is not ready. Change the angle, not the font.

## 2. Title engineering

### Formulas that work for editorial tutorials

`kaye_packaging.py titles` scores 10 options built on these shapes:

| Shape | Example | Thumbnail job |
|---|---|---|
| How I [did the thing] [method] | How I Built a 45-Second AI Short Film with One Skill | label: `AI / Cinema` |
| 3 Steps to [do the thing] in [year] | 3 Steps to Build a 45-Second AI Short Film in 2027 | mastery: `MASTER CINEMA` |
| How to Get [a perfect thing] on the First Try | How to Get a Perfect AI Portrait on the First Try | result: `Zero Retries` |
| The Secret to [a perfect thing] in [year] | The Secret to Perfect AI Portraits in 2027 | mastery |
| [Do the thing]: The Exact Workflow | Automate Client Onboarding: The Exact Workflow | callout: `How I did it` |
| The Old Way vs the New Way to [do the thing] | The Old Way vs the New Way to Edit a Tutorial | compare: `BEFORE / AFTER` |
| Why Your [things] Cost Too Much (and the Fix) | Why Your AI Videos Cost Too Much (and the Fix) | pain: `stop wasting credits` |
| [Proof] in [time]: How I [did the thing] | needs real numbers | proof |
| I Recreated [famous original] at Home [method] | needs a real original | compare |

Options that need a proof, a time frame or a famous original you did not give keep a `[slot]` and rank lower. **Never fill a slot with a number you cannot show on screen.** A made-up "10x faster" is a broken promise the comments will point out.

### The 60-character mobile cutoff

Phones cut titles at roughly 60 characters. The tool prints the exact mobile preview for anything longer. Put the hook word in the first 40 characters; parentheses and years go at the end, where losing them costs nothing.

### Title job versus thumbnail job

The title and the thumbnail are a pair, and each one does a different job:

- The **title** says what you will learn or what happened.
- The **thumbnail** adds what the title cannot: a label, a proof, a contrast, a feeling.

Never put the same words on both. "How I Built a 45-Second AI Short Film" with `AI SHORT FILM` on the image wastes the image. The tool measures the overlap for every pair (`title overlap 0%` is the goal) and `brief` flags anything over 50%.

### Cliches the tool filters out

"Is Insane", "Changes Everything", "Just Changed X Forever", "(Tutorial)", "You Won't Believe", "Mind-Blowing", "Game Changer", "Ultimate Guide", plus-sign tool pairs, stacked punctuation and all-caps shouting. They read as spam to the viewer you actually want.

## 3. The 7 editorial thumbnail archetypes

Run `python3 packaging/kaye_packaging.py list` for the exact geometry. Pick by the click lever, not by taste.

| Archetype | Click lever | Use it when | Words |
|---|---|---|---|
| `editorial_split_serif` | curiosity about a named capability | the video teaches a named tool, feature or skill, and the hero does something that looks impossible | 2 words, one per line, semibold serif on white |
| `editorial_split_condensed` | skill mastery | the promise is mastery (MASTER AI VIDEO); a calm portrait with one prop and an arrow to the proof | 2 to 3 words stacked, condensed uppercase |
| `cinematic_bottom` | proof or a sharp command | a real number the viewer can verify, or a short command over a dramatic scene | 2 to 4 words, one line, bottom-left |
| `masthead_depth` | one result word | one giant word names the result (CINEMA, AGENTS) and the creator stands in front of it | 1 word plus an optional kicker |
| `script_callout` | behind the scenes | "how I did it" stories, where the frame itself is the proof | 2 to 4 handwritten words and an arrow |
| `split_compare` | contrast: pain versus relief | before and after, old way and new way, the famous original and yours | two labels, 1 to 2 words each |
| `corner_banner` | brand or release recognition | the brand or a new release is the hook and a playful gag sits in front | 1 word brand mark |

`brief --archetype auto` picks from topic keywords (compare words go to `split_compare`, cost and waste words to `cinematic_bottom`, and so on) and falls back to `editorial_split_serif`.

## 4. Editorial restraint and visual clarity

### The 3-element simplicity rule

One hero transformation, 2 to 4 crisp editorial words, clean negative space. That is the whole thumbnail.

- Zero pill badges (`45s · 2X CHEAPER`).
- Zero spec lines or sub-captions under the title.
- Zero random stickers, hearts, clouds, sparkles or floating icons.
- Zero "A + B" logo equations and zero logo tiles as the hero.

The optional coral starburst (`compose --accent starburst`) counts as decoration. Use it only when it sits on the seam as part of the composition, never as filler.

### Visible transformation and motion

A still prop says nothing. Show something actively **happening** so the mechanism reads in under one second:

- a pencil sketch peeling up into a full-colour cinematic frame,
- a raw input turning into a finished output under the creator's hand,
- a before and after split with the difference obvious at 168px,
- a live hand interaction: swiping, pulling, tapping the moment of change.

If you cannot say in five words what is changing in the image, the viewer cannot see it either.

### Concepts, not variations

An A/B/C test is only worth running if A, B and C are different bets. `brief` writes three concepts in three visual worlds, each with its own click lever:

- **A**: white editorial action (curiosity),
- **B**: 50/50 pain versus relief (contrast),
- **C**: dark cinematic proof (proof or command).

Three crops of the same layout with different fonts test nothing.

### The 168px sidebar test

Most impressions are small. Before shipping, look at every candidate at:

- **Desktop home feed, 360px wide**,
- **Mobile feed, 390px wide**,
- **Sidebar and up next, 168px wide**.

Faces must still read at 168px and so must the words. YouTube draws the duration badge in the bottom-right corner: keep faces, words and the key detail out of the bottom-right 210 x 110 px of the 1280 x 720 frame. `compose --check` fails any text that lands there, any text whose line is under 9 px tall at 168px, and any text below 3:1 contrast against what is actually behind it.

## 5. Native versus hybrid generation

`brief` writes two prompts for any image model. The tool never calls a model itself, so you choose the model and pay for it.

| | Native | Hybrid |
|---|---|---|
| What the model makes | the finished thumbnail, type included | a text-free plate with an empty safe zone |
| Strength | one cohesive image: shared light, real depth, the subject overlapping letters naturally | razor-sharp real type, zero misspellings, a new wording in 1 to 2 seconds |
| Weakness | type can come back misspelled; every wording change costs a new generation | a little less depth; text sits on top unless you use a cutout |
| Use it for | the final pick, mastheads behind the subject, hand-integrated type | exploring wordings, A/B/C tests, anything with exact proof numbers |

A good loop: generate one hybrid plate per concept, iterate wordings with `compose`, pick the winner in `preview`, then optionally regenerate that one natively for the final.

For a face that stays consistent across thumbnails, pass a face reference sheet of the creator (`brief --face-sheet path/to/face_sheet.png`): one image of the same person from the front, three-quarter and profile, built from real photos. Attach it to the image model as the first reference.

## 6. The CLI, end to end

From the skill folder (Python 3.9+, Pillow, and Chrome or Chromium or Playwright):

```bash
P(){ python3 packaging/kaye_packaging.py "$@"; }
P titles  --topic "Build a 45-second AI short film with one skill"
P list
P brief   --topic "Build a 45-second AI short film with one skill" --archetype auto \
          --face-sheet assets/face_sheet.png --out packaging_out/brief.json
# make plate.jpg from brief.json (prompts.hybrid_plate) with the image model of your choice
P compose --plate packaging_out/plate.jpg --archetype editorial_split_serif \
          --text "AI / Cinema" --out packaging_out/thumb_a.png --check
P preview --thumb packaging_out/thumb_a.png --title "How I Built a 45-Second AI Short Film with One Skill" \
          --thumb packaging_out/thumb_b.png --title "The Old Way vs the New Way to Build an AI Short Film" \
          --duration "17:05" --out packaging_out/feed_preview.png
```

Text tricks for `compose`: `/` forces a line break (`AI / Cinema`), `|` splits compare labels (`BEFORE | AFTER`), `--highlight` picks the yellow words in `cinematic_bottom`, `--shift dx,dy` and `--scale` move the plate under the type, and `--cutout auto` (macOS) puts a masthead word behind the subject using on-device Vision (`packaging/segment.swift`, compiled once into a user cache).

`preview --benchmark img.jpg` puts any image you have the right to use (your own past winners are best) next to the candidates. Nothing is bundled and nothing is downloaded.

## 7. Ship checklist

- [ ] Title under 60 characters, or the hook survives the mobile cut.
- [ ] No cliches, no invented numbers, no unfilled `[slot]`.
- [ ] Thumbnail words do a different job than the title (overlap 0 to 50%).
- [ ] One transformation, 2 to 4 words, clean negative space. No pills, stickers or equations.
- [ ] A, B and C are different visual worlds.
- [ ] `compose --check` passes: fit, badge zone, 168px legibility, contrast.
- [ ] `preview` reviewed at 360, 390 and 168px with the real duration.
- [ ] The cold open shows what the thumbnail promised.
