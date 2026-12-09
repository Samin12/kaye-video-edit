// Shrinks every [data-fit] element until it sits fully inside its .fitbox parent
// (binary search on font-size), then writes a report the CLI reads with --check:
// fitted size, rendered rectangle, line count, text colour and role.
(async function () {
  try { await document.fonts.ready; } catch (e) {}
  const report = [];
  document.querySelectorAll("[data-fit]").forEach((el) => {
    const box = el.closest(".fitbox") || el.parentElement;
    const max = parseFloat(el.dataset.max || "160");
    const min = parseFloat(el.dataset.min || "20");
    const bw = box.clientWidth, bh = box.clientHeight;
    const fits = (s) => {
      el.style.fontSize = s + "px";
      const r = el.getBoundingClientRect();
      const b = box.getBoundingClientRect();
      return r.width <= b.width + 0.5 && r.height <= b.height + 0.5;
    };
    let lo = min, hi = max, best = min;
    if (fits(max)) { best = max; }
    else {
      for (let i = 0; i < 18; i++) {
        const mid = (lo + hi) / 2;
        if (fits(mid)) { best = mid; lo = mid; } else { hi = mid; }
      }
    }
    const ok = fits(best);
    const r = el.getBoundingClientRect();
    const inCanvas = r.left >= -0.5 && r.top >= -0.5 && r.right <= 1280.5 && r.bottom <= 720.5;
    const lines = Math.max(1, el.querySelectorAll(".line").length);
    report.push({
      id: el.id || el.className, role: el.dataset.role || "primary",
      size: Math.round(best * 10) / 10, ok: ok && inCanvas, min_hit: best <= min + 0.01,
      rect: [Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height)],
      lines: lines, color: getComputedStyle(el).color,
    });
  });
  if (typeof window.afterFit === "function") { try { window.afterFit(); } catch (e) {} }
  const meta = document.createElement("meta");
  meta.id = "fit-report";
  meta.setAttribute("content", JSON.stringify(report));
  document.head.appendChild(meta);
  document.body.dataset.ready = "1";
})();
