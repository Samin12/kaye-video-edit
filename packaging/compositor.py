"""Editorial typesetter: HTML/CSS/SVG over a photo plate, rendered to an exact 1280x720 PNG.

Real type from real fonts, so there are never garbled letters. Rendering uses
headless Chrome or Chromium (set KAYE_CHROME to a binary), and falls back to
Playwright's Chromium (`pip install playwright && playwright install chromium`).

`--check` reports, for every text block:

- fit: the text sits fully inside its box (it auto-shrinks; `min_hit` means it
  hit the minimum size),
- badge: it stays clear of the bottom-right duration badge,
- sidebar: its line height still reads at 168px wide,
- contrast: the WCAG contrast between the text colour and the pixels behind it.
"""

from __future__ import annotations

import hashlib
import html
import json
import math
import os
import re
import shutil
import subprocess
import tempfile
import time
from pathlib import Path

import archetypes as A

W, H = A.CANVAS_W, A.CANVAS_H

# --- rendering ---------------------------------------------------------------
_CHROME_CANDIDATES = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Chromium.app/Contents/MacOS/Chromium",
    "/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary",
]


def find_chrome() -> str | None:
    env = os.environ.get("KAYE_CHROME")
    if env and Path(env).exists():
        return env
    for c in _CHROME_CANDIDATES:
        if Path(c).exists():
            return c
    for name in ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome"):
        found = shutil.which(name)
        if found:
            return found
    return None


def _chrome_flags(width: int, height: int, profile: str) -> list[str]:
    return ["--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run",
            "--no-default-browser-check", "--disable-extensions", "--allow-file-access-from-files",
            "--force-device-scale-factor=1", "--virtual-time-budget=4000",
            f"--user-data-dir={profile}", f"--window-size={width},{height}"]


def _playwright(url: str, width: int, height: int, out_png: Path | None):
    try:
        from playwright.sync_api import sync_playwright  # type: ignore
    except ImportError as exc:
        raise SystemExit("No renderer found. Install Chrome or Chromium (or set KAYE_CHROME), "
                         "or `pip install playwright && playwright install chromium`.") from exc
    with sync_playwright() as p:
        browser = p.chromium.launch(args=["--allow-file-access-from-files"])
        page = browser.new_page(viewport={"width": width, "height": height}, device_scale_factor=1)
        page.goto(url)
        page.wait_for_function("document.body.dataset.ready === '1'", timeout=15000)
        result = page.content()
        if out_png:
            page.screenshot(path=str(out_png), full_page=False)
        browser.close()
    return result


def render_html(html_path: Path, out_png: Path, width: int, height: int) -> Path:
    """Render a local HTML file to an exact width x height PNG."""
    from PIL import Image

    out_png = Path(out_png).resolve()
    out_png.parent.mkdir(parents=True, exist_ok=True)
    url = Path(html_path).resolve().as_uri()
    chrome = find_chrome()
    if chrome:
        with tempfile.TemporaryDirectory(prefix="kaye-chrome-") as profile:
            cmd = [chrome, *_chrome_flags(width, height, profile), f"--screenshot={out_png}", url]
            proc = subprocess.run(cmd, capture_output=True, text=True, timeout=90)
        if not out_png.exists():
            raise SystemExit(f"Chrome did not write {out_png}:\n{proc.stderr[-1500:]}")
    else:
        _playwright(url, width, height, out_png)
    with Image.open(out_png) as im:
        if im.size != (width, height):
            im.convert("RGB").resize((width, height), Image.LANCZOS).save(out_png)
    return out_png


def dump_dom(html_path: Path, width: int, height: int) -> str:
    """The DOM after scripts ran (the fit report lives in a <meta>)."""
    url = Path(html_path).resolve().as_uri()
    chrome = find_chrome()
    if not chrome:
        return _playwright(url, width, height, None)
    with tempfile.TemporaryDirectory(prefix="kaye-chrome-") as profile:
        cmd = [chrome, *_chrome_flags(width, height, profile), "--dump-dom", url]
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=90)
    return proc.stdout


