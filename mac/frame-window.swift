// The app's own window (Starky's house rule, taste.md: "Its own window out of full screen"): no Mac title bar, no
// traffic lights and no system shadow. Out of full screen the app draws its bar on top (frame-bar.swift) and a 1px
// ink edge all the way round; in full screen the frame is gone and the page fills the screen. Narrower than
// FrameRules.smallWidth it is the small form (the phone's layout), and the compact button goes there and back, each
// form keeping its own size and place. Its edges drag (frame-edges.swift), and the full screen button's menu
// (frame-menu.swift), Zoom and a double-click on the bar make it bigger without going full screen.
import AppKit
import WebKit

/// A window without the Mac's frame that still takes keys, closes, hides, zooms and goes full screen.
final class FrameWindow: NSWindow {
  var onZoom: () -> Void = {}
  override var canBecomeKey: Bool { true }
  override var canBecomeMain: Bool { true }

  override func performClose(_ sender: Any?) {
    if delegate?.windowShouldClose?(self) ?? true { close() }
  }
  override func performMiniaturize(_ sender: Any?) { miniaturize(sender) }
  override func performZoom(_ sender: Any?) { onZoom() }

  // The Mac only takes a window with a title bar into full screen: it gets one, hidden, for the trip, and gives it
  // back on the way out (FrameController.windowDidExitFullScreen).
  override func toggleFullScreen(_ sender: Any?) {
    if !styleMask.contains(.fullScreen) { styleMask.insert(.titled); hideSystemButtons() }
    super.toggleFullScreen(sender)
  }

  func hideSystemButtons() {
    titleVisibility = .hidden
    titlebarAppearsTransparent = true
    for kind in [NSWindow.ButtonType.closeButton, .miniaturizeButton, .zoomButton] { standardWindowButton(kind)?.isHidden = true }
  }

