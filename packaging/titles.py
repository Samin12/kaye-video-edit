"""Editorial title generator with paired thumbnail text.

Rules built into the generator:

- Titles are Title Case and promise one visible result.
- 60 characters is the mobile cutoff. Longer titles are scored down and shown
  with their truncated mobile preview.
- The thumbnail words carry a different job than the title (a label, a proof,
  a callout, a contrast), so the pair never repeats itself. Overlap is measured.
- No invented numbers. A formula that needs proof, a time frame or a famous
  original we were not given keeps a [slot] and ranks below the filled ones.
- Clickbait cliches are filtered out before anything is shown.
"""

from __future__ import annotations

import datetime as _dt
import re

MOBILE_LIMIT = 60

BANNED_TITLE_PATTERNS = [
    (r"\bis insane\b|\binsane\b", "'Insane'"),
    (r"changes? everything", "'Changes Everything'"),
    (r"just changed|\bforever\b", "'Just Changed X Forever'"),
    (r"\(\s*(full\s+)?tutorial\s*\)", "'(Tutorial)' tag"),
    (r"you won'?t believe|mind[- ]?blowing|game[- ]?changer|shocking|ultimate guide", "clickbait cliche"),
    (r"\s\+\s", "plus sign tool pair"),
    (r"\b[A-Z]{5,}\b(?:\s+\b[A-Z]{5,}\b)+", "all-caps shouting"),
    (r"!{2,}|\?{2,}", "stacked punctuation"),
]

_SMALL = {"a", "an", "and", "as", "at", "but", "by", "for", "in", "of", "on", "or",
          "the", "to", "vs", "via", "with", "from", "into"}
_VERBS = {
    "build": "Build", "building": "Build", "make": "Make", "making": "Make",
    "create": "Create", "creating": "Create", "automate": "Automate", "automating": "Automate",
    "design": "Design", "designing": "Design", "edit": "Edit", "editing": "Edit",
    "write": "Write", "writing": "Write", "grow": "Grow", "growing": "Grow",
    "launch": "Launch", "launching": "Launch", "ship": "Ship", "shipping": "Ship",
    "train": "Train", "training": "Train", "run": "Run", "running": "Run",
    "animate": "Animate", "animating": "Animate", "generate": "Generate", "generating": "Generate",
    "set up": "Set Up", "setting up": "Set Up", "use": "Use", "using": "Use",
}
_PAST = {"Build": "Built", "Make": "Made", "Run": "Ran", "Write": "Wrote", "Grow": "Grew",
         "Set Up": "Set Up", "Ship": "Shipped", "Use": "Used"}
_ING = {"Make": "Making", "Write": "Writing", "Run": "Running", "Ship": "Shipping",
        "Set Up": "Setting Up", "Use": "Using", "Create": "Creating", "Automate": "Automating",
        "Animate": "Animating", "Generate": "Generating", "Edit": "Editing", "Design": "Designing"}

KNOWN_TOOLS = ["Claude Code", "Claude", "ChatGPT", "Codex", "Cursor", "Gemini", "Midjourney",
               "Runway", "n8n", "HeyGen", "ElevenLabs", "Suno", "Remotion", "Figma", "Notion"]

# A thumbnail label should not repeat the title. These elevate a plain noun to
# an editorial word with the same meaning.
_ELEVATE = {
    "film": "Cinema", "films": "Cinema", "movie": "Cinema", "short": "Cinema", "shorts": "Cinema",
    "video": "Motion", "videos": "Motion", "reel": "Motion", "reels": "Motion", "animation": "Motion",
    "image": "Realism", "images": "Realism", "photo": "Realism", "photos": "Realism", "portrait": "Realism",
    "agent": "Crew", "agents": "Crew", "assistant": "Crew", "team": "Crew",
    "app": "Shipped", "apps": "Shipped", "website": "Live", "site": "Live", "code": "Shipped",
    "music": "Studio", "song": "Studio", "podcast": "Studio", "voice": "Studio",
    "thumbnail": "Clicks", "thumbnails": "Clicks", "email": "Inbox", "emails": "Inbox",
    "automation": "Autopilot", "workflow": "Autopilot", "workflows": "Autopilot",
    "business": "Revenue", "course": "Masterclass", "game": "Playable", "ad": "Commercial", "ads": "Commercial",
}
_BY_VERB = {"Automate": "Autopilot", "Build": "Shipped", "Ship": "Shipped", "Make": "Studio",
            "Create": "Studio", "Design": "Studio", "Edit": "Final Cut", "Write": "Drafted",
            "Grow": "Growth", "Launch": "Live", "Train": "Trained", "Animate": "Motion"}
