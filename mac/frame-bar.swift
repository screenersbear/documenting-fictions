// The bar on top of the window: paper, a 1px ink rule under it, the four ring buttons at the left (close, hide,
// compact, full screen), then DOCUMENTING FICTIONS in quiet capitals, a hairline and the page's name. Drag the bar to
// move the window; a double-click does what the Mac's setting says (frame-rules.swift).
import AppKit

enum Ink {
  static let paper = NSColor(srgbRed: 0xFA / 255, green: 0xFA / 255, blue: 0xF7 / 255, alpha: 1)  // #FAFAF7
  static let text = NSColor(srgbRed: 0x31 / 255, green: 0x3D / 255, blue: 0x45 / 255, alpha: 1)   // berry blade black
  static let dim = NSColor(srgbRed: 0x5C / 255, green: 0x66 / 255, blue: 0x6D / 255, alpha: 1)    // #5C666D
}

/// Figtree, the suite's type, at any weight: mac/Figtree.ttf, which mac/build.sh copies into the app (or from the repo
/// while working on it, DF_WEB_ROOT). The Mac's own font if it can't be read.
enum Figtree {
  static var root: URL?
  private static let base: CTFontDescriptor? = {
    guard let url = Bundle.main.url(forResource: "Figtree", withExtension: "ttf") ?? root?.appendingPathComponent("mac/Figtree.ttf"),
          let list = CTFontManagerCreateFontDescriptorsFromURL(url as CFURL) as? [CTFontDescriptor] else { return nil }
    return list.first
  }()

  static func font(_ size: CGFloat, _ weight: Int) -> NSFont {
    guard let base else { return .systemFont(ofSize: size, weight: weight >= 700 ? .bold : .medium) }
    let wght = 0x7767_6874 // 'wght'
    let desc = CTFontDescriptorCreateCopyWithAttributes(base, [kCTFontVariationAttribute: [wght: weight]] as CFDictionary)
    return CTFontCreateWithFontDescriptor(desc, size, nil) as NSFont
  }
}

/// One of the four: a 1.5px ring with a thin line glyph inside (the suite's 15-unit glyphs, drawn 18px).
final class RingButton: NSView {
  enum Glyph { case close, hide, compact, fullScreen }
  let glyph: Glyph
  var action: () -> Void
  var optionAction: (() -> Void)?     // a click with Option held
  var places: PlaceMenu?              // the menu that comes when the pointer rests here (the full screen button)
  private var resting: Timer?
  private var hover = false { didSet { needsDisplay = true } }
  private var down = false { didSet { needsDisplay = true } }

  init(_ glyph: Glyph, action: @escaping () -> Void) {
    self.glyph = glyph
    self.action = action
    super.init(frame: NSRect(x: 0, y: 0, width: 22, height: 22))
    setAccessibilityElement(true)
    setAccessibilityRole(.button)
  }
  required init?(coder: NSCoder) { fatalError("not used") }

  var name: String = "" { didSet { toolTip = name; setAccessibilityLabel(name) } }
  override var isFlipped: Bool { true }
  override func accessibilityPerformPress() -> Bool { action(); return true }

  override func updateTrackingAreas() {
    trackingAreas.forEach(removeTrackingArea)
    addTrackingArea(NSTrackingArea(rect: bounds, options: [.mouseEnteredAndExited, .activeAlways], owner: self))
  }
  override func mouseEntered(with event: NSEvent) {
    hover = true
    resting?.invalidate()
    guard places != nil else { return }
    resting = Timer.scheduledTimer(withTimeInterval: 0.6, repeats: false) { [weak self] _ in self?.rested() }
  }
  override func mouseExited(with event: NSEvent) { resting?.invalidate(); hover = false; down = false }
  override func mouseDown(with event: NSEvent) { resting?.invalidate(); down = true }
  override func menu(for event: NSEvent) -> NSMenu? { resting?.invalidate(); return places?.make() }

  private var pointerInside: Bool {
    guard let window else { return false }
    return bounds.contains(convert(window.mouseLocationOutsideOfEventStream, from: nil))
  }

  /// The pointer has rested here: the menu, just under the button. A click on the button itself while the menu is
  /// open still counts as a click on the button.
  private func rested() {
    guard let places, let window, window.isKeyWindow, !isHiddenOrHasHiddenAncestor, pointerInside,
          NSEvent.pressedMouseButtons == 0 else { return }
    let picked = places.make().popUp(positioning: nil, at: NSPoint(x: 0, y: bounds.height + 4), in: self)
    hover = pointerInside
    if !picked, hover, NSEvent.pressedMouseButtons & 1 == 1 { action() }
  }
  override func mouseUp(with event: NSEvent) {
    let inside = bounds.contains(convert(event.locationInWindow, from: nil))
    down = false
    guard inside else { return }
    if let optionAction, event.modifierFlags.contains(.option) { optionAction() } else { action() }
  }

