// The self-test's checks of what the app writes into Mother's folder (mac/mother.swift), in a throwaway folder of the
// self-test's own (never the real one): a line and its app.json, a switch flipped, a Back up or Restore noted with its
// time, and everything else refused. Then one line sent by a real notebook page lands too.
import Foundation

extension SelfTest {
  var motherFolder: URL { folder.appendingPathComponent("connected") }

  // Mother's strip (mac/assist.swift): her cards file handed over as it is, or null; Not this kept, one a line.
  func assistChecks() {
    let files = FileManager.default
    let dir = folder.appendingPathComponent("assist-rules")
    try? files.removeItem(at: dir)
    check("assist: no folder, no file: null", Assist.cardsJSON(in: dir) == "null")
    check("assist: Not this is not kept without her folder", Assist.keepNot(["not": ["shoot": "s1", "card": "a1"]], in: dir) == nil)
    try? files.createDirectory(at: Assist.folder(dir), withIntermediateDirectories: true)
    let cards = Assist.folder(dir).appendingPathComponent("cards.json")
    try? Data("[1]".utf8).write(to: cards)
    check("assist: a file that isn't hers is null", Assist.cardsJSON(in: dir) == "null")
    try? Data("{\"v\":1,\"shoots\":{}}".utf8).write(to: cards)
    check("assist: her file is handed over as it is", Assist.cardsJSON(in: dir) == "{\"v\":1,\"shoots\":{}}")
    _ = Assist.keepNot(["not": ["shoot": "s1", "card": "a1"]], in: dir, at: Date(timeIntervalSince1970: 1_796_500_000))
    _ = Assist.keepNot(["not": ["shoot": "s1", "card": "b2"]], in: dir)
    let lines = (try? String(contentsOf: Assist.folder(dir).appendingPathComponent("not.jsonl"), encoding: .utf8))?.split(separator: "\n") ?? []
    check("assist: Not this kept, one a line", lines.count == 2 && lines.first?.contains("\"card\":\"a1\"") == true && lines.first?.contains("\"shoot\":\"s1\"") == true, lines.joined(separator: " / "))
    let bad: [Any] = [["not": ["shoot": "", "card": "a"]], ["not": ["shoot": "s", "card": String(repeating: "x", count: 65)]], ["not": "x"], ["get": true], "x"]
    check("assist: anything else is refused", bad.allSatisfy { Assist.keepNot($0, in: dir) == nil })
  }

  func motherChecks() {
    let files = FileManager.default
    let dir = folder.appendingPathComponent("mother-rules")
    try? files.removeItem(at: dir)
    let app: [String: Any] = ["id": "the-eye", "name": "The Eye", "blurb": "b", "popups": "none",
                              "kinds": [["id": "planned", "name": "Shoots planned", "says": "s", "on": true]]]
    let line: [String: Any] = ["v": 1, "at": "2026-12-06T03:00:00Z", "app": "the-eye", "kind": "planned", "action": "add", "item": "shoot",
                               "context": ["kind": "headshot"]]
    check("mother: nothing is written without her folder", Mother.take(["app": app, "line": line], into: dir) == nil && !files.fileExists(atPath: dir.path))
    try? files.createDirectory(at: dir, withIntermediateDirectories: true)
    let written = Mother.take(["app": app, "line": line], into: dir)
    Mother.take(["app": app, "line": line.merging(["item": "shoot", "at": "2026-12-06T03:01:00Z"]) { $1 }], into: dir)
    let lines = (try? String(contentsOf: dir.appendingPathComponent("the-eye/actions.jsonl"), encoding: .utf8))?.split(separator: "\n") ?? []
    check("mother: a line lands in the notebook's actions.jsonl, one a line", written?.lastPathComponent == "actions.jsonl" && lines.count == 2
      && lines.first?.contains("\"kind\":\"planned\"") == true, lines.joined(separator: " / "))
    let about = (try? Data(contentsOf: dir.appendingPathComponent("the-eye/app.json"))).flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
    check("mother: its app.json is written beside it", (about?["id"] as? String) == "the-eye")
    check("mother: a switch flipped writes only app.json", Mother.take(["app": app], into: dir)?.lastPathComponent == "app.json")
    let bad: [[String: Any]] = [
      ["app": app, "line": line.merging(["kind": "secret"]) { $1 }],
      ["app": app, "line": line.merging(["app": "ref"]) { $1 }],
      ["app": app, "line": line.merging(["words": "a note"]) { $1 }],
      ["app": app, "line": line.merging(["item": String(repeating: "x", count: 81)]) { $1 }],
      ["app": app, "line": line.merging(["context": ["deep": ["a": 1]]]) { $1 }],
      ["app": app.merging(["id": "../escape"]) { $1 }, "line": line],
      ["moved": "elsewhere"],
    ]
    check("mother: anything else is refused", bad.allSatisfy { Mother.take($0, into: dir) == nil })
    let at = Date(timeIntervalSince1970: 1_796_500_000)
    let moved = Mother.take(["moved": "restore"], into: dir, at: at)
    check("mother: a Restore leaves a timed hand-over file in her inbox", moved?.deletingLastPathComponent().lastPathComponent == "inbox"
      && moved?.lastPathComponent == Mother.movedName("restore", at: at) && Mother.movedName("restore", at: at).hasPrefix(Mother.movedPrefix)
      && Mother.movedName("backup", at: at).range(of: #"\d{8}T\d{6}Z"#, options: .regularExpression) != nil, moved?.path ?? "none")
    let handed = moved.flatMap { try? Data(contentsOf: $0) }.flatMap { try? JSONSerialization.jsonObject(with: $0) } as? [String: Any]
    check("mother: the hand-over file is one she takes in", (handed?["v"] as? Int) == 1 && ((handed?["app"] as? [String: Any])?["id"] as? String) == "documenting-fictions"
      && (handed?["actions"] as? [Any])?.isEmpty == true)
  }

  // The page on screen (the last notebook opened, Rounds) sends one line and one Restore; both land in the
  // self-test's own Mother folder.
  func tryMother() {
    let js = "DFBrainNotes.note('rounds', 'pace', 'change', '4'); DFBackups && webkit.messageHandlers.dfMother.postMessage({ moved: 'backup' }); true;"
    app.web.evaluateJavaScript(js) { [self] _, error in
      DispatchQueue.main.asyncAfter(deadline: .now() + 1) { [self] in
        let text = try? String(contentsOf: motherFolder.appendingPathComponent("rounds/actions.jsonl"), encoding: .utf8)
        check("mother: a notebook's line reaches her folder", text?.contains("\"kind\":\"pace\"") == true, "\(text ?? "nothing") \(error.map { "\($0)" } ?? "")")
        let inbox = (try? FileManager.default.contentsOfDirectory(atPath: motherFolder.appendingPathComponent("inbox").path)) ?? []
        check("mother: a Back up from the page is noted", inbox.contains { $0.hasPrefix(Mother.movedPrefix) && $0.hasSuffix("-backup.brain.json") }, inbox.joined(separator: ", "))
        tryGitHub()
      }
    }
  }
}
