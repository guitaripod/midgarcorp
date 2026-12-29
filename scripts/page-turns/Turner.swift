import UIKit
import WebKit

private let env = ProcessInfo.processInfo.environment

/// Writes down when every frame of the page was drawn, and each call that held the page's thread for over a
/// millisecond, from before the page's own scripts run.
private let probe = """
(() => {
  const log = (window.__log = { frames: [], costs: [] });
  const own = window.requestAnimationFrame.bind(window);
  const timed = (name, work) => {
    const from = performance.now();
    const back = work();
    const took = performance.now() - from;
    if (took > 1) log.costs.push([from, took, name]);
    return back;
  };
  window.requestAnimationFrame = (work) => own((time) => timed('frame ' + (work.name || '?'), () => work(time)));
  const beat = () => { log.frames.push(performance.now()); own(beat); };
  own(beat);
  const wrap = (type, names) => names.forEach((name) => {
    const told = type.prototype[name];
    type.prototype[name] = function (...given) { return timed(name, () => told.apply(this, given)); };
  });
  wrap(WebGL2RenderingContext, ['texImage2D', 'texSubImage2D', 'generateMipmap', 'drawArrays', 'getProgramParameter']);
  wrap(CanvasRenderingContext2D, ['drawImage', 'getImageData']);
  wrap(HTMLMediaElement, ['play', 'pause', 'load']);
  addEventListener('error', (event) => log.costs.push([performance.now(), 0, 'error ' + event.message]));
})();
"""

private let pages = """
JSON.stringify({
  tops: [...document.querySelectorAll('[data-page]')].map((page) => page.getBoundingClientRect().top + scrollY),
  width: innerWidth, height: innerHeight, grain: devicePixelRatio,
  root: { ...document.documentElement.dataset },
})
"""

private let canvas = "JSON.stringify((({ width, height }) => [width, height])(document.querySelector('canvas') ?? {}))"

/// Opens one page of the site, turns it page by page to the end and back with a finger, and leaves what it saw in
/// `Documents/turns.json`. A page that measures itself (`TURN_ASKS`) is only waited for, after a finger has gone across what
/// it lets a visitor turn when that is asked for (`TURN_HAND`).
final class Turner: UIViewController, WKNavigationDelegate {
    private let web: WKWebView
    private var serve: Serve?
    private var finger: Finger?
    private var from = CGPoint.zero, way = CGVector.zero, began = 0.0, takes = 0.0
    private var over: CheckedContinuation<Void, Never>?

