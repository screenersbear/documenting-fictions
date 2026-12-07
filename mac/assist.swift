// Mother's strip on a shoot's page (Mother's Build 87; the-eye/pages/shoot/mother-strip.js). Mother writes
// her cards to one file in her own folder on this Mac; the page asks for it with { get: true } and gets it
// back through window.DFMotherFile (null when Mother isn't on this Mac or hasn't written it, so no strip).
// Not this comes as { not: { shoot, card } } and is kept, one line each, in a file beside hers that she
// reads to keep that card away:
//   <connected>/df-assist/cards.json   Mother's, read only here
//   <connected>/df-assist/not.jsonl    ours: { shoot, card, at }
// Nothing else is read or written, and nothing leaves the Mac.
import Foundation
import WebKit

enum Assist {
  static let mostFile = 2_000_000

  static func folder(_ connected: URL) -> URL { connected.appendingPathComponent("df-assist") }

  // Her cards file as the page should get it: its JSON text, or "null".
  static func cardsJSON(in connected: URL) -> String {
    let file = folder(connected).appendingPathComponent("cards.json")
    guard let data = try? Data(contentsOf: file), data.count <= mostFile,
          let object = try? JSONSerialization.jsonObject(with: data), object is [String: Any],
          let text = String(data: data, encoding: .utf8) else { return "null" }
    return text
  }

  // One Not this, appended; nil when the message isn't one or Mother's folder isn't on this Mac.
  static func keepNot(_ body: Any, in connected: URL, at: Date = Date()) -> URL? {
    guard let body = body as? [String: Any], let not = body["not"] as? [String: Any],
          let shoot = not["shoot"] as? String, !shoot.isEmpty, shoot.count <= 64,
          let card = not["card"] as? String, !card.isEmpty, card.count <= 64 else { return nil }
    var dir: ObjCBool = false
    guard FileManager.default.fileExists(atPath: connected.path, isDirectory: &dir), dir.boolValue else { return nil }
    let place = folder(connected)
    let file = place.appendingPathComponent("not.jsonl")
    let stamp = ISO8601DateFormatter().string(from: at)
    guard (try? FileManager.default.createDirectory(at: place, withIntermediateDirectories: true)) != nil,
          var data = try? JSONSerialization.data(withJSONObject: ["shoot": shoot, "card": card, "at": stamp], options: [.sortedKeys]) else { return nil }
    data.append(0x0A)
    if !FileManager.default.fileExists(atPath: file.path) { FileManager.default.createFile(atPath: file.path, contents: nil) }
    guard let out = try? FileHandle(forWritingTo: file) else { return nil }
    defer { try? out.close() }
    out.seekToEndOfFile()
    out.write(data)
    return file
  }
}

// The page's `dfAssist` messages.
final class AssistLines: NSObject, WKScriptMessageHandler {
  let connected: URL
  init(connected: URL = Mother.connected) { self.connected = connected }

  func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
    let body = message.body
    if (body as? [String: Any])?["get"] as? Bool == true {
      let text = Assist.cardsJSON(in: connected)
      message.webView?.evaluateJavaScript("window.DFMotherFile && window.DFMotherFile(\(text))", completionHandler: nil)
      return
    }
    _ = Assist.keepNot(body, in: connected)
  }
}