  override func validateMenuItem(_ item: NSMenuItem) -> Bool {
    let ours: [Selector] = [#selector(performClose(_:)), #selector(performMiniaturize(_:)), #selector(performZoom(_:))]
    if let action = item.action, ours.contains(action) { return !styleMask.contains(.fullScreen) || action == #selector(performClose(_:)) }
    return super.validateMenuItem(item)
  }
}

/// What fills the window: the ink edge, the bar and the page under it.
final class FrameView: NSView {
  let bar: FrameBar
  let page: NSView
  let edges = FrameEdges()
  var fullScreen = false { didSet { bar.isHidden = fullScreen; edges.isHidden = fullScreen; needsLayout = true; needsDisplay = true } }

  init(bar: FrameBar, page: NSView) {
    self.bar = bar
    self.page = page
    super.init(frame: page.frame)
    addSubview(page)
    addSubview(bar)
    addSubview(edges)
  }
  required init?(coder: NSCoder) { fatalError("not used") }

  override var isFlipped: Bool { true }

  override func layout() {
    super.layout()
    edges.frame = bounds
    if fullScreen { page.frame = bounds; return }
    let e = FrameRules.edge, h = FrameRules.barHeight
    bar.frame = NSRect(x: e, y: e, width: bounds.width - 2 * e, height: h)
    page.frame = NSRect(x: e, y: e + h, width: bounds.width - 2 * e, height: max(0, bounds.height - h - 2 * e))
  }

  override func draw(_ dirty: NSRect) {
    (fullScreen ? Ink.paper : Ink.text).setFill()
    bounds.fill()
  }
}

final class FrameController: NSObject, NSWindowDelegate {
  let window: FrameWindow
  let view: FrameView
  /// Saves each form's size and place between launches (not in the self-test).
  let remember: Bool
  private(set) var small = false
  private var unzoomed: NSRect?
  private var switching = false  // the app is moving or resizing it: nothing is saved halfway
  /// The screen the window is on, without the menu bar and the Dock (the self-test, off screen, gives its own).
  lazy var area: () -> NSRect? = { [weak self] in self?.window.screen?.visibleFrame }

  init(page: NSView, frame: NSRect, remember: Bool) {
    self.remember = remember
    window = FrameWindow(contentRect: frame, styleMask: [.borderless, .resizable, .miniaturizable, .fullSizeContentView],
                         backing: .buffered, defer: false)
    var actions: (close: () -> Void, hide: () -> Void, compact: () -> Void, full: () -> Void) = ({}, {}, {}, {})
    let bar = FrameBar(close: { actions.close() }, hide: { actions.hide() }, compact: { actions.compact() }, fullScreen: { actions.full() })
    view = FrameView(bar: bar, page: page)
    super.init()
    actions = ({ [weak self] in self?.window.performClose(nil) }, { [weak self] in self?.window.miniaturize(nil) },
               { [weak self] in self?.compact() }, { [weak self] in self?.window.toggleFullScreen(nil) })
    bar.onDoubleClick = { [weak self] in self?.doubleClick() }
    window.onZoom = { [weak self] in self?.zoom() }
    let full = bar.buttons[3]
    full.optionAction = { [weak self] in self?.zoom() }
    full.places = PlaceMenu(filled: { [weak self] in self?.filled ?? false }, put: { [weak self] in self?.put($0) },
                            fullScreen: { [weak self] in self?.window.toggleFullScreen(nil) })
    view.edges.onDrag = { [weak self] in self?.drag(from: $0, sides: $1, by: $2) }
    view.edges.onEnd = { [weak self] in self?.dragEnded() }
    view.edges.onDoubleClick = { [weak self] in self?.stretch($0) }
    window.contentView = view
    window.delegate = self
    window.title = FrameRules.appName
    window.hasShadow = false
    window.isOpaque = true
    window.backgroundColor = Ink.paper
    window.collectionBehavior = [.fullScreenPrimary, .managed]
    window.minSize = FrameRules.minSize
    window.isReleasedWhenClosed = false
    window.tabbingMode = .disallowed
    window.hideSystemButtons()
    formChanged()
  }

  var bar: FrameBar { view.bar }

  /// Asked when the window is about to close; false keeps it (mac/keep-sending.swift: the app hides it instead).
  var shouldClose: () -> Bool = { true }
  func windowShouldClose(_ sender: NSWindow) -> Bool { shouldClose() }

  // MARK: the two forms
  private func formChanged() {
    small = FrameRules.isSmall(window.frame.size)
    bar.small = small
  }

  private func savedKey(small: Bool) -> String { small ? "frame.small" : "frame.big" }
  private func saved(small: Bool) -> NSRect? {
    guard remember, let text = UserDefaults.standard.string(forKey: savedKey(small: small)) else { return stash[small] }
    let rect = NSRectFromString(text)
    return rect.isEmpty ? nil : rect
  }
  private var stash: [Bool: NSRect] = [:]
  private func save() {
    guard !switching, !window.styleMask.contains(.fullScreen) else { return }
    stash[small] = window.frame
    if remember { UserDefaults.standard.set(NSStringFromRect(window.frame), forKey: savedKey(small: small)) }
  }

  /// The compact button: to the small form, or back to the big window, each where it last was.
  func compact() {
    guard !window.styleMask.contains(.fullScreen) else { return }
    save()
    move(to: FrameRules.target(from: window.frame, saved: saved(small: !small), toSmall: !small, screen: area()))
    unzoomed = nil
  }

  /// Every move the app makes itself: slides there (unless the Mac says less motion), then saves where it ended.
  private func move(to rect: NSRect) {
    switching = true
    window.setFrame(rect, display: true, animate: remember && !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion)
    switching = false
    formChanged()
    save()
  }

  private func doubleClick() {
    switch FrameRules.macDoubleClick {
    case .zoom: zoom()
    case .minimize: window.miniaturize(nil)
    case .nothing: break
    }
  }

  // MARK: bigger without full screen
  var filled: Bool { window.frame == area() }

  /// Zoom: fill the screen (menu bar and Dock left clear), and back.
  func zoom() {
    guard let screen = area(), !window.styleMask.contains(.fullScreen) else { return }
    let to = FrameRules.zoomed(window.frame, back: unzoomed, screen: screen)
    unzoomed = filled ? nil : window.frame
    move(to: to)
  }

  /// The full screen button's menu.
  func put(_ place: Place) {
    if place == .fill { return zoom() }
    guard let screen = area(), !window.styleMask.contains(.fullScreen) else { return }
    unzoomed = nil
    move(to: FrameRules.rect(place, size: window.frame.size, screen: screen))
  }

  // The edges (frame-edges.swift).
  private func drag(from start: NSRect, sides: Sides, by d: NSPoint) {
    switching = true
    window.setFrame(FrameRules.resized(start, sides: sides, dx: d.x, dy: d.y, screen: area()), display: true)
  }
  private func dragEnded() {
    switching = false
    save()
  }
  private func stretch(_ sides: Sides) {
    guard let screen = area() else { return }
    move(to: FrameRules.stretched(window.frame, sides: sides, screen: screen))
  }

  // MARK: the window's events
  func windowDidResize(_ note: Notification) { formChanged() }
  func windowDidEndLiveResize(_ note: Notification) { save() }
  func windowDidMove(_ note: Notification) { save() }
  func windowWillEnterFullScreen(_ note: Notification) { save(); view.fullScreen = true }
  func windowDidExitFullScreen(_ note: Notification) {
    window.styleMask.remove(.titled)
    view.fullScreen = false
    formChanged()
  }
  func windowDidFailToEnterFullScreen(_ window: NSWindow) {
    self.window.styleMask.remove(.titled)
    view.fullScreen = false
  }
}
