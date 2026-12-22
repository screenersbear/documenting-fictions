// Documenting Fictions for the Mac: the phone's notebooks (Ref, The Eye, Layouts, Rounds) in a window of their own,
// on WebKit, the engine Safari uses on the iPhone, so they look and work the same. mac/build.sh builds it into
// ~/Applications/Documenting Fictions.app (Setup.command runs it). With DF_SELFTEST=<folder> it checks itself and
// quits instead (mac/selftest.swift).
import AppKit
import WebKit

final class AppDelegate: NSObject, NSApplicationDelegate {
  var window: NSWindow!
  var frame: FrameController!
  var web: WKWebView!
  var page: Page!
  var server: FileServer!
  var keep: KeepSending!                 // photos still sending once the window is closed (mac/keep-sending.swift)
  private var titleWatch: NSKeyValueObservation?
  let selftest = ProcessInfo.processInfo.environment["DF_SELFTEST"]
  private var linked: URL?               // a documentingfictions:// link that came before the window (AppLink)

  // Where the notebooks' files are: inside the app, or DF_WEB_ROOT while working on it.
  var webRoot: URL {
    if let dev = ProcessInfo.processInfo.environment["DF_WEB_ROOT"] { return URL(fileURLWithPath: dev) }
    return Bundle.main.resourceURL!.appendingPathComponent("web")
  }

  func applicationDidFinishLaunching(_ note: Notification) {
    server = FileServer(root: webRoot)
    let saveTo = selftest.map { URL(fileURLWithPath: $0).appendingPathComponent("downloads") }
      ?? FileManager.default.urls(for: .downloadsDirectory, in: .userDomainMask)[0]
    page = Page(downloads: Downloads(folder: saveTo))
    web = makeWebView()
    keep = KeepSending(web: web, quit: { NSApp.terminate(nil) })
    makeWindow()
    NSApp.mainMenu = Menus.make(target: self)
    if let dir = selftest {
      SelfTest(app: self, folder: URL(fileURLWithPath: dir)).run()
    } else {
      web.load(URLRequest(url: linked ?? Files.home))
      linked = nil
      NSApp.activate(ignoringOtherApps: true)
    }
  }

  /// A documentingfictions:// link (App Hub's GO TO APP): the window comes up on the page it names.
  func application(_ application: NSApplication, open urls: [URL]) {
    guard let page = urls.compactMap(AppLink.page).first else { return }
    guard let web else { linked = page; return }
    web.load(URLRequest(url: page))
    keep?.stop()
    window?.makeKeyAndOrderFront(nil)
    NSApp.activate(ignoringOtherApps: true)
  }

  func makeWebView() -> WKWebView {
    let config = WKWebViewConfiguration()
    config.setURLSchemeHandler(server, forURLScheme: Files.scheme)
    // The self-test keeps nothing: it never touches what you've saved.
    config.websiteDataStore = selftest == nil ? .default() : .nonPersistent()
    config.preferences.javaScriptCanOpenWindowsAutomatically = true
    config.applicationNameForUserAgent = "Version/26.0 Safari/605.1.15"
    if selftest != nil { config.userContentController.addUserScript(SelfTest.errorCatcher) }
    // What the notebooks tell Mother goes straight into her folder (mac/mother.swift); the self-test's into its own.
    let mother = selftest.map { URL(fileURLWithPath: $0).appendingPathComponent("connected") } ?? Mother.connected
    config.userContentController.add(MotherLines(connected: mother), name: "dfMother")
    // Mother's strip on a shoot's page: her cards file, and Not this beside it (mac/assist.swift).
    config.userContentController.add(AssistLines(connected: mother), name: "dfAssist")
    let view = WKWebView(frame: NSRect(x: 0, y: 0, width: 1200, height: 820), configuration: config)
    view.navigationDelegate = page
    view.uiDelegate = page
    view.allowsBackForwardNavigationGestures = true
    view.allowsMagnification = true
    view.pageZoom = CGFloat(max(0.5, min(3, UserDefaults.standard.double(forKey: "zoom").nonZero ?? 1)))
    if #available(macOS 13.3, *) { view.isInspectable = true }
    return view
  }