_GENERIC = {"ai", "one", "a", "an", "the", "my", "your", "full", "simple", "skill", "prompt",
            "tool", "system", "workflow", "second", "minute", "step"}

# Formula strength (0 to 100): how reliably the shape earns clicks on editorial
# tutorial channels. Used as the base of every score.
FORMULAS = [
    ("how_i_did", "How I [did the thing] [method]", "editorial_split_serif", 88, "label"),
    ("exact_workflow", "[Do the thing]: The Exact Workflow", "script_callout", 80, "callout"),
    ("steps_to_master", "3 Steps to [do the thing] in [year]", "editorial_split_condensed", 84, "mastery"),
    ("first_try", "How to Get [a perfect thing] on the First Try", "cinematic_bottom", 82, "result"),
    ("secret", "The Secret to [a perfect thing] in [year]", "editorial_split_condensed", 76, "mastery"),
    ("stop_wasting", "Why Your [things] Cost Too Much (and the Fix)", "cinematic_bottom", 78, "pain"),
    ("step_by_step", "How to [do the thing] [method] (Step by Step)", "editorial_split_serif", 75, "label"),
    ("why_fail", "Why Most [things] Fail (and How to Fix Yours)", "split_compare", 71, "compare"),
    ("old_vs_new", "The Old Way vs the New Way to [do the thing]", "split_compare", 74, "compare"),
    ("viral_breakdown", "How to [do] Viral [things] (Full Breakdown)", "corner_banner", 72, "brand"),
    ("everything_learned", "Everything I Learned [doing the thing]", "script_callout", 70, "callout"),
    ("result_in_time", "I [did the thing] in [time]", "cinematic_bottom", 86, "proof"),
    ("proof_method", "[Proof] in [time]: How I [did the thing]", "masthead_depth", 90, "word"),
    ("recreated", "I Recreated [famous original] at Home [method]", "split_compare", 79, "compare"),
]


def year_for_titles(today: _dt.date | None = None) -> int:
    today = today or _dt.date.today()
    return today.year + 1 if today.month >= 11 else today.year


def _cap(word: str) -> str:
    # 45-second -> 45-Second, ai -> AI, keep CamelCase brands and acronyms.
    if word.lower() == "ai":
        return "AI"
    for t in KNOWN_TOOLS:
        if word.lower() == t.lower():
            return t
    if any(c.isupper() for c in word[1:]) or word.isupper() and len(word) > 1:
        return word
    return "-".join(p[:1].upper() + p[1:] for p in word.split("-"))


def title_case(text: str) -> str:
    words = text.split()
    out = []
    for i, w in enumerate(words):
        if w.startswith("[") or (out and out[-1].startswith("[") and not out[-1].endswith("]")):
            out.append(w)
            continue
        m = re.match(r"^([^\w$]*)([\w$'.-]+)([^\w]*)$", w)
        if not m:
            out.append(w)
            continue
        pre, core, post = m.groups()
        prev = words[i - 1] if i else ""
        if i and core.lower() in _SMALL and not prev.endswith((":", "(")):
            out.append(pre + core.lower() + post)
        else:
            out.append(pre + _cap(core) + post)
    return " ".join(out)


