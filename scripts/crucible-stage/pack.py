"""pack.py: makes of the rendered room (`room.py`) the pictures the page's stage is drawn from, in `public/screenshots/crucible/stage`.

Each is there twice: `wide` is the whole picture, `tall` what an upright window sees of it. Every value is the light that comes
back from a spot, divided by LIMITS and then taken to the power of 1 / 2.4, which is what the shader undoes.

  parts   red, green and blue say how much light of the left, the middle and the right third of the screen falls on a spot
  hue     the colour each spot gives back of it
  lamp    the room by its lamp alone
  dusk    the room by the sky in its window alone
  sun     the room by the last of the sun alone

Needs the OpenEXR module, Pillow and `avifenc`.
"""

import concurrent.futures
import pathlib
import subprocess
import sys
import tempfile

import numpy as np
import OpenEXR
from PIL import Image

HERE = pathlib.Path(__file__).resolve()
STAGE = HERE.parents[2] / "public/screenshots/crucible/stage"
KEPT = pathlib.Path.home() / ".cache/crucible-room/full"
TELEVISION = 900
MIDDLE = (2.0, 0.74)
SHAPES = {"wide": (-2.0, 1.8, 0.75), "tall": (-0.75, 0.75, 0.8)}
CEILING = 48
LIMITS = {"parts": 0.7, "lamp": 2.5, "dusk": 0.03, "sun": 1.0}
QUALITY = {"parts": 78, "hue": 66, "lamp": 74, "dusk": 62, "sun": 74}


def light(name):
    """One rendered light as it is, without the edge of the ceiling at its top, which no window is meant to see, and without the
    screen itself, over which the page lays its films."""
    with OpenEXR.File(str(KEPT / f"{name}.exr")) as file:
        seen = next(channel.pixels for part in file.parts for key, channel in part.channels.items()
                    if channel.pixels.ndim == 3 and "Noisy" not in key)[..., :3].astype(np.float32)
    seen[:CEILING] = seen[CEILING]
    wide, tall = TELEVISION, TELEVISION * 9 / 16
    x, y = MIDDLE[0] * TELEVISION - wide / 2, MIDDLE[1] * TELEVISION - tall / 2
    seen[round(y):round(y + tall), round(x):round(x + wide)] = 0
    return seen


def pictures():
    left, middle, right = (light(name) for name in ("left", "middle", "right"))
    whole = left + middle + right
    most = np.maximum(whole.max(-1, keepdims=True), 1e-7)
    hue = whole / most
    share = np.concatenate([part.max(-1, keepdims=True) for part in (left, middle, right)], -1)
    share *= most / np.maximum(share.sum(-1, keepdims=True), 1e-7)
    return {"parts": share, "hue": hue, **{name: light(name) for name in ("lamp", "dusk", "sun")}}


def write(name, shape, seen, folder):
    begins, ends, scale = SHAPES[shape]
    cut = seen[:, round((MIDDLE[0] + begins) * TELEVISION):round((MIDDLE[0] + ends) * TELEVISION)]
    kept = cut if name == "hue" else np.clip(cut / LIMITS[name], 0, 1) ** (1 / 2.4)
    size = (round(cut.shape[1] * scale), round(cut.shape[0] * scale))
    layers = [Image.fromarray(kept[..., i]).resize(size, Image.LANCZOS) for i in range(3)]
    whole = np.clip(np.stack([np.asarray(one) for one in layers], -1), 0, 1)
    deep = (whole * 65535 + 0.5).astype(">u2")
    raw = folder / f"{name}-{shape}.ppm"
    raw.write_bytes(b"P6\n%d %d\n65535\n" % size + deep.tobytes())
    png = folder / f"{name}-{shape}.png"
    subprocess.run(["magick", raw, "-depth", "16", png], check=True)
    target = STAGE / f"{name}-{shape}.avif"
    subprocess.run(["avifenc", "-q", str(QUALITY[name]), "-d", "10", "-y", "444" if name == "parts" else "420", "-s", "3", "-j", "8",
                    "--cicp", "1/13/1", png, target], check=True, stdout=subprocess.DEVNULL)
    print(f"{target.name:16} {size[0]} x {size[1]}  {target.stat().st_size // 1000} kB")


if __name__ == "__main__":
    STAGE.mkdir(parents=True, exist_ok=True)
    asked = sys.argv[1:]
    with tempfile.TemporaryDirectory() as folder, concurrent.futures.ThreadPoolExecutor(6) as hands:
        list(hands.map(lambda one: write(*one, pathlib.Path(folder)),
                       [(name, shape, seen) for name, seen in pictures().items() for shape in SHAPES if not asked or name in asked]))
