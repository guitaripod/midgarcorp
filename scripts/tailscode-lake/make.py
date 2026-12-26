"""Makes every picture of the lake on Tailscode's pages, from the app's own lanterns to the files the pages serve.

  blender -b -P TAILSCODE/scripts/cast/sculpt/fold.py -- WORK/pieces 0 snowCrane roseDragon ...
  python make.py TAILSCODE WORK phones|render|encode [NAME ...]

TAILSCODE is a checkout of the app and WORK a folder for what is made on the way. `phones` takes the two phones off the
running page (`npx astro dev --port 4399`), for their reflections in the water. `render` has `render.py` draw each
picture, which takes Blender about half an hour of a graphics card. `encode` writes the sizes the pages serve, with
ImageMagick, avifenc and cwebp. With names it makes only those: `wide-lit`, `tour`, `snow-koi`. Afterwards run
`node scripts/generate-picture-revisions.mjs`, and `card.py` where the first screen changed.
"""

import subprocess
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from typing import NamedTuple

HERE = Path(__file__).resolve().parent
SERVED = HERE.parents[1] / "public/screenshots/tailscode/lake"
PAGE = "http://localhost:4399/tailscode/"
WIDE, TALL = (4320, 2880, 1600), (2240, 1400, 900)
AT_ONCE = 3


class Picture(NamedTuple):
    view: str
    state: str
    widths: tuple[int, int, int]
    samples: int
    quality: tuple[int, int, int]
    phone: str | None = None


PICTURES = {
    "wide-lit": Picture("wide", "lit", WIDE, 192, (58, 66, 72), "night"),
    "wide-asleep": Picture("wide", "asleep", WIDE, 192, (58, 66, 72), "night"),
    "tall-lit": Picture("tall", "lit", TALL, 192, (58, 60, 60)),
    "tall-asleep": Picture("tall", "asleep", TALL, 192, (58, 60, 60)),
    "morning": Picture("morning", "morning", WIDE, 256, (58, 64, 70), "day"),
    "morning-tall": Picture("tall", "morning", TALL, 256, (58, 64, 70)),
    "tour": Picture("tour", "morning", WIDE, 256, (58, 64, 70)),
}
CUTS = {"tour-near": ("tour", 1476, 56)}
WATER = {"wide-water": ("wide", 960), "tall-water": ("tall", 700)}
FACES = {
    "snow-crane": ("snowCrane", 320),
    "snow-hare": ("snowHare", 320),
    "snow-koi": ("snowKoi", 560),
    "fern-owl": ("fernOwl", 560),
}

BARE = """
  * { background-color: transparent }
  html, body, .hero, .morning { background: none !important }
  .lake, .bar, .hero::after, .morning::after { display: none !important }
  .screen { background: #000 !important }
  .me { background: #2f6bf0 !important }
"""


def run(*command: object) -> None:
    subprocess.run([str(part) for part in command], check=True, stdout=subprocess.DEVNULL)


def phones(work: Path) -> None:
    """The phone that stands in the night and the one in the morning, with nothing round them."""
    from playwright.sync_api import sync_playwright

    with sync_playwright() as playwright:
        browser = playwright.chromium.launch()
        page = browser.new_page(
            viewport={"width": 1440, "height": 900}, device_scale_factor=3, reduced_motion="reduce"
        )
        page.goto(PAGE, wait_until="load")
        page.add_style_tag(content=BARE)
        for scene, name in ((".hero", "night"), (".morning", "day")):
            phone = page.locator(f"{scene} .phone").first
            phone.scroll_into_view_if_needed()
            page.wait_for_timeout(700)
            phone.screenshot(path=work / f"phone-{name}.png", omit_background=True)
        browser.close()


def render(tailscode: Path, work: Path, names: list[str]) -> None:
    """Draws the pictures a few at a time."""

    def draw(name: str) -> None:
        if name in PICTURES:
            picture = PICTURES[name]
            phone = [work / f"phone-{picture.phone}.png"] if picture.phone else []
            what = (picture.view, picture.state, picture.widths[0], picture.samples, phone)
        elif name in WATER:
            view, width = WATER[name]
            what = (view, "mask", width, 16, [])
        else:
            what = (FACES[name][0], "face", 720, 256, [])
        view, state, width, samples, phone = what
        run(
            *("blender", "-b", "-P", HERE / "render.py", "--", tailscode, work / "pieces"),
            *(view, state, work / f"{name}.png", width, samples, *phone),
        )
        print(name, flush=True)

    with ThreadPoolExecutor(AT_ONCE) as pool:
        list(pool.map(draw, names))


def encode(work: Path, names: list[str]) -> None:
    """Writes each picture in every size and format a page asks for."""

    def sized(name: str, width: int) -> Path:
        size = work / f"{name}-{width}.png"
        run("magick", work / f"{name}.png", "-resize", f"{width}x", "-strip", size)
        return size

    def squeeze(name: str) -> None:
        if name in WATER:
            run("cwebp", "-quiet", "-q", 60, work / f"{name}.png", "-o", SERVED / f"{name}.webp")
        elif name in CUTS:
            whole, width, quality = CUTS[name]
            cut = work / f"{name}.png"
            middle = ("-gravity", "center", "-crop", f"{width}x0+0+0", "+repage", "-strip")
            run("magick", work / f"{whole}.png", *middle, cut)
            run(
                *("avifenc", "-s", 4, "-d", 10, "-q", quality, "-y", 420, "-j", 4),
                *(cut, SERVED / f"{name}.avif"),
            )
            run("cwebp", "-quiet", "-q", 80, "-m", 5, cut, "-o", SERVED / f"{name}.webp")
        elif name in FACES:
            size = sized(name, FACES[name][1])
            run(
                *("cwebp", "-quiet", "-q", 86, "-alpha_q", 90, "-m", 6),
                *(size, "-o", SERVED / f"{name}.webp"),
            )
        else:
            _, middle, _ = PICTURES[name].widths
            for width, quality in zip(PICTURES[name].widths, PICTURES[name].quality):
                size = sized(name, width)
                served = SERVED / (name if width == middle else f"{name}@{width}")
                run(
                    *("avifenc", "-s", 4, "-d", 10, "-q", quality, "-y", 420, "-j", 4),
                    *(size, f"{served}.avif"),
                )
                run("cwebp", "-quiet", "-q", 84, "-m", 5, size, "-o", f"{served}.webp")
        print(name, flush=True)

    with ThreadPoolExecutor(AT_ONCE) as pool:
        list(pool.map(squeeze, names))


if __name__ == "__main__":
    tailscode, work = (Path(folder).expanduser().resolve() for folder in sys.argv[1:3])
    stage, wanted = sys.argv[3], sys.argv[4:] or [*PICTURES, *WATER, *FACES, *CUTS]
    if stage == "phones":
        phones(work)
    elif stage == "render":
        render(tailscode, work, [name for name in wanted if name not in CUTS])
    elif stage == "encode":
        encode(work, wanted)
