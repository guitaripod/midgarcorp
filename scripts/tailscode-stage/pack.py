"""Packs the world of Tailscode's landing page for the web: what `scripts/store/world/plates.py` in the app's repository
renders becomes the files that `src/lib/tailscode-stage.ts` draws from.

  python pack.py PLATES WORK [HOUR …]

Every hour is the same strip of land, so the cut-out is one file for all of them and each hour is a plain picture, with the
colour of its trees carried on under the sky so that no edge pales. The strip comes in the widths of `STRIPS`: whole for a
wide page and cut to the cabin's side of the lake for a phone. The sky goes without its own stars, which the page draws.
Afterwards run `npx prettier --write src/data/tailscode-stage.json`, `stills.py` beside this file and
`node scripts/generate-picture-revisions.mjs`.
"""

import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

HERE = Path(__file__).resolve().parent
SERVED = HERE.parents[1] / "public/screenshots/tailscode/stage"
HOURS = "night dawn sunrise morning day rain gold sunset dusk".split()
LEFT, RIGHT, LOW, HIGH = -25.0, 45.0, -1.4, 15.0
CEILING, FLOOR = 13.0, -1.1
STRIPS = {"full": (LEFT, RIGHT, 5120), "wide": (LEFT, RIGHT, 3584), "slim": (LEFT, RIGHT, 2304), "tall": (-17.0, 27.0, 2552)}
QUALITY = {"full": 66, "wide": 68, "slim": 72, "tall": 68}
STARRY = ("night", "dawn", "dusk")
NEIGHBOURS = (-14.0, -4.0, 5.2, 20.6, 33.0)
LIT = ("night", "dusk")
PANE = (1.9, -0.62, 2.1)
Image.MAX_IMAGE_PIXELS = None


def filled(rgba):
    """Returns the colours of a cut-out picture with its empty parts painted in the colours that border them."""
    levels, colour, alpha = [], rgba[..., :3] * rgba[..., 3:], rgba[..., 3:]
    while min(colour.shape[:2]) > 2:
        levels.append((colour, alpha))
        h, w = colour.shape[0] // 2 * 2, colour.shape[1] // 2 * 2
        half = lambda a: (a[0:h:2, 0:w:2] + a[1:h:2, 0:w:2] + a[0:h:2, 1:w:2] + a[1:h:2, 1:w:2]) / 4
        colour, alpha = half(colour), half(alpha)
    under = colour / np.maximum(alpha, 1e-4)
    for colour, alpha in reversed(levels):
        h, w = colour.shape[:2]
        up = np.repeat(np.repeat(under, 2, 0), 2, 1)
        up = np.pad(up, ((0, max(0, h - up.shape[0])), (0, max(0, w - up.shape[1])), (0, 0)), mode="edge")[:h, :w]
        under = np.where(alpha > 0.02, colour / np.maximum(alpha, 0.02) * np.minimum(alpha, 1) + up * (1 - np.minimum(alpha, 1)), up)
    return under


def cut(array, left, right, low=FLOOR, high=CEILING):
    """Takes the part of a strip between two directions and two heights, all in degrees."""
    h, w = array.shape[:2]
    x = lambda a: round((a - LEFT) / (RIGHT - LEFT) * w)
    y = lambda e: round((HIGH - e) / (HIGH - LOW) * h)
    return array[y(high):y(low), x(left):x(right)]


def sized(array, wide):
    picture = Image.fromarray(np.uint8(np.clip(array, 0, 1) * 255 + 0.5))
    return picture.resize((wide, round(picture.height * wide / picture.width)), Image.LANCZOS)


def avif(png, out, quality, *more):
    subprocess.run(["avifenc", "-q", str(quality), "-s", "3", "-j", "6", *more, str(png), str(out)], check=True, capture_output=True)


def land(plates, work, hour):
    whole = np.asarray(Image.open(plates / f"{hour}-land.png"), np.float32) / 255
    under = filled(whole)
    for name, (left, right, wide) in STRIPS.items():
        png = work / f"{hour}-{name}.png"
        sized(cut(under, left, right), wide).save(png)
        avif(png, SERVED / f"{hour}-{name}.avif", QUALITY[name])


def shape(plates):
    alpha = np.asarray(Image.open(plates / "day-land.png"), np.float32)[..., 3] / 255
    for name, (left, right, wide) in STRIPS.items():
        picture = sized(cut(alpha, left, right), wide)
        picture.save(SERVED / f"shape-{name}.webp", quality=60, alpha_quality=60, method=6)


def sky(plates, work, hour):
    source = str(plates / f"{hour}-sky.png")
    calm = ["-statistic", "Median", "15x15", "-blur", "0x4"] if hour in STARRY else ["-blur", "0x1.2"]
    png = work / f"{hour}-sky.png"
    subprocess.run(["magick", source, *calm, "-resize", "1120x", "-depth", "16", str(png)], check=True)
    avif(png, SERVED / f"{hour}-sky.avif", 72, "-d", "10")


def panes(plates, work, hour):
    """Stands the neighbours' cabins with their lamps on side by side, for the page to light one after another."""
    wide, low, high = PANE
    whole = np.asarray(Image.open(plates / f"{hour}-lit.png"), np.float32) / 255
    under = filled(whole)
    parts = [sized(cut(under, at - wide / 2, at + wide / 2, low, high), 320) for at in NEIGHBOURS]
    sheet = Image.new("RGB", (320 * len(parts), parts[0].height))
    for i, part in enumerate(parts):
        sheet.paste(part, (320 * i, 0))
    png = work / f"{hour}-lit.png"
    sheet.save(png)
    avif(png, SERVED / f"{hour}-lit.avif", 60)


def main():
    plates, work, *hours = sys.argv[1:]
    plates, work = Path(plates), Path(work)
    work.mkdir(parents=True, exist_ok=True)
    SERVED.mkdir(parents=True, exist_ok=True)
    shape(plates)
    with ThreadPoolExecutor(2) as pool:
        for hour in hours or HOURS:
            pool.submit(land, plates, work, hour)
            pool.submit(sky, plates, work, hour)
            if hour in LIT:
                pool.submit(panes, plates, work, hour)
    for file in sorted(SERVED.iterdir()):
        print(f"{file.stat().st_size / 1024:8.0f} KB  {file.name}")


if __name__ == "__main__":
    main()
