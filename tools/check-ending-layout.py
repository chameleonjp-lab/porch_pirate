"""Run with Python Playwright and its Chromium and WebKit browsers installed."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from os import getenv
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SIZES = [(1920, 1080), (1366, 768), (3440, 1440), (1000, 300), (720, 240),
         (555, 335), (554, 334), (500, 420), (320, 240), (390, 844),
         (874, 402), (402, 874), (320, 568), (430, 932), (800, 800)]


class StaticFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(page, origin):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(origin) else r.abort())
    page.add_init_script("""// Use a fresh, muted save. Step only the ending, leaving resize events live.
      localStorage.setItem('porch-paint-trap:v1','[9,26,50121,308,64,0,0,28,-25]');
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = cb => {
        if (cb.name !== 'tick') return raf(cb);
        window.started ??= performance.now();
        window.seek = t => cb(started + 1000*t);
        return -1;
      };
      Object.defineProperty(navigator, 'canShare', {value: () => false});
      HTMLAnchorElement.prototype.click = function(){window.downloaded = this.href};
    """)
    page.goto(origin)
    page.wait_for_function("!document.querySelector('#begin').disabled")

    def inspect_sizes(script):
        for w, h in SIZES:
            page.set_viewport_size({"width": w, "height": h})
            page.wait_for_function("""([w,h]) => {
              const size = k => parseFloat(document.documentElement.style.getPropertyValue('--view-'+k));
              return size('w') === w && size('h') === h;
            }""", arg=[w, h])
            assert page.evaluate("""() => {
              const box = q => document.querySelector(q).getBoundingClientRect();
              const inside = r => r.left >= 0 && r.right <= innerWidth+.1 &&
                r.top >= 0 && r.bottom <= innerHeight+.1 && r.width > 0;
            """ + script + "}"), (page.context.browser.browser_type.name, w, h, script)

    inspect_sizes("""
      const items = ['#language','#sound','#shareHome','#start-title','#kit',
                     '#begin','#openShop','#rules','#otherGames'].map(box);
      return items.every((a,i) => inside(a) && items.slice(i+1).every(b =>
        a.bottom <= b.top+1 || b.bottom <= a.top+1 || a.right <= b.left+1 || b.right <= a.left+1));
    """)
    page.locator("#begin").click()
    page.wait_for_function("!!window.seek && !!document.querySelector('.finale-film')")
    page.evaluate("seek(9)")
    inspect_sizes("""
      const stage = document.querySelector('.finale-stage');
      stage.scrollTop = 5000;
      const film = box('.finale-film'), cap = box('.finale-caption');
      return !stage.scrollTop && inside(cap) && Math.abs(film.width-film.height) < .1 &&
        film.top + .277*film.height >= 0 && film.top + .80*film.height <= cap.top;
    """)
    page.evaluate("seek(13); seek(16); seek(20)")
    page.keyboard.press("Enter")
    page.locator(".finale-picture canvas").wait_for()
    page.evaluate("window.card = document.querySelector('.finale-picture canvas').toDataURL()")
    page.locator(".finale-actions button").first.click()
    assert page.evaluate("downloaded === card")
    inspect_sizes("""
      const pic = box('.finale-picture canvas'), buttons = box('.finale-actions');
      return inside(pic) && inside(buttons) && inside(box('.finale-note')) &&
        Math.abs(pic.width-1.5*pic.height) < 1 && buttons.top >= pic.bottom;
    """)
    assert page.evaluate("card === document.querySelector('.finale-picture canvas').toDataURL()")
    page.keyboard.press("Tab")
    page.keyboard.press("Space")
    page.locator(".finale").wait_for(state="detached")
    assert "26" in page.locator("#begin").inner_text()
    assert not errors, errors


if __name__ == "__main__":
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(StaticFiles, directory=ROOT)) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as p:
            for engine in (p.chromium, p.webkit):
                with engine.launch(executable_path=getenv(engine.name.upper()+"_PATH")) as browser:
                    check(browser.new_page(locale="ja-JP"), f"http://127.0.0.1:{server.server_port}/")
                    print(engine.name, len(SIZES), "sizes passed")
        server.shutdown()
