"""The 7 editorial thumbnail archetypes, plus shared constants.

Every archetype maps one proven editorial layout to:

- an HTML template in `templates/` (used by `compose`),
- its text geometry and subject zone in a 1280x720 frame,
- how a photo plate must be composed so the text area stays clean (hybrid),
- how to ask an image model for the same layout with type in the image (native),
- best-fit rules: when to use it and what to avoid.

Nothing here is tied to a person. The creator's likeness comes from an optional
face sheet passed to `brief --face-sheet <path>`.
"""

from __future__ import annotations

import os
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent
TEMPLATES = HERE / "templates"
PARTIALS = TEMPLATES / "partials"
BUNDLED_FONTS = TEMPLATES / "fonts"
ENGINE_FONTS = REPO / "engine" / "public" / "fonts"
CACHE = Path(os.environ.get("KAYE_CACHE_DIR") or (Path(os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache") / "kaye-video-edit"))

CANVAS_W, CANVAS_H = 1280, 720

# Where YouTube draws the duration badge, scaled to the 1280x720 canvas. At 360px
# the badge is about 44x20 px with an 8 px inset; at 1280 that is roughly the box
# below, plus a margin so words and faces never sit under it.
DURATION_BADGE_ZONE = (1070, 610, 210, 110)  # x, y, w, h

# Smallest on-image letter height that still reads in the 168px sidebar card.
SIDEBAR_W = 168
MIN_SIDEBAR_PX = 9.0

PALETTE = {
    "ink": "#111111",
    "paper": "#FFFFFF",
    "panel": "#F3F3F1",
    "cream": "#F7F1E3",
    "coral": "#F26B3A",
    "coral_deep": "#C4461C",
    "yellow": "#FFD400",
    "red": "#E1201B",
}

ACCENTS = ("none", "starburst")

# One cohesive, high-clarity editorial finish, written as plain photographic words.
EDITORIAL_FINISH = (
    "Bright, high-clarity commercial photography with a crisp editorial finish: clean "
    "whites, saturated but natural colour, sharp focus on the face and hands, real skin "
    "texture, gentle filmic contrast, and ONE unmistakable transformation actively "
    "happening on screen (a flat sketch peeling into a finished cinematic scene, a raw "
    "input morphing into a polished output under the creator's hand, a before and after "
    "split) so a viewer understands what is happening in under one second. Props never "
    "just float passively."
)

NEGATIVE_COMMON = [
    "no pill badges, no rounded button tags, no spec banners, no sub-labels or extra captions",
    "no 'A + B' logo equations and no logo tiles as the hero",
    "no floating decorative clutter, no random stickers, hearts, clouds, flowers or pixel icons",
    "no extra people unless described",
    "no extra or merged fingers, no warped hands",
    "no plastic or airbrushed skin",
    "no watermarks, signatures or UI chrome from other apps",
    "no borders or frames unless described",
    "no sticker-like cutout edges or pasted-on look",
]
NEGATIVE_NO_TEXT = ["absolutely no text, letters, numbers, logos or captions anywhere in the image"]

ARCHETYPES: list[dict] = [
    {
        "id": "editorial_split_serif",
        "name": "Editorial split, serif title",
        "lever": "curiosity about a named capability",
        "best_for": [
            "a named tool, feature or skill the video teaches",
            "a tutorial where the hero does something that looks impossible with software",
        ],
        "avoid": "abstract topics with no visible object to transform",
        "text_rules": {"words": "2 words, one per line", "case": "Title Case",
                       "font": "high-contrast semibold serif, near-black", "example": "AI / Cinema"},
        "variants": ["fade", "diagonal", "curve"],
        "default_variant": "fade",
        "geometry": {"subject_zone": [0, 0, 760, 720], "text_box": [805, 210, 420, 280],
                     "plate_focus": "28% 50%"},
        "lens": "a 20mm wide-angle lens from a low angle, a hand reaching toward the camera with strong perspective",
        "lighting": "bright high-key daylight with a soft white fill, airy tones fading to pure white",
        "expression": "focused and playful, eyes on the action, slight smile",
        "plate_composition": (
            "Compose the creator and the transformation inside the left 58% of the frame. "
            "The right 42% is a clean, evenly lit, empty pure-white backdrop so a title can "
            "sit there later."
        ),
        "native_typography": (
            "On the clean pure-white right third, set \"{text}\" in two stacked lines, one word "
            "per line, left-aligned, in a crisp semibold editorial serif in matte near-black "
            "(#111111), with generous white space around it. Keep the image one cohesive "
            "photograph on seamless white, no fade bars or gradient strips. Nothing else is "
            "written anywhere."
        ),
    },
    {
        "id": "editorial_split_condensed",
        "name": "Light panel, condensed stack and hand-drawn arrow",
        "lever": "skill mastery",
        "best_for": [
            "mastery promises (MASTER AI VIDEO, MASTER PROMPTING)",
            "a striking close portrait with one prop, the arrow pointing at the proof",
        ],
        "avoid": "busy scenes; the stack needs a calm, flat backdrop",
        "text_rules": {"words": "2 to 3 words stacked", "case": "UPPERCASE",
                       "font": "ultra-bold condensed sans, black", "example": "MASTER AI REALISM"},
        "variants": ["right", "left", "grunge"],
        "default_variant": "right",
        "geometry": {"subject_zone": [0, 0, 780, 720], "text_box": [820, 36, 420, 360],
                     "plate_focus": "30% 40%"},
        "lens": "an 85mm portrait lens at eye level, shallow depth of field",
        "lighting": "soft key light from the left on a warm light-grey seamless backdrop (#F3F3F1)",
        "expression": "calm, direct, serious gaze into the lens",
        "plate_composition": (
            "Frame the creator and one prop on the left 58%, cropped at the chest. The right "
            "42% is empty, flat light-grey seamless backdrop."
        ),
        "native_typography": (
            "On the empty right third, set \"{text}\" stacked high in the top-right in tall, "
            "narrow, bold condensed uppercase black display type, tightly tracked. Below it draw "
            "one bold black hand-drawn marker arrow curving down and left toward the prop. "
            "Nothing else is written anywhere."
        ),
    },
    {
        "id": "cinematic_bottom",
        "name": "Cinematic scene, bottom anchor type",
        "lever": "proof or a sharp command",
        "best_for": [
            "a real proof number the viewer can verify (views, revenue, time saved)",
            "a short command over a dramatic full-bleed scene (stop wasting credits)",
        ],
        "avoid": "long phrases; one line of 2 to 4 words only",
        "text_rules": {"words": "2 to 4 words in one line", "case": "Title Case or lowercase",
                       "font": "bold serif in white with a yellow highlight, or bold sans with a play mark",
                       "example": "Zero Retries"},
        "variants": ["serif_duo", "play_stat", "script_italic", "box"],
        "default_variant": "auto",
        "geometry": {"subject_zone": [160, 0, 960, 500], "text_box": [60, 470, 1000, 200],
                     "plate_focus": "50% 40%"},
        "lens": "a 24mm lens close to the subject, deep perspective, the scene feels big and physical",
        "lighting": "dramatic cinematic light, strong rim light, rich grade, the bottom of the frame falls into shadow",
        "expression": "intense focus or a calm confident stare into the lens",
        "plate_composition": (
            "Place the face and hands in the upper two-thirds. Keep the bottom 30% low in detail "
            "and darker so one line of text can sit across it."
        ),
        "native_typography": (
            "Across the bottom-left of the frame write \"{text}\" once, in one line, very large, "
            "in a bold editorial serif, the first word white and the rest bright yellow. Keep the "
            "bottom-right corner clear. Nothing else is written anywhere."
        ),
    },
    {
        "id": "masthead_depth",
        "name": "Magazine masthead behind the subject",
        "lever": "one result word",
        "best_for": [
            "one giant word that names the result (MILLION, AGENTS, CINEMA)",
            "brand or commercial stories where one name carries the hook",
        ],
        "avoid": "words longer than about 9 letters; the masthead must span the frame",
        "text_rules": {"words": "1 giant word plus an optional small kicker", "case": "UPPERCASE",
                       "font": "tall high-contrast serif or heavy condensed sans", "example": "CINEMA"},
        "variants": ["serif", "sans"],
        "default_variant": "serif",
        "geometry": {"subject_zone": [280, 140, 720, 580], "text_box": [24, 92, 1232, 315],
                     "plate_focus": "50% 40%"},
        "lens": "a 50mm lens straight on, symmetrical composition",
        "lighting": "bright clean white studio light, soft shadows, pure white seamless backdrop",
        "expression": "confident, palms raised at shoulder height, calm stare",
        "plate_composition": (
            "Centre the creator on a pure white seamless backdrop, head in the upper middle, "
            "leaving the top 55% of the background empty on both sides so a giant word can sit "
            "behind them."
        ),
        "native_typography": (
            "Behind the creator's head, spanning nearly edge to edge across the upper half, set "
            "one giant tall slender black editorial serif word \"{text}\"; the head and raised "
            "hands overlap in front of the letters with real depth. Above it, centred, a small "
            "black rectangle holding \"{kicker}\" in white lowercase sans. Nothing else is written."
        ),
    },
    {
        "id": "script_callout",
        "name": "Film frame, handwritten callout and arrow",
        "lever": "behind the scenes",
        "best_for": [
            "behind-the-scenes and 'how I did it' stories",
            "recreations where the frame itself is the proof",
        ],
        "avoid": "bright busy backgrounds; cream handwriting needs a darker corner",
        "text_rules": {"words": "2 to 4 words, handwritten", "case": "Sentence case",
                       "font": "rounded marker handwriting in cream", "example": "How I did it"},
        "variants": ["frame", "full"],
        "default_variant": "frame",
        "geometry": {"subject_zone": [0, 0, 700, 720], "text_box": [600, 40, 640, 140],
                     "plate_focus": "35% 45%"},
        "lens": "a 50mm cinema lens, shallow depth of field, slight film grain",
        "lighting": "moody overcast cinematic light, cool shadows, one warm accent, particles in the air",
        "expression": "intense, looking straight into the lens",
        "plate_composition": (
            "The creator fills the left half in a tight cinematic close-up. The top-right area is "
            "darker, soft background with no objects so a handwritten note and arrow can sit there."
        ),
        "native_typography": (
            "In the top-right, hand-write \"{text}\" in rounded cream marker handwriting with a "
            "small hand-drawn cream arrow curving toward the creator, and give the image a thin "
            "cream border. Nothing else is written anywhere."
        ),
    },
    {
        "id": "split_compare",
        "name": "50/50 split compare",
        "lever": "contrast: pain versus relief",
        "best_for": [
            "before and after, draft and final, the old way and the new way",
            "the famous original next to your own version",
        ],
        "avoid": "two halves that look alike; the difference must read at 168px",
        "text_rules": {"words": "two labels, 1 to 2 words each, split with |", "case": "UPPERCASE",
                       "font": "condensed heavy sans in solid colour boxes", "example": "BEFORE | AFTER"},
        "variants": ["bottom_labels", "top_bars"],
        "default_variant": "bottom_labels",
        "geometry": {"subject_zone": [0, 0, 1280, 560], "text_box": [0, 560, 1280, 140],
                     "plate_focus": "50% 40%"},
        "lens": "matching 50mm framing in both halves so the subjects line up",
        "lighting": "the same light direction in both halves",
        "expression": "serious, matching pose in both halves",
        "plate_composition": (
            "Make a side-by-side diptych: the left half is the before or the original, the right "
            "half is the after, in the same pose and framing. Keep the bottom 22% of each half "
            "simple so labels can sit there."
        ),
        "native_typography": (
            "Split the frame with a thin white divider. Near the bottom of each half put one label "
            "in a solid red box with white condensed uppercase letters: left \"{left}\", right "
            "\"{right}\". Nothing else is written anywhere."
        ),
    },
    {
        "id": "corner_banner",
        "name": "Corner brand banner",
        "lever": "brand or release recognition",
        "best_for": [
            "the brand or a new release is itself the hook",
            "a playful physical gag in the foreground with the creator reacting behind it",
        ],
        "avoid": "unknown brands; the mark only works if the viewer already wants it",
        "text_rules": {"words": "1 word brand mark", "case": "Title Case",
                       "font": "bold editorial serif, near-black", "example": "Studio"},
        "variants": ["banner", "clean"],
        "default_variant": "banner",
        "geometry": {"subject_zone": [0, 150, 1280, 570], "text_box": [690, 28, 520, 140],
                     "plate_focus": "50% 60%"},
        "lens": "a 35mm lens at table height, a prop very close to the lens in the left foreground",
        "lighting": "soft studio light on a white-to-pale-sky seamless backdrop",
        "expression": "amused, glancing sideways at the prop, small knowing smile",
        "plate_composition": (
            "Keep the top-right corner (top 22%, right 50%) plain and empty. The creator sits "
            "right of centre, head below that corner; the foreground gag fills the left half."
        ),
        "native_typography": (
            "In the empty top-right corner write \"{text}\" once in a bold editorial serif in "
            "near-black, like a brand wordmark. Nothing else is written anywhere."
        ),
    },
]

_BY_ID = {a["id"]: a for a in ARCHETYPES}

# Topic keywords to archetype, first match wins (used by `brief --archetype auto`).
AUTO_RULES = [
    (r"\bvs\.?\b|versus|compare|before|after|recreat|remake|old way", "split_compare"),
    (r"followers|subscribers|\bmillion\b|commercial|sponsor|brand deal", "masthead_depth"),
    (r"credits?|tokens?|wast|burn|mistake|\bstop\b|views|viral", "cinematic_bottom"),
    (r"how i did|behind the scenes|story|trend", "script_callout"),
    (r"realism|realistic|portrait|photo|master", "editorial_split_condensed"),
    (r"release|launch|new version|update", "corner_banner"),
]


def get(aid: str) -> dict:
    try:
        return _BY_ID[aid]
    except KeyError:
        raise SystemExit(f"Unknown archetype '{aid}'. Choose one of: {', '.join(_BY_ID)}") from None


def ids() -> list[str]:
    return list(_BY_ID)
