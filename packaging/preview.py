"""YouTube feed preview sheet.

Shows each candidate thumbnail and title the way viewers meet them: a desktop
home-feed card (360px wide), a mobile feed card (390px phone width) and the
sidebar / up-next row (168px wide), each with the duration badge where YouTube
draws it. Optional `--benchmark <img>` images (your own past winners, or any
image you have the right to use) sit next to the candidates for comparison.
Nothing is bundled and nothing is downloaded.
"""

from __future__ import annotations

import html
import tempfile
from pathlib import Path

from compositor import render_html

THEMES = {
    "dark": {"bg": "#0f0f0f", "fg": "#f1f1f1", "muted": "#aaaaaa", "rule": "#272727", "tag": "#272727"},
    "light": {"bg": "#ffffff", "fg": "#0f0f0f", "muted": "#606060", "rule": "#e5e5e5", "tag": "#f2f2f2"},
}


def _esc(s: str) -> str:
    return html.escape(s or "", quote=True)


def _avatar(channel: str, size: int) -> str:
    letter = (channel.strip() or "?")[0].upper()
    return (f'<div class="av" style="width:{size}px;height:{size}px;font-size:{size * .45:.0f}px">'
            f"{_esc(letter)}</div>")


def build_items(thumbs, titles, channel, duration, meta, benchmarks, bench_titles, bench_durations):
    items = []
    for i, t in enumerate(thumbs):
        p = Path(t).expanduser().resolve()
        if not p.exists():
            raise SystemExit(f"Thumbnail not found: {p}")
        title = titles[i] if i < len(titles) else (titles[-1] if titles else "Untitled")
        items.append({"kind": "candidate", "tag": f"Candidate {chr(65 + i)}", "thumb": p.as_uri(),
                      "title": title, "channel": channel, "meta": meta, "duration": duration})
    for i, b in enumerate(benchmarks or []):
        p = Path(b).expanduser().resolve()
        if not p.exists():
            raise SystemExit(f"Benchmark not found: {p}")
        items.append({"kind": "bench", "tag": f"Benchmark {i + 1}", "thumb": p.as_uri(),
                      "title": bench_titles[i] if i < len(bench_titles) else p.stem.replace("_", " "),
                      "channel": "Benchmark", "meta": "for comparison",
                      "duration": bench_durations[i] if i < len(bench_durations) else duration})
    return items


