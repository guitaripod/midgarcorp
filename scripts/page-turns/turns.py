"""Measures how smoothly a page of the site turns on a real iPhone, with a real finger's touches.

    python3 scripts/page-turns/turns.py build DIST       put a built site into the app, sign it, install it
    python3 scripts/page-turns/turns.py walk             turn every page to the end and back, and count the frames
    python3 scripts/page-turns/turns.py rest             how fast the picture is drawn while each page stands
    python3 scripts/page-turns/turns.py way              the same at each tenth of the way between two pages
    python3 scripts/page-turns/turns.py hand             turn what a film lets a visitor turn, and count its pictures
    python3 scripts/page-turns/turns.py cost             what each part of Solar Beam's sky costs, in milliseconds

`--page /tailscode/` measures another page than `/solarbeam/`; what a run left lies in the folder `--out` names. The
built site is the `dist` of `astro build`: only a phone shows how a page turns, and only a finger does, because a page
scrolled by a script snaps at once. Compare two builds at the same heat (0 is cool, 2 already slows the phone down).

It wants a Mac with the phone paired, and three things that are nobody's but yours, in the environment:

- `PAGE_TURNS_DEVICE`: the phone's id (`xcrun devicectl list devices`).
- `PAGE_TURNS_IDENTITY`: the signing identity (`security find-identity -v -p codesigning`).
- `PAGE_TURNS_PROFILE`: a development profile for any bundle id that knows the phone.

`PAGE_TURNS_LOCK` names a file to hold while the phone is in use, when more than one session shares it.
"""

import argparse
import base64
import json
import os
import plistlib
import shutil
import subprocess
import sys
import tempfile
import time
from contextlib import contextmanager
from pathlib import Path

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[1]
BUNDLE = "cc.midgarcorp.scratch.pageturns"
FRAME = 1000 / 60


def told(name):
    """A setting only the one who runs this can give."""
    value = os.environ.get(name)
    if not value:
        sys.exit(f"{name} is not set: see the head of {Path(__file__).name}")
    return value


def run(*words, quiet=True):
    """A command that has to work; its own words are only shown when it does not."""
    done = subprocess.run([str(word) for word in words], capture_output=quiet, text=True)
    if done.returncode:
        sys.exit(f"{' '.join(str(word) for word in words[:4])} failed\n{done.stdout or ''}{done.stderr or ''}")
    return done.stdout or ""


@contextmanager
def phone():
    """The phone, held for as long as a run takes when `PAGE_TURNS_LOCK` says others use it too."""
    lock = os.environ.get("PAGE_TURNS_LOCK")
    if not lock:
        yield
        return
    import fcntl

    with open(lock, "w") as held:
        fcntl.flock(held, fcntl.LOCK_EX)
        yield


def compile_app(app, work):
    """The app itself: a web view, a finger and a small server for the site it carries."""
    target = ["-target", "arm64-apple-ios17.0"]
    finger = work / "Finger.o"
    run("xcrun", "-sdk", "iphoneos", "clang", "-fobjc-arc", "-O", *target, "-c", HERE / "Finger.m", "-o", finger)
    sources = [HERE / "Turner.swift", HERE / "Serve.swift", finger]
    header = ["-import-objc-header", HERE / "Finger.h"]
    run("xcrun", "-sdk", "iphoneos", "swiftc", "-O", "-swift-version", "5", *target, *sources, *header, "-o", app / "PageTurns")
    shutil.copy(HERE / "Info.plist", app)


def carry(dist, app):
    """The built site inside the app, its drawing workers counting their own frames, and the page that times the sky."""
    site = app / "site"
    shutil.copytree(dist, site)
    counter = (HERE / "worker.js").read_text()
    for worker in site.glob("_astro/*worker*.js"):
        worker.write_text(counter + worker.read_text())
    (site / "cost").mkdir()
    shutil.copy(HERE / "cost.html", site / "cost/index.html")
    esbuild = SITE / "node_modules/.bin/esbuild"
    run(esbuild, HERE / "cost.mjs", "--bundle", "--format=esm", f"--outfile={site / 'cost/cost.js'}", "--log-level=error")


