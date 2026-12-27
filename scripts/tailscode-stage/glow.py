"""glow.py: packs what the phone throws on the water of Tailscode's landing page while a film plays on it.

    python scripts/tailscode-stage/glow.py

Reading a film's own frames while it plays costs an iPhone a quarter of its time, so every film is looked at beforehand:
one tile of 8 by 16 colours each `EVERY` seconds, all of them in one picture, `stage/glow.webp`, and where each film
begins in it in `src/data/tailscode-glow.json`. The tiles stand on a grid of their own size, so the third step down of
the picture's own shrinking is the mean of a tile's upper and lower half and of nothing beside it. Run it after a film
changed, then `node scripts/generate-picture-revisions.mjs`.
"""

import json
import math
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image

SITE = Path(__file__).resolve().parents[2]
FILMS = SITE / "public/screenshots/tailscode/films"
GLOW = SITE / "public/screenshots/tailscode/stage/glow.webp"
PLAN = SITE / "src/data/tailscode-glow.json"
WIDE, HIGH, ACROSS, DOWN = 8, 16, 32, 16
EVERY = 0.27


def tiles(film: Path) -> np.ndarray:
    """What a film shows each `EVERY` seconds, from its first frame to its last."""
    seconds = float(subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", film],
        check=True, capture_output=True, text=True).stdout)
    raw = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", film, "-vf", f"tpad=stop_mode=clone:stop_duration=1,fps=1/{EVERY}:round=down,scale={WIDE}:{HIGH}:flags=area",
         "-f", "rawvideo", "-pix_fmt", "rgb24", "-"], check=True, capture_output=True).stdout
    return np.frombuffer(raw, np.uint8).reshape(-1, HIGH, WIDE, 3)[:math.ceil(seconds / EVERY) + 1]


def main():
    films, first, sheet = {}, 0, np.zeros((ACROSS * DOWN, HIGH, WIDE, 3), np.uint8)
    for film in sorted(FILMS.glob("*.av1.mp4")):
        own = tiles(film)
        assert first + len(own) <= len(sheet), "the films do not fit, raise EVERY"
        sheet[first:first + len(own)] = own
        films[film.name.split(".")[0]] = [first, len(own)]
        first += len(own)
    grid = sheet.reshape(DOWN, ACROSS, HIGH, WIDE, 3).swapaxes(1, 2).reshape(DOWN * HIGH, ACROSS * WIDE, 3)
    Image.fromarray(grid).save(GLOW, lossless=True, method=6)
    plan = {"every": EVERY, "wide": WIDE, "high": HIGH, "across": ACROSS, "down": DOWN, "films": films}
    PLAN.write_text(json.dumps(plan, indent=2) + "\n")
    print(f"{first} of {len(sheet)} tiles, {GLOW.stat().st_size} bytes")


if __name__ == "__main__":
    main()
