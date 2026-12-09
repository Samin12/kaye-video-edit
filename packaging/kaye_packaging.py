#!/usr/bin/env python3
"""kaye_packaging: editorial titles, thumbnails and feed previews for YouTube tutorials.

Packaging comes first: lock the title, the thumbnail concept and the cold-open
promise before writing the script. This CLI covers the whole loop.

Commands
  titles    10 scored title options, each with paired thumbnail words and a mobile check
  list      the 7 editorial thumbnail archetypes and when to use each
  brief     an editable creative brief JSON with A/B/C concepts and image prompts
  compose   typeset a text-free plate into a finished 1280x720 thumbnail (about 1 to 2 s)
  preview   desktop (360px), mobile (390px) and sidebar (168px) feed cards with the duration badge

Needs Python 3.9+ with Pillow, and Chrome or Chromium (or Playwright) for compose and preview.
Run `python3 packaging/kaye_packaging.py <command> --help` for every flag.
"""

from __future__ import annotations

import argparse
import json
import sys
import textwrap
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import archetypes as A  # noqa: E402
from titles import generate_titles  # noqa: E402


def _wrap(s: str, indent: int = 6) -> str:
    return textwrap.fill(s, width=100, initial_indent=" " * indent, subsequent_indent=" " * indent)


def cmd_titles(a):
    opts = generate_titles(a.topic, tool=a.tool, proof=a.proof, time=a.time, famous=a.famous, count=a.count)
    if a.json:
        print(json.dumps(opts, indent=2, ensure_ascii=False))
        return
    print(f"Titles for: {a.topic}\n")
    for o in opts:
        mob = "fits mobile" if o["mobile_ok"] else f"truncates on mobile: \"{o['mobile_preview']}\""
        print(f"{o['option']:>2}. {o['title']}")
        print(f"      score {o['score']} · {o['chars']} chars · {mob}")
        print(f"      thumbnail: \"{o['thumb_text']}\" ({o['thumb_job']}, title overlap {o['overlap']:.0%})"
              f" · {o['archetype']}")
        if o["needs_input"]:
            print(f"      fill in with a real value: {', '.join(o['needs_input'])}")
        print()


def cmd_list(a):
    if a.json:
        print(json.dumps(A.ARCHETYPES, indent=2, ensure_ascii=False))
        return
    print("EDITORIAL THUMBNAIL ARCHETYPES (1280x720)\n")
    for i, ar in enumerate(A.ARCHETYPES, 1):
        r = ar["text_rules"]
        print(f"{i}. {ar['id']} · {ar['name']}")
        print(_wrap(f"lever: {ar['lever']} · variants: {', '.join(ar['variants'])} "
                    f"(default {ar['default_variant']})"))
        print(_wrap(f"text: {r['words']}, {r['case']}, {r['font']} (e.g. \"{r['example']}\")"))
        for u in ar["best_for"]:
            print(_wrap(f"best for: {u}"))
        print(_wrap(f"avoid: {ar['avoid']}"))
        print(_wrap(f"text box x,y,w,h: {ar['geometry']['text_box']} · subject zone: {ar['geometry']['subject_zone']}"))
        print()
    print(f"Every layout keeps the bottom-right {A.DURATION_BADGE_ZONE[2]}x{A.DURATION_BADGE_ZONE[3]} px "
          "clear for the duration badge. `compose --check` verifies it.")


def cmd_brief(a):
    from brief import build_brief

    b = build_brief(a.topic, archetype=a.archetype, thumb_text=a.thumb_text, subtext=a.subtext,
                    scene=a.scene, face_sheet=a.face_sheet, title=a.title, variant=a.variant,
                    tool=a.tool, proof=a.proof)
    text = json.dumps(b, indent=2, ensure_ascii=False)
    if not a.out:
        print(text)
        return
    out = Path(a.out).expanduser()
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(text + "\n")
    print(f"Brief written: {out.resolve()}")
    print(f"  title: {b['title']['recommended']} ({b['title']['chars']} chars)")
    print(f"  thumbnail: \"{b['thumbnail']['text']}\" · {b['archetype']['id']} / {b['thumbnail']['variant']}")
    print(f"  concepts: " + " | ".join(f"{c['concept']}: {c['archetype']}" for c in b["concepts"]))
    for c in b["thumbnail"]["simplicity_checks"]:
        if c != "ok":
            print(f"  check: {c}")
    for w in b["warnings"]:
        print(f"  warning: {w}", file=sys.stderr)
    if b["title"]["ban_check"]:
        print(f"  warning: title uses a banned shape: {', '.join(b['title']['ban_check'])}", file=sys.stderr)


def cmd_compose(a):
    from compositor import compose

    out = Path(a.out) if a.out else Path(a.plate).with_name(Path(a.plate).stem + f"_{a.archetype}.png")
    res = compose(
        Path(a.plate), a.archetype, a.text, out, keep_html=a.keep_html, check=a.check,
        subtext=a.subtext, accent=a.accent, variant=a.variant, highlight=a.highlight,
        plate_b=Path(a.plate_b) if a.plate_b else None, cutout=a.cutout, focus=a.focus,
        shift=a.shift, scale=a.scale, arrow=False if a.no_arrow else None,
        arrow_from=a.arrow_from, arrow_to=a.arrow_to, color=a.color, font=a.font,
    )
    if a.json:
        print(json.dumps(res, indent=2))
    else:
        print(f"wrote {res['out']} ({res['template']}/{res['variant']}, {res['seconds']}s)")
        if res["check"]:
            for b in res["check"]["blocks"]:
                state = "ok" if not b["issues"] else "; ".join(b["issues"])
                print(f"  {b['id']}: {b['size']}px, {b['sidebar_line_px']}px line at 168px, "
                      f"contrast {b['contrast']}:1 on {b['background']} · {state}")
            print("  check: PASS" if res["check"]["pass"] else "  check: FAIL")
    if a.check and res["check"] and not res["check"]["pass"]:
        sys.exit(1)


