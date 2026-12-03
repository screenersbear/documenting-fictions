// The notebooks' own files, served from inside the app at df://app/ (the copy mac/build.sh puts in
// Contents/Resources/web). One address for every notebook, like screenersbear.github.io on the phone, so they share
// what they save the same way. Nothing here reaches the internet.
import Foundation
import UniformTypeIdentifiers
import WebKit

enum Files {
  static let scheme = "df"
  static let home = URL(string: "df://app/index.html")!

  // The file an address points at, or nil when it would step outside the folder ("..") or names nothing.
  static func resolve(_ path: String, in root: URL) -> URL? {
    var rel = path.removingPercentEncoding ?? path
    if rel.isEmpty || rel.hasSuffix("/") { rel += "index.html" }
    while rel.hasPrefix("/") { rel.removeFirst() }
    let base = root.standardizedFileURL.path
    var file = root.appendingPathComponent(rel).standardizedFileURL
    guard file.path == base || file.path.hasPrefix(base + "/") else { return nil }
    var isDir: ObjCBool = false
    if FileManager.default.fileExists(atPath: file.path, isDirectory: &isDir), isDir.boolValue {
      file = file.appendingPathComponent("index.html")
    }
    return FileManager.default.fileExists(atPath: file.path) ? file : nil
  }

  // What kind of file it is, for the page. Scripts and wasm are spelled out: WebKit refuses a module script
  // or a wasm stream with the wrong type.
  static func mime(_ file: URL) -> String {
    switch file.pathExtension.lowercased() {
    case "js", "mjs": return "text/javascript"
    case "wasm": return "application/wasm"
    case "json", "webmanifest": return "application/json"
    case "html": return "text/html"
    case "css": return "text/css"
    case "svg": return "image/svg+xml"
    case "woff2": return "font/woff2"
    case "woff": return "font/woff"
    case "ttf": return "font/ttf"
    default: return UTType(filenameExtension: file.pathExtension)?.preferredMIMEType ?? "application/octet-stream"
    }
  }
}

// Answers the page's requests for df:// addresses. `missing` keeps what was asked for and not found (the self-test
// reads it).
final class FileServer: NSObject, WKURLSchemeHandler {
  let root: URL
  private(set) var missing: [String] = []
  init(root: URL) { self.root = root }

  func webView(_ webView: WKWebView, start task: WKURLSchemeTask) {
    guard let url = task.request.url else { return }
    guard let file = Files.resolve(url.path, in: root), let data = try? Data(contentsOf: file) else {
      missing.append(url.path)
      let headers = ["Content-Type": "text/plain"]
      task.didReceive(HTTPURLResponse(url: url, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: headers)!)
      task.didReceive(Data("Not found".utf8))
      task.didFinish()
      return
    }
    let headers = ["Content-Type": Files.mime(file), "Content-Length": String(data.count), "Cache-Control": "no-cache"]
    task.didReceive(HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1", headerFields: headers)!)
    task.didReceive(data)
    task.didFinish()
  }

  func webView(_ webView: WKWebView, stop task: WKURLSchemeTask) {}
}