# --- fonts -------------------------------------------------------------------
_FONTS = [
    ("KP Serif", A.ENGINE_FONTS / "Fraunces-normal-600.woff2", "600", "normal"),
    ("KP Serif", A.ENGINE_FONTS / "Fraunces-italic-600.woff2", "600", "italic"),
    ("KP Serif", A.ENGINE_FONTS / "Fraunces-italic-700.woff2", "700", "italic"),
    ("KP Masthead", A.ENGINE_FONTS / "Newsreader-normal-500.woff2", "500", "normal"),
    ("KP Sans", A.ENGINE_FONTS / "DMSans-normal-400.woff2", "400", "normal"),
    ("KP Sans", A.ENGINE_FONTS / "DMSans-normal-500.woff2", "500", "normal"),
    ("KP Sans", A.ENGINE_FONTS / "DMSans-normal-600.woff2", "600", "normal"),
    ("KP Brush", A.ENGINE_FONTS / "Caveat-normal-600.woff2", "400 700", "normal"),
    ("KP Condensed", A.BUNDLED_FONTS / "Anton-Regular.ttf", "400 900", "normal"),
    ("KP Hand", A.BUNDLED_FONTS / "GochiHand-Regular.ttf", "400 700", "normal"),
]


def font_faces() -> str:
    out = []
    for family, path, weight, style in _FONTS:
        if path.exists():
            out.append(f'@font-face {{ font-family: "{family}"; src: url("{path.as_uri()}"); '
                       f"font-weight: {weight}; font-style: {style}; font-display: block; }}")
    return "\n".join(out)


# --- SVG accents -------------------------------------------------------------
def starburst_svg(color: str = A.PALETTE["coral"], shade: str = A.PALETTE["coral_deep"]) -> str:
    lengths = [44, 35, 42, 32, 45, 36, 41, 33, 44, 35, 40, 34]
    rays = []
    for i, L in enumerate(lengths):
        a = math.radians(i * 30 + (3 if i % 3 == 0 else -2))
        rays.append(f'<line x1="50" y1="50" x2="{50 + math.cos(a) * L:.2f}" y2="{50 + math.sin(a) * L:.2f}"/>')
    body = "".join(rays)
    return ('<svg viewBox="-2 -2 106 106" xmlns="http://www.w3.org/2000/svg">'
            f'<g stroke="{shade}" stroke-width="8.4" stroke-linecap="round" transform="translate(1.3 2.1)">{body}</g>'
            f'<g stroke="{color}" stroke-width="8.4" stroke-linecap="round">{body}</g></svg>')


def play_svg(color: str = "#fff") -> str:
    return (f'<svg viewBox="0 0 70 78" xmlns="http://www.w3.org/2000/svg">'
            f'<path d="M6 4 Q2 2 2 8 L2 70 Q2 76 7 73 L66 43 Q71 39 66 35 Z" fill="{color}"/></svg>')


def arrow_svg(start, end, bend: float = 0.35, color: str = "#111", width: float = 9.0) -> str:
    """Hand-drawn curved marker arrow over the full canvas."""
    (x0, y0), (x1, y1) = start, end
    dx, dy = x1 - x0, y1 - y0
    length = math.hypot(dx, dy) or 1.0
    nx, ny = -dy / length, dx / length
    cx, cy = (x0 + x1) / 2 + nx * bend * length, (y0 + y1) / 2 + ny * bend * length
    tx, ty = x1 - cx, y1 - cy
    tl = math.hypot(tx, ty) or 1.0
    ux, uy = tx / tl, ty / tl
    head = max(22.0, min(40.0, length * 0.2))

    def rot(ax):
        return ux * math.cos(ax) - uy * math.sin(ax), ux * math.sin(ax) + uy * math.cos(ax)

    h1x, h1y = rot(math.radians(150))
    h2x, h2y = rot(math.radians(-146))
    path = f"M{x0:.1f},{y0:.1f} Q{cx:.1f},{cy:.1f} {x1:.1f},{y1:.1f}"
    heads = (f"M{x1 + h1x * head:.1f},{y1 + h1y * head:.1f} L{x1:.1f},{y1:.1f} "
             f"L{x1 + h2x * head * 0.86:.1f},{y1 + h2y * head * 0.86:.1f}")
    return (f'<svg class="abs" style="left:0;top:0" width="{W}" height="{H}" viewBox="0 0 {W} {H}" '
            'xmlns="http://www.w3.org/2000/svg">'
            f'<g fill="none" stroke="{color}" stroke-linecap="round" stroke-linejoin="round">'
            f'<path d="{path}" stroke-width="{width:.1f}"/>'
            f'<path d="{heads}" stroke-width="{width * 1.05:.1f}"/></g></svg>')


