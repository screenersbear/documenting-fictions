// The Mac app checking itself (mac/check.sh runs it with DF_SELFTEST=<folder>): off screen, with a throwaway
// store so nothing you saved is touched. It checks the small rules (which files, which links, download names),
// then opens the shelf and every notebook and fails on any script error or missing file, saves a download, and
// writes results.json and a picture of each page into the folder before it quits.
import AppKit
import WebKit

final class SelfTest: NSObject, WKScriptMessageHandler {
  // Sends the page's script errors to the self-test.
  static let errorCatcher = WKUserScript(source: """
    (function () {
      var send = function (m) { try { webkit.messageHandlers.dfcheck.postMessage(String(m)); } catch (e) {} };
      window.addEventListener('error', function (e) { send((e.message || 'error') + ' @ ' + (e.filename || '') + ':' + (e.lineno || '')); });
      window.addEventListener('unhandledrejection', function (e) { send('unhandled: ' + ((e.reason && e.reason.message) || e.reason)); });
    })();
    """, injectionTime: .atDocumentStart, forMainFrameOnly: false)

  static let pages = ["", "ref/", "the-eye/", "contact-sheet/", "rounds/"]

  let app: AppDelegate
  let folder: URL
  private var results: [[String: Any]] = []
  private var errors: [String] = []

  init(app: AppDelegate, folder: URL) {
    self.app = app
    self.folder = folder
  }

