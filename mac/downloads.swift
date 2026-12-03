// What the notebooks hand you (a backup, an export, a PDF) lands in your Downloads folder, never over a file that's
// already there, and the Downloads stack in the Dock bounces, like Safari.
import Foundation
import WebKit

final class Downloads: NSObject, WKDownloadDelegate {
  let folder: URL
  private(set) var saved: [URL] = []
  init(folder: URL) { self.folder = folder }

  // "Backup.json", then "Backup 2.json", "Backup 3.json"... the first name nothing has yet.
  static func freeName(_ name: String, in folder: URL, exists: (URL) -> Bool = { FileManager.default.fileExists(atPath: $0.path) }) -> URL {
    let clean = name.replacingOccurrences(of: "/", with: "-").replacingOccurrences(of: ":", with: "-")
    let safe = clean.trimmingCharacters(in: .whitespaces).isEmpty ? "Download" : clean
    let first = folder.appendingPathComponent(safe)
    if !exists(first) { return first }
    let ext = first.pathExtension
    let stem = first.deletingPathExtension().lastPathComponent
    var n = 2
    while true {
      let next = folder.appendingPathComponent(ext.isEmpty ? "\(stem) \(n)" : "\(stem) \(n).\(ext)")
      if !exists(next) { return next }
      n += 1
    }
  }

  func download(_ download: WKDownload, decideDestinationUsing response: URLResponse, suggestedFilename: String,
                completionHandler: @escaping (URL?) -> Void) {
    try? FileManager.default.createDirectory(at: folder, withIntermediateDirectories: true)
    let file = Downloads.freeName(suggestedFilename, in: folder)
    saved.append(file)
    completionHandler(file)
  }

  func downloadDidFinish(_ download: WKDownload) {
    guard let file = saved.last else { return }
    DistributedNotificationCenter.default().post(name: .init("com.apple.DownloadFileFinished"), object: file.path)
  }

  func download(_ download: WKDownload, didFailWithError error: Error, resumeData: Data?) {
    NSLog("Documenting Fictions: a download didn't finish: \(error.localizedDescription)")
  }
}
