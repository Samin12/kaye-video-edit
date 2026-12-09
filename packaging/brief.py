"""Creative briefs and image-generation prompts.

A brief is one editable JSON file holding everything needed to make a thumbnail:
the title pick, the thumbnail words and their job, the archetype geometry and
safe zones, the scene, three A/B/C concepts that are genuinely different visual
worlds, and two finished prompts for any image model:

- native: the full thumbnail with type rendered in the image (one cohesive pass),
- hybrid_plate: a text-free plate with a clean safe zone, typeset later by `compose`.

The creator's likeness comes from an optional face sheet (`--face-sheet <path>`),
a single image of the host from several angles. The brief never describes a
specific real person; it tells the model to copy the face from that sheet.
"""

from __future__ import annotations

import datetime as _dt
import re
from pathlib import Path

import archetypes as A
from titles import banned_reasons, generate_titles, parse_topic, redundancy

# Scene library: one tactile moment where something visibly transforms under the
# creator's hand. First keyword match wins.
SCENES = [
    (r"film|movie|cinema|short|story|scene",
     "a flat pencil storyboard sheet on the desk is peeling upward into a live, full-colour "
     "cinematic scene, the paper curling at the edge where sketch lines turn into real light, "
     "and the creator's hand is pulling that corner up"),
    (r"video|edit|motion|animation|reel",
     "a glossy ribbon of a video timeline spirals out of a laptop; at the near end the clips are "
     "grey and raw, at the far end finished and colourful, and the creator taps the clip where "
     "the change happens"),
    (r"agent|team|crew|assistant|automat|workflow",
     "a row of small, friendly tabletop robots passes tasks hand to hand across a desk, a messy "
     "stack of paper going in on the left and a neat finished folder coming out on the right, "
     "the creator directing them with one pointed finger"),
    (r"code|app|build|website|software|game|saas",
     "a hand-drawn wireframe on graph paper is assembling itself into a glowing finished app "
     "screen that rises off the page, the creator's fingers mid-swipe across it"),
    (r"image|photo|portrait|realism|camera",
     "a rough sketch portrait on the left half of a canvas turns photo-real across the right "
     "half, the creator holding the canvas edge and watching the change spread"),
    (r"music|song|audio|voice|podcast",
     "a flat sound wave drawn in pencil lifts off the page into a bright 3D wave of light "
     "that the creator is conducting with one hand"),
    (r"credit|token|money|cost|burn|wast|spend",
     "a pile of glowing credits pours into a funnel and comes out as a single finished frame, "
     "the creator catching it in an open palm"),
]


def default_scene(topic: str, thing: str) -> str:
    for pattern, scene in SCENES:
        if re.search(pattern, topic, re.I):
            return scene
    return (f"a rough, unfinished version of {thing.lower()} is visibly transforming into the "
            "polished finished version under the creator's moving hand, both states in frame")


def auto_archetype(topic: str) -> str:
    for pattern, aid in A.AUTO_RULES:
        if re.search(pattern, topic, re.I):
            return aid
    return "editorial_split_serif"


def slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")[:48] or "thumbnail"


def _identity(face_sheet: str | None) -> str:
    if face_sheet:
        return ("The person is the creator shown in the attached face reference sheet. Reproduce "
                "their exact real likeness from that sheet: same face shape, features, skin, hair "
                "and proportions. Do not restyle, beautify or change them; it must read instantly "
                "as the same person.")
    return ("The person is the video's host. If a face reference is attached, reproduce that exact "
            "likeness; otherwise show a friendly, natural-looking creator in their thirties.")


def simplicity_checks(text: str, title: str, archetype_id: str, tool: str | None = None) -> list[str]:
    """The 3-element rule in code: 2 to 4 words, no pills, no equations, a different job than the title."""
    issues = []
    clean = re.sub(r"[|/>]", " ", text).split()
    lo = 1 if archetype_id in ("masthead_depth", "corner_banner") else 2
    if not lo <= len(clean) <= 4:
        issues.append(f"thumbnail words: {len(clean)} (use {lo} to 4)")
    if re.search(r"\s\+\s|=", text):
        issues.append("no 'A + B' equations on the thumbnail")
    if re.search(r"\[[^\]]+\]", text):
        issues.append("thumbnail text still has a [slot]; fill it with a real, verified value")
    ov = redundancy(title, text, tool)
    if ov > 0.5:
        issues.append(f"thumbnail repeats {ov:.0%} of its words from the title; give it a different job")
    return issues


def build_prompts(arch: dict, scene: str, text: str, subtext: str | None, face_sheet: str | None) -> dict:
    refs = ("The attached image is a face reference sheet; use it only for the person's face, "
            "hair and skin. ") if face_sheet else ""
    body = (
        f"A 16:9 YouTube thumbnail photograph. {refs}{_identity(face_sheet)}\n\n"
        f"The scene: {scene.rstrip('.')}. The creator is physically inside this scene, touching it, "
        "with matching light, real contact shadows and correct scale, so it reads as one photograph "
        f"and never as a pasted-on cutout. Expression: {arch['expression']}.\n\n"
        f"Shot on {arch['lens']}. Lighting: {arch['lighting']}. {A.EDITORIAL_FINISH}\n\n"
        f"Composition: {arch['plate_composition']} Keep the bottom-right corner free of faces "
        "and important detail; a duration badge covers it in the feed."
    )
    if "|" in text:
        left, right = [p.strip() for p in text.split("|", 1)]
    else:
        left, right = text, ""
    flat = re.sub(r"\s*[|/]\s*", " ", text).strip()
    spelled = " ".join("-".join(w) for w in flat.split())
    typo = arch["native_typography"].format(text=flat, left=left, right=right, kicker=subtext or "")
    native = (f"{body}\n\n{typo} Spell every word exactly, letter by letter: {spelled}. The type is "
              "razor sharp, perfectly kerned and fully inside the frame.\n\nAvoid: "
              + "; ".join(A.NEGATIVE_COMMON) + ".")
    plate = (f"{body}\n\nThis is a clean background plate: leave the described empty area completely "
             "clear, because the title is added later.\n\nAvoid: "
             + "; ".join(A.NEGATIVE_NO_TEXT + A.NEGATIVE_COMMON) + ".")
    return {"native": native, "hybrid_plate": plate}


