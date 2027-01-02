"""light.py: looks at every film of Crucible's page and writes down what it shines like, ten times a second, in
`src/data/crucible-light.json`.

The room on the page is lit by the film on its television, so the page has to know how bright each third of the picture is at
any moment, and in which colour. Reading that out of a film while it plays costs a phone more than drawing the room, so it is
worked out here. For each sample there are nine bytes: red, green and blue of the left, the middle and the right third, each the
square root of its mean as light. Stills count as a film of one sample.

Needs ffmpeg, numpy and Pillow. Run it after `films.sh`.
"""

import base64
import json
import pathlib
import subprocess

import numpy as np
from PIL import Image

SITE = pathlib.Path(__file__).resolve().parents[2]
FILMS = SITE / "public/screenshots/crucible/films"
TRACKS = SITE / "src/data/crucible-light.json"
RATE = 10
WIDE, TALL = 96, 54


def as_light(seen):
    """Colours on a screen as the light they are."""
    part = seen.astype(np.float32) / 255
    return np.where(part <= 0.04045, part / 12.92, ((part + 0.055) / 1.055) ** 2.4)


def track(pictures):
    """Nine bytes for each picture."""
    thirds = as_light(pictures).reshape(len(pictures), TALL, 3, WIDE // 3, 3).mean((1, 3))
    return np.round(np.sqrt(thirds) * 255).astype(np.uint8).reshape(len(pictures), 9)


def evened(samples):
    """A cut in a film is a cut in its light as well, but a flicker between two samples is not worth a flicker of the room."""
    if len(samples) < 3:
        return samples
    light = (samples.astype(np.float32) / 255) ** 2
    soft = light.copy()
    soft[1:-1] = light[:-2] * 0.2 + light[1:-1] * 0.6 + light[2:] * 0.2
    return np.round(np.sqrt(soft) * 255).astype(np.uint8)


def of_film(path):
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", path, "-vf", f"fps={RATE},scale={WIDE}:{TALL}:flags=area:in_color_matrix=bt709:in_range=tv",
         "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], check=True, stdout=subprocess.PIPE).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, TALL, WIDE, 3)


def of_still(path):
    return np.asarray(Image.open(path).convert("RGB").resize((WIDE, TALL), Image.BOX))[None]


def main():
    television = lambda path: Image.open(path).size[0] > Image.open(path).size[1]
    tracks = {}
    for still in sorted(FILMS.glob("*.webp")):
        name = still.stem
        film = FILMS / f"{name}.mp4"
        if not television(still) or (name.endswith("-told") and (FILMS / f"{name[:-5]}.mp4").exists()):
            continue
        samples = evened(track(of_film(film))) if film.exists() else track(of_still(still))
        tracks[name] = {"rate": RATE, "shines": base64.b64encode(samples.tobytes()).decode()}
        print(f"{name:10} {len(samples):4} samples, the brightest {((samples / 255) ** 2).mean(1).max():.3f}")
    TRACKS.write_text(json.dumps(tracks, indent=2) + "\n")


if __name__ == "__main__":
    main()
