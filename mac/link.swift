// App Hub's GO TO APP (App Hub Build 10, 2026-12-02): `open documentingfictions://the-eye/brain` brings the app up on
// that notebook's For the brain (shared/components/brain-sheet.js opens it from ?for=brain). The notebooks are ref,
// the-eye, layouts (its folder is contact-sheet) and rounds; `documentingfictions://brain` opens Ref's, and a link
// naming only a notebook opens that notebook. Info.plist names the scheme; the self-test checks these rules.
import Foundation

enum AppLink {
  static let scheme = "documentingfictions"
  static let books = ["ref": "ref", "the-eye": "the-eye", "layouts": "contact-sheet", "contact-sheet": "contact-sheet", "rounds": "rounds"]

  /// The df:// page a documentingfictions:// link opens, or nil for any other link.
  static func page(_ url: URL) -> URL? {
    guard url.scheme?.lowercased() == scheme, let host = url.host?.lowercased() else { return nil }
    let rest = url.path.lowercased().trimmingCharacters(in: CharacterSet(charactersIn: "/"))
    if host == "brain", rest.isEmpty { return URL(string: "df://app/ref/?for=brain") }
    guard let folder = books[host] else { return nil }
    switch rest {
    case "": return URL(string: "df://app/\(folder)/")
    case "brain": return URL(string: "df://app/\(folder)/?for=brain")
    default: return nil
    }
  }
}