def sign(app, work):
    """Signs from the desktop's own session: `codesign` cannot reach the login keychain out of a shell that came in over
    the network, so a job that runs once does it."""
    profile = Path(told("PAGE_TURNS_PROFILE")).expanduser()
    shutil.copy(profile, app / "embedded.mobileprovision")
    known = plistlib.loads(run("security", "cms", "-D", "-i", profile).encode())
    rights = known["Entitlements"] | {"application-identifier": f"{known['TeamIdentifier'][0]}.{BUNDLE}"}
    rights.pop("keychain-access-groups", None)
    (work / "rights.plist").write_bytes(plistlib.dumps(rights))
    said, label = work / "signed.txt", f"{BUNDLE}.sign"
    words = f"codesign -f -s {told('PAGE_TURNS_IDENTITY')} --entitlements {work / 'rights.plist'} {app} > {said} 2>&1; echo done $? >> {said}"
    job = work / f"{label}.plist"
    job.write_bytes(plistlib.dumps({"Label": label, "ProgramArguments": ["/bin/bash", "-c", words], "RunAtLoad": True}))
    desktop = f"gui/{os.getuid()}"
    subprocess.run(["launchctl", "bootout", f"{desktop}/{label}"], capture_output=True)
    run("launchctl", "bootstrap", desktop, job)
    for _ in range(120):
        if said.exists() and "done" in said.read_text():
            break
        time.sleep(0.5)
    subprocess.run(["launchctl", "bootout", f"{desktop}/{label}"], capture_output=True)
    if not said.exists() or "done 0" not in said.read_text():
        sys.exit(f"could not sign: {said.read_text() if said.exists() else 'no answer'}")


def build(given):
    dist = Path(given.dist).resolve()
    if not (dist / "_astro").is_dir():
        sys.exit(f"{dist} is no built site")
    with tempfile.TemporaryDirectory() as place:
        work = Path(place)
        app = work / "PageTurns.app"
        app.mkdir()
        compile_app(app, work)
        carry(dist, app)
        sign(app, work)
        with phone():
            run("xcrun", "devicectl", "device", "install", "app", "--device", told("PAGE_TURNS_DEVICE"), app)
    print("installed")


def launch(given, name, env, scripts):
    """Runs the app once and gives what it printed. The page's own frames are always counted."""
    code = "\n".join((HERE / script).read_text() for script in ("frames.js", *scripts))
    env = {"TURN_PAGE": given.page, "TURN_SCRIPT": base64.b64encode(code.encode()).decode(), **env}
    device = told("PAGE_TURNS_DEVICE")
    words = ["xcrun", "devicectl", "device", "process", "launch", "--console", "--terminate-existing"]
    given.out.mkdir(parents=True, exist_ok=True)
    with phone():
        done = subprocess.run(
            [*words, "--device", device, "-e", json.dumps(env), BUNDLE], capture_output=True, text=True, timeout=240
        )
        (given.out / f"{name}.log").write_text(done.stdout + done.stderr)
        failed = [line for line in done.stdout.splitlines() if line.startswith("FAIL")]
        if failed:
            sys.exit(failed[0])
        if name == "walk":
            fetch(device, given.out / "walk.json")
    return done.stdout


def fetch(device, file):
    """What a walk left on the phone; it can take a moment to be there after the app has ended."""
    words = ["xcrun", "devicectl", "device", "copy", "from", "--device", device, "--domain-type", "appDataContainer"]
    words += ["--domain-identifier", BUNDLE, "--source", "Documents/turns.json", "--destination", str(file)]
    for _ in range(8):
        if not subprocess.run(words, capture_output=True).returncode and file.exists():
            return
        time.sleep(1)
    sys.exit("the phone gave nothing back")


def said(output):
    """What a page that timed itself found, and how warm the phone was."""
    lines = dict(line.split(" ", 1) for line in output.splitlines() if line.startswith(("SAID ", "HEAT ")))
    if "SAID" not in lines:
        sys.exit("the page said nothing")
    print(f"heat {lines.get('HEAT')}")
    found = json.loads(lines["SAID"])
    if isinstance(found, dict) and "error" in found:
        sys.exit(found["error"])
    return found


def walk(given):
    env = {"TURN_WAIT": str(given.wait), "TURN_REST": str(given.rest)}
    launch(given, "walk", env, [])
    show(json.loads((given.out / "walk.json").read_text()))


