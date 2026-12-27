"""atlas.py: draws the star chart the plain part of Solar Beam's page is printed on.

A sheet of a star atlas as they are printed: black stars on white paper, larger the brighter they are, with the figures,
the lines of right ascension and declination and the names. It shows the winter sky about Orion. The stars and figures
are the ones the live stage draws (`public/screenshots/solarbeam/stage`), and the names are outlines of the page's own
face, since a picture on a page has no fonts. Needs `fonttools` and `brotli`.
"""

import json
import math
import pathlib
import struct

from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from fontTools.varLib.instancer import instantiateVariableFont

SITE = pathlib.Path(__file__).resolve().parents[2]
STAGE = SITE / "public/screenshots/solarbeam/stage"
FONT = SITE / "public/fonts/jost-300-600-latin.woff2"

WIDE, HIGH = 2560, 1180
MIDDLE = (82.0, 6.0)
SCALE = 1500
FAINTEST = 6.3
INK, LINE, GRID, NAME = "#10151f", "#8fa0b6", "#c3cdd9", "#6a7a90"


def placed(ra, dec):
    """A place on the sheet, east to the left as a chart held over the head has it, or nothing beyond its edges."""
    a, d = math.radians(ra - MIDDLE[0]), math.radians(dec)
    d0 = math.radians(MIDDLE[1])
    deep = math.sin(d0) * math.sin(d) + math.cos(d0) * math.cos(d) * math.cos(a)
    if deep < -0.2:
        return None
    k = 2 * SCALE / (1 + deep) / 2
    x = k * math.cos(d) * math.sin(a)
    y = k * (math.cos(d0) * math.sin(d) - math.sin(d0) * math.cos(d) * math.cos(a))
    return WIDE / 2 - x, HIGH / 2 - y


def on_sheet(at, over=0):
    return at and -over < at[0] < WIDE + over and -over < at[1] < HIGH + over


def stars():
    data = (STAGE / "stars.bin").read_bytes()
    for i in range(0, len(data) - 5, 6):
        ra, dec, shine, _ = struct.unpack_from("<HHBB", data, i)
        shine = shine / 28 - 1.5
        if shine > FAINTEST:
            return
        yield ra / 65535 * 360, dec / 65535 * 180 - 90, shine


def curve(points):
    """A line through places on the sky, broken where it leaves the sheet."""
    path, open_ = [], False
    for at in points:
        if on_sheet(at, 60):
            path.append(f"{'L' if open_ else 'M'}{at[0]:.0f} {at[1]:.0f}")
            open_ = True
        else:
            open_ = False
    return "".join(path)


def grid():
    lines = [curve(placed(ra, dec) for dec in range(-75, 76, 3)) for ra in range(0, 360, 15)]
    lines += [curve(placed(ra, dec) for ra in range(-60, 230, 3)) for dec in range(-60, 61, 10)]
    ecliptic = []
    for long in range(0, 361, 2):
        l, e = math.radians(long), math.radians(23.44)
        ecliptic.append(placed(math.degrees(math.atan2(math.sin(l) * math.cos(e), math.cos(l))),
                               math.degrees(math.asin(math.sin(l) * math.sin(e)))))
    return "".join(lines), curve(ecliptic)


class Letters:
    """Words as outlines."""

    def __init__(self, weight):
        self.font = instantiateVariableFont(TTFont(FONT), {"wght": weight})
        self.glyphs, self.cmap = self.font.getGlyphSet(), self.font.getBestCmap()

    def write(self, text, x, y, size, apart=0.0):
        k = size / self.font["head"].unitsPerEm
        names = [self.cmap[ord(letter)] for letter in text]
        wide = sum(self.glyphs[n].width * k + size * apart for n in names) - size * apart
        x -= wide / 2
        out = []
        for name in names:
            pen = SVGPathPen(self.glyphs, ntos=lambda v: f"{v:.1f}".rstrip("0").rstrip("."))
            self.glyphs[name].draw(TransformPen(pen, (k, 0, 0, -k, x, y)))
            out.append(pen.getCommands())
            x += self.glyphs[name].width * k + size * apart
        return "".join(out)


def main():
    figures = json.loads((STAGE / "figures.json").read_text())
    dots = {}
    for ra, dec, shine in stars():
        at = placed(ra, dec)
        if on_sheet(at, 10):
            round_ = max(1.0, 9.2 * 10 ** (-0.115 * (shine + 1.5)))
            dots.setdefault(round(round_ * 2) / 2, []).append(at)
    lines = "".join(
        curve(placed(*run[i:i + 2]) for i in range(0, len(run), 2)) for figure in figures for run in figure["lines"])
    words = Letters(400)
    names = "".join(
        words.write(figure["name"].upper(), *placed(*figure["at"]), 21, 0.42)
        for figure in figures if on_sheet(placed(*figure["at"]), -90))
    hours = "".join(
        words.write(f"{ra // 15}h", *placed(ra, -0.9), 17) for ra in range(0, 211, 15) if on_sheet(placed(ra, 0), -40))
    net, ecliptic = grid()
    black = "".join(
        f'<path stroke-width="{2 * r:g}" d="' + "".join(f"M{x:.0f} {y:.0f}h0" for x, y in at) + '"/>'
        for r, at in sorted(dots.items()))
    white = "".join(
        f'<path stroke-width="{2 * r + 3.4:g}" d="' + "".join(f"M{x:.0f} {y:.0f}h0" for x, y in at) + '"/>'
        for r, at in sorted(dots.items()) if r > 3)
    svg = (
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {WIDE} {HIGH}" fill="none">'
        f'<path stroke="{GRID}" stroke-width="1.1" d="{net}"/>'
        f'<path stroke="{LINE}" stroke-width="1.3" stroke-dasharray="9 7" d="{ecliptic}"/>'
        f'<path stroke="{LINE}" stroke-width="1.6" stroke-linejoin="round" d="{lines}"/>'
        f'<g stroke="#eef1f4" stroke-linecap="round">{white}</g>'
        f'<g stroke="{INK}" stroke-linecap="round">{black}</g>'
        f'<path fill="{NAME}" d="{names}"/><path fill="{LINE}" d="{hours}"/></svg>'
    )
    out = STAGE / "atlas.svg"
    out.write_text(svg)
    print(out.name, len(svg) // 1024, "KB,", sum(map(len, dots.values())), "stars")


main()