# --- text helpers ------------------------------------------------------------
def _esc(s: str) -> str:
    return html.escape(s, quote=False)


def split_lines(text: str, mode: str) -> list[str]:
    """`/` or a newline forces breaks. `two` balances two lines; `stack` puts the first word alone."""
    text = text.strip()
    if "\n" in text or "/" in text:
        return [p.strip() for p in re.split(r"\n|/", text) if p.strip()]
    words = text.split()
    if mode == "one" or len(words) <= 1:
        return [text]
    if mode == "two":
        cut = min(range(1, len(words)), key=lambda i: abs(len(" ".join(words[:i])) - len(" ".join(words[i:]))))
        return [" ".join(words[:cut]), " ".join(words[cut:])]
    if mode == "stack":
        rest = " ".join(words[1:])
        return [words[0], rest] if len(rest) <= 12 else [words[0]] + split_lines(rest, "two")
    return [text]


def lines_html(lines: list[str]) -> str:
    return "".join(f'<span class="line">{_esc(l)}</span>' for l in lines)


def cinematic_text(text: str, variant: str, highlight: str | None) -> tuple[str, str]:
    t = text.strip().replace(" / ", " ").replace("/", " ")
    if variant == "auto":
        if t.startswith(">") or re.match(r"^\$?\d[\d.,]*\s*[KMB]?\b", t):
            variant = "play_stat"
        elif "|" in t:
            variant = "box"
        elif t == t.lower():
            variant = "script_italic"
        else:
            variant = "serif_duo"
    if variant == "play_stat":
        t = re.sub(r"^>\s*", "", t)
        return variant, f'<span class="play">{play_svg()}</span>{_esc(t)}'
    if variant == "box":
        a, b = ([p.strip() for p in t.split("|", 1)] if "|" in t else
                (t.rsplit(" ", 1) if " " in t else ("", t)))
        return variant, f'{_esc(a)}<span class="box">{_esc(b)}</span>'
    words = t.split()
    hl = ({w.lower().strip(".,!?") for w in highlight.split()} if highlight
          else {w.lower().strip(".,!?") for w in words[1:]})
    out = []
    for i, w in enumerate(words):
        cls = []
        if w.lower().strip(".,!?") in hl:
            cls.append("hl")
        if variant == "script_italic" and i == 0:
            cls.append("it")
        out.append(f'<span{" class=" + chr(34) + " ".join(cls) + chr(34) if cls else ""}>{_esc(w)}</span>')
    return variant, " ".join(out)


def _apply_ifs(doc: str, flags: dict[str, bool]) -> str:
    return re.sub(r"<!--IF:(\w+)-->(.*?)<!--ENDIF:\1-->",
                  lambda m: m.group(2) if flags.get(m.group(1)) else "", doc, flags=re.S)


def _fill(doc: str, ctx: dict) -> str:
    for k, v in ctx.items():
        doc = doc.replace("{{" + k + "}}", str(v))
    left = re.findall(r"\{\{[A-Z0-9_]+\}\}", doc)
    if left:
        raise RuntimeError(f"Unfilled template slots: {sorted(set(left))}")
    return doc


def _xy(value: str | None, default):
    if not value:
        return default
    x, y = [float(v) for v in str(value).split(",")]
    return (x, y)