def _article(phrase: str) -> str:
    first = phrase.split()[0] if phrase else ""
    if re.match(r"^\d", first):
        return "an" if re.match(r"^(8|11|18|8\d)\b|^(8|11|18)[-\s]", first) else "a"
    if first.isupper() and len(first) > 1:
        return "an" if first[0] in "AEFHILMNORSX" else "a"
    return "an" if first[:1].lower() in "aeiou" else "a"


def _plural(phrase: str) -> str:
    if not phrase or phrase.endswith("s"):
        return phrase
    if phrase.endswith("y") and phrase[-2:-1].lower() not in "aeiou":
        return phrase[:-1] + "ies"
    return phrase + "s"


def parse_topic(topic: str, tool: str | None = None) -> dict:
    """Split a free-text topic into verb, object phrase, method clause and tool."""
    raw = re.sub(r"\s+", " ", topic.strip().rstrip(".!?"))
    raw = re.sub(r"^(the\s+)?old\s+way\s+vs\.?\s+(the\s+)?new\s+way\s+(to|of)\s+", "", raw, flags=re.I)
    raw = re.sub(r"^(how\s+to|how\s+i|why|learn\s+to)\s+", "", raw, flags=re.I)
    verb = "Make"
    for phrase in sorted(_VERBS, key=len, reverse=True):
        if re.match(rf"{phrase}\b", raw, re.I):
            verb = _VERBS[phrase]
            raw = raw[len(phrase):].strip()
            break
    method = ""
    m = re.search(r"\s+\b(with|using|in|via|from)\b\s+(.+)$", raw, re.I)
    if m and not re.match(r"^\d", m.group(2)):
        method = f"{m.group(1).lower()} {m.group(2)}"
        raw = raw[: m.start()].strip()
    found = tool
    if not found:
        for t in KNOWN_TOOLS:
            if re.search(rf"\b{re.escape(t)}\b", topic, re.I):
                found = t
                break
    raw = re.sub(r"^(a|an|the|your|my)\s+", "", raw, flags=re.I) or "AI Workflow"
    thing = title_case(raw)
    last = thing.split()[-1].lower()
    plural = last.endswith("s") and not last.endswith(("ss", "us", "is"))
    nouns = [w for w in re.findall(r"[A-Za-z]+", thing) if w.lower() not in _GENERIC]
    feature = nouns[-1] if nouns else "Workflow"
    return {
        "verb": verb,
        "verb_past": _PAST.get(verb, verb + ("d" if verb.endswith("e") else "ed")),
        "verb_ing": _ING.get(verb, (verb[:-1] if verb.endswith("e") else verb) + "ing"),
        "thing": thing,
        "things": thing if plural else _plural(thing),
        "a_thing": thing if plural else f"{_article(thing)} {thing}",
        "plural": plural,
        "method": title_case(method) if method else "",
        "tool": found,
        "feature": feature,
    }


def _stem(word: str) -> str:
    w = re.sub(r"[^a-z0-9]", "", word.lower())
    for suf in ("ing", "es", "s", "ed"):
        if len(w) > 4 and w.endswith(suf):
            return w[: -len(suf)]
    return w


def redundancy(title: str, thumb: str, tool: str | None = None) -> float:
    """Share of meaningful thumbnail words that already appear in the title."""
    ignore = {_stem(w) for w in _SMALL} | {"ai", "i", "it", "how", "did", "my"}
    ignore |= {_stem(w) for w in (tool or "").split()}
    words = [_stem(w) for w in re.split(r"[\s|/+]+", thumb) if _stem(w) and _stem(w) not in ignore]
    if not words:
        return 0.0
    title_words = {_stem(w) for w in title.split()}
    return round(sum(1 for w in words if w in title_words) / len(words), 2)


def banned_reasons(title: str) -> list[str]:
    reasons = []
    for pat, why in BANNED_TITLE_PATTERNS:
        flags = 0 if why == "all-caps shouting" else re.I
        if re.search(pat, title, flags):
            reasons.append(why)
    return reasons


