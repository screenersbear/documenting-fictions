// The full screen button's menu, like the one on a Mac window's green button: rest the pointer on the button (or
// right-click it) for Fill the Screen, Center, Left Half, Right Half and Full Screen.
import AppKit

final class PlaceMenu: NSObject {
  private let filled: () -> Bool
  private let put: (Place) -> Void
  private let fullScreen: () -> Void

  init(filled: @escaping () -> Bool, put: @escaping (Place) -> Void, fullScreen: @escaping () -> Void) {
    self.filled = filled
    self.put = put
    self.fullScreen = fullScreen
  }

  func make() -> NSMenu {
    let menu = NSMenu()
    for (n, place) in Place.allCases.enumerated() {
      let item = NSMenuItem(title: FrameRules.placeName(place, filled: filled()), action: #selector(pick(_:)), keyEquivalent: "")
      item.tag = n
      item.target = self
      menu.addItem(item)
    }
    menu.addItem(.separator())
    let full = NSMenuItem(title: "Full Screen", action: #selector(goFullScreen(_:)), keyEquivalent: "")
    full.target = self
    menu.addItem(full)
    return menu
  }

  @objc private func pick(_ sender: NSMenuItem) { put(Place.allCases[sender.tag]) }
  @objc private func goFullScreen(_ sender: Any?) { fullScreen() }
}
