"""Render each route at several viewports and report content that is clipped
by an overflow:hidden ancestor with no scroll container able to reveal it."""
import json, sys
from playwright.sync_api import sync_playwright

BASE = "http://localhost:5199"
OUT = sys.argv[1]
VIEWPORTS = [(1920, 1080), (1536, 864), (1440, 900), (1366, 657), (1366, 768), (1280, 720), (1024, 768), (768, 1024), (390, 844)]
ROUTES = ["/", "/calendar", "/screener", "/tracker", "/settings", "/strategy-lab",
          "/square-studio", "/square-studio#news", "/square-studio#analysis",
          "/square-studio#schedule", "/square-studio#prompt", "/square-studio#history",
          "/admin", "/docs"]

USER = {"id": "u1", "email": "a@b.c", "username": "admin", "role": "admin",
        "display_name": "admin", "is_verified": True, "email_verified": True}

JS = r"""
() => {
  const vw = innerWidth, vh = innerHeight, TOL = 4;
  const sc = getComputedStyle(document.scrollingElement);
  const docScrollY = document.scrollingElement.scrollHeight > vh + 2;
  const docScrollX = document.scrollingElement.scrollWidth > vw + 2;
  const desc = (e) => {
    let s = e.tagName.toLowerCase();
    if (e.id) s += '#' + e.id;
    const cls = (e.getAttribute('class') || '').split(/\s+/).slice(0, 6).join('.');
    if (cls) s += '.' + cls;
    const txt = (e.innerText || e.getAttribute('aria-label') || e.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 50);
    return s + (txt ? `  "${txt}"` : '');
  };
  const isScroll = (v) => v === 'auto' || v === 'scroll' || v === 'overlay';
  const results = [];
  const flagged = new Set();
  const all = [...document.querySelectorAll('#main *, body > div *')];
  for (const el of all) {
    const r = el.getBoundingClientRect();
    if (r.width < 8 || r.height < 8) continue;
    const st = getComputedStyle(el);
    if (st.visibility === 'hidden' || st.position === 'fixed') continue;
    // skip if an ancestor already flagged (report outermost only)
    let anc = el.parentElement, skip = false;
    while (anc) { if (flagged.has(anc)) { skip = true; break; } anc = anc.parentElement; }
    if (skip) continue;
    let box = {t: r.top, b: r.bottom, l: r.left, rr: r.right};
    let p = el.parentElement, clippedBy = null, hiddenY = 0, hiddenX = 0;
    while (p && p !== document.documentElement) {
      const ps = getComputedStyle(p);
      const pr = p.getBoundingClientRect();
      const oy = ps.overflowY, ox = ps.overflowX;
      if (ps.position === 'fixed') break;
      if (oy !== 'visible') {
        if (isScroll(oy)) { box.t = Math.max(box.t, pr.top); box.b = Math.min(box.b, pr.bottom); box.t = pr.top > box.t ? pr.top : box.t; box = {...box, t: pr.top, b: pr.bottom}; }
        else {
          const hy = Math.max(0, pr.top - box.t) + Math.max(0, box.b - pr.bottom);
          if (hy > TOL) { clippedBy = p; hiddenY = hy; break; }
        }
      }
      if (ox !== 'visible') {
        if (isScroll(ox)) { box = {...box, l: pr.left, rr: pr.right}; }
        else {
          const hx = Math.max(0, pr.left - box.l) + Math.max(0, box.rr - pr.right);
          if (hx > TOL) { clippedBy = p; hiddenX = hx; break; }
        }
      }
      p = p.parentElement;
    }
    if (!clippedBy) {
      const hy = docScrollY ? 0 : Math.max(0, box.b - vh);
      const hx = docScrollX ? 0 : Math.max(0, box.rr - vw);
      if (hy > TOL || hx > TOL) { clippedBy = 'viewport'; hiddenY = hy; hiddenX = hx; }
    }
    if (clippedBy) {
      flagged.add(el);
      results.push({el: desc(el), by: clippedBy === 'viewport' ? 'viewport' : desc(clippedBy).slice(0, 120),
        size: `${Math.round(r.width)}x${Math.round(r.height)}`,
        hiddenY: Math.round(hiddenY), hiddenX: Math.round(hiddenX),
        pctY: Math.round(100 * hiddenY / r.height), pctX: Math.round(100 * hiddenX / r.width)});
    }
  }
  return results;
}
"""


def main():
    report = {}
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        for (w, h) in VIEWPORTS:
            ctx = browser.new_context(viewport={"width": w, "height": h})
            ctx.add_init_script("localStorage.setItem('veltrix_auth_session', JSON.stringify({state:{user:%s,accessToken:'x',refreshToken:'y'},version:0}))" % json.dumps(USER))
            page = ctx.new_page()
            page.route("**/api/auth/refresh", lambda route: route.fulfill(
                status=200, content_type="application/json",
                body=json.dumps({"user": USER, "access_token": "x", "refresh_token": "y", "token_type": "bearer"})))
            for route in ROUTES:
                path, _, frag = route.partition("#")
                page.goto(BASE + path, wait_until="domcontentloaded")
                page.wait_for_timeout(3500)
                if frag in ("news", "analysis"):
                    label = {"news": "Square News", "analysis": "Token Analysis"}[frag]
                    page.get_by_text(label, exact=True).first.click()
                    page.wait_for_timeout(1500)
                elif frag:
                    page.locator("nav button").filter(has_text={"schedule": "Schedule", "prompt": "Prompt", "history": "History"}[frag]).first.click()
                    page.wait_for_timeout(1500)
                res = page.evaluate(JS)
                key = f"{w}x{h} {route}"
                report[key] = {"url": page.url, "clipped": res}
                page.screenshot(path=f"{OUT}/shot_{w}x{h}_{route.strip('/').replace('/', '_').replace('#', '-') or 'home'}.png")
                print(key, page.url, len(res), flush=True)
            ctx.close()
        browser.close()
    with open(f"{OUT}/clip_report.json", "w", encoding="utf-8") as f:
        json.dump(report, f, indent=1, ensure_ascii=False)


main()
