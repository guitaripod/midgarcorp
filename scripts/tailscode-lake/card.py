"""Photographs Tailscode's share card, `public/og/tailscode.png`, off the page's own first screen.

    npx astro dev --port 4399 &
    python scripts/tailscode-lake/card.py http://localhost:4399/tailscode/

It waits until the sentence is answered and every lantern is lit, and leaves out what a card has no use
for. Needs Playwright with its Chromium, and Pillow. Raise `OG_REV` in `Shell.astro` with a new card.
"""

import sys
from io import BytesIO
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

CARD = Path(__file__).resolve().parents[2] / "public/og/tailscode.png"
SIZE = (1200, 630)
ANSWERED = 9000
SOFTWARE_GL = ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"]

DRESS = """
  .bar nav, .bar > .get, .hush, .hero .get, .hero .terms, .hero-words > p:not([class]),
  .hero::after { display: none !important }
  .bar { padding: 2.6rem 3.5rem !important; background: none !important }
  .mark { font-size: 2rem !important }
  .mark img { width: 3.25rem !important; height: 3.25rem !important; border-radius: 0.8rem !important }
  .hero { --phone: 33.5rem !important; height: 630px !important; min-height: 0 !important;
    gap: 0 !important; padding: 1.9rem 4.5rem 0 3.5rem !important }
  .hero-words { max-width: 41rem !important; padding-top: 7.6rem !important }
  .hero-words .headline { font-size: 4.5rem !important }
"""


def photograph(url: str) -> bytes:
    """The dressed first screen at twice the card's size."""
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(args=SOFTWARE_GL)
        page = browser.new_page(
            viewport={"width": SIZE[0], "height": SIZE[1]}, device_scale_factor=2
        )
        page.goto(url, wait_until="load")
        page.add_style_tag(content=DRESS)
        page.wait_for_timeout(ANSWERED)
        picture = page.screenshot()
        browser.close()
    return picture


if __name__ == "__main__":
    shot = Image.open(BytesIO(photograph(sys.argv[1]))).convert("RGB")
    shot.resize(SIZE, Image.Resampling.LANCZOS).save(CARD, optimize=True)
    print(CARD, CARD.stat().st_size)
