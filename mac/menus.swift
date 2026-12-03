// The Mac menu bar: the usual app, Edit (so ⌘C, ⌘V and ⌘Z work in every box), View (reload, text size),
// Go (the shelf and each notebook, back and forward) and Window menus.
import AppKit

enum Menus {
  // The notebooks, in the shelf's order: folder name and the name you see.
  static let notebooks: [(id: String, name: String)] = [
    ("ref", "Ref"), ("the-eye", "The Eye"), ("contact-sheet", "Layouts"), ("rounds", "Rounds"),
  ]

  static func make(target: AnyObject) -> NSMenu {
    let bar = NSMenu()
    bar.addItem(holding(appMenu()))
    bar.addItem(holding(editMenu()))
    bar.addItem(holding(viewMenu(target)))
    bar.addItem(holding(goMenu(target)))
    let window = windowMenu()
    bar.addItem(holding(window))
    NSApp.windowsMenu = window
    return bar
  }

  private static func holding(_ menu: NSMenu) -> NSMenuItem {
    let item = NSMenuItem(title: menu.title, action: nil, keyEquivalent: "")
    item.submenu = menu
    return item
  }

  private static func item(_ title: String, _ action: Selector?, _ key: String = "",
                           _ mods: NSEvent.ModifierFlags = .command, target: AnyObject? = nil) -> NSMenuItem {
    let it = NSMenuItem(title: title, action: action, keyEquivalent: key)
    it.keyEquivalentModifierMask = mods
    it.target = target
    return it
  }

  private static func appMenu() -> NSMenu {
    let m = NSMenu(title: "Documenting Fictions")
    m.addItem(item("About Documenting Fictions", #selector(NSApplication.orderFrontStandardAboutPanel(_:))))
    m.addItem(.separator())
    m.addItem(item("Hide Documenting Fictions", #selector(NSApplication.hide(_:)), "h"))
    m.addItem(item("Hide Others", #selector(NSApplication.hideOtherApplications(_:)), "h", [.command, .option]))
    m.addItem(item("Show All", #selector(NSApplication.unhideAllApplications(_:))))
    m.addItem(.separator())
    m.addItem(item("Quit Documenting Fictions", #selector(NSApplication.terminate(_:)), "q"))
    return m
  }

  private static func editMenu() -> NSMenu {
    let m = NSMenu(title: "Edit")
    m.addItem(item("Undo", Selector(("undo:")), "z"))
    m.addItem(item("Redo", Selector(("redo:")), "z", [.command, .shift]))
    m.addItem(.separator())
    m.addItem(item("Cut", #selector(NSText.cut(_:)), "x"))
    m.addItem(item("Copy", #selector(NSText.copy(_:)), "c"))
    m.addItem(item("Paste", #selector(NSText.paste(_:)), "v"))
    m.addItem(item("Select All", #selector(NSText.selectAll(_:)), "a"))
    return m
  }

  private static func viewMenu(_ t: AnyObject) -> NSMenu {
    let m = NSMenu(title: "View")
    m.addItem(item("Reload", #selector(AppDelegate.reloadPage(_:)), "r", target: t))
    m.addItem(.separator())
    m.addItem(item("Actual Size", #selector(AppDelegate.zoomReset(_:)), "0", target: t))
    m.addItem(item("Zoom In", #selector(AppDelegate.zoomIn(_:)), "+", target: t))
    m.addItem(item("Zoom Out", #selector(AppDelegate.zoomOut(_:)), "-", target: t))
    m.addItem(.separator())
    m.addItem(item("Enter Full Screen", #selector(NSWindow.toggleFullScreen(_:)), "f", [.command, .control]))
    return m
  }

  private static func goMenu(_ t: AnyObject) -> NSMenu {
    let m = NSMenu(title: "Go")
    m.addItem(item("The Shelf", #selector(AppDelegate.goHome(_:)), "h", [.command, .shift], target: t))
    for (n, book) in notebooks.enumerated() {
      let it = item(book.name, #selector(AppDelegate.goNotebook(_:)), String(n + 1), target: t)
      it.representedObject = book.id
      m.addItem(it)
    }
    m.addItem(.separator())
    m.addItem(item("Back", #selector(AppDelegate.goBack(_:)), "[", target: t))
    m.addItem(item("Forward", #selector(AppDelegate.goForward(_:)), "]", target: t))
    return m
  }

  private static func windowMenu() -> NSMenu {
    let m = NSMenu(title: "Window")
    m.addItem(item("Minimize", #selector(NSWindow.performMiniaturize(_:)), "m"))
    m.addItem(item("Zoom", #selector(NSWindow.performZoom(_:))))
    m.addItem(item("Close Window", #selector(NSWindow.performClose(_:)), "w"))
    return m
  }
}