  func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
    errors.append("\(message.body)")
  }

  func check(_ name: String, _ ok: Bool, _ detail: String = "") {
    results.append(["name": name, "ok": ok, "detail": detail])
  }

  func run() {
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    app.web.configuration.userContentController.add(self, name: "dfcheck")
    try? FileManager.default.removeItem(at: motherFolder)
    try? FileManager.default.createDirectory(at: motherFolder, withIntermediateDirectories: true)
    rules()
    frameChecks()
    resizeChecks()
    motherChecks()
    assistChecks()
    openPage(0)
  }

  // The small rules, without a page.
  func rules() {
    let root = app.webRoot
    check("files: the shelf is index.html", Files.resolve("/", in: root)?.lastPathComponent == "index.html")
    check("files: a notebook folder opens its index.html", Files.resolve("/rounds/", in: root)?.path.hasSuffix("rounds/index.html") == true)
    check("files: a folder without its slash opens its index.html", Files.resolve("/the-eye", in: root)?.path.hasSuffix("the-eye/index.html") == true)
    check("files: nothing outside the app's folder", Files.resolve("/../../../etc/hosts", in: root) == nil)
    check("files: an encoded step outside is refused too", Files.resolve("/%2E%2E/%2E%2E/etc/hosts", in: root) == nil)
    check("files: a missing file is nil", Files.resolve("/no-such-file.js", in: root) == nil)
    let kinds = ["a.js": "text/javascript", "a.mjs": "text/javascript", "a.wasm": "application/wasm", "a.css": "text/css",
                 "a.svg": "image/svg+xml", "a.json": "application/json", "a.png": "image/png", "a.woff2": "font/woff2"]
    for (name, want) in kinds { check("files: \(name) is \(want)", Files.mime(URL(fileURLWithPath: name)) == want, Files.mime(URL(fileURLWithPath: name))) }
    check("links: the notebooks stay inside", Links.place(URL(string: "df://app/rounds/")) == .inside)
    check("links: a page's own blob stays inside", Links.place(URL(string: "blob:df://app/1234")) == .inside)
    check("links: a blank window stays inside", Links.place(URL(string: "about:blank")) == .inside)
    check("links: web pages open in the browser", Links.place(URL(string: "https://www.instagram.com/x/")) == .browser)
    check("links: mail opens in Mail", Links.place(URL(string: "mailto:a@b.c")) == .browser)
    let link = { (text: String) in AppLink.page(URL(string: text)!)?.absoluteString }
    check("link: a notebook's For the brain", link("documentingfictions://the-eye/brain") == "df://app/the-eye/?for=brain")
    check("link: Layouts by its name or its folder", link("DOCUMENTINGFICTIONS://Layouts/Brain/") == "df://app/contact-sheet/?for=brain"
      && link("documentingfictions://contact-sheet/brain") == "df://app/contact-sheet/?for=brain")
    check("link: brain alone is Ref's", link("documentingfictions://brain") == "df://app/ref/?for=brain")
    check("link: a notebook alone opens it", link("documentingfictions://rounds") == "df://app/rounds/")
    check("link: anything else opens nothing", link("documentingfictions://nowhere/brain") == nil
      && link("documentingfictions://ref/other") == nil && link("https://ref/brain") == nil && link("documentingfictions:ref") == nil)
    let dir = URL(fileURLWithPath: "/tmp/x")
    let taken: Set<String> = ["/tmp/x/Backup.json", "/tmp/x/Backup 2.json", "/tmp/x/Notes"]
    let exists: (URL) -> Bool = { taken.contains($0.path) }
    check("downloads: a free name is kept", Downloads.freeName("Shoot.pdf", in: dir, exists: exists).lastPathComponent == "Shoot.pdf")
    check("downloads: a taken name gets the next number", Downloads.freeName("Backup.json", in: dir, exists: exists).lastPathComponent == "Backup 3.json")
    check("downloads: a name without an ending gets a number", Downloads.freeName("Notes", in: dir, exists: exists).lastPathComponent == "Notes 2")
    check("downloads: slashes can't make folders", Downloads.freeName("a/b.txt", in: dir, exists: exists).lastPathComponent == "a-b.txt")
    check("downloads: an empty name is Download", Downloads.freeName("  ", in: dir, exists: exists).lastPathComponent == "Download")
    check("keep sending: photos left, it sends again", KeepRules.next(left: 3, since: 10) == .again)
    check("keep sending: none left, it quits", KeepRules.next(left: 0, since: 10) == .quit)
    check("keep sending: the page can't say, it quits", KeepRules.next(left: nil, since: 10) == .quit)
    check("keep sending: after 3 hours it stops and quits", KeepRules.next(left: 3, since: KeepRules.longest) == .quit)
    check("keep sending: the Dock shows how many", KeepRules.badge(12) == "12" && KeepRules.badge(0) == nil && KeepRules.badge(nil) == nil)
  }

  // Each page: opened, given time to draw, then checked.
  func openPage(_ n: Int) {
    guard n < SelfTest.pages.count else { return tryDownload() }
    let path = SelfTest.pages[n]
    errors = []
    let missingBefore = app.server.missing.count
    app.web.load(URLRequest(url: URL(string: "df://app/\(path)")!))
    waitForLoad { [self] in
      app.web.evaluateJavaScript("document.body ? document.body.innerText.trim().length : 0") { [self] value, _ in
        let name = path.isEmpty ? "the shelf" : path
        let missing = Array(app.server.missing.dropFirst(missingBefore))
        check("\(name): opens with words on it", ((value as? Int) ?? 0) > 0, "\(value ?? 0) characters")
        check("\(name): no script errors", errors.isEmpty, errors.joined(separator: " | "))
        check("\(name): no missing files", missing.isEmpty, missing.joined(separator: ", "))
        snapshot(path.isEmpty ? "shelf" : String(path.dropLast())) { self.openPage(n + 1) }
      }
    }
  }

  // Waits until the page stops loading, then 3 more seconds for the notebook to draw.
  func waitForLoad(tries: Int = 0, then done: @escaping () -> Void) {
    DispatchQueue.main.asyncAfter(deadline: .now() + 0.5) { [self] in
      if app.web.isLoading && tries < 60 { return waitForLoad(tries: tries + 1, then: done) }
      DispatchQueue.main.asyncAfter(deadline: .now() + 3, execute: done)
    }
  }

  func snapshot(_ name: String, then done: @escaping () -> Void) {
    app.web.takeSnapshot(with: nil) { [self] image, _ in
      if let tiff = image?.tiffRepresentation, let rep = NSBitmapImageRep(data: tiff),
         let png = rep.representation(using: .png, properties: [:]) {
        try? png.write(to: folder.appendingPathComponent("\(name).png"))
      }
      done()
    }
  }

  // A file the page hands over lands in the downloads folder, under its own name.
  func tryDownload() {
    let js = """
      var a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob(['checked'], { type: 'text/plain' }));
      a.download = 'selftest.txt'; document.body.appendChild(a); a.click(); a.remove();
      """
    app.web.evaluateJavaScript(js) { [self] _, _ in
      DispatchQueue.main.asyncAfter(deadline: .now() + 3) { [self] in
        let file = app.page.downloads.folder.appendingPathComponent("selftest.txt")
        let text = try? String(contentsOf: file, encoding: .utf8)
        check("downloads: a file the page hands over is saved", text == "checked", file.path)
        tryMother()
      }
    }
  }

  // Sync talks to GitHub from the page (df://app is its own address, not github.io): GitHub must answer it. Its
  // rate_limit page needs no key and costs nothing. Skipped when this Mac is offline.
  func tryGitHub() {
    let url = URL(string: "https://api.github.com/rate_limit")!
    URLSession.shared.dataTask(with: url) { [self] _, response, _ in
      DispatchQueue.main.async { [self] in
        guard (response as? HTTPURLResponse)?.statusCode == 200 else {
          check("sync: GitHub answers the page (skipped: offline)", true)
          return tryPhotosLeft()
        }
        let js = "const r = await fetch('\(url.absoluteString)', { cache: 'no-store' }); return r.status;"
        app.web.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { [self] result in
          let status = (try? result.get()) as? Int
          check("sync: GitHub answers the page", status == 200, "\(String(describing: try? result.get()))")
          tryPhotosLeft()
        }
      }
    }.resume()
  }

  // Closing the window keeps the app sending only while Layouts says photos are left (mac/keep-sending.swift):
  // with no sync key, as here, none, so it quits as before.
  func tryPhotosLeft() {
    app.web.load(URLRequest(url: URL(string: "df://app/contact-sheet/")!))
    waitForLoad { [self] in
      let js = "return window.DFSync && window.DFSync.sendLeft ? await window.DFSync.sendLeft() : -1;"
      app.web.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { [self] result in
        let left = ((try? result.get()) as? NSNumber)?.intValue
        check("keep sending: Layouts says how many photos are left (none without a key)", left == 0, "\(String(describing: left))")
        finish()
      }
    }
  }

  func finish() {
    let passed = results.filter { ($0["ok"] as? Bool) == true }.count
    let failed = results.filter { ($0["ok"] as? Bool) != true }
    let report: [String: Any] = ["passed": passed, "failed": failed.count, "checks": results]
    if let data = try? JSONSerialization.data(withJSONObject: report, options: [.prettyPrinted, .sortedKeys]) {
      try? data.write(to: folder.appendingPathComponent("results.json"))
    }
    print("Mac app self-test: \(passed) passed, \(failed.count) failed")
    for f in failed { print("  FAILED \(f["name"] ?? ""): \(f["detail"] ?? "")") }
    exit(failed.isEmpty ? 0 : 1)
  }
}
