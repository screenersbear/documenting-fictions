// The rules of the app's own window (Starky's house rule, taste.md: "Its own window out of full screen"): how big the
// bar is, when the window is its small form, where the compact button takes it, what a double-click on the bar does
// and the words in the bar. No drawing here, so the self-test can check each rule on its own.
import AppKit

enum DoubleClick: Equatable { case zoom, minimize, nothing }

enum FrameRules {
  /// The bar on top, its 1px ink rule included, and the ink edge all the way round.
  static let barHeight: CGFloat = 36
  static let edge: CGFloat = 1

  /// Narrower than this, the window is its small form: the phone's layout in a window of its own.
  static let smallWidth: CGFloat = 600
  /// The small form the first time the compact button goes there (after that, the size and place it last had).
  static let smallSize = NSSize(width: 420, height: 860)
  /// The big window the first time, if the app was first opened small.
  static let bigSize = NSSize(width: 1200, height: 820)

  static func isSmall(_ size: NSSize) -> Bool { size.width < smallWidth }

  /// Where the compact button takes the window: the place the other form last had, or, the first time, that form's
  /// size with the same top left corner. Kept on the screen when there is one.
  static func target(from frame: NSRect, saved: NSRect?, toSmall: Bool, screen: NSRect?) -> NSRect {
    var rect: NSRect
    if let saved, isSmall(saved.size) == toSmall {
      rect = saved
    } else {
      let size = toSmall ? smallSize : bigSize
      rect = NSRect(x: frame.minX, y: frame.maxY - size.height, width: size.width, height: size.height)
    }
    guard let screen else { return rect }
    rect.size.width = min(rect.width, screen.width)
    rect.size.height = min(rect.height, screen.height)
    rect.origin.x = max(screen.minX, min(rect.minX, screen.maxX - rect.width))
    rect.origin.y = max(screen.minY, min(rect.minY, screen.maxY - rect.height))
    return rect
  }

  /// What a double-click on the bar does: the Mac's own setting (System Settings > Desktop & Dock), zoom when unset.
  static func doubleClick(_ setting: String?, miniaturizeOld: Bool = false) -> DoubleClick {
    switch setting?.lowercased() {
    case "minimize": return .minimize
    case "none": return .nothing
    case "maximize", "fill", "zoom": return .zoom
    default: return miniaturizeOld ? .minimize : .zoom
    }
  }

  static var macDoubleClick: DoubleClick {
    let d = UserDefaults.standard
    return doubleClick(d.string(forKey: "AppleActionOnDoubleClick"), miniaturizeOld: d.bool(forKey: "AppleMiniaturizeOnDoubleClick"))
  }

  /// The bar's second word: the page's own name (THE EYE, ROUNDS), nothing on the shelf.
  static func place(_ pageTitle: String?) -> String {
    let name = (pageTitle ?? "").trimmingCharacters(in: .whitespacesAndNewlines)
    if name.isEmpty || name.caseInsensitiveCompare(appName) == .orderedSame { return "" }
    return name.uppercased()
  }

  static let appName = "Documenting Fictions"

  /// The four buttons, in the house order, with the words that show when the pointer rests on them.
  static func buttonNames(small: Bool) -> [String] {
    ["Close", "Hide", small ? "Big window" : "Small window", "Full screen"]
  }
}
