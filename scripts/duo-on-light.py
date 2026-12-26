#!/usr/bin/env python3
"""Cuts an app's iPhone Duo picture free of its shadow, for a page that is light.

  scripts/duo-on-light.py tailscode

`compose_combo.py` on the Mac lays the two displays over black shadows, which a dark page needs and a
light one shows as soot. This keeps the displays, their place on the canvas and the file names, so the
manifest stays true and the page can cast a shadow of its own. Run it once after every retake.
"""
import pathlib
import sys

import numpy as np
from PIL import Image, ImageFilter

DUO = pathlib.Path(__file__).resolve().parent.parent / "public" / "duo"
SOLID = 250
SMALL = 880


def grown(mask, by):
    """`mask` with every edge moved out by `by` pixels."""
    return np.asarray(Image.fromarray(mask.astype("uint8") * 255).filter(ImageFilter.MaxFilter(2 * by + 1))) > 0


def cut_free(picture):
    """The displays alone. A pixel on their edge is part display and part shadow: what the shadow just
    outside it covers is taken off again, from its cover and from its colour."""
    pixels = np.asarray(picture.convert("RGBA")).astype(float)
    cover = pixels[..., 3] / 255
    solid = pixels[..., 3] >= SOLID
    edge = grown(solid, 1) & ~solid
    shadow = np.asarray(Image.fromarray(pixels[..., 3].astype("uint8")).filter(ImageFilter.MinFilter(5))) / 255
    display = np.where(solid, 1.0, 0.0)
    display[edge] = np.clip((cover[edge] - shadow[edge]) / np.maximum(1 - shadow[edge], 1e-3), 0, 1)
    colour = pixels[..., :3] * np.where(display > 0, cover / np.maximum(display, 1e-3), 0)[..., None]
    return Image.fromarray(np.dstack([np.clip(colour, 0, 255), display * 255]).round().astype("uint8"), "RGBA")


def main():
    for slug in sys.argv[1:]:
        whole = cut_free(Image.open(DUO / f"{slug}.webp"))
        whole.save(DUO / f"{slug}.webp", quality=90, method=6)
        small = whole.resize((SMALL, round(whole.height * SMALL / whole.width)), Image.Resampling.LANCZOS)
        small.save(DUO / f"{slug}@{SMALL}.webp", quality=88, method=6)
        print(slug, whole.size, whole.getbbox())


main()