def make_cutout(plate: Path, mode: str = "person") -> Path | None:
    """Transparent subject cutout with macOS Vision (segment.swift). Cached by file hash."""
    swift_src = A.HERE / "segment.swift"
    binary = A.CACHE / "segment"
    A.CACHE.mkdir(parents=True, exist_ok=True)
    if not binary.exists() or binary.stat().st_mtime < swift_src.stat().st_mtime:
        if not shutil.which("swiftc"):
            print("note: --cutout auto needs macOS with swiftc; continuing without a cutout")
            return None
        proc = subprocess.run(["swiftc", "-O", str(swift_src), "-o", str(binary)], capture_output=True, text=True)
        if proc.returncode != 0:
            print("note: could not build the cutout helper; continuing without a cutout")
            return None
    digest = hashlib.sha1(plate.read_bytes()).hexdigest()[:16]
    out = A.CACHE / "cutouts" / f"{digest}_{mode}.png"
    if out.exists():
        return out
    out.parent.mkdir(parents=True, exist_ok=True)
    proc = subprocess.run([str(binary), str(plate), str(out), mode], capture_output=True, text=True)
    if proc.returncode != 0 or not out.exists():
        print("note: no subject found for --cutout auto; the word is drawn without depth")
        return None
    return out


# --- compose -------------------------------------------------------------------
def build_html(plate: Path, archetype_id: str, text: str, subtext: str | None = None,
               accent: str | None = None, variant: str | None = None, highlight: str | None = None,
               plate_b: Path | None = None, cutout: str | None = None, focus: str | None = None,
               shift: str | None = None, scale: float | None = None, arrow: bool | None = None,
               arrow_from: str | None = None, arrow_to: str | None = None, color: str | None = None,
               font: str | None = None, hide_text: bool = False) -> tuple[str, dict]:
    arch = A.get(archetype_id)
    template = arch["id"]
    tpl_path = A.TEMPLATES / f"{template}.html"
    geo = arch["geometry"]
    tx, ty, tw, th = geo["text_box"]
    variant = variant or arch.get("default_variant") or "default"
    accent = accent or "none"
    if accent not in A.ACCENTS:
        raise SystemExit(f"--accent must be one of {A.ACCENTS}")
    if variant != "auto" and arch.get("variants") and variant not in arch["variants"]:
        raise SystemExit(f"--variant for {template} must be one of {arch['variants']}")

    extra_css = []
    tf = []
    if shift:
        dx, dy = _xy(shift, (0, 0))
        tf.append(f"translate({dx}px, {dy}px)")
    if scale:
        tf.append(f"scale({scale})")
    if tf:
        extra_css.append(f".plate, .cutout, .half img {{ transform: {' '.join(tf)}; transform-origin: 50% 50%; }}")
    if hide_text:
        # Keep boxes and panels, drop only the glyphs, so the check sees what sits behind the letters.
        extra_css.append(".fit, .fit * { color: transparent !important; text-shadow: none !important; } "
                         "svg.abs { visibility: hidden !important; }")

    ctx = {
        "FIT_JS": (A.PARTIALS / "fit.js").read_text(),
        "PLATE_URL": plate.as_uri(), "FOCUS": focus or geo.get("plate_focus", "50% 50%"),
        "VARIANT": variant, "TX": tx, "TY": ty, "TW": tw, "TH": th,
        "STARBURST_SVG": starburst_svg(), "SUBTEXT": _esc(subtext or ""), "ARROW_SVG": "",
    }
    flags = {"starburst": accent == "starburst", "subtext": bool(subtext), variant: True}

    if template == "editorial_split_serif":
        seam = tx - 36
        ctx.update({"TEXT_HTML": lines_html(split_lines(text, "two")),
                    "SEAM_TOP": seam + 30, "SEAM_BOTTOM": seam - 50,
                    "SEAM_TOP_S": seam + 22, "SEAM_BOTTOM_S": seam - 58,
                    "CURVE_C1": seam - 80, "CURVE_C2": seam + 60,
                    "B1X": tx + tw - 150, "B2X": seam - 60})
    elif template == "editorial_split_condensed":
        side_left = variant == "left"
        if side_left:
            tx = W - tx - tw
            ctx["TX"] = tx
        ctx.update({"TEXT_HTML": lines_html(split_lines(text.upper(), "stack")),
                    "JUSTIFY": "flex-end" if side_left else "flex-start",
                    "ALIGN": "right" if side_left else "left",
                    "ICON_X": tx + tw - 100, "ICON_Y": ty + th + 40})
        if arrow is not False:
            if side_left:
                a0, a1, bend = (tx + tw * 0.44, ty + th + 20), (tx + tw + 24, ty + th + 122), 0.36
            else:
                a0, a1, bend = (tx + tw * 0.56, ty + th + 20), (tx - 18, ty + th + 122), -0.36
            ctx["ARROW_SVG"] = arrow_svg(_xy(arrow_from, a0), _xy(arrow_to, a1), bend, color or "#0E0E0E", 12.5)
            flags["arrow"] = True
            if accent != "none":
                ctx["ICON_Y"] = ty - 10
    elif template == "corner_banner":
        bh = ty + th + 20 + (44 if subtext else 0)
        ctx.update({"TEXT_HTML": _esc(re.sub(r"\s*/\s*", " ", text.strip())), "BX": tx - 40, "BW": W - (tx - 40) + 30,
                    "BH": bh, "BHG": bh + 90, "SUBY": ty + th + 2})
    elif template == "cinematic_bottom":
        variant, text_html = cinematic_text(text, variant, highlight)
        flags[variant] = True
        ctx["VARIANT"] = variant
        sub_h = 64 if subtext else 0
        ctx.update({"TEXT_HTML": text_html, "TH": th - sub_h, "SUB_Y": ty + th - sub_h,
                    "FIT_MAX": {"serif_duo": 150, "script_italic": 140, "play_stat": 104, "box": 100}.get(variant, 140),
                    "SCRIM_H": 380, "SCRIM_A": ".80" if variant != "play_stat" else ".62",
                    "SCRIM_A2": ".40" if variant != "play_stat" else ".26"})
    elif template == "script_callout":
        frame = 22 if variant == "frame" else 0
        ctx.update({"TEXT_HTML": lines_html(split_lines(text, "one" if len(text) <= 16 else "two")),
                    "FRAME": frame, "FRAME2": frame * 2, "HAND_FONT": "brush" if font == "brush" else "hand"})
        if arrow is not False:
            sz = geo["subject_zone"]
            a0, a1 = (tx + tw * 0.46, ty + th + 18), (sz[0] + sz[2] - 20, ty + th + 92)
            ctx["ARROW_SVG"] = arrow_svg(_xy(arrow_from, a0), _xy(arrow_to, a1), -0.18, color or "#FFF7E4", 7.5)
            flags["arrow"] = True
    elif template == "split_compare":
        parts = [p.strip() for p in re.split(r"\s*\|\s*|\s+vs\.?\s+", text, maxsplit=1, flags=re.I)]
        left_l, right_l = (parts + [""])[:2]
        top = variant == "top_bars"
        ctx.update({"LEFT": _esc(left_l.upper()), "RIGHT": _esc(right_l.upper()),
                    "LY": 26 if top else 588, "LH": 96 if top else 104, "LMAX": 80 if top else 88,
                    # bottom labels stop short of the duration badge on the right half
                    "LW": 600 if top else 400,
                    "PLATE_B_URL": Path(plate_b).expanduser().resolve().as_uri() if plate_b else ""})
        flags["plate_b"] = bool(plate_b)
        flags["single_plate"] = not plate_b
    elif template == "masthead_depth":
        cut_path = None
        if cutout and cutout != "none":
            cut_path = make_cutout(plate) if cutout == "auto" else Path(cutout).expanduser().resolve()
        if subtext:
            ctx["TY"] = max(ty, 94)
        ctx.update({"TEXT_HTML": _esc(text.strip().upper()), "KY": max(12, ctx["TY"] - 78),
                    "MAST_COLOR": color or A.PALETTE["coral"],
                    "CUTOUT_URL": cut_path.as_uri() if cut_path else ""})
        flags["cutout"] = bool(cut_path)

    base = (A.PARTIALS / "base.css").read_text()
    base = (base.replace("{{FONT_FACES}}", font_faces()).replace("{{EXTRA_CSS}}", "\n".join(extra_css))
            .replace("{{FOCUS}}", ctx["FOCUS"]))
    ctx["BASE_CSS"] = base
    doc = _fill(_apply_ifs(tpl_path.read_text(), flags), ctx)
    return doc, {"template": template, "variant": ctx["VARIANT"], "accent": accent,
                 "cutout": flags.get("cutout", False)}