  override func draw(_ dirty: NSRect) {
    let s: CGFloat = 18 / 15
    let o = (bounds.width - 18) / 2
    func p(_ x: CGFloat, _ y: CGFloat) -> NSPoint { NSPoint(x: o + x * s, y: o + y * s) }
    let ring = NSBezierPath(ovalIn: NSRect(x: o + 1 * s, y: o + 1 * s, width: 13 * s, height: 13 * s))
    ring.lineWidth = 1.5
    let lit = hover || down
    if lit { Ink.text.setFill(); ring.fill() }
    Ink.text.setStroke()
    ring.stroke()
    let g = NSBezierPath()
    g.lineWidth = 1.5
    g.lineCapStyle = .round
    g.lineJoinStyle = .round
    func line(_ pts: [(CGFloat, CGFloat)]) {
      g.move(to: p(pts[0].0, pts[0].1))
      for pt in pts.dropFirst() { g.line(to: p(pt.0, pt.1)) }
    }
    switch glyph {
    case .close: line([(5.2, 5.2), (9.8, 9.8)]); line([(9.8, 5.2), (5.2, 9.8)])
    case .hide: line([(4.8, 7.5), (10.2, 7.5)])
    case .compact: // an arrow dropping into a small box at the bottom left (Starky's pick, 29 Nov)
      line([(10.2, 4.8), (7.2, 7.8)]); line([(7.2, 5.8), (7.2, 7.8), (9.2, 7.8)])
      line([(4.6, 8.4), (7.0, 8.4), (7.0, 10.4), (4.6, 10.4), (4.6, 8.4)])
    case .fullScreen: line([(5, 8.2), (5, 10), (6.8, 10)]); line([(10, 6.8), (10, 5), (8.2, 5)])
    }
    (lit ? Ink.paper : Ink.text).setStroke()
    g.stroke()
  }
}

final class FrameBar: NSView {
  let buttons: [RingButton]
  var place = "" { didSet { needsDisplay = true } }
  var small = false { didSet { name(); needsDisplay = true } }
  var onDoubleClick: () -> Void = {}

  init(close: @escaping () -> Void, hide: @escaping () -> Void, compact: @escaping () -> Void, fullScreen: @escaping () -> Void) {
    buttons = [RingButton(.close, action: close), RingButton(.hide, action: hide),
               RingButton(.compact, action: compact), RingButton(.fullScreen, action: fullScreen)]
    super.init(frame: .zero)
    buttons.forEach(addSubview)
    name()
    setAccessibilityElement(true)
    setAccessibilityRole(.group)
    setAccessibilityLabel("Window")
  }
  required init?(coder: NSCoder) { fatalError("not used") }

  private func name() { zip(buttons, FrameRules.buttonNames(small: small)).forEach { $0.name = $1 } }

  override var isFlipped: Bool { true }
  override var mouseDownCanMoveWindow: Bool { false }

  override func layout() {
    super.layout()
    let y = ((bounds.height - 1) - 22) / 2
    for (n, b) in buttons.enumerated() { b.frame = NSRect(x: 10 + CGFloat(n) * 24, y: y, width: 22, height: 22) }
  }

  /// Where the words start: after the buttons.
  var wordsX: CGFloat { 10 + 4 * 24 + 12 }

  override func draw(_ dirty: NSRect) {
    Ink.paper.setFill()
    bounds.fill()
    Ink.text.setFill()
    NSRect(x: 0, y: bounds.height - 1, width: bounds.width, height: 1).fill()
    let mid = (bounds.height - 1) / 2
    let title = words("DOCUMENTING FICTIONS", 700, Ink.text)
    var x = wordsX
    title.draw(at: NSPoint(x: x, y: mid - title.size().height / 2))
    x += title.size().width + 10
    guard !place.isEmpty, !small else { return }
    let label = words(place, 500, Ink.dim)
    guard x + 30 + label.size().width <= bounds.width - 12 else { return }
    NSRect(x: x, y: mid.rounded(.down), width: 20, height: 1).fill()
    label.draw(at: NSPoint(x: x + 30, y: mid - label.size().height / 2))
  }

  private func words(_ text: String, _ weight: Int, _ color: NSColor) -> NSAttributedString {
    NSAttributedString(string: text, attributes: [.font: Figtree.font(11, weight), .foregroundColor: color, .kern: 11 * 0.16])
  }

  // Moving the window by its bar, and the double-click.
  override func mouseDown(with event: NSEvent) {
    if event.clickCount == 2 { return onDoubleClick() }
    window?.performDrag(with: event)
  }
}
