#!/usr/bin/python
"""Looks at a page as Safari's engine draws it, on a Linux machine and with no window.

  scripts/webkit-look.py http://localhost:4321/tailscode/ page.png [WIDTH HEIGHT]

Goes down the page once so everything loads, prints how tall each section is and what failed, and
writes the whole page to a picture. A section much taller than the same one in Chromium is the thing
to look at. Needs `webkitgtk-6.0`, `python-gobject` and `xorg-server-xvfb`. Without `gst-libav` no
film plays here: it is listed as failed and shows its poster.
"""

import json
import os
import signal
import sys

WALK = """
const failed = [];
addEventListener('error', ({ target }) => failed.push(target?.currentSrc || target?.src), true);
const rest = (time) => new Promise((done) => setTimeout(done, time));
for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * 0.8) {
  scrollTo({ top: y, behavior: 'instant' });
  await rest(70);
}
const shown = [...document.images].filter((image) => image.offsetWidth);
const loaded = shown.map((image) => image.decode().catch(() => failed.push(image.currentSrc)));
await Promise.race([Promise.all(loaded), rest(5000)]);
scrollTo({ top: 0, behavior: 'instant' });
await rest(1500);
return JSON.stringify({
  page: [document.documentElement.scrollWidth, document.documentElement.scrollHeight],
  failed: [...new Set(failed.filter(Boolean))],
  sections: [...document.querySelectorAll('main section')].map((section) => [
    section.id || section.className.split(' ')[0],
    section.offsetHeight,
  ]),
});
"""


def hidden() -> None:
    """Starts the script again on a display of its own that nobody sees and that ends with it.

    An agent's shell hands its blocked signals down, and a display that never gets the signal to
    end stays behind for good, so they are let through first.
    """
    signal.pthread_sigmask(signal.SIG_SETMASK, ())
    os.environ.update(
        WEBKIT_LOOK="1", GDK_BACKEND="x11", GSK_RENDERER="cairo", LIBGL_ALWAYS_SOFTWARE="1"
    )
    os.environ["WEBKIT_DISABLE_DMABUF_RENDERER"] = "1"
    os.environ.pop("WAYLAND_DISPLAY", None)
    screen = ("xvfb-run", "-a", "-s", "-screen 0 2600x1600x24")
    os.execvp(screen[0], [*screen, sys.executable, *sys.argv])


def look(url: str, picture: str, width: int, height: int) -> None:
    import gi

    gi.require_version("Gtk", "4.0")
    gi.require_version("WebKit", "6.0")
    from gi.repository import GLib, Gtk, WebKit

    Gtk.init()
    loop = GLib.MainLoop()
    view = WebKit.WebView(network_session=WebKit.NetworkSession.new_ephemeral())
    view.set_size_request(width, height)
    window = Gtk.Window(default_width=width, default_height=height, decorated=False, child=view)

    def taken(_: WebKit.WebView, result: object) -> None:
        view.get_snapshot_finish(result).save_to_png(picture)
        loop.quit()

    def walked(_: WebKit.WebView, result: object) -> None:
        told = json.loads(view.call_async_javascript_function_finish(result).to_string())
        print("page", *told["page"])
        for name, tall in told["sections"]:
            print(f"{tall:6} {name}")
        for source in told["failed"]:
            print("FAILED", source)
        whole = WebKit.SnapshotRegion.FULL_DOCUMENT
        view.get_snapshot(whole, WebKit.SnapshotOptions.NONE, None, taken)

    def changed(_: WebKit.WebView, event: WebKit.LoadEvent) -> None:
        if event == WebKit.LoadEvent.FINISHED:
            view.call_async_javascript_function(WALK, -1, None, None, None, None, walked)

    def late() -> None:
        sys.exit("nothing after a minute")

    view.connect("load-changed", changed)
    window.present()
    view.load_uri(url)
    GLib.timeout_add_seconds(60, late)
    loop.run()


if __name__ == "__main__":
    if len(sys.argv) not in (3, 5):
        sys.exit(__doc__)
    if "WEBKIT_LOOK" not in os.environ:
        hidden()
    width, height = map(int, sys.argv[3:5] or (390, 844))
    look(sys.argv[1], sys.argv[2], width, height)
