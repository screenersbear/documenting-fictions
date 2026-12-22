// The self-test's checks of making the window bigger and smaller (mac/frame-rules.swift, frame-edges.swift and
// frame-menu.swift): taking hold of the edges and corners, dragging them, Zoom there and back, and the full screen
// button's menu.
import AppKit

extension SelfTest {
  func resizeChecks() {
    // The rules on their own.
    let size = NSSize(width: 1200, height: 820)
    func at(_ x: CGFloat, _ y: CGFloat) -> Sides { FrameRules.sides(at: NSPoint(x: x, y: y), in: size) }
    check("resize: every side can be held", at(1, 400) == .left && at(1199, 400) == .right && at(600, 1) == .top && at(600, 819) == .bottom)
    check("resize: every corner can be held", at(1, 1) == [.left, .top] && at(1199, 1) == [.right, .top]
      && at(1, 819) == [.left, .bottom] && at(1190, 818) == [.right, .bottom])
    check("resize: the page and the buttons keep their clicks", at(600, 400) == [] && at(6, 400) == [] && at(12, 12) == [] && at(-1, 400) == [])

    let screen = NSRect(x: 0, y: 60, width: 1440, height: 815)
    let f = NSRect(x: 200, y: 100, width: 800, height: 700)
    func drag(_ sides: Sides, _ dx: CGFloat, _ dy: CGFloat) -> NSRect { FrameRules.resized(f, sides: sides, dx: dx, dy: dy, screen: screen) }
    check("resize: the right edge moves alone", drag(.right, 300, 50) == NSRect(x: 200, y: 100, width: 1100, height: 700))
    check("resize: the left edge keeps the right one", drag(.left, -100, 0) == NSRect(x: 100, y: 100, width: 900, height: 700))
    check("resize: a corner moves both", drag([.right, .bottom], 50, -20) == NSRect(x: 200, y: 80, width: 850, height: 720))
    let tiny = drag([.left, .bottom], 5000, 5000)
    check("resize: never under the smallest size", tiny.size == FrameRules.minSize && tiny.maxX == f.maxX && tiny.maxY == f.maxY, "\(tiny)")
    check("resize: the top stays under the menu bar", drag(.top, 0, 500).maxY == screen.maxY)
    check("resize: double-click on an edge goes to the screen's", FrameRules.stretched(f, sides: .right, screen: screen)
      == NSRect(x: 200, y: 100, width: 1240, height: 700))
    check("resize: the halves meet", FrameRules.rect(.leftHalf, size: size, screen: screen).maxX
      == FrameRules.rect(.rightHalf, size: size, screen: screen).minX)
    let mid = FrameRules.rect(.center, size: NSSize(width: 3000, height: 400), screen: screen)
    check("resize: Center fits the screen", mid.width == 1440 && mid.height == 400 && screen.contains(mid), "\(mid)")
    let fresh = FrameRules.zoomed(screen, back: nil, screen: screen)
    check("resize: Zoom comes back even when it opened filled", fresh != screen && screen.contains(fresh), "\(fresh)")

    // The real window, on a pretend screen where it already is (off screen).
    let ctl = app.frame!, win = ctl.window, edges = ctl.view.edges
    let start = win.frame, realArea = ctl.area
    let area = NSRect(x: start.minX - 100, y: start.minY - 20, width: 1500, height: 900)
    ctl.area = { area }
    ctl.view.layoutSubtreeIfNeeded()
    let all = ctl.view.bounds
    // hitTest takes its superview's points; the window's frame view isn't flipped and fills the same box.
    func hit(_ x: CGFloat, _ y: CGFloat) -> NSView? {
      ctl.view.hitTest(ctl.view.convert(NSPoint(x: x, y: y), to: ctl.view.superview))
    }
    check("resize: the edge takes the pointer over the page", hit(all.maxX - 2, all.midY) === edges && hit(2, all.maxY - 2) === edges)
    check("resize: the page has the rest", hit(all.midX, all.midY) !== edges)
    check("resize: all four buttons still take the pointer", ctl.bar.buttons.allSatisfy { b in
      let p = b.convert(NSPoint(x: b.bounds.midX, y: b.bounds.midY), to: ctl.view)
      return hit(p.x, p.y) === b
    })
    edges.onDrag(start, .right, NSPoint(x: 150, y: 0))
    edges.onEnd()
    check("resize: dragging the edge makes the window wider", win.frame.width == start.width + 150 && win.frame.minX == start.minX, "\(win.frame)")
    win.setFrame(start, display: true)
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
    ctl.area = realArea
    win.setFrame(start, display: true)
  }
}