  // The app's own window (mac/frame-window.swift): its bar, a thin ink edge, the page under it.
  func makeWindow() {
    let offscreen = selftest != nil
    Figtree.root = webRoot
    frame = FrameController(page: web, frame: NSRect(x: offscreen ? -6000 : 0, y: offscreen ? -6000 : 0, width: 1200, height: 820),
                            remember: !offscreen)
    window = frame.window
    if offscreen { window.orderBack(nil); return }
    frame.shouldClose = { [weak self] in self?.windowClosing() ?? true }
    if !window.setFrameUsingName("main") { window.center() }
    window.setFrameAutosaveName("main")
    frame.fit()
    window.makeKeyAndOrderFront(nil)
    titleWatch = web.observe(\.title, options: [.new]) { [weak self] view, _ in
      let name = view.title ?? ""
      self?.window.title = name.isEmpty ? FrameRules.appName : name
      self?.frame.bar.place = FrameRules.place(name)
    }
  }

  // MARK: menu commands
  @objc func goHome(_ sender: Any?) { web.load(URLRequest(url: Files.home)) }
  @objc func goNotebook(_ sender: NSMenuItem) {
    guard let id = sender.representedObject as? String, let url = URL(string: "df://app/\(id)/") else { return }
    web.load(URLRequest(url: url))
  }
  @objc func goBack(_ sender: Any?) { web.goBack() }
  @objc func goForward(_ sender: Any?) { web.goForward() }
  @objc func reloadPage(_ sender: Any?) { web.reload() }
  @objc func zoomIn(_ sender: Any?) { setZoom(web.pageZoom + 0.1) }
  @objc func zoomOut(_ sender: Any?) { setZoom(web.pageZoom - 0.1) }
  @objc func zoomReset(_ sender: Any?) { setZoom(1) }
  func setZoom(_ value: CGFloat) {
    web.pageZoom = max(0.5, min(3, (value * 10).rounded() / 10))
    UserDefaults.standard.set(Double(web.pageZoom), forKey: "zoom")
  }

  // MARK: closing while photos are still sending (mac/keep-sending.swift)
  /// The window goes at once; the app stays only while the page still has photos to send.
  func windowClosing() -> Bool {
    window.orderOut(nil)
    keep.start()
    return false
  }

  /// The Dock icon while it sends with the window gone: the window comes back, and the page sends on its own.
  func applicationShouldHandleReopen(_ sender: NSApplication, hasVisibleWindows flag: Bool) -> Bool {
    if !window.isVisible {
      keep.stop()
      window.makeKeyAndOrderFront(nil)
    }
    return true
  }

  /// Quit (Command-Q) is the same as closing: the photos left go first. Quitting again while it sends, logging
  /// out, restarting or shutting down quit at once.
  func applicationShouldTerminate(_ sender: NSApplication) -> NSApplication.TerminateReply {
    if selftest != nil || keep.finishing || keep.active { return .terminateNow }
    let why = AEKeyword(0x7768_793F) // 'why?': only logging out, restarting and shutting down give a reason
    if NSAppleEventManager.shared().currentAppleEvent?.attributeDescriptor(forKeyword: why) != nil { return .terminateNow }
    _ = windowClosing()
    return .terminateCancel
  }

  func applicationShouldTerminateAfterLastWindowClosed(_ app: NSApplication) -> Bool { !keep.active }
}

extension Double {
  var nonZero: Double? { self == 0 ? nil : self }
}

let app = NSApplication.shared
let delegate = AppDelegate()
app.delegate = delegate
app.setActivationPolicy(delegate.selftest == nil ? .regular : .accessory)
app.run()