def show(seen):
    """Each turn's frames on the page's own thread, then the drawing worker's, then where the picture stood still."""
    log = json.loads(seen["log"])
    frames, everything, missed = log["frames"], [], 0
    print(f"heat {seen['heat']}, canvas {seen['canvas']}, screen {seen['page']['width']}x{seen['page']['height']}")
    for start, end, began, landed in seen["turns"]:
        gaps = [(b - a, a - began) for a, b in zip(frames, frames[1:]) if began - 20 <= a <= landed + 500]
        late = [(gap, at) for gap, at in gaps if gap > 25]
        everything += [gap for gap, _ in gaps]
        missed += sum(round(gap / FRAME) - 1 for gap, _ in late)
        long = "  ".join(f"{gap:.0f} ms at {at:.0f}" for gap, at in sorted(late, reverse=True)[:4])
        print(f"{start:>3.0f} to {end:<3.0f}{len(gaps):4} frames, {len(late):2} late  {long}")
        held = [(took, at - began, name) for at, took, name in log["costs"] if began - 20 <= at <= landed + 500 and took > 4]
        if held:
            print("          held by", ", ".join(f"{name} {took:.0f} ms at {at:.0f}" for took, at, name in sorted(held, reverse=True)[:5]))
    share = 100 * missed / (len(everything) + missed)
    print(f"{share:.1f} % of {len(everything) + missed} frames missed, the longest {max(everything):.0f} ms")
    for _, _, name in [cost for cost in log["costs"] if cost[2].startswith("error")][:5]:
        print(name)
    show_picture(json.loads(seen["stage"] or "[]"), seen["turns"])


def show_picture(drawn, turns):
    """The same for a picture that is drawn on a thread of its own."""
    if len(drawn) < 2:
        return
    print("the picture")
    for start, end, began, landed in turns:
        here = [(at, took) for at, took in drawn if began <= at <= landed + 1400]
        gaps = [(b[0] - a[0], a[0] - began) for a, b in zip(here, here[1:])]
        if not gaps:
            continue
        pace = 1000 * len(gaps) / sum(gap for gap, _ in gaps)
        still = "  ".join(f"{gap:.0f} ms at {at:.0f}" for gap, at in gaps if gap > 80)
        script = sum(took for _, took in here) / len(here)
        print(f"{start:>3.0f} to {end:<3.0f}{pace:4.0f} a second, script {script:.1f} ms  {still}")


def rest(given):
    for page, pace, longest in said(launch(given, "rest", {"TURN_ASKS": "1"}, ["rest.js"])):
        print(f"{page + 1:>3}  {pace} a second, the longest {longest} ms")


def way(given):
    for place, pace in said(launch(given, "way", {"TURN_ASKS": "1"}, ["way.js"])):
        print(f"{place + 1:>5.1f}  {pace:>3}  {'#' * (pace // 2)}")


def hand(given):
    env = {"TURN_ASKS": "1", "TURN_HAND": "1"}
    for end, degrees, pace, longest, av1 in said(launch(given, "hand", env, ["hand.js"])):
        print(f"{end} at {degrees} degrees: {pace} pictures a second, the longest {longest} ms, {'AV1' if av1 else 'H.264'}")


def cost(given):
    given.page = "/cost/"
    found = said(launch(given, "cost", {"TURN_ASKS": "1"}, []))
    print(f"canvas {found['size']}")
    for place, whole, parts in found["said"]:
        dear = sorted(((ms, name) for name, ms in parts.items() if ms), reverse=True)
        print(f"{place + 1:>5.1f}  {whole:5.1f} ms  ", "  ".join(f"{name} {ms:.1f}" for ms, name in dear))


def main():
    asked = argparse.ArgumentParser(description="Measures how a page of the site turns on a real iPhone.")
    asked.add_argument("what", choices=["build", "walk", "rest", "way", "hand", "cost"])
    asked.add_argument("dist", nargs="?", default=SITE / "dist")
    asked.add_argument("--page", default="/solarbeam/")
    asked.add_argument("--out", type=Path, default=Path(tempfile.gettempdir()) / "page-turns")
    asked.add_argument("--wait", type=float, default=8, help="seconds before the first turn")
    asked.add_argument("--rest", type=float, default=1.6, help="seconds a page stands before the next turn")
    given = asked.parse_args()
    {"build": build, "walk": walk, "rest": rest, "way": way, "hand": hand, "cost": cost}[given.what](given)


if __name__ == "__main__":
    main()
