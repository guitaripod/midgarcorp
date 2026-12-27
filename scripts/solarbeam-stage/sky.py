"""The page's own small sky, out of the app's: every star to magnitude 7, the constellations and the time zones' places.

    python3 scripts/solarbeam-stage/sky.py [OUT]

Writes three files into `public/screenshots/solarbeam/stage`, or into OUT:

- `stars.bin`: six bytes a star, the brightest first: right ascension and declination as two shorts, the magnitude as
  `(m + 1.5) * 28` and the colour as `(c + 0.4) * 100`. `src/lib/cosmos/dome.ts` hands them to the graphics card as
  they are.
- `figures.json`: each constellation's name, where the name stands and its lines, in degrees.
- `zones.json`: the place that names each time zone, which is how the page knows whose sky to draw without asking a
  visitor where they are. Browsers still give some zones the name they had before, so those are in it twice.

The app's sky is built by `apps/solar-beam/scripts/sky/`; run this again when its stars or its constellations change.
Needs numpy.
"""

import json
import math
import re
import struct
import sys
from pathlib import Path

import numpy as np

SITE = Path(__file__).resolve().parents[2]
SKY = SITE.parents[1] / "apps/solar-beam/Core/SolarBeamCore/Sources/SolarBeamSky/Resources/Sky"
ZONES = Path("/usr/share/zoneinfo/zone.tab")
FAINTEST = 7.0
FACES = np.array(
    [
        [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
        [[-1, 0, 0], [0, -1, 0], [0, 0, 1]],
        [[0, 1, 0], [-1, 0, 0], [0, 0, 1]],
        [[0, -1, 0], [1, 0, 0], [0, 0, 1]],
        [[0, 0, 1], [0, 1, 0], [-1, 0, 0]],
        [[0, 0, -1], [0, 1, 0], [1, 0, 0]],
    ],
    float,
)
NAMED = {"Ori": [86.2, 2.6]}
FORMER = {
    "Africa/Asmera": "Africa/Asmara",
    "America/Buenos_Aires": "America/Argentina/Buenos_Aires",
    "America/Catamarca": "America/Argentina/Catamarca",
    "America/Coral_Harbour": "America/Atikokan",
    "America/Cordoba": "America/Argentina/Cordoba",
    "America/Godthab": "America/Nuuk",
    "America/Indianapolis": "America/Indiana/Indianapolis",
    "America/Jujuy": "America/Argentina/Jujuy",
    "America/Louisville": "America/Kentucky/Louisville",
    "America/Mendoza": "America/Argentina/Mendoza",
    "Asia/Calcutta": "Asia/Kolkata",
    "Asia/Katmandu": "Asia/Kathmandu",
    "Asia/Rangoon": "Asia/Yangon",
    "Asia/Saigon": "Asia/Ho_Chi_Minh",
    "Atlantic/Faeroe": "Atlantic/Faroe",
    "Europe/Kiev": "Europe/Kyiv",
    "Pacific/Ponape": "Pacific/Pohnpei",
    "Pacific/Truk": "Pacific/Chuuk",
}


def catalogue(raw):
    """Every star in the app's file as a direction, a magnitude and a colour. It keeps them by brightness in tiers, each
    tier cut into the cells of a cube around the Earth, with a star's place given inside its cell."""
    _, _, tiers, count = struct.unpack_from("<4sIII", raw, 0)
    at, tier = 16, []
    for _ in range(tiers):
        tier.append(struct.unpack_from("<fII", raw, at))
        at += 12
    cells = tier[-1][2] + 6 * tier[-1][1] ** 2
    starts = np.frombuffer(raw, "<u4", cells + 1, at)
    words = np.frombuffer(raw, "<u4", 2 * count, at + 4 * (cells + 1)).reshape(-1, 2).astype(np.uint64)
    low, high = words[:, 0], words[:, 1]
    cell = np.repeat(np.arange(cells), np.diff(starts))
    x = (low & 0xFFFFF) / (1 << 20)
    y = ((low >> np.uint64(20)) | ((high & 0xFF) << np.uint64(12))) / (1 << 20)
    magnitude = ((high >> np.uint64(8)) & 0xFFF) / 256 - 2
    colour = ((high >> np.uint64(20)) & 0xFF) / 96 - 0.4
    way = np.zeros((count, 3))
    for i, (_, side, first) in enumerate(tier):
        end = tier[i + 1][2] if i + 1 < tiers else cells
        here = (cell >= first) & (cell < end)
        face, rest = np.divmod(cell[here] - first, side * side)
        row, column = np.divmod(rest, side)
        across = (column + x[here]) / side * 2 - 1
        up = (row + y[here]) / side * 2 - 1
        d = FACES[face, 0] + across[:, None] * FACES[face, 1] + up[:, None] * FACES[face, 2]
        way[here] = d / np.linalg.norm(d, axis=1, keepdims=True)
    return way, magnitude, colour


def stars(raw):
    """The stars a visitor could see from the darkest place there is, packed for the page."""
    way, magnitude, colour = catalogue(raw)
    keep = magnitude < FAINTEST
    way, magnitude, colour = way[keep], magnitude[keep], colour[keep]
    order = np.argsort(magnitude)
    way, magnitude, colour = way[order], magnitude[order], colour[order]
    packed = np.zeros(len(magnitude), dtype=[("ra", "<u2"), ("dec", "<u2"), ("m", "u1"), ("c", "u1")])
    ra = np.arctan2(way[:, 1], way[:, 0]) % (2 * math.pi)
    dec = np.arcsin(np.clip(way[:, 2], -1, 1))
    packed["ra"] = np.round(ra / (2 * math.pi) * 65535)
    packed["dec"] = np.round((dec / math.pi + 0.5) * 65535)
    packed["m"] = np.clip(np.round((magnitude + 1.5) * 28), 0, 255)
    packed["c"] = np.clip(np.round((colour + 0.4) * 100), 0, 255)
    return packed.tobytes()


def figures(catalog):
    """The constellations: their names in English, where each name stands and the lines between their stars. Orion's
    stands between his shoulders and his belt, because the page's first screen has him in the middle of a phone and the
    app's own place for it, above his club, lies outside that glass."""

    def short(numbers):
        return [round(n, 1) for n in numbers]

    return [
        {
            "id": figure["id"],
            "name": catalog["names"][figure["id"]][0],
            "at": NAMED.get(figure["id"]) or short(figure["p"]),
            "lines": [short(line) for line in figure["l"]],
        }
        for figure in catalog["constellations"]
    ]


def degrees(words):
    """A latitude or a longitude as `zone.tab` writes one: a sign, then degrees, minutes and sometimes seconds."""
    sign = -1 if words.startswith("-") else 1
    digits = words[1:]
    seconds = int(digits[-2:]) if len(digits) > 5 else 0
    whole = digits[:-2] if len(digits) > 5 else digits
    return round(sign * (int(whole[:-2]) + int(whole[-2:]) / 60 + seconds / 3600), 1)


def zones(table):
    """Where every time zone's own city lies, grouped by the first part of the zone's name."""
    places = {}
    for line in table.splitlines():
        if line.startswith("#"):
            continue
        _, at, name = line.split("\t")[:3]
        places[name] = [degrees(half) for half in re.findall(r"[+-]\d+", at)]
    places.update({old: places[new] for old, new in FORMER.items() if new in places})
    grouped = {}
    for name in sorted(places):
        area, city = name.split("/", 1)
        grouped.setdefault(area, {})[city] = places[name]
    return grouped


def written(what):
    return json.dumps(what, separators=(",", ":"), ensure_ascii=False)


def main():
    out = Path(sys.argv[1]) if len(sys.argv) > 1 else SITE / "public/screenshots/solarbeam/stage"
    out.mkdir(parents=True, exist_ok=True)
    (out / "stars.bin").write_bytes(stars((SKY / "stars.bin").read_bytes()))
    (out / "figures.json").write_text(written(figures(json.loads((SKY / "catalog.json").read_text()))))
    (out / "zones.json").write_text(written(zones(ZONES.read_text())))
    for name in ("stars.bin", "figures.json", "zones.json"):
        print(f"{name}  {(out / name).stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
