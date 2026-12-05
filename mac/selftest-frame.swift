// The self-test's checks of the app's own window (mac/frame-*.swift): no Mac title bar or traffic lights, the four
// buttons in order, nothing of the page under the bar, the small form both ways, the compact button there and back
// to the same size and place, no frame in full screen, and the bar's rules. Leaves a picture of the bar, bar.png.
import AppKit

extension SelfTest {
  func frameChecks() {
    // The rules on their own.
    check("frame: narrower than 600 is the small form", FrameRules.isSmall(NSSize(width: 599, height: 900))
      && !FrameRules.isSmall(NSSize(width: 600, height: 400)))
    check("frame: double-click follows the Mac", FrameRules.doubleClick(nil) == .zoom && FrameRules.doubleClick("Minimize") == .minimize
      && FrameRules.doubleClick("None") == .nothing && FrameRules.doubleClick("Fill") == .zoom
      && FrameRules.doubleClick(nil, miniaturizeOld: true) == .minimize)
    check("frame: the bar names the page, not the shelf", FrameRules.place("The Eye") == "THE EYE" && FrameRules.place("Documenting Fictions") == ""
      && FrameRules.place("  ") == "" && FrameRules.place(nil) == "")
    let screen = NSRect(x: 0, y: 0, width: 1440, height: 875)
    let big = NSRect(x: 100, y: 40, width: 1200, height: 820)
    let first = FrameRules.target(from: big, saved: nil, toSmall: true, screen: screen)
    check("frame: the first small form keeps the top left corner", first.minX == 100 && first.maxY == big.maxY && first.width == 420, "\(first)")
    let kept = FrameRules.target(from: big, saved: NSRect(x: 900, y: 10, width: 430, height: 700), toSmall: true, screen: screen)
    check("frame: the small form comes back where it was", kept == NSRect(x: 900, y: 10, width: 430, height: 700), "\(kept)")
    let wrong = FrameRules.target(from: big, saved: NSRect(x: 0, y: 0, width: 900, height: 700), toSmall: true, screen: screen)
    check("frame: a saved place of the other form is not used", wrong.width == 420, "\(wrong)")
    let off = FrameRules.target(from: NSRect(x: 1300, y: -50, width: 1200, height: 820), saved: nil, toSmall: true, screen: screen)
    check("frame: the small form stays on the screen", screen.contains(off), "\(off)")
    let tall = FrameRules.target(from: big, saved: nil, toSmall: false, screen: NSRect(x: 0, y: 0, width: 1000, height: 600))
    check("frame: a big window fits a small screen", tall.width == 1000 && tall.height == 600, "\(tall)")
    check("frame: the buttons say what they do", FrameRules.buttonNames(small: false) == ["Close", "Hide", "Small window", "Full screen"]
      && FrameRules.buttonNames(small: true)[2] == "Big window")

    // The real window.
    let ctl = app.frame!
    let win = ctl.window
    check("frame: no Mac title bar", !win.styleMask.contains(.titled))
    check("frame: no traffic lights", [NSWindow.ButtonType.closeButton, .miniaturizeButton, .zoomButton]
      .allSatisfy { win.standardWindowButton($0)?.isHidden ?? true })
    check("frame: no system shadow", !win.hasShadow)
    check("frame: it can be resized and hidden", win.styleMask.contains(.resizable) && win.styleMask.contains(.miniaturizable))
    check("frame: it takes keys", win.canBecomeKey && win.canBecomeMain)
    check("frame: the four buttons, in order", ctl.bar.buttons.map(\.glyph) == [.close, .hide, .compact, .fullScreen]
      && ctl.bar.buttons.map(\.toolTip) == ["Close", "Hide", "Small window", "Full screen"])

    func layoutOK(_ label: String) {
      ctl.view.layoutSubtreeIfNeeded()
      let bar = ctl.view.bar.frame, page = ctl.view.page.frame, all = ctl.view.bounds
      let buttons = ctl.bar.buttons.map { ctl.view.convert($0.frame, from: ctl.bar) }
      check("frame (\(label)): nothing of the page under the buttons", buttons.allSatisfy { !$0.intersects(page) && bar.contains($0) }, "\(page)")
      check("frame (\(label)): an ink edge all the way round", page.minX == 1 && bar.minY == 1 && all.maxX - page.maxX == 1
        && all.maxY - page.maxY == 1, "\(page) in \(all)")
    }
    let start = win.frame
    layoutOK("big")
    check("frame: opens as the big window", !ctl.small)
    ctl.compact()
    check("frame: compact goes to the small form", ctl.small && win.frame.width == FrameRules.smallSize.width, "\(win.frame)")
    check("frame: the small form doesn't jump", win.frame.minX == start.minX && win.frame.maxY == start.maxY, "\(win.frame)")
    layoutOK("small")
    check("frame: the compact button says Big window", ctl.bar.buttons[2].toolTip == "Big window")
    ctl.compact()
    check("frame: compact comes back to the same size and place", win.frame == start, "\(win.frame) vs \(start)")
    win.setFrame(NSRect(x: start.minX, y: start.minY, width: 520, height: 700), display: true)
    check("frame: shrinking past 600 is the small form", ctl.small)
    win.setFrame(start, display: true)
    check("frame: growing back is the big window", !ctl.small)
    ctl.view.fullScreen = true
    ctl.view.layoutSubtreeIfNeeded()
    check("frame: full screen has no frame", ctl.view.bar.isHidden && ctl.view.page.frame == ctl.view.bounds)
    ctl.view.fullScreen = false
    ctl.view.layoutSubtreeIfNeeded()
    check("frame: out of full screen the frame is back", !ctl.view.bar.isHidden)

    // A picture of the bar, on the Eye's page name.
    ctl.bar.place = FrameRules.place("The Eye")
    ctl.bar.layoutSubtreeIfNeeded()
    if let rep = ctl.bar.bitmapImageRepForCachingDisplay(in: ctl.bar.bounds) {
      ctl.bar.cacheDisplay(in: ctl.bar.bounds, to: rep)
      try? rep.representation(using: .png, properties: [:])?.write(to: folder.appendingPathComponent("bar.png"))
    }
    ctl.bar.place = ""
  }
}
