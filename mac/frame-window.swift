// The app's own window (Starky's house rule, taste.md: "Its own window out of full screen"): no Mac title bar, no
// traffic lights and no system shadow. Out of full screen the app draws its bar on top (frame-bar.swift) and a 1px
// ink edge all the way round; in full screen the frame is gone and the page fills the screen. Narrower than
// FrameRules.smallWidth it is the small form (the phone's layout), and the compact button goes there and back, each
// form keeping its own size and place.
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
  var fullScreen = false { didSet { bar.isHidden = fullScreen; needsLayout = true; needsDisplay = true } }

  init(bar: FrameBar, page: NSView) {
    self.bar = bar
    self.page = page
    super.init(frame: page.frame)
    addSubview(page)
    addSubview(bar)
  }
  required init?(coder: NSCoder) { fatalError("not used") }

  override var isFlipped: Bool { true }

  override func layout() {
    super.layout()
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
  private var switching = false  // the compact button is moving it: nothing is saved halfway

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
    window.contentView = view
    window.delegate = self
    window.title = FrameRules.appName
    window.hasShadow = false
    window.isOpaque = true
    window.backgroundColor = Ink.paper
    window.collectionBehavior = [.fullScreenPrimary, .managed]
    window.minSize = NSSize(width: 360, height: 560)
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
    let to = FrameRules.target(from: window.frame, saved: saved(small: !small), toSmall: !small, screen: window.screen?.visibleFrame)
    switching = true
    window.setFrame(to, display: true, animate: remember && !NSWorkspace.shared.accessibilityDisplayShouldReduceMotion)
    switching = false
    unzoomed = nil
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

  /// Zoom: fill the screen (menu bar and Dock left clear), and back.
  func zoom() {
    guard let screen = window.screen?.visibleFrame, !window.styleMask.contains(.fullScreen) else { return }
    if let back = unzoomed, window.frame == screen {
      unzoomed = nil
      window.setFrame(back, display: true, animate: true)
    } else {
      unzoomed = window.frame
      window.setFrame(screen, display: true, animate: true)
    }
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
