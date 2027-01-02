"""Finds every style that differs between the site as it is developed and as it is built.

The build puts the style sheets in another order than the dev server does, so two rules of the same weight
can win the other way round, and the page then breaks only once it is live. Run both servers and compare:

    npx astro dev --port 4399 &
    npx astro build && npx astro preview --port 4398 &
    python3 scripts/tailscode-stage/same.py [DEV_URL] [BUILT_URL]

It prints nothing but `same` for every page, size and place in the page when they agree, and exits 1 when
they do not. Sizes are left out, since they only follow from what is printed, and so is what moves.
"""

import json
import sys

from playwright.sync_api import sync_playwright

DEV = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:4399"
BUILT = sys.argv[2] if len(sys.argv) > 2 else "http://127.0.0.1:4398"

MOVES = {
    "transform", "opacity", "perspective-origin", "transform-origin", "animation-name", "filter", "translate",
}
FOLLOWS = {
    "block-size", "height", "width", "inline-size", "grid-template-rows", "grid-template-columns",
    "margin-inline-start", "margin-left", "padding-left", "padding-right", "padding-inline-start",
    "padding-inline-end", "top", "left", "right", "bottom", "inset-block-start", "inset-block-end",
    "inset-inline-start", "inset-inline-end",
}  # fmt: skip

SIZES = [
    (1440, 900, "no-preference"),
    (390, 844, "no-preference"),
    (844, 390, "no-preference"),
    (1440, 900, "reduce"),
    (390, 844, "reduce"),
]

PLACES = {
    "/tailscode/": ["", "terminal", "blender", "desk", "setup", "get"],
    "/tailscode/features/": [""],
    "/tailscode/agents/": [""],
    "/tailscode/claude-code/": [""],
    "/tailscode/support/": [""],
    "/tailscode/privacy/": [""],
    "/solarbeam/": ["", "webb", "time", "screens", "pricing", "get"],
    "/solarbeam/features/": ["", "timeline", "planetarium", "ratings"],
}

READ = """() => {
  const all = [];
  for (const element of document.querySelectorAll('html, body, body *')) {
    if (element.closest('script, style, astro-dev-toolbar, vite-error-overlay')) continue;
    for (const pseudo of ['', '::before', '::after']) {
      const style = getComputedStyle(element, pseudo || null);
      if (pseudo && style.content === 'none') continue;
      const name = element.tagName.toLowerCase() + (element.id ? '#' + element.id : '')
        + (typeof element.className === 'string' && element.className ? '.' + element.className.split(' ')[0] : '');
      const read = {};
      for (const key of style) read[key] = style.getPropertyValue(key);
      all.push([name + pseudo, read]);
    }
  }
  return JSON.stringify(all);
}"""

GO = """(id) => {
  document.documentElement.style.scrollSnapType = 'none';
  const at = id ? document.getElementById(id).getBoundingClientRect().top + scrollY : 0;
  scrollTo({ top: at, behavior: 'instant' });
}"""


def read(browser, url: str, size: tuple[int, int, str], places: list[str]) -> list:
    """Every element's styles at each of the places."""
    wide, high, motion = size
    context = browser.new_context(viewport={"width": wide, "height": high}, reduced_motion=motion)
    page = context.new_page()
    page.goto(url, wait_until="load")
    found = []
    for place in places:
        page.evaluate(GO, place)
        page.wait_for_timeout(1600)
        found.append(json.loads(page.evaluate(READ)))
    context.close()
    return found


def differs(key: str, one: str, other: str | None) -> bool:
    """Whether a property is set differently, and not only moved or sized by something else."""
    return one != other and key not in MOVES | FOLLOWS and not key.startswith("--") and "url(" not in one


def main() -> int:
    """Compares both sites everywhere and prints what is not the same."""
    bad = 0
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chromium", headless=True)
        for path, places in PLACES.items():
            for size in SIZES:
                pair = [read(browser, base + path, size, places) for base in (DEV, BUILT)]
                for place, one, other in zip(places, *pair):
                    lines = []
                    if len(one) != len(other):
                        lines.append(f"{len(one)} elements against {len(other)}")
                    for (name, a), (_, b) in zip(one, other):
                        wrong = {k: (v, b.get(k)) for k, v in a.items() if differs(k, v, b.get(k))}
                        if wrong:
                            lines.append(f"{name} {dict(list(wrong.items())[:5])}")
                    bad += len(lines)
                    print(path + (f"#{place}" if place else ""), *size, "differs" if lines else "same")
                    for line in lines[:8]:
                        print("   ", line)
        browser.close()
    return 1 if bad else 0


if __name__ == "__main__":
    raise SystemExit(main())
