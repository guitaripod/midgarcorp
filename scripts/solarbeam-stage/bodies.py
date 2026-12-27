"""bodies.py [NAME…]: makes the pictures the live stage of Solar Beam's page is painted with, or the ones named.

    python3 scripts/solarbeam-stage/bodies.py earth moon

Each comes out of a picture an agency publishes, fetched once into `~/.cache/solarbeam-stage`, and goes to
`public/screenshots/solarbeam/stage` as AVIF, for which `avifenc` has to be there. The telescope and the living room are
rendered instead: `telescope.py` and `room.py` make those. The credits stand at the foot of the page.
Afterwards run `node scripts/generate-picture-revisions.mjs`, and `stills.py` for the pictures without a live stage.
"""

import pathlib
import subprocess
import sys
import tempfile
import urllib.request

import numpy as np
from PIL import Image
from scipy import ndimage

Image.MAX_IMAGE_PIXELS = None

SITE = pathlib.Path(__file__).resolve().parents[2]
STAGE = SITE / "public/screenshots/solarbeam/stage"
KEPT = pathlib.Path.home() / ".cache/solarbeam-stage"
MAPS = SITE.parents[1] / "apps/solar-beam/scripts/sky"

NASA = "https://assets.science.nasa.gov/content/dam/science"
SOURCES = {
    "eso0932a.jpg": "https://cdn.eso.org/images/large/eso0932a.jpg",
    "moon_color_4k.tif": f"{NASA}/cds/svs/a000000/a004700/a004720/lroc_color_poles_4k.tif",
    "moon_ldem_16.tif": f"{NASA}/cds/svs/a000000/a004700/a004720/ldem_16_uint.tif",
    "8k_saturn.jpg": "https://www.solarsystemscope.com/textures/download/8k_saturn.jpg",
    "8k_clouds.jpg": "https://www.solarsystemscope.com/textures/download/8k_earth_clouds.jpg",
    "webb_cliffs.jpg": "https://cdn.esawebb.org/archives/images/large/weic2205a.jpg",
    "webb_deep.jpg": "https://cdn.esawebb.org/archives/images/large/weic2209a.jpg",
    "black_marble_3km.jpg": f"{NASA}/esd/eo/images/imagerecords/144000/144898/BlackMarble_2016_3km.jpg",
    "blue_marble_jan.jpg": f"{NASA}/esd/eo/images/bmng/bmng-topography-bathymetry/january/world.topo.bathy.200401.3x21600x10800.jpg",
}

FLORIDA = (-106, 46, -62, 16)
"""The part of the night side the page begins low over: west, north, east and south, in degrees."""

RIDGE = [
    (0, .215), (.05, .225), (.09, .27), (.14, .31), (.185, .30), (.197, .27), (.206, .36), (.24, .445), (.29, .45),
    (.36, .415), (.44, .355), (.49, .405), (.55, .405), (.61, .415), (.65, .435), (.71, .415), (.77, .375), (.84, .345),
    (.90, .32), (.96, .255), (1, .215)]
"""Where the dust of the Cosmic Cliffs ends against the gas, by hand: across and down, as parts of the picture."""

STAR = (.4485, .368)
"""The bright star that stands in front of that ridge."""


