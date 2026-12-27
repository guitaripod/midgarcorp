"""stills.py [ID…]: takes the still picture of every stop on Solar Beam's landing page, or of the stops named.

The live stage itself draws them (`src/lib/cosmos/stage.ts`) in a headless Chromium on the graphics card, at the sizes
`src/lib/solarbeam-still.ts` gives, and `src/components/solarbeam/Backdrop.astro` shows them until the live one is up.
`night` is the ending: the reader's sky with the town's light gone. Run it after the stage or its pictures changed, then
`node scripts/generate-picture-revisions.mjs`.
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
STAGE = SITE / "public/screenshots/solarbeam/stage"

TOLD = {"launches": 6.2, "time": 9.6}
"""How long after its page is come to a picture is taken, where something happens on it."""

PAGE = """<!doctype html><style>html,body{margin:0;background:#000}canvas{display:block;width:100vw;height:100vh}</style>
<canvas data-anyway="1"></canvas><script type="module">
import { startStage } from '/stage.js';
window.shoot = async (at, told, bare) => {
  const stage = await startStage(document.querySelector('canvas'), (file) => '/stage/' + file, {
    zone: 'America/New_York', now: new Date('2026-12-28T03:00:00Z'), clock: 24, still: true,
  });
  await stage.ready(at);
  stage.bare(bare);
  stage.show(at, told);
  await new Promise((done) => setTimeout(done, 500));
  stage.show(at, told);
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
};
window.here = true;
</script>"""


def bundle(source, out):
    subprocess.run(
        [SITE / "node_modules/.bin/esbuild", source, "--bundle", "--format=esm", "--alias:@data=./src/data",
         f"--outfile={out}", "--log-level=error"], check=True, cwd=SITE)


def asked(scratch):
    """The stops in their order and the two sizes, out of the TypeScript."""
    ask = scratch / "ask.ts"
    ask.write_text(f"""
import {{ way }} from '{SITE}/src/data/solarbeam-way.ts';
import {{ STILLS }} from '{SITE}/src/lib/solarbeam-still.ts';
console.log(JSON.stringify({{ stops: way.map(({{ id }}) => id), sizes: STILLS }}));
""")
    bundle(ask, scratch / "ask.mjs")
    return json.loads(subprocess.run(["node", scratch / "ask.mjs"], check=True, capture_output=True, text=True).stdout)


class Files(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map, ".avif": "image/avif"}

    def log_message(self, *_):
        pass


def main(wanted):
    with tempfile.TemporaryDirectory() as folder:
        scratch = pathlib.Path(folder)
        bundle(SITE / "src/lib/cosmos/stage.ts", scratch / "stage.js")
        (scratch / "index.html").write_text(PAGE)
        (scratch / "stage").symlink_to(STAGE)
        plan = asked(scratch)
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Files, directory=folder))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        (STAGE / "still").mkdir(exist_ok=True)
        with sync_playwright() as play:
            chrome = play.chromium.launch(
                channel="chromium", headless=True,
                args=["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--enable-gpu"])
            for number, name in enumerate([*plan["stops"], "night"]):
                if wanted and name not in wanted:
                    continue
                at, bare = (0, 1) if name == "night" else (number, 0)
                for shape, size in plan["sizes"].items():
                    window = chrome.new_page(viewport=size)
                    window.on("pageerror", lambda error: print("!", error))
                    window.goto(f"http://127.0.0.1:{server.server_port}/")
                    window.wait_for_function("window.here")
                    window.evaluate("([at, told, bare]) => window.shoot(at, told, bare)", [at, TOLD.get(name, 3), bare])
                    shot = scratch / "shot.png"
                    window.screenshot(path=shot)
                    window.close()
                    out = STAGE / "still" / f"{name}-{shape}.avif"
                    Image.open(shot).convert("RGB").save(scratch / "still.png")
                    subprocess.run(["avifenc", "-q", "52", "-s", "3", "-y", "420", "-d", "10", scratch / "still.png", out],
                                   check=True, stdout=subprocess.DEVNULL)
                    print(out.name, out.stat().st_size // 1024, "KB")
            chrome.close()
        server.shutdown()


main(sys.argv[1:])
