"""stills.py [ID…]: takes the still picture of every page of the landing page's day, or of the pages named.

The lake itself draws them (`src/lib/tailscode-lake.ts`) in a headless Chromium on the graphics card, each cut as
`src/lib/tailscode-still.ts` says, which `src/components/tailscode/Backdrop.astro` places it by. Run it after the
stage, its pictures or a page's view changed, then `node scripts/generate-picture-revisions.mjs`.
"""

import functools
import http.server
import json
import pathlib
import subprocess
import sys
import tempfile
import threading

from PIL import Image
from playwright.sync_api import sync_playwright

SITE = pathlib.Path(__file__).resolve().parents[2]
STAGE = SITE / "public/screenshots/tailscode/stage"
SEEN = {"wide": (67, 34), "tall": (26, 46)}

PAGE = """<!doctype html><style>html,body{margin:0;background:#000}canvas{display:block;width:100vw;height:100vh}</style>
<canvas></canvas><script type="module">
import { openLake } from '/lake.js';
window.shoot = async (first) => {
  const [width, height] = [innerWidth, innerHeight];
  const window = { width, height, tall: height, ratio: 1 };
  const files = { base: '/stage', revisions: {} };
  const lake = await openLake(document.querySelector('canvas'), { window, first, files, anyway: true });
  lake.rest(true);
  lake.look({ from: first, to: first, part: 0 });
  await new Promise((done) => setTimeout(done, 200));
};
window.here = true;
</script>"""


def pages(scratch):
    """Every page of the day and the morning after, as the page itself has them: its name and, for each shape, the view
    it ends in and how its picture is cut. Read out of the TypeScript by esbuild and node."""
    ask = scratch / "ask.ts"
    ask.write_text(f"""
import {{ after, day }} from '{SITE}/src/data/tailscode-day.ts';
import {{ cut }} from '{SITE}/src/lib/tailscode-still.ts';
const said = [...day, after].map(({{ id, views, tall }}) => {{
  const last = views.length - 1;
  const seen = {{ wide: views[last], tall: {{ ...views[last], ...tall[last] }} }};
  return {{ id, shapes: Object.entries(seen).map(([shape, view]) => ({{ shape, view, ...cut(view, shape) }})) }};
}});
console.log(JSON.stringify(said));
""")
    bundle(ask, scratch / "ask.mjs")
    said = subprocess.run(["node", scratch / "ask.mjs"], check=True, capture_output=True, text=True)
    return json.loads(said.stdout)


def bundle(source, out):
    subprocess.run(
        [SITE / "node_modules/.bin/esbuild", source, "--bundle", "--format=esm", "--alias:@data=./src/data",
         f"--outfile={out}", "--log-level=error"], check=True, cwd=SITE)


class Files(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".avif": "image/avif"}

    def log_message(self, *_):
        pass


def main(wanted):
    with tempfile.TemporaryDirectory() as folder:
        scratch = pathlib.Path(folder)
        bundle(SITE / "src/lib/tailscode-lake.ts", scratch / "lake.js")
        (scratch / "index.html").write_text(PAGE)
        (scratch / "stage").symlink_to(STAGE)
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Files, directory=folder))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        (STAGE / "still").mkdir(exist_ok=True)
        with sync_playwright() as play:
            chrome = play.chromium.launch(
                channel="chromium", headless=True,
                args=["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--enable-gpu"])
            for hour in pages(scratch):
                if wanted and hour["id"] not in wanted:
                    continue
                for made in hour["shapes"]:
                    shape, width, height, per = (made[key] for key in ("shape", "width", "height", "per"))
                    across, high = SEEN[shape]
                    view = {**made["view"], "zoom": per / max(height / high, width / across), "rise": made["sky"] * per / height}
                    if shape == "wide":
                        view["az"] = 10
                    page = chrome.new_page(viewport={"width": width, "height": height})
                    page.goto(f"http://127.0.0.1:{server.server_address[1]}/")
                    page.wait_for_function("window.here")
                    page.evaluate("(view) => window.shoot(view)", view)
                    shot = scratch / "shot.png"
                    page.screenshot(path=shot)
                    page.close()
                    out = STAGE / "still" / f"{hour['id']}-{shape}.avif"
                    Image.open(shot).convert("RGB").save(out, quality=58, speed=4)
                    print(out.name, out.stat().st_size // 1024, "KB")
            chrome.close()


main(sys.argv[1:])
