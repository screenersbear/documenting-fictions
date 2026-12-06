// What the notebooks tell Mother, written straight into her folder on this Mac (App Hub Build 10, parts 9 and 11).
// On the phone the lines wait in the browser until he saves them as a file; here the page hands each one over as it
// happens (shared/data/brain-notes.js and backups.js post to `dfMother`), so App Hub can count them:
//   • a line:  { app: <app.json>, line: <one actions.jsonl line> } → connected/<notebook>/actions.jsonl, and
//     app.json beside it (his switches, kept current); { app } alone when he flips a switch.
//   • a move:  { moved: "backup" | "restore" } → an empty hand-over file in connected/inbox, its name carrying the time
//     (documenting-fictions-moved-<time>-<backup|restore>.brain.json): App Hub's DEVICES reads the newest one
//     (hub.json phone.moves[1].last), and Mother takes it in and files it under inbox/done like any other.
// Mother not on this Mac (no connected folder): nothing is written, and the notebooks work the same.
import Foundation
import WebKit

enum Mother {
  static let books = ["ref", "the-eye", "contact-sheet", "rounds"]
  static let movedPrefix = "documenting-fictions-moved-"
  private static let lineKeys: Set<String> = ["v", "at", "app", "kind", "action", "item", "context"]

  static var connected: URL {
    if let dir = ProcessInfo.processInfo.environment["BRAIN_CONNECTED_DIR"] { return URL(fileURLWithPath: dir) }
    return FileManager.default.homeDirectoryForCurrentUser
      .appendingPathComponent("Library/Application Support/shakusky-brain/connected")
  }

  private static func isFolder(_ url: URL) -> Bool {
    var dir: ObjCBool = false
    return FileManager.default.fileExists(atPath: url.path, isDirectory: &dir) && dir.boolValue
  }

  private static func text(_ v: Any?, most: Int = 240) -> String? {
    guard let s = v as? String, !s.isEmpty, s.count <= most else { return nil }
    return s
  }

  /// The notebook's app.json when it's one of the four and names its kinds, else nil.
  static func appOf(_ v: Any?) -> [String: Any]? {
    guard let app = v as? [String: Any], let id = app["id"] as? String, books.contains(id),
          let kinds = app["kinds"] as? [[String: Any]], kinds.allSatisfy({ $0["id"] is String }) else { return nil }
    return app
  }

  /// One actions.jsonl line of that notebook, as the format has it (shakusky-brain docs/lesson-format.md), else nil.
  static func lineOf(_ v: Any?, app: [String: Any]) -> [String: Any]? {
    guard let line = v as? [String: Any], Set(line.keys).isSubset(of: lineKeys), (line["v"] as? Int) == 1,
          let at = text(line["at"], most: 40), at.hasSuffix("Z"), (line["app"] as? String) == (app["id"] as? String),
          let kind = line["kind"] as? String, (app["kinds"] as? [[String: Any]] ?? []).contains(where: { ($0["id"] as? String) == kind }),
          text(line["action"], most: 40) != nil, text(line["item"], most: 80) != nil else { return nil }
    if let context = line["context"] {
      guard let flat = context as? [String: Any], flat.values.allSatisfy({ $0 is String || $0 is NSNumber }) else { return nil }
    }
    return line
  }

  private static func json(_ v: Any, pretty: Bool = false) -> Data? {
    let opts: JSONSerialization.WritingOptions = pretty ? [.sortedKeys, .prettyPrinted, .withoutEscapingSlashes] : [.sortedKeys, .withoutEscapingSlashes]
    return try? JSONSerialization.data(withJSONObject: v, options: opts)
  }

  /// The hand-over file's name for a move at `at`.
  static func movedName(_ moved: String, at: Date) -> String {
    let f = DateFormatter()
    f.locale = Locale(identifier: "en_US_POSIX")
    f.timeZone = TimeZone(identifier: "UTC")
    f.dateFormat = "yyyyMMdd'T'HHmmss'Z'"
    return "\(movedPrefix)\(f.string(from: at))-\(moved).brain.json"
  }

  /// Writes what the page sent into `connected`: → the file written (the line's actions.jsonl, the app.json, or the
  /// move's hand-over file), or nil when nothing was (Mother isn't here, or it wasn't what the page sends).
  @discardableResult
  static func take(_ body: Any, into connected: URL, at: Date = Date()) -> URL? {
    guard isFolder(connected), let body = body as? [String: Any] else { return nil }
    let files = FileManager.default
    if let moved = body["moved"] as? String {
      guard ["backup", "restore"].contains(moved) else { return nil }
      let inbox = connected.appendingPathComponent("inbox")
      let about: [String: Any] = ["id": "documenting-fictions", "name": "Documenting Fictions", "popups": "none", "kinds": [],
                                  "blurb": "When the notebooks last moved between phone and Mac by Back up and Restore."]
      let file = inbox.appendingPathComponent(movedName(moved, at: at))
      guard (try? files.createDirectory(at: inbox, withIntermediateDirectories: true)) != nil,
            let data = json(["v": 1, "app": about, "notes": [], "actions": []], pretty: true),
            (try? data.write(to: file, options: .atomic)) != nil else { return nil }
      return file
    }
    guard let app = appOf(body["app"]), let id = app["id"] as? String else { return nil }
    let folder = connected.appendingPathComponent(id)
    let about = folder.appendingPathComponent("app.json")
    guard (try? files.createDirectory(at: folder, withIntermediateDirectories: true)) != nil,
          let appData = json(app, pretty: true), (try? appData.write(to: about, options: .atomic)) != nil else { return nil }
    guard body["line"] != nil else { return about }
    guard let line = lineOf(body["line"], app: app), var data = json(line) else { return nil }
    data.append(0x0A)
    let actions = folder.appendingPathComponent("actions.jsonl")
    if !files.fileExists(atPath: actions.path) { files.createFile(atPath: actions.path, contents: nil) }
    guard let out = try? FileHandle(forWritingTo: actions) else { return nil }
    defer { try? out.close() }
    out.seekToEndOfFile()
    out.write(data)
    return actions
  }
}

// The page's `dfMother` messages, written in order off the main thread.
final class MotherLines: NSObject, WKScriptMessageHandler {
  private let queue = DispatchQueue(label: "documenting-fictions.mother")
  let connected: URL
  init(connected: URL = Mother.connected) { self.connected = connected }

  func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
    let body = message.body
    let connected = self.connected
    let at = Date()
    queue.async { Mother.take(body, into: connected, at: at) }
  }
}
