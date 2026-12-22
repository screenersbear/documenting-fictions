// The rules of the app's own window (Starky's house rule, taste.md: "Its own window out of full screen"): how big the
// bar is, when the window is its small form, where the compact button takes it, what dragging an edge does, where Fill
// and the halves put it, what a double-click on the bar does and the words in the bar. No drawing here, so the self-test can check each rule on its own.
import AppKit

enum DoubleClick: Equatable { case zoom, minimize, nothing }

/// The sides of the window being dragged: one, or two at a corner.
struct Sides: OptionSet, Hashable {
  let rawValue: Int
  static let left = Sides(rawValue: 1), right = Sides(rawValue: 2), top = Sides(rawValue: 4), bottom = Sides(rawValue: 8)
}

/// The places the full screen button's menu puts the window.
enum Place: CaseIterable { case fill, center, leftHalf, rightHalf }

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

  /// The smallest the window goes, and how far in from the edge the pointer takes hold of a side, or of a corner.
  static let minSize = NSSize(width: 360, height: 560)
  static let grip: CGFloat = 5
  static let corner: CGFloat = 16

  /// The sides under a point (from the top left corner) of a window this big; empty away from the edges.
  static func sides(at p: NSPoint, in size: NSSize) -> Sides {
    guard p.x >= 0, p.y >= 0, p.x <= size.width, p.y <= size.height,
          min(p.x, p.y, size.width - p.x, size.height - p.y) < grip else { return [] }
    var sides: Sides = []
    if p.x < corner { sides.insert(.left) } else if p.x > size.width - corner { sides.insert(.right) }
    if p.y < corner { sides.insert(.top) } else if p.y > size.height - corner { sides.insert(.bottom) }
    return sides
  }

  /// The window after its sides are dragged this far (up is plus): the other sides stay put, never smaller than
  /// minSize, and the top never goes under the menu bar.
  static func resized(_ f: NSRect, sides: Sides, dx: CGFloat, dy: CGFloat, screen: NSRect?) -> NSRect {
    var (left, right, bottom, top) = (f.minX, f.maxX, f.minY, f.maxY)
    if sides.contains(.left) { left = min(left + dx, right - minSize.width) }
    if sides.contains(.right) { right = max(right + dx, left + minSize.width) }
    if sides.contains(.bottom) { bottom = min(bottom + dy, top - minSize.height) }
    if sides.contains(.top) { top = max(min(top + dy, max(f.maxY, screen?.maxY ?? .infinity)), bottom + minSize.height) }
    return NSRect(x: left, y: bottom, width: right - left, height: top - bottom)
  }

  /// A double-click on an edge: that side goes out to the edge of the screen, as on any Mac window.
  static func stretched(_ f: NSRect, sides: Sides, screen: NSRect) -> NSRect {
    let left = sides.contains(.left) ? min(f.minX, screen.minX) : f.minX
    let right = sides.contains(.right) ? max(f.maxX, screen.maxX) : f.maxX
    let bottom = sides.contains(.bottom) ? min(f.minY, screen.minY) : f.minY
    let top = sides.contains(.top) ? max(f.maxY, screen.maxY) : f.maxY
    return NSRect(x: left, y: bottom, width: right - left, height: top - bottom)
  }

  /// Where a place is on this screen (the menu bar and Dock already left out).
  static func rect(_ place: Place, size: NSSize, screen: NSRect) -> NSRect {
    let half = (screen.width / 2).rounded(.down)
    switch place {
    case .fill: return screen
    case .leftHalf: return NSRect(x: screen.minX, y: screen.minY, width: half, height: screen.height)
    case .rightHalf: return NSRect(x: screen.maxX - half, y: screen.minY, width: half, height: screen.height)
    case .center:
      let w = min(size.width, screen.width), h = min(size.height, screen.height)
      return NSRect(x: (screen.midX - w / 2).rounded(), y: (screen.midY - h / 2).rounded(), width: w, height: h)
    }
  }

  /// Zoom: fills the screen, or from there goes back to the size before (a centred big window when there is none,
  /// say after opening the app already filling the screen).
  static func zoomed(_ f: NSRect, back: NSRect?, screen: NSRect) -> NSRect {
    guard f == screen else { return screen }
    if let back, back != screen { return back }
    return rect(.center, size: NSSize(width: min(bigSize.width, screen.width * 0.85), height: min(bigSize.height, screen.height * 0.85)),
                screen: screen)
  }

  static func placeName(_ place: Place, filled: Bool) -> String {
    switch place {
    case .fill: return filled ? "Previous Size" : "Fill the Screen"
    case .center: return "Center"
    case .leftHalf: return "Left Half"
    case .rightHalf: return "Right Half"
    }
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
