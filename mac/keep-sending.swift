// Closing the window while photos are still going up to the sync repository (Starky, 14 Dec: "Yes, keep sending"):
// the window goes at once, the app stays, its Dock icon shows how many photos are left, and it keeps sending until
// none are, then quits. Clicking the Dock icon brings the window back. Quitting from the Dock while it sends quits at
// once, and whatever's left goes the next time the app is open. The page says how many are left
// (window.DFSync.sendLeft, shared/data/sync-photos.js): a page without sync, or no key, says 0, so the app quits as
// it always did. Logging out or shutting down never waits.
import AppKit
import WebKit

/// The rules, without a page (checked by the self-test).
enum KeepRules {
  /// Gives up after this long; whatever's left goes the next time the app is open.
  static let longest: TimeInterval = 3 * 60 * 60
  /// Between turns.
  static let pause: TimeInterval = 5
  /// The page's own closing step (Layouts shuts a layout open on screen) gets this long before the first turn.
  static let settle: TimeInterval = 1

  enum Step: Equatable { case quit, again }

  /// What to do once the page has said how many photos are left (nil: it couldn't say).
  static func next(left: Int?, since: TimeInterval) -> Step {
    guard let count = left, count > 0, since < longest else { return .quit }
    return .again
  }

  /// The Dock icon's badge: how many are left, or nothing.
  static func badge(_ left: Int?) -> String? {
    guard let count = left, count > 0 else { return nil }
    return String(count)
  }
}

final class KeepSending {
  private let web: WKWebView
  private let quit: () -> Void
  /// Sending with the window gone.
  private(set) var active = false
  /// Done sending: the quit that follows goes straight through.
  private(set) var finishing = false
  private var started = Date()
  private var activity: NSObjectProtocol?
  private var round = 0 // a stop or a new start makes the answers to older questions do nothing

  init(web: WKWebView, quit: @escaping () -> Void) {
    self.web = web
    self.quit = quit
  }

  /// The window has gone: the page's own closing step, then a turn every few seconds until nothing's left.
  func start() {
    guard !active, !finishing else { return }
    active = true
    started = Date()
    round += 1
    let asked = round
    // Not put to sleep (App Nap, idle sleep) while it sends.
    activity = ProcessInfo.processInfo.beginActivity(options: [.userInitiated], reason: "Sending photos to sync")
    web.evaluateJavaScript("if (window.DFSync && window.DFSync.windowClosing) window.DFSync.windowClosing(); 0") { [weak self] _, _ in
      DispatchQueue.main.asyncAfter(deadline: .now() + KeepRules.settle) { self?.turn(asked) }
    }
  }

  /// The window is back: the page carries on sending on its own.
  func stop() {
    guard active else { return }
    active = false
    round += 1
    NSApp.dockTile.badgeLabel = nil
    if let a = activity { ProcessInfo.processInfo.endActivity(a) }
    activity = nil
  }

  private func turn(_ asked: Int) {
    guard active, asked == round else { return }
    let js = "return window.DFSync && window.DFSync.sendLeft ? await window.DFSync.sendLeft() : 0;"
    web.callAsyncJavaScript(js, arguments: [:], in: nil, in: .page) { [weak self] result in
      guard let self = self, self.active, asked == self.round else { return }
      let left = ((try? result.get()) as? NSNumber)?.intValue
      NSApp.dockTile.badgeLabel = KeepRules.badge(left)
      switch KeepRules.next(left: left, since: Date().timeIntervalSince(self.started)) {
      case .quit:
        self.stop()
        self.finishing = true
        self.quit()
      case .again:
        DispatchQueue.main.asyncAfter(deadline: .now() + KeepRules.pause) { [weak self] in self?.turn(asked) }
      }
    }
  }
}
