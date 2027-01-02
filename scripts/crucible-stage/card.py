"""card.py URL: photographs Crucible's share card, `public/og/crucible.png`, off the page's own first screen.

    npx astro dev --port 4399 &
    python scripts/crucible-stage/card.py http://localhost:4399/crucible/

Needs a graphics card, Playwright with its Chromium, and Pillow. Raise `OG_REV` in `Shell.astro` with a new card.
"""

import sys
from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

CARD = Path(__file__).resolve().parents[2] / "public/og/crucible.png"
SIZE = (1200, 630)
MOMENT = 0.6
"""Where the film on the television is stopped, in seconds: Charge in large letters over its own picture."""
CHIP = ["--use-angle=metal"] if sys.platform == "darwin" else ["--use-angle=vulkan", "--enable-features=Vulkan"]
LIVE = "'live' in document.documentElement.dataset"
STOP = """async (moment) => {
  document.querySelector('[data-hush]').click();
  const film = document.querySelector('[data-page] video');
  film.pause();
  film.currentTime = moment;
  await new Promise((seen) => film.addEventListener('seeked', seen, { once: true }));
}"""
DRESS = """
  .bar nav, .bar .get, [data-player], astro-dev-toolbar, .words > :not(.headline) { display: none !important }
  .live::after { display: none !important }
  html .bar { padding: 2.4rem 3.25rem !important }
  .mark { font-size: 2rem !important }
  .mark a { height: 3.25rem !important }
  .mark img { width: 3.25rem !important; height: 3.25rem !important }
  .words { top: 12.25rem !important; left: 3.25rem !important; width: 28rem !important }
  .words .headline { font-size: 5rem !important; line-height: 1.02 !important }
"""


def photograph(url: str) -> bytes:
    """The dressed first screen at twice the card's size."""
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chromium", args=[*CHIP, "--ignore-gpu-blocklist", "--enable-gpu"])
        page = browser.new_page(viewport={"width": SIZE[0], "height": SIZE[1]}, device_scale_factor=2)
        page.goto(url, wait_until="load")
        page.wait_for_function(LIVE)
        page.add_style_tag(content=DRESS)
        page.wait_for_timeout(1500)
        page.evaluate(STOP, MOMENT)
        page.wait_for_timeout(1500)
        picture = page.screenshot()
        browser.close()
    return picture


if __name__ == "__main__":
    shot = Image.open(BytesIO(photograph(sys.argv[1]))).convert("RGB")
    shot.resize(SIZE, Image.Resampling.LANCZOS).save(CARD, optimize=True)
    print(CARD, CARD.stat().st_size)
