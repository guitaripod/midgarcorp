"""card.py URL: photographs Solar Beam's share card, `public/og/solarbeam.png`, off the page's own first screen.

    npx astro dev --port 4399 &
    python scripts/solarbeam-stage/card.py http://localhost:4399/solarbeam/

The sky in it is the one over New York on a winter evening with Orion up. Needs a graphics card, Playwright with its
Chromium, and Pillow. Raise `OG_REV` in `Shell.astro` with a new card.
"""

import datetime
import sys
from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

CARD = Path(__file__).resolve().parents[2] / "public/og/solarbeam.png"
SIZE = (1200, 630)
EVENING = datetime.datetime(2026, 12, 28, 0, 30, tzinfo=datetime.timezone.utc)
CHIP = ["--use-angle=metal"] if sys.platform == "darwin" else ["--use-angle=vulkan", "--enable-features=Vulkan"]
ONE_CLOCK = "delete window.OffscreenCanvas"
"""Keeps the sky on the page's own thread, where the browser's clock can be set."""
LIVE = "'live' in document.documentElement.dataset"
DRESS = """
  .bar nav, .bar .get, [data-rail], [data-hush], [data-round], astro-dev-toolbar, .words > :not(.headline), .yours, .pin
    { display: none !important }
  html .bar { padding: 2.4rem 3.5rem !important; background: none !important }
  .mark { font-size: 2rem !important }
  .mark a { height: 3.25rem !important }
  .mark img { width: 3.25rem !important; height: 3.25rem !important; border-radius: 0.8rem !important }
  .set { --phone: 48rem !important }
  .words { top: 10.5rem !important; left: 3.5rem !important; width: 44rem !important }
  .words .headline { font-size: 5.4rem !important; line-height: 1.04 !important }
  .device { top: 3rem !important; right: 3.5rem !important }
"""


def photograph(url: str) -> bytes:
    """The dressed first screen at twice the card's size."""
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chromium", args=[*CHIP, "--ignore-gpu-blocklist", "--enable-gpu"])
        page = browser.new_page(viewport={"width": SIZE[0], "height": SIZE[1]}, device_scale_factor=2,
                                timezone_id="America/New_York")
        page.clock.set_fixed_time(EVENING)
        page.add_init_script(ONE_CLOCK)
        page.goto(url, wait_until="load")
        page.wait_for_function(LIVE)
        page.add_style_tag(content=DRESS)
        for wide in (SIZE[0] + 2, SIZE[0]):
            page.set_viewport_size({"width": wide, "height": SIZE[1]})
            page.wait_for_timeout(300)
        page.wait_for_timeout(5500)
        picture = page.screenshot()
        browser.close()
    return picture


if __name__ == "__main__":
    shot = Image.open(BytesIO(photograph(sys.argv[1]))).convert("RGB")
    shot.resize(SIZE, Image.Resampling.LANCZOS).save(CARD, optimize=True)
    print(CARD, CARD.stat().st_size)
