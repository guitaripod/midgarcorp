"""stills.py [CHAPTER...]: draws the living room of each chapter of Crucible's page standing still, in
`public/screenshots/crucible/stage/still`.

They are what a visitor sees before the live room is drawn, and all there is where it cannot be: without script, without
WebGL, or with less motion asked for. Each is the same sum the shader in `src/lib/cinema/room.ts` does, with the light of the
picture the chapter's film starts from, so the live room comes up exactly over it.

Needs what `pack.py` needs. Run it after `light.py`, and after a change to a chapter's lights or to the shader.
"""

import base64
import concurrent.futures
import json
import pathlib
import subprocess
import sys
import tempfile

import numpy as np
from PIL import Image

from pack import MIDDLE, SHAPES, TELEVISION, pictures

SITE = pathlib.Path(__file__).resolve().parents[2]
STILLS = SITE / "public/screenshots/crucible/stage/still"
CHAPTERS = json.loads((SITE / "src/data/crucible-evening.json").read_text())
TRACKS = json.loads((SITE / "src/data/crucible-light.json").read_text())
GAIN, EVENS = 2.6, 0.45
ABOVE = 1.5
EMBER = {"id": "end", "room": {"lamp": 0.8, "dusk": 0.1, "sun": 0}, "shine": [0.05, 0.016, 0.003] * 3}


def shining(chapter):
    """What each third of the television gives, as `shining` in `room.ts` has it."""
    shine = chapter.get("shine")
    if shine is None:
        shine = (np.frombuffer(base64.b64decode(TRACKS[chapter["film"]]["shines"]), np.uint8)[:9] / 255.0) ** 2
    shine = np.asarray(shine, np.float32).reshape(3, 3)
    return shine * GAIN * max(shine.mean(), 0.004) ** -EVENS


def drawn(room, chapter):
    parts = shining(chapter)
    light = np.einsum("yxs,sc->yxc", room["parts"], parts) * room["hue"]
    for name, much in chapter["room"].items():
        light += room[name] * much
    return light


def upright(light):
    """An upright window sees further up than was rendered: the top line goes on into the dark, as in the shader."""
    more = round((ABOVE - MIDDLE[1]) * TELEVISION)
    at = np.arange(-more, 0, dtype=np.float32) / light.shape[0]
    part = np.clip(at / -0.34, 0, 1)
    fades = 1 - part * part * (3 - 2 * part) * 0.94
    return np.concatenate([light[:1] * fades[:, None, None], light])


def shown(light):
    light = 1 - np.exp(-light)
    return np.where(light <= 0.0031308, light * 12.92, 1.055 * np.maximum(light, 1e-6) ** (1 / 2.4) - 0.055)


def write(room, chapter, shape, folder):
    begins, ends, scale = SHAPES[shape]
    light = drawn(room, chapter)
    if shape == "tall":
        light = upright(light)
    light = light[:, round((MIDDLE[0] + begins) * TELEVISION):round((MIDDLE[0] + ends) * TELEVISION)]
    noise = np.random.default_rng(7).random(light.shape[:2], np.float32)[..., None] - 0.5
    size = (round(light.shape[1] * scale), round(light.shape[0] * scale))
    layers = [Image.fromarray(light[..., i]).resize(size, Image.BOX) for i in range(3)]
    picture = shown(np.stack([np.asarray(one) for one in layers], -1))
    grain = noise[: size[1], : size[0]]
    name = f"{chapter['id']}-{shape}"
    png = folder / f"{name}.png"
    Image.fromarray((np.clip(picture * 255 + 0.5 + grain, 0, 255)).astype(np.uint8)).save(png)
    target = STILLS / f"{name}.avif"
    subprocess.run(["avifenc", "-q", "58", "-d", "10", "-y", "420", "-s", "4", "-j", "4", png, target], check=True, stdout=subprocess.DEVNULL)
    print(f"{target.name:22} {size[0]} x {size[1]}  {target.stat().st_size // 1000} kB")


if __name__ == "__main__":
    STILLS.mkdir(parents=True, exist_ok=True)
    asked = sys.argv[1:]
    room = pictures()
    todo = [(chapter, shape) for chapter in [*CHAPTERS, EMBER] for shape in SHAPES if not asked or chapter["id"] in asked]
    with tempfile.TemporaryDirectory() as folder, concurrent.futures.ThreadPoolExecutor(4) as hands:
        list(hands.map(lambda one: write(room, *one, pathlib.Path(folder)), todo))
