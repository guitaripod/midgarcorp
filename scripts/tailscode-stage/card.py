"""card.py URL: photographs Tailscode's share card, `public/og/tailscode.png`, off the page's own first screen.

    npx astro dev --port 4399 &
    python scripts/tailscode-stage/card.py http://localhost:4399/tailscode/

The live lake stands behind the end of the first film, where the work is done. Needs a graphics card, Playwright with
its Chromium, and Pillow. Raise `OG_REV` in `Shell.astro` with a new card.
"""

import sys
from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

CARD = Path(__file__).resolve().parents[2] / "public/og/tailscode.png"
SIZE = (1200, 630)
GRAPHICS = ["--use-angle=vulkan", "--enable-features=Vulkan", "--ignore-gpu-blocklist", "--enable-gpu"]
LIVE = "'live' in document.documentElement.dataset"
TOLD = """async () => {
  const take = document.querySelector('.take.on');
  take.querySelector('video').remove();
  const still = take.querySelector('img');
  still.src = still.dataset.told;
  await still.decode();
}"""
DRESS = """
  .bar nav, .bar > .get, .round, .rail, [data-rail], [data-hush], .words > :not(.headline), .cue, .pin
    { display: none !important }
  html .bar { padding: 2.6rem 3.5rem !important; background: none !important }
  .mark { font-size: 2rem !important }
  .mark img { width: 3.25rem !important; height: 3.25rem !important; border-radius: 0.8rem !important }
  .mark a { height: 3.25rem !important }
  .set { --phone: 46.5rem !important }
  .words { top: 11rem !important; left: 3.5rem !important; width: 44rem !important }
  .words .headline { font-size: 5rem !important }
  .device { top: 2.6rem !important; right: 3.5rem !important }
"""


def photograph(url: str) -> bytes:
    """The dressed first screen at twice the card's size."""
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chromium", args=GRAPHICS)
        page = browser.new_page(viewport={"width": SIZE[0], "height": SIZE[1]}, device_scale_factor=2)
        page.goto(url, wait_until="load")
        page.wait_for_function(LIVE)
        page.add_style_tag(content=DRESS)
        page.evaluate(TOLD)
        page.evaluate("dispatchEvent(new Event('resize'))")
        page.wait_for_timeout(2500)
        picture = page.screenshot()
        browser.close()
    return picture


if __name__ == "__main__":
    shot = Image.open(BytesIO(photograph(sys.argv[1]))).convert("RGB")
    shot.resize(SIZE, Image.Resampling.LANCZOS).save(CARD, optimize=True)
    print(CARD, CARD.stat().st_size)
