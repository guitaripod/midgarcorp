"""stills.py [NAME…]: takes the still pictures of Solar Beam's pages, or the ones named.

The live stage itself draws them (`src/lib/cosmos/stage.ts`) in a headless Chromium on the graphics card, as
`src/lib/solarbeam-still.ts` asks. A stop of the way gets two, one for each shape of window, which
`src/components/solarbeam/Backdrop.astro` shows until the live one is up; `night` is the ending, the reader's sky with
the town's light gone. A plate, named `plate/NAME`, stands behind the devices on the tour. Run it after the stage or its
pictures changed, then `node scripts/generate-picture-revisions.mjs`.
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
window.shoot = async ({ at, told, bare, calm }) => {
  const stage = await startStage(document.querySelector('canvas'), (file) => '/stage/' + file, {
    zone: 'America/New_York', now: new Date('2026-12-28T03:00:00Z'), clock: 24, still: true, calm,
  });
  await stage.ready(Math.floor(at));
  await stage.ready(Math.ceil(at));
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


def jobs(scratch):
    """Every picture to take, by its file: the stops in their order, their sizes and the plates, out of the TypeScript."""
    ask = scratch / "ask.ts"
    ask.write_text(f"""
import {{ way }} from '{SITE}/src/data/solarbeam-way.ts';
import {{ PLATE, PLATES, STILLS }} from '{SITE}/src/lib/solarbeam-still.ts';
console.log(JSON.stringify({{ stops: way.map(({{ id }}) => id), sizes: STILLS, plate: PLATE, plates: PLATES }}));
""")
    bundle(ask, scratch / "ask.mjs")
    plan = json.loads(
        subprocess.run(["node", scratch / "ask.mjs"], check=True, capture_output=True, text=True).stdout)
    found = {}
    for number, name in enumerate([*plan["stops"], "night"]):
        how = {"at": 0, "bare": 1} if name == "night" else {"at": number, "bare": 0}
        for shape, size in plan["sizes"].items():
            found[f"still/{name}-{shape}"] = (name, {**how, "told": TOLD.get(name, 3), "calm": False}, size)
    for name, plate in plan["plates"].items():
        how = {"at": plate["at"], "told": plate["told"], "bare": int(plate.get("bare", False)), "calm": True}
        found[f"plate/{name}"] = (f"plate/{name}", how, plan["plate"])
    return found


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
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Files, directory=folder))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        with sync_playwright() as play:
            chrome = play.chromium.launch(
                channel="chromium", headless=True,
                args=["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--enable-gpu"])
            for file, (name, how, size) in jobs(scratch).items():
                if wanted and name not in wanted:
                    continue
                window = chrome.new_page(viewport=size)
                window.on("pageerror", lambda error: print("!", error))
                window.goto(f"http://127.0.0.1:{server.server_port}/")
                window.wait_for_function("window.here")
                window.evaluate("(how) => window.shoot(how)", how)
                shot = scratch / "shot.png"
                window.screenshot(path=shot)
                window.close()
                out = STAGE / f"{file}.avif"
                out.parent.mkdir(exist_ok=True)
                Image.open(shot).convert("RGB").save(scratch / "still.png")
                subprocess.run(["avifenc", "-q", "52", "-s", "4", "-y", "420", "-d", "10", scratch / "still.png", out],
                               check=True, stdout=subprocess.DEVNULL)
                print(file, out.stat().st_size // 1024, "KB")
            chrome.close()
        server.shutdown()


main(sys.argv[1:])