def render_preview(thumbs: list[str], titles: list[str], out: Path, channel: str = "Your Channel",
                   duration: str = "17:05", meta: str = "New video", theme: str = "dark",
                   benchmarks: list[str] | None = None, bench_titles: list[str] | None = None,
                   bench_durations: list[str] | None = None) -> Path:
    items = build_items(thumbs, titles, channel, duration, meta, benchmarks or [],
                        bench_titles or [], bench_durations or [])
    c = THEMES.get(theme, THEMES["dark"])
    n = len(items)
    desk_w = n * 360 + (n - 1) * 24
    mobile = [i for i in items if i["kind"] == "candidate"] + [i for i in items if i["kind"] == "bench"][:1]
    mob_w = len(mobile) * 390 + (len(mobile) - 1) * 28
    side_w = 402
    page_w = max(desk_w, mob_w + 56 + side_w) + 96

    def tag(it, cls="tag"):
        return f'<div class="{cls} {"tag-b" if it["kind"] == "bench" else "tag-c"}">{_esc(it["tag"])}</div>'

    def desk(it):
        return f"""<div class="dcard">{tag(it)}
          <div class="th" style="width:360px;height:202px;border-radius:12px"><img src="{it['thumb']}" alt="">
            <span class="dur">{_esc(it['duration'])}</span></div>
          <div class="info">{_avatar(it['channel'], 36)}
            <div><div class="t t-desk">{_esc(it['title'])}</div>
            <div class="m">{_esc(it['channel'])}</div><div class="m">{_esc(it['meta'])}</div></div></div></div>"""

    def mob(it):
        return f"""<div class="phone">{tag(it)}<div class="screen">
            <div class="th" style="width:390px;height:219px"><img src="{it['thumb']}" alt="">
              <span class="dur">{_esc(it['duration'])}</span></div>
            <div class="info mob">{_avatar(it['channel'], 36)}
              <div><div class="t t-mob">{_esc(it['title'])}</div>
              <div class="m">{_esc(it['channel'])} · {_esc(it['meta'])}</div></div></div></div></div>"""

    def side(it):
        return f"""<div class="srow">
          <div class="th" style="width:168px;height:94px;border-radius:8px;flex:none"><img src="{it['thumb']}" alt="">
            <span class="dur dur-s">{_esc(it['duration'])}</span></div>
          <div><div class="t t-side">{_esc(it['title'])}</div><div class="m">{_esc(it['channel'])}</div>
          <div class="m">{_esc(it['meta'])}</div>{tag(it, 'mini')}</div></div>"""

    n_c = sum(1 for i in items if i["kind"] == "candidate")
    n_b = n - n_c
    sub = f"{n_c} candidate{'s' if n_c != 1 else ''}"
    if n_b:
        sub += f" and {n_b} benchmark{'s' if n_b != 1 else ''}"
    sub += f" at true display sizes · {theme} theme · duration badge where YouTube draws it"

    doc = f"""<!doctype html><html><head><meta charset="utf-8"><style>
    * {{ box-sizing: border-box; }}
    html, body {{ margin: 0; background: {c['bg']}; color: {c['fg']};
      font-family: Roboto, "Helvetica Neue", Helvetica, Arial, sans-serif; -webkit-font-smoothing: antialiased; }}
    .page {{ width: {page_w}px; padding: 36px 48px 40px; }}
    h1 {{ font: 700 26px/1.2 "Helvetica Neue", Arial, sans-serif; margin: 0 0 6px; }}
    .sub {{ color: {c['muted']}; font-size: 15px; margin-bottom: 26px; }}
    h2 {{ font: 600 13px/1 "Helvetica Neue", Arial, sans-serif; letter-spacing: .08em; text-transform: uppercase;
      color: {c['muted']}; margin: 0 0 14px; padding-top: 18px; border-top: 1px solid {c['rule']}; }}
    .row {{ display: flex; gap: 24px; align-items: flex-start; margin-bottom: 28px; }}
    .th {{ position: relative; overflow: hidden; background: #222; }}
    .th img {{ width: 100%; height: 100%; object-fit: cover; display: block; }}
    .dur {{ position: absolute; right: 8px; bottom: 8px; background: rgba(0,0,0,.8); color: #fff;
      font: 500 12px/1 Roboto, "Helvetica Neue", Arial, sans-serif; padding: 3px 4px; border-radius: 4px; }}
    .dur-s {{ right: 4px; bottom: 4px; font-size: 11px; padding: 2px 3px; }}
    .dcard {{ width: 360px; }}
    .info {{ display: flex; gap: 12px; margin-top: 12px; }}
    .info.mob {{ padding: 12px 12px 16px; margin: 0; }}
    .av {{ border-radius: 50%; flex: none; background: #c2552f; color: #fff; display: flex; align-items: center;
      justify-content: center; font-weight: 600; }}
    .t {{ font-weight: 500; display: -webkit-box; -webkit-box-orient: vertical; overflow: hidden; }}
    .t-desk {{ font-size: 16px; line-height: 22px; -webkit-line-clamp: 2; margin-bottom: 4px; }}
    .t-mob {{ font-size: 15px; line-height: 21px; -webkit-line-clamp: 2; margin-bottom: 4px; }}
    .t-side {{ font-size: 14px; line-height: 20px; -webkit-line-clamp: 2; margin-bottom: 4px; }}
    .m {{ color: {c['muted']}; font-size: 14px; line-height: 20px; }}
    .srow .m {{ font-size: 12px; line-height: 18px; }}
    .tag {{ display: inline-block; font: 600 12px/1 "Helvetica Neue", Arial, sans-serif; padding: 6px 9px; border-radius: 6px; margin-bottom: 10px; }}
    .tag-c {{ background: #F26B3A; color: #fff; }}
    .tag-b {{ background: {c['tag']}; color: {c['muted']}; }}
    .mini {{ display: inline-block; font: 600 10px/1 "Helvetica Neue", Arial, sans-serif; padding: 4px 6px; border-radius: 4px; margin-top: 6px; }}
    .phone {{ width: 390px; }}
    .screen {{ width: 390px; border: 1px solid {c['rule']}; border-radius: 18px; overflow: hidden; }}
    .bottom {{ display: flex; gap: 56px; align-items: flex-start; }}
    .mobrow {{ display: flex; gap: 28px; }}
    .side {{ width: {side_w}px; }}
    .srow {{ display: flex; gap: 10px; margin-bottom: 12px; width: {side_w}px; }}
    </style></head><body><div class="page">
      <h1>Feed preview</h1>
      <div class="sub">{_esc(sub)}</div>
      <h2>Desktop home feed · 360px</h2>
      <div class="row">{''.join(desk(i) for i in items)}</div>
      <div class="bottom">
        <div><h2>Mobile feed · 390px</h2><div class="mobrow">{''.join(mob(i) for i in mobile)}</div></div>
        <div class="side"><h2>Sidebar / up next · 168px</h2>{''.join(side(i) for i in items)}</div>
      </div>
    </div><script>(document.fonts ? document.fonts.ready : Promise.resolve()).then(function () {{
      document.body.dataset.ready = "1"; }});</script></body></html>"""

    out = Path(out).expanduser().resolve()
    with tempfile.TemporaryDirectory(prefix="kaye-preview-") as tmp:
        hp = Path(tmp) / "preview.html"
        hp.write_text(doc)
        render_html(hp, out, page_w, 2000)
    _trim_bottom(out, c["bg"])
    return out


def _trim_bottom(path: Path, bg_hex: str, margin: int = 36) -> None:
    from PIL import Image

    bg = tuple(int(bg_hex[i:i + 2], 16) for i in (1, 3, 5))
    with Image.open(path) as im:
        rgb = im.convert("RGB")
    w, h = rgb.size
    px = rgb.load()
    last = 0
    for y in range(h - 1, -1, -4):
        if any(sum(abs(px[x, y][k] - bg[k]) for k in range(3)) > 24 for x in range(0, w, 6)):
            last = y
            break
    rgb.crop((0, 0, w, min(h, last + margin))).save(path)