    init() {
        let set = WKWebViewConfiguration()
        set.allowsInlineMediaPlayback = true
        set.mediaTypesRequiringUserActionForPlayback = []
        set.websiteDataStore = .nonPersistent()
        let given = env["TURN_SCRIPT"].flatMap { Data(base64Encoded: $0) }.map { String(decoding: $0, as: UTF8.self) }
        for script in [probe, given].compactMap(\.self) {
            set.userContentController.addUserScript(WKUserScript(source: script, injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        web = WKWebView(frame: .zero, configuration: set)
        super.init(nibName: nil, bundle: nil)
    }

    @available(*, unavailable)
    required init?(coder: NSCoder) { nil }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .black
        web.frame = view.bounds
        web.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        web.scrollView.contentInsetAdjustmentBehavior = .never
        web.navigationDelegate = self
        web.isInspectable = true
        view.addSubview(web)
        UIApplication.shared.isIdleTimerDisabled = true
        serve = try? Serve(port: 8099)
        let page = env["TURN_PAGE"] ?? "/"
        web.load(URLRequest(url: URL(string: page.hasPrefix("http") ? page : "http://127.0.0.1:8099\(page)")!))
        Task {
            guard env["TURN_ASKS"] != nil else { return await walk() }
            if env["TURN_HAND"] != nil { await hand() }
            await wait()
        }
    }

    func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { leave("FAIL the page's process ended") }
    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) { leave("FAIL \(error)") }

    private func leave(_ word: String) {
        print(word)
        exit(0)
    }

    private func ask(_ script: String) async -> String? {
        try? await web.evaluateJavaScript(script) as? String
    }

    /// Waits up to two minutes for a page that times itself to say what it found in `window.__done`.
    private func wait() async {
        for _ in 0..<1200 {
            try? await Task.sleep(for: .milliseconds(100))
            guard let said = await ask("window.__done") else { continue }
            print("HEAT \(ProcessInfo.processInfo.thermalState.rawValue)")
            leave("SAID \(said)")
        }
        leave("FAIL nothing said in two minutes")
    }

    private func walk() async {
        try? await Task.sleep(for: .seconds(Double(env["TURN_WAIT"] ?? "") ?? 8))
        guard let told = await ask(pages), let page = try? JSONSerialization.jsonObject(with: Data(told.utf8)) as? [String: Any],
            let tops = page["tops"] as? [Double], tops.count > 1
        else { return leave("FAIL no pages") }
        let rest = Double(env["TURN_REST"] ?? "") ?? 1.6
        let last = min(tops.count - 1, Int(env["TURN_PAGES"] ?? "") ?? 99)
        var turns: [[Double]] = [], at = 0
        for next in Array(1...last) + (0..<last).reversed() {
            let started = await now()
            await flick(on: next > at)
            await land(on: tops[next])
            turns.append([Double(at), Double(next), started, await now()])
            at = next
            try? await Task.sleep(for: .seconds(rest))
        }
        await keep(["page": page, "turns": turns, "log": await ask("JSON.stringify(window.__log)") ?? "", "stage": await ask("JSON.stringify(window.__stage)") ?? "", "canvas": await ask(canvas) ?? ""])
    }

    private func keep(_ seen: [String: Any]) async {
        let state = ProcessInfo.processInfo
        let all = seen.merging(["heat": state.thermalState.rawValue, "saving": state.isLowPowerModeEnabled]) { a, _ in a }
        let file = URL.documentsDirectory.appending(path: "turns.json")
        try? JSONSerialization.data(withJSONObject: all).write(to: file)
        leave("DONE")
    }

    private func now() async -> Double {
        (try? await web.evaluateJavaScript("performance.now()") as? Double) ?? 0
    }

    private func land(on top: Double) async {
        let since = CACurrentMediaTime()
        while CACurrentMediaTime() - since < 2, abs(web.scrollView.contentOffset.y - top) > 0.4 {
            try? await Task.sleep(for: .milliseconds(8))
        }
    }

    /// One page on or back: a finger that crosses a third of the screen in an eighth of a second and lets go.
    private func flick(on: Bool) async {
        let high = view.bounds.height
        await draw(from: CGPoint(x: view.bounds.midX, y: high * (on ? 0.72 : 0.38)), by: CGVector(dx: 0, dy: high * (on ? -0.3 : 0.3)), for: 0.13)
    }

    /// Waits until a film lets the visitor turn what it shows, and goes across it to one side and back.
    private func hand() async {
        for _ in 0..<500 {
            if await ask("document.querySelector('[data-waits][data-turns]') ? 'yes' : null") != nil { break }
            try? await Task.sleep(for: .milliseconds(100))
        }
        let (wide, high) = (view.bounds.width, view.bounds.height * 0.75)
        for (start, way) in [(0.2, 0.6), (0.8, -0.6)] {
            await draw(from: CGPoint(x: wide * start, y: high), by: CGVector(dx: wide * way, dy: 0), for: 1.2)
            try? await Task.sleep(for: .seconds(1.5))
        }
    }

    /// Takes one finger from a place on the screen to another.
    private func draw(from start: CGPoint, by way: CGVector, for seconds: Double) async {
        guard let window = view.window else { return }
        (from, self.way, takes) = (start, way, seconds)
        began = CACurrentMediaTime()
        finger = Finger()
        finger?.press(start, in: window)
        let link = CADisplayLink(target: self, selector: #selector(step))
        link.preferredFrameRateRange = CAFrameRateRange(minimum: 60, maximum: 120, preferred: 120)
        link.add(to: .main, forMode: .common)
        await withCheckedContinuation { over = $0 }
    }

    @objc private func step(_ link: CADisplayLink) {
        let part = min(1, max(0, (link.timestamp - began) / takes))
        let point = CGPoint(x: from.x + way.dx * part, y: from.y + way.dy * part)
        guard part >= 1 else { finger?.move(point); return }
        finger?.lift(point)
        link.invalidate()
        over?.resume()
        over = nil
    }
}

final class Scene: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options: UIScene.ConnectionOptions) {
        guard let scene = scene as? UIWindowScene else { return }
        window = UIWindow(windowScene: scene)
        window?.rootViewController = Turner()
        window?.makeKeyAndVisible()
    }
}

@main
final class App: UIResponder, UIApplicationDelegate {
    func application(_ application: UIApplication, didFinishLaunchingWithOptions options: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
        setvbuf(stdout, nil, _IOLBF, 0)
        return true
    }

    func application(_ application: UIApplication, configurationForConnecting session: UISceneSession, options: UIScene.ConnectionOptions) -> UISceneConfiguration {
        let set = UISceneConfiguration(name: nil, sessionRole: session.role)
        set.delegateClass = Scene.self
        return set
    }
}