def compose(plate: Path, archetype_id: str, text: str, out: Path, keep_html: bool = False,
            check: bool = False, **kw) -> dict:
    t0 = time.time()
    plate = Path(plate).expanduser().resolve()
    if not plate.exists():
        raise SystemExit(f"Plate not found: {plate}")
    out = Path(out).expanduser().resolve()
    doc, meta = build_html(plate, archetype_id, text, **kw)
    out.parent.mkdir(parents=True, exist_ok=True)
    report = None
    with tempfile.TemporaryDirectory(prefix="kaye-compose-") as tmp:
        html_path = Path(tmp) / "compose.html"
        html_path.write_text(doc)
        render_html(html_path, out, W, H)
        if keep_html:
            out.with_suffix(".html").write_text(doc)
        if check:
            bg_doc, _ = build_html(plate, archetype_id, text, hide_text=True, **kw)
            bg_html = Path(tmp) / "bg.html"
            bg_html.write_text(bg_doc)
            bg_png = render_html(bg_html, Path(tmp) / "bg.png", W, H)
            report = run_checks(_fit_report(html_path), bg_png)
    return {"out": str(out), "archetype": archetype_id, **meta,
            "seconds": round(time.time() - t0, 2), "check": report}


def _fit_report(html_path: Path) -> list[dict]:
    dom = dump_dom(html_path, W, H)
    m = re.search(r'<meta id="fit-report" content="([^"]*)"', dom)
    return json.loads(html.unescape(m.group(1))) if m else []


