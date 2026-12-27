import Foundation
import Network

private let kinds = [
    "avif": "image/avif", "css": "text/css", "html": "text/html; charset=utf-8", "js": "text/javascript",
    "json": "application/json", "mp4": "video/mp4", "png": "image/png", "svg": "image/svg+xml",
    "webp": "image/webp", "woff2": "font/woff2",
]

/// The built site out of the app itself, on the phone's own loopback, so no network stands between the page and its
/// files. Films ask for parts of theirs, and get them.
final class Serve {
    private let listener: NWListener
    private let queue = DispatchQueue(label: "serve", attributes: .concurrent)
    private let root = Bundle.main.bundleURL.appending(path: "site")

    init(port: UInt16) throws {
        let set = NWParameters.tcp
        set.requiredLocalEndpoint = .hostPort(host: "127.0.0.1", port: NWEndpoint.Port(rawValue: port)!)
        listener = try NWListener(using: set)
        listener.newConnectionHandler = { [self] one in
            one.start(queue: queue)
            hear(one, Data())
        }
        listener.start(queue: queue)
    }

    private func hear(_ one: NWConnection, _ had: Data) {
        one.receive(minimumIncompleteLength: 1, maximumLength: 65536) { [self] data, _, over, error in
            guard let data, error == nil else { return one.cancel() }
            let all = had + data
            guard let end = all.range(of: Data("\r\n\r\n".utf8)) else { return over ? one.cancel() : hear(one, all) }
            answer(one, String(decoding: all[..<end.lowerBound], as: UTF8.self))
        }
    }

    private func answer(_ one: NWConnection, _ head: String) {
        let lines = head.components(separatedBy: "\r\n")
        let asked = lines[0].split(separator: " ").dropFirst().first?.split(separator: "?").first.map(String.init)
        var path = asked?.removingPercentEncoding ?? "/"
        if path.hasSuffix("/") { path += "index.html" }
        let file = root.appending(path: path)
        guard let body = try? Data(contentsOf: file, options: .mappedIfSafe) else {
            return send(one, "404 Not Found", "", Data())
        }
        let common = "Content-Type: \(kinds[file.pathExtension] ?? "application/octet-stream")\r\nAccept-Ranges: bytes\r\n"
        guard let range = lines.first(where: { $0.lowercased().hasPrefix("range: bytes=") }) else {
            return send(one, "200 OK", common, body)
        }
        let ends = range.dropFirst(13).split(separator: "-", omittingEmptySubsequences: false).map { Int($0) }
        let from = ends.first.flatMap(\.self) ?? 0
        let to = min(ends.dropFirst().first.flatMap(\.self) ?? body.count - 1, body.count - 1)
        guard from <= to else { return send(one, "416 Range Not Satisfiable", "", Data()) }
        send(one, "206 Partial Content", common + "Content-Range: bytes \(from)-\(to)/\(body.count)\r\n", body.subdata(in: from..<to + 1))
    }

    private func send(_ one: NWConnection, _ status: String, _ head: String, _ body: Data) {
        let words = "HTTP/1.1 \(status)\r\n\(head)Content-Length: \(body.count)\r\nConnection: keep-alive\r\n\r\n"
        one.send(content: Data(words.utf8) + body, completion: .contentProcessed { [self] error in
            error == nil ? hear(one, Data()) : one.cancel()
        })
    }
}