def source(name):
    """A picture as its agency gives it, fetched when it is not here yet."""
    path = KEPT / name
    if not path.exists():
        KEPT.mkdir(parents=True, exist_ok=True)
        ask = urllib.request.Request(SOURCES[name], headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(ask) as told:
            path.with_suffix(".part").write_bytes(told.read())
        path.with_suffix(".part").rename(path)
    return Image.open(path)


def keep(picture, name, quality, *how):
    """Puts a picture on the stage."""
    if isinstance(picture, np.ndarray):
        picture = Image.fromarray(np.uint8(np.clip(picture, 0, 1) * 255 + 0.5))
    with tempfile.TemporaryDirectory() as folder:
        whole, out = pathlib.Path(folder) / "whole.png", STAGE / f"{name}.avif"
        picture.save(whole)
        subprocess.run(["avifenc", "-q", str(quality), "-s", "4", *how, whole, out], check=True, stdout=subprocess.DEVNULL)
    print(name, *picture.size, out.stat().st_size // 1024, "KB", flush=True)


def scaled(picture, wide, high=None):
    return picture.resize((wide, high or round(wide * picture.height / picture.width)), Image.LANCZOS)


def light(picture):
    return np.asarray(picture).astype(np.float32) / 255


def step(low, high, value):
    """From nothing at `low` to all of it at `high`, with no corner on the way."""
    part = np.clip((value - low) / (high - low), 0, 1)
    return part * part * (3 - 2 * part)


def earth():
    """The day and the night side, the clouds, and the towns about Florida from near by."""
    keep(scaled(source("blue_marble_jan.jpg").convert("RGB"), 2048, 1024), "earth-day", 55)
    night = source("black_marble_3km.jpg").convert("RGB")
    keep(scaled(night, 2048, 1024), "earth-night", 55)
    keep(scaled(source("8k_clouds.jpg").convert("L"), 2048, 1024).convert("RGB"), "clouds", 50)
    west, north, east, south = FLORIDA
    wide, high = night.size
    keep(night.crop((round((west + 180) / 360 * wide), round((90 - north) / 180 * high),
                     round((east + 180) / 360 * wide), round((90 - south) / 180 * high))), "earth-near", 62, "-y", "420")


def sampled(sheet, across, down):
    """The colours of a map of a whole globe at these longitudes and latitudes."""
    high, wide = sheet.shape[:2]
    x, y = (across / np.pi * .5 + .5) * wide - .5, (.5 - down / np.pi) * high - .5
    left, top = np.floor(x).astype(int), np.clip(np.floor(y).astype(int), 0, high - 2)
    right, below = x - left, np.clip(y - top, 0, 1)
    if sheet.ndim == 3:
        right, below = right[..., None], below[..., None]
    upper = sheet[top, left % wide] * (1 - right) + sheet[top, (left + 1) % wide] * right
    lower = sheet[top + 1, left % wide] * (1 - right) + sheet[top + 1, (left + 1) % wide] * right
    return upper * (1 - below) + lower * below


def moon(edge=1024, near=.004):
    """The Moon's near side as a disc, with the light falling a little across its heights."""
    colour = light(source("moon_color_4k.tif").convert("RGB"))
    heights = np.asarray(source("moon_ldem_16.tif")).astype(np.float32)
    down, across = np.mgrid[0:edge, 0:edge]
    across, up = (across + .5) / edge * 2 - 1, 1 - (down + .5) / edge * 2
    out = across * across + up * up
    long, lat = np.arctan2(across, np.sqrt(np.clip(1 - out, 0, 1))), np.arcsin(np.clip(up, -1, 1))
    metres = 1 / 1737.4 if abs(heights).max() < 50 else 1 / 1737400
    steep = 6 * metres / (2 * near)
    east = sampled(heights, long + near, lat) - sampled(heights, long - near, lat)
    north = sampled(heights, long, lat + near) - sampled(heights, long, lat - near)
    face = sampled(colour, long, lat) * np.clip(1 - (east * steep * .8 - north * steep * .6), .35, 1.8)[..., None]
    face = np.clip(face * 1.15, 0, 1)
    face[out > 1] = face[out < .98].mean(axis=0)
    whole = Image.fromarray((face * 255).astype("uint8"))
    keep(whole, "moon", 60, "-y", "420")
    keep(scaled(whole, 256), "moon-small", 62)


def saturn():
    keep(scaled(source("8k_saturn.jpg").convert("RGB"), 1024, 512), "saturn", 60)


def galaxy(edge=1024, wide=3072):
    """The Milky Way without its stars, unrolled from the six faces the app's own map of it is made of."""
    sys.path.insert(0, str(MAPS))
    import maps
    faces = []
    maps.write = lambda path, astcenc, made, *more, **how: faces.extend(made)
    maps.GALAXY_EDGE = edge
    source("eso0932a.jpg")
    maps.galaxy(KEPT, KEPT, "")
    long, lat = np.meshgrid((.5 - (np.arange(wide) + .5) / wide) * 2 * np.pi, (.5 - (np.arange(wide // 2) + .5) / (wide // 2)) * np.pi)
    way = np.stack([np.cos(lat) * np.cos(long), np.cos(lat) * np.sin(long), np.sin(lat)], -1)
    most = np.abs(way).argmax(-1)
    whole = np.zeros((*most.shape, 3), np.float32)
    sides = [(0, 1, (2, -1), (1, -1)), (0, -1, (2, 1), (1, -1)), (1, 1, (0, 1), (2, 1)),
             (1, -1, (0, 1), (2, -1)), (2, 1, (0, 1), (1, -1)), (2, -1, (0, -1), (1, -1))]
    for face, (axis, sign, (u, over), (v, under)) in zip(faces, sides):
        here = (most == axis) & (np.sign(way[..., axis]) == sign)
        seen = way[here]
        deep = np.abs(seen[:, axis])
        at = [(under * seen[:, v] / deep + 1) / 2 * edge - .5, (over * seen[:, u] / deep + 1) / 2 * edge - .5]
        for part in range(3):
            whole[here, part] = ndimage.map_coordinates(face[..., part], at, order=1, mode="nearest")
    keep(np.clip(maps.encoded(whole), 0, 1), "galaxy", 72, "-d", "10", "-y", "444")


def spread_out(picture, dark, found, number, box):
    """One galaxy of the deep field: how well it stands alone, and where. Stars, whose spikes reach far beyond their
    light, and what touches a neighbour are worth little or nothing."""
    high, wide = (box[0].stop - box[0].start) * 2, (box[1].stop - box[1].start) * 2
    size = max(high, wide)
    half = int(size * .80)
    top, left = box[0].start + box[0].stop - half, box[1].start + box[1].stop - half
    if not 34 <= size <= 230 or min(top, left) < 0 or top + 2 * half > picture.shape[0] or left + 2 * half > picture.shape[1]:
        return None
    part = picture[top:top + 2 * half, left:left + 2 * half] - dark
    shine = part.mean(axis=2)
    around = found[top // 2:top // 2 + half, left // 2:left // 2 + half]
    own = around == number
    full, peak = own.sum() * 4 / (high * wide), np.percentile(shine, 99.7)
    if full < .30 or peak < .16 or (peak > .80 and (shine > peak * .5).sum() < size * size * .02):
        return None
    lit = shine > peak * .25
    colour = part[lit].mean(axis=0) if lit.any() else np.zeros(3)
    vivid = (colour.max() - colour.min()) / max(colour.max(), 1e-3)
    alone = 1 - ((around > 0) & ~own).mean() * 6
    return alone * (.4 + vivid) * min(size / 70, 1.6) * (.5 + full), left, top, 2 * half, number


def field(across=8, cell=128):
    """Webb's first deep field, and 64 of its galaxies cut out one by one, on one sheet."""
    whole = source("webb_deep.jpg").convert("RGB")
    picture = light(whole)
    dark = np.median(picture.reshape(-1, 3)[::97], axis=0)
    shine = picture.mean(axis=2) - dark.mean()
    found, _ = ndimage.label(ndimage.zoom(ndimage.gaussian_filter(shine, 2), .5, order=1) > .075)
    worth = [spread_out(picture, dark, found, number, box) for number, box in enumerate(ndimage.find_objects(found), 1)]
    sheet = np.zeros((across * cell, across * cell, 3), np.float32)
    for place, (_, left, top, size, number) in enumerate(sorted(filter(None, worth), reverse=True)[:across * across]):
        own = (found == number)[top // 2:top // 2 + size // 2, left // 2:left // 2 + size // 2].astype(np.float32)
        own = ndimage.zoom(own, 2, order=1)[:size, :size]
        own = np.pad(own, ((0, size - own.shape[0]), (0, size - own.shape[1])))
        wider = ndimage.binary_dilation(own > .5, iterations=max(3, size // 18)).astype(np.float32)
        veil = np.clip(ndimage.gaussian_filter(wider, size / 26), 0, 1)
        part = np.clip(picture[top:top + size, left:left + size] - dark, 0, 1) * veil[..., None]
        down, over = divmod(place, across)
        sheet[down * cell + 3:(down + 1) * cell - 3, over * cell + 3:(over + 1) * cell - 3] = light(
            scaled(Image.fromarray((part * 255).astype("uint8")), cell - 6, cell - 6))
    keep(Image.fromarray((np.clip(sheet * 1.15, 0, 1) * 255).astype("uint8")), "galaxies", 66, "-y", "444")
    keep(scaled(whole, 1600), "deep", 46, "-y", "420")


def cliffs():
    """The Cosmic Cliffs, wide and upright, small for the telescope's mirror, and how deep they stand."""
    whole = source("webb_cliffs.jpg").convert("RGB")
    wide = scaled(whole, 2304)
    keep(wide, "cliffs", 52, "-y", "420")
    keep(wide.crop((520, 0, 1520, 1334)), "cliffs-tall", 52, "-y", "420")
    keep(scaled(wide, 640), "nebula", 46)
    keep(depth(light(scaled(whole, 768))), "cliffs-depth", 70, "-y", "444", "--cicp", "1/13/0")


def depth(picture):
    """The depth of the Cosmic Cliffs, read off the picture: red is how near the dust stands, green how high the ridge
    reaches in each column, blue where the dust is and where the gas behind it."""
    blur, middle = ndimage.gaussian_filter, ndimage.median_filter
    high, wide = picture.shape[:2]
    y, x = np.mgrid[0:high, 0:wide]
    y, x = y / high, x / wide
    edge = np.interp(x, *zip(*RIDGE))
    beside, over = np.abs(x - STAR[0]), y - STAR[1]
    warm = blur(picture[..., 0] - picture[..., 2] * .92, 1.6)
    by_line = np.exp(-((y - edge) / .06) ** 2)
    dust = step(-.05, .05, (y - edge) + (step(-.02, .14, warm) - .5) * .11 * by_line)
    dust = np.where(y > edge + .07, 1, np.where(y < edge - .07, 0, dust))
    closed = ndimage.binary_closing(dust > .5, np.ones((25, 61)))
    dust = np.where((x > .38) & (x < .52), np.maximum(dust, closed), dust)
    dust = blur(middle(np.where(y > edge + .012, 1, dust), 5), .8)
    top = np.argmax(dust > .5, axis=0) / high
    top = blur(ndimage.minimum_filter(middle(top, 9), 27), 4) - .05 * np.exp(-((x[0] - STAR[0]) / .035) ** 4)
    shine, grey = picture.max(axis=2), picture.mean(axis=2)
    flare = step(.05, .30, shine - blur(shine, 22)) * np.exp(-((beside / .045) ** 2 + (over / .085) ** 2) ** 2)
    glow = np.exp(-((beside / .016) ** 2 + (over / .026) ** 2))
    near = .32 + .60 * np.clip((y - edge) / (1 - edge), 0, 1) ** .8 + .50 * (blur(grey, 3) - blur(grey, 26))
    near = blur(np.where(dust > .5, near, 0), 1.2)
    near = np.maximum(near, np.where(dust < .6, ndimage.maximum_filter(np.where(dust > .5, near, 0), (31, 13)), 0))
    before = (beside < .05) & (y < edge + .02) & (y > edge - .12)
    near = np.where(before, np.maximum(near, near[int(.40 * high), int(STAR[0] * wide)]), near)
    dust = np.maximum(dust, np.clip(np.maximum(flare, glow), 0, 1))
    out = np.stack([np.clip(blur(near, 2.0), 0, 1), np.broadcast_to(top, (high, wide)), dust], axis=2)
    return Image.fromarray((out * 255).round().astype("uint8"))


MADE = {"earth": earth, "moon": moon, "saturn": saturn, "galaxy": galaxy, "field": field, "cliffs": cliffs}

if __name__ == "__main__":
    for name in sys.argv[1:] or MADE:
        MADE[name]()