# --- checks --------------------------------------------------------------------
def _parse_rgb(css: str) -> tuple[int, int, int]:
    nums = [float(n) for n in re.findall(r"[\d.]+", css)[:3]]
    return tuple(int(n) for n in nums) if len(nums) == 3 else (0, 0, 0)


def _lum(rgb) -> float:
    def ch(c):
        c = c / 255
        return c / 12.92 if c <= 0.03928 else ((c + 0.055) / 1.055) ** 2.4
    r, g, b = rgb
    return 0.2126 * ch(r) + 0.7152 * ch(g) + 0.0722 * ch(b)


def contrast_ratio(a, b) -> float:
    la, lb = sorted((_lum(a), _lum(b)), reverse=True)
    return round((la + 0.05) / (lb + 0.05), 2)


def _overlap(r1, r2) -> int:
    x1, y1, w1, h1 = r1
    x2, y2, w2, h2 = r2
    return max(0, min(x1 + w1, x2 + w2) - max(x1, x2)) * max(0, min(y1 + h1, y2 + h2) - max(y1, y2))


def run_checks(fit: list[dict], bg_png: Path) -> dict:
    """Fit, duration-badge clearance, 168px legibility and contrast for every text block."""
    from PIL import Image, ImageStat

    bg = Image.open(bg_png).convert("RGB")
    blocks = []
    for f in fit:
        x, y, w, h = f["rect"]
        primary = f.get("role", "primary") == "primary"
        side_px = round(h / max(1, f.get("lines", 1)) * A.SIDEBAR_W / A.CANVAS_W, 1)
        box = (max(0, x), max(0, y), min(W, x + w), min(H, y + h))
        mean = tuple(int(v) for v in ImageStat.Stat(bg.crop(box)).mean[:3]) if box[2] > box[0] and box[3] > box[1] else (0, 0, 0)
        ratio = contrast_ratio(_parse_rgb(f.get("color", "")), mean)
        issues = []
        if not f["ok"]:
            issues.append("text does not fit its box")
        if f.get("min_hit"):
            issues.append("text hit its minimum size; shorten the words")
        if _overlap(f["rect"], A.DURATION_BADGE_ZONE):
            issues.append("text sits under the bottom-right duration badge")
        if primary and side_px < A.MIN_SIDEBAR_PX:
            issues.append(f"too small at 168px sidebar ({side_px}px line, need {A.MIN_SIDEBAR_PX})")
        if primary and ratio < 3.0:
            issues.append(f"low contrast against the background ({ratio}:1, need 3:1)")
        blocks.append({"id": f["id"], "role": f.get("role", "primary"), "size": f["size"],
                       "rect": f["rect"], "sidebar_line_px": side_px, "contrast": ratio,
                       "background": "#%02x%02x%02x" % mean, "issues": issues})
    return {"pass": bool(blocks) and all(not b["issues"] for b in blocks), "blocks": blocks,
            "badge_zone": list(A.DURATION_BADGE_ZONE)}
