// The self-test's checks of making the window bigger and smaller (mac/frame-rules.swift, frame-menu.swift): the
// places it goes, fitting its screen, Zoom there and back, and the full screen button's menu. Dragging the edges is
// the Mac's own (frame-window.swift's .resizable), so it isn't checked here.
import AppKit

extension SelfTest {
  func resizeChecks() {
    // The rules on their own.
    let size = NSSize(width: 1200, height: 820)
    let screen = NSRect(x: 0, y: 60, width: 1440, height: 815)
    let f = NSRect(x: 200, y: 100, width: 800, height: 700)
    check("resize: the halves meet", FrameRules.rect(.leftHalf, size: size, screen: screen).maxX
      == FrameRules.rect(.rightHalf, size: size, screen: screen).minX)
    let mid = FrameRules.rect(.center, size: NSSize(width: 3000, height: 400), screen: screen)
    check("resize: Center fits the screen", mid.width == 1440 && mid.height == 400 && screen.contains(mid), "\(mid)")
    let fresh = FrameRules.zoomed(screen, back: nil, screen: screen)
    check("resize: Zoom comes back even when it opened filled", fresh != screen && screen.contains(fresh), "\(fresh)")

    let hung = FrameRules.fitted(NSRect(x: -1064, y: -500, width: 2560, height: 1410), screen: screen)
    check("resize: a window from a bigger monitor fits this one", hung == screen, "\(hung)")
    check("resize: a window that fits stays put", FrameRules.fitted(f, screen: screen) == f)

    // The real window, on a pretend screen where it already is (off screen).
    let ctl = app.frame!, win = ctl.window
    let start = win.frame, realArea = ctl.area
    let area = NSRect(x: start.minX - 100, y: start.minY - 20, width: 1500, height: 900)
    ctl.area = { area }
    win.performZoom(nil)
    check("resize: Zoom fills the screen", win.frame == area && ctl.filled, "\(win.frame)")
    let names = { ctl.bar.buttons[3].places?.make().items.map(\.title) ?? [] }
    check("resize: the menu offers the size before", names().first == "Previous Size", "\(names())")
    win.performZoom(nil)
    check("resize: Zoom again comes back", win.frame == start, "\(win.frame) vs \(start)")
    check("resize: the full screen button's menu", names() == ["Fill the Screen", "Center", "Left Half", "Right Half", "", "Full Screen"], "\(names())")
    ctl.bar.buttons[3].optionAction?()
    check("resize: Option-click fills the screen", ctl.filled)
    ctl.put(.rightHalf)
    check("resize: Right Half", win.frame.maxX == area.maxX && win.frame.width == 750 && win.frame.height == 900, "\(win.frame)")
    win.setFrame(NSRect(x: area.minX - 700, y: area.minY - 100, width: 2560, height: 1410), display: true)
    ctl.fit()
    check("resize: the window comes back whole onto its screen", win.frame == area, "\(win.frame)")
    ctl.area = realArea
    win.setFrame(start, display: true)
  }
}
