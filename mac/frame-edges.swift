// The edges of the app's own window: take hold of any side or corner and drag to make the window bigger or smaller, as
// on any Mac window (a window without the Mac's frame has to do this itself). Lies over the bar and the page, but only
// its outer 5px take the pointer; everything else goes through to what's under it. Draws nothing.
import AppKit

final class FrameEdges: NSView {
  /// A drag: the window as it was when it started, the sides held and how far the pointer went.
  var onDrag: (NSRect, Sides, NSPoint) -> Void = { _, _, _ in }
  var onEnd: () -> Void = {}
  var onDoubleClick: (Sides) -> Void = { _ in }
  private var held: (sides: Sides, frame: NSRect, from: NSPoint)?

  override var isFlipped: Bool { true }
  override var mouseDownCanMoveWindow: Bool { false }
  override func acceptsFirstMouse(for event: NSEvent?) -> Bool { true }

  override func hitTest(_ point: NSPoint) -> NSView? {
    let p = superview.map { convert(point, from: $0) } ?? point
    return isHidden || FrameRules.sides(at: p, in: bounds.size).isEmpty ? nil : self
  }

  override func setFrameSize(_ size: NSSize) {
    super.setFrameSize(size)
    window?.invalidateCursorRects(for: self)
  }

  // Cursor rects, not cursors set by hand: the page (WebKit) leaves the pointer alone while one of these is showing.
  override func resetCursorRects() {
    let g = FrameRules.grip, c = FrameRules.corner, w = bounds.width, h = bounds.height
    for x in [(0, c), (c, w - 2 * c), (w - c, c)] {
      add(NSRect(x: x.0, y: 0, width: x.1, height: g))
      add(NSRect(x: x.0, y: h - g, width: x.1, height: g))
    }
    for y in [(g, c - g), (c, h - 2 * c), (h - c, c - g)] {
      add(NSRect(x: 0, y: y.0, width: g, height: y.1))
      add(NSRect(x: w - g, y: y.0, width: g, height: y.1))
    }
  }

  private func add(_ rect: NSRect) {
    addCursorRect(rect, cursor: Self.cursor(FrameRules.sides(at: NSPoint(x: rect.midX, y: rect.midY), in: bounds.size)))
  }

  static func cursor(_ sides: Sides) -> NSCursor {
    if #available(macOS 15.0, *) {
      let positions: [Sides: NSCursor.FrameResizePosition] = [
        .left: .left, .right: .right, .top: .top, .bottom: .bottom, [.left, .top]: .topLeft, [.right, .top]: .topRight,
        [.left, .bottom]: .bottomLeft, [.right, .bottom]: .bottomRight,
      ]
      if let position = positions[sides] { return .frameResize(position: position, directions: .all) }
    }
    return sides == .top || sides == .bottom ? .resizeUpDown : .resizeLeftRight
  }

  override func mouseDown(with event: NSEvent) {
    guard let window else { return }
    let sides = FrameRules.sides(at: convert(event.locationInWindow, from: nil), in: bounds.size)
    if event.clickCount == 2 { held = nil; return onDoubleClick(sides) }
    held = (sides, window.frame, NSEvent.mouseLocation)
  }

  override func mouseDragged(with event: NSEvent) {
    guard let held else { return }
    let now = NSEvent.mouseLocation
    onDrag(held.frame, held.sides, NSPoint(x: now.x - held.from.x, y: now.y - held.from.y))
  }

  override func mouseUp(with event: NSEvent) {
    guard held != nil else { return }
    held = nil
    onEnd()
  }
}