def concepts(topic: str, chosen: str, options: list[dict]) -> list[dict]:
    """Three different visual worlds and click levers, never three tweaks of one layout."""
    worlds = [chosen]
    for aid in ("split_compare", "cinematic_bottom", "masthead_depth", "editorial_split_condensed", "script_callout"):
        if aid not in worlds and len(worlds) < 3:
            worlds.append(aid)
    out = []
    for label, aid in zip("ABC", worlds):
        arch = A.get(aid)
        match = next((o for o in options if o["archetype"] == aid and not o["needs_input"]), None)
        out.append({
            "concept": label,
            "archetype": aid,
            "click_lever": arch["lever"],
            "thumb_text": match["thumb_text"] if match else _default_text(aid),
            "title": match["title"] if match else None,
            "world": {
                "editorial_split_serif": "bright white editorial: one transformation on the left, two serif words on white",
                "split_compare": "50/50 contrast: the painful before on the left, the relief on the right",
                "cinematic_bottom": "dark cinematic proof: the finished result full-bleed, one line of type",
                "masthead_depth": "magazine cover: one giant result word behind the creator",
                "editorial_split_condensed": "calm studio portrait with a condensed mastery stack and one arrow",
                "script_callout": "film still with a handwritten behind-the-scenes note",
                "corner_banner": "playful foreground gag with a corner brand mark",
            }[aid],
        })
    return out


def _default_text(aid: str) -> str:
    return {"editorial_split_serif": "AI / Studio", "editorial_split_condensed": "MASTER IT",
            "cinematic_bottom": "Zero Retries", "masthead_depth": "RESULT",
            "script_callout": "How I did it", "split_compare": "BEFORE | AFTER",
            "corner_banner": "Studio"}[aid]


def build_brief(topic: str, archetype: str = "auto", thumb_text: str | None = None,
                subtext: str | None = None, scene: str | None = None, face_sheet: str | None = None,
                title: str | None = None, variant: str | None = None, tool: str | None = None,
                proof: str | None = None) -> dict:
    aid = auto_archetype(topic) if archetype in (None, "", "auto") else archetype
    arch = A.get(aid)
    parsed = parse_topic(topic, tool)
    options = generate_titles(topic, tool=tool, proof=proof)
    match = (next((o for o in options if o["archetype"] == aid and not o["needs_input"]), None)
             or next((o for o in options if not o["needs_input"]), options[0]))
    rec_title = title or match["title"]
    text = thumb_text or (match["thumb_text"] if match["archetype"] == aid else _default_text(aid))
    scene_s = scene or default_scene(topic, parsed["thing"])
    face = None
    warnings = []
    if face_sheet:
        fp = Path(face_sheet).expanduser()
        face = str(fp.resolve())
        if not fp.exists():
            warnings.append(f"face sheet not found: {face}")
    tx, ty, tw, th = arch["geometry"]["text_box"]
    checks = simplicity_checks(text, rec_title, aid, parsed["tool"])
    return {
        "version": 1,
        "created": _dt.datetime.now().isoformat(timespec="seconds"),
        "slug": slugify(topic),
        "topic": topic,
        "title": {
            "recommended": rec_title,
            "chars": len(rec_title),
            "mobile_ok": len(rec_title) <= 60,
            "formula_id": "custom" if title else match["formula_id"],
            "ban_check": banned_reasons(rec_title),
            "alternates": [o["title"] for o in options if o["title"] != rec_title][:5],
        },
        "thumbnail": {
            "text": text,
            "subtext": subtext,
            "variant": variant or arch.get("default_variant"),
            "job": match.get("thumb_job") if not thumb_text else "custom",
            "simplicity_checks": checks or ["ok"],
        },
        "archetype": {
            "id": aid,
            "name": arch["name"],
            "click_lever": arch["lever"],
            "best_for": arch["best_for"],
            "avoid": arch["avoid"],
            "text_rules": arch["text_rules"],
            "geometry": arch["geometry"],
            "safe_zone_px": {"x": tx, "y": ty, "w": tw, "h": th},
            "duration_badge_zone_px": dict(zip("xywh", A.DURATION_BADGE_ZONE)),
        },
        "references": {"face_sheet": face},
        "scene": {
            "description": scene_s,
            "expression": arch["expression"],
            "lens": arch["lens"],
            "lighting": arch["lighting"],
            "composition": arch["plate_composition"],
        },
        "rules": [
            "3-element simplicity: one hero transformation, 2 to 4 crisp words, clean negative space",
            "visible motion: something is actively changing on screen and reads in under 1 second",
            "no pill badges, spec lines, random stickers or 'A + B' logo equations",
            "the thumbnail words do a different job than the title",
            "never invent a number; proof on the image must be real and verifiable",
            "check at 360px, 390px and 168px before shipping; keep the bottom-right clear for the badge",
        ],
        "concepts": concepts(topic, aid, options),
        "prompts": build_prompts(arch, scene_s, text, subtext, face),
        "render": {"size": [A.CANVAS_W, A.CANVAS_H], "aspect_ratio": "16:9"},
        "warnings": warnings,
    }