def _thumb_for(job: str, p: dict, proof: str | None) -> str:
    feat = p["feature"].lower()
    label = _ELEVATE.get(feat) or _ELEVATE.get(feat.rstrip("s")) or _BY_VERB.get(p["verb"], "Unlocked")
    lead = p["tool"] if p["tool"] and len(p["tool"]) <= 8 else "AI"
    return {
        "label": f"{lead} / {label}",
        "brand": p["tool"] if p["tool"] and " " not in p["tool"] else label,
        "word": label.upper(),
        "mastery": f"MASTER {label.upper()}",
        "result": "Zero Retries",
        "pain": "stop wasting credits",
        "compare": "BEFORE | AFTER",
        "callout": "How I did it",
        "proof": (proof.upper() if proof else "[PROOF]"),
    }[job]


def _score(base: int, title: str, slots: list[str], overlap: float) -> int:
    s = base
    n = len(title)
    if n > MOBILE_LIMIT:
        s -= 6 + (n - MOBILE_LIMIT) // 4 * 3
    elif n < 30:
        s -= 4
    if slots:
        s -= 30
    s -= int(overlap * 12)
    return max(0, min(100, s))


def generate_titles(topic: str, tool: str | None = None, proof: str | None = None,
                    time: str | None = None, famous: str | None = None, count: int = 10) -> list[dict]:
    p = parse_topic(topic, tool)
    yr = year_for_titles()
    method = f" {p['method']}" if p["method"] else (f" With {p['tool']}" if p["tool"] else "")
    does = f"{p['verb']} {p['a_thing']}"
    proof_s, time_s, famous_s = proof or "[proof]", time or "[time]", famous or "[famous original]"
    ing = p["verb_ing"]
    perfect = f"Perfect {p['thing']}" if p["plural"] else f"a Perfect {p['thing']}"

    text = {
        "how_i_did": f"How I {p['verb_past']} {p['a_thing']}{method}",
        "exact_workflow": f"{does}{method}: The Exact Workflow",
        "steps_to_master": f"3 Steps to {does} in {yr}",
        "first_try": f"How to Get {perfect} on the First Try",
        "secret": f"The Secret to {perfect} in {yr}",
        "stop_wasting": f"Why Your {p['things']} Cost Too Much (and the Fix)",
        "step_by_step": f"How to {does}{method} (Step by Step)",
        "why_fail": f"Why Most {p['things']} Fail (and How to Fix Yours)",
        "old_vs_new": f"The Old Way vs the New Way to {does}",
        "viral_breakdown": f"How to {p['verb']} Viral {p['things']} (Full Breakdown)",
        "everything_learned": f"Everything I Learned {ing} {p['a_thing']}",
        "result_in_time": f"I {p['verb_past']} {p['a_thing']} in {time_s}",
        "proof_method": f"{proof_s} in {time_s}: How I {p['verb_past']} {p['a_thing']}",
        "recreated": f"I Recreated {famous_s} at Home{method}",
    }

    results = []
    for fid, pattern, archetype, base, job in FORMULAS:
        title = re.sub(r"\s+", " ", title_case(text[fid])).strip()
        if banned_reasons(title):
            continue
        thumb = _thumb_for(job, p, proof)
        slots = list(dict.fromkeys(s.lower() for s in re.findall(r"\[([^\]]+)\]", title + " " + thumb)))
        overlap = redundancy(title, thumb, p["tool"])
        results.append({
            "title": title,
            "score": _score(base, title, slots, overlap),
            "chars": len(title),
            "mobile_ok": len(title) <= MOBILE_LIMIT,
            "mobile_preview": title if len(title) <= MOBILE_LIMIT else title[: MOBILE_LIMIT - 1].rstrip() + "...",
            "formula_id": fid,
            "formula": pattern,
            "archetype": archetype,
            "thumb_text": thumb,
            "thumb_job": job,
            "overlap": overlap,
            "needs_input": slots,
        })
    results.sort(key=lambda r: (-r["score"], r["chars"]))
    for i, r in enumerate(results, 1):
        r["option"] = i
    return results[:count]