def cmd_preview(a):
    from preview import render_preview

    out = render_preview(a.thumb, a.title or ["Untitled"], Path(a.out), channel=a.channel,
                         duration=a.duration, meta=a.meta, theme=a.theme, benchmarks=a.benchmark,
                         bench_titles=a.benchmark_title, bench_durations=a.benchmark_duration)
    print(f"wrote feed preview {out}")


def build_parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(prog="kaye_packaging.py", description=__doc__,
                                 formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = ap.add_subparsers(dest="cmd", required=True, metavar="{titles,list,brief,compose,preview}")

    p = sub.add_parser("titles", help="10 scored titles with paired thumbnail words",
                       description="Generate scored editorial titles. Titles needing a number you did "
                                   "not give keep a [slot] and rank lower; never invent the value.")
    p.add_argument("--topic", required=True, help='what the video teaches, e.g. "Build a 45-second AI short film with one skill"')
    p.add_argument("--tool", help="the tool to name (default: detected from the topic)")
    p.add_argument("--proof", help='a real, verifiable proof, e.g. "1M views"')
    p.add_argument("--time", help='a real time frame, e.g. "2 Hours"')
    p.add_argument("--famous", help="the famous original, for the recreation formula")
    p.add_argument("--count", type=int, default=10)
    p.add_argument("--json", action="store_true")
    p.set_defaults(fn=cmd_titles)

    p = sub.add_parser("list", help="the 7 archetypes and best-fit rules",
                       description="Print the 7 editorial thumbnail archetypes, their geometry and when to use each.")
    p.add_argument("--json", action="store_true")
    p.set_defaults(fn=cmd_list)

    p = sub.add_parser("brief", help="creative brief JSON with A/B/C concepts and prompts",
                       description="Write an editable creative brief: title, thumbnail words, geometry, "
                                   "scene, three different concepts, and native + hybrid image prompts.")
    p.add_argument("--topic", required=True)
    p.add_argument("--archetype", default="auto", help=f"auto or one of: {', '.join(A.ids())}")
    p.add_argument("--thumb-text", help='2 to 4 words; "/" breaks a line, "|" splits compare labels')
    p.add_argument("--subtext", help="small kicker (masthead_depth, cinematic_bottom)")
    p.add_argument("--scene", help="the one tactile moment that visibly transforms")
    p.add_argument("--face-sheet", help="path to the creator's face reference sheet (any creator)")
    p.add_argument("--title", help="force the title")
    p.add_argument("--variant", help="template variant (see list)")
    p.add_argument("--tool")
    p.add_argument("--proof")
    p.add_argument("--out", help="write the brief here (else print it)")
    p.set_defaults(fn=cmd_brief)

    p = sub.add_parser("compose", help="typeset a plate into a 1280x720 thumbnail",
                       description="Set real type over a text-free plate. No image-model calls.")
    p.add_argument("--plate", required=True, help="the photo plate (any size; cropped to 16:9)")
    p.add_argument("--archetype", required=True, choices=A.ids())
    p.add_argument("--text", required=True, help='"/" or a newline forces a line break, "|" splits labels')
    p.add_argument("--subtext")
    p.add_argument("--variant")
    p.add_argument("--accent", choices=A.ACCENTS, default="none", help="optional coral starburst accent")
    p.add_argument("--highlight", help="words to colour yellow (cinematic_bottom)")
    p.add_argument("--plate-b", help="second plate for split_compare")
    p.add_argument("--cutout", help="masthead_depth: auto (macOS Vision) | none | path to an RGBA PNG")
    p.add_argument("--focus", help='object-position, e.g. "30%% 50%%"')
    p.add_argument("--shift", help="move the plate: dx,dy in px (negative values need =, e.g. --shift=-40,0)")
    p.add_argument("--scale", type=float, help="zoom the plate, e.g. 1.1")
    p.add_argument("--no-arrow", action="store_true")
    p.add_argument("--arrow-from", help="x,y")
    p.add_argument("--arrow-to", help="x,y")
    p.add_argument("--color", help="accent colour for the arrow or the sans masthead")
    p.add_argument("--font", choices=["hand", "brush"], help="script_callout handwriting")
    p.add_argument("--keep-html", action="store_true", help="save the filled HTML next to the PNG")
    p.add_argument("--check", action="store_true",
                   help="fit, duration-badge, 168px legibility and contrast checks (exit 1 on fail)")
    p.add_argument("--out")
    p.add_argument("--json", action="store_true")
    p.set_defaults(fn=cmd_compose)

    p = sub.add_parser("preview", help="desktop / mobile / sidebar feed preview",
                       description="Render candidates at true feed sizes with the duration badge.")
    p.add_argument("--thumb", action="append", required=True, help="repeat for A/B/C")
    p.add_argument("--title", action="append", help="repeat, paired with --thumb in order")
    p.add_argument("--duration", default="17:05", help='badge text, e.g. "17:05"')
    p.add_argument("--channel", default="Your Channel")
    p.add_argument("--meta", default="New video", help='the line under the channel name')
    p.add_argument("--benchmark", action="append", help="optional image to compare against (one you have rights to)")
    p.add_argument("--benchmark-title", action="append")
    p.add_argument("--benchmark-duration", action="append")
    p.add_argument("--theme", choices=["dark", "light"], default="dark")
    p.add_argument("--out", default="feed_preview.png")
    p.set_defaults(fn=cmd_preview)
    return ap


def main(argv=None):
    a = build_parser().parse_args(argv)
    a.fn(a)


if __name__ == "__main__":
    main()
