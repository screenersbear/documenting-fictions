// How the page behaves in the Mac window: the notebooks stay inside, links to the web open in your browser,
// the page's questions (confirm, alert) become Mac dialogs, "choose a photo" opens a Mac file picker, and a
// window the page opens for a preview gets a window of its own.
import AppKit
import WebKit

enum Where { case inside, browser }

enum Links {
  // Where an address the page goes to belongs: the notebooks' own files and the page's own blobs stay inside;
  // anything else (web pages, mail, Instagram) opens outside.
  static func place(_ url: URL?) -> Where {
    guard let scheme = url?.scheme?.lowercased() else { return .inside }
    return ["df", "blob", "data", "about"].contains(scheme) ? .inside : .browser
  }
}

final class Page: NSObject, WKNavigationDelegate, WKUIDelegate {
  let downloads: Downloads
  private var popups: [NSWindow] = []
  init(downloads: Downloads) { self.downloads = downloads }

  // MARK: going places
  func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
               decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
    if action.shouldPerformDownload { return decisionHandler(.download) }
    let mainFrame = action.targetFrame?.isMainFrame ?? true
    if mainFrame, Links.place(action.request.url) == .browser, let url = action.request.url {
      NSWorkspace.shared.open(url)
      return decisionHandler(.cancel)
    }
    decisionHandler(.allow)
  }

  func webView(_ webView: WKWebView, decidePolicyFor response: WKNavigationResponse,
               decisionHandler: @escaping (WKNavigationResponsePolicy) -> Void) {
    decisionHandler(response.canShowMIMEType ? .allow : .download)
  }

  func webView(_ webView: WKWebView, navigationAction: WKNavigationAction, didBecome download: WKDownload) {
    download.delegate = downloads
  }

  func webView(_ webView: WKWebView, navigationResponse: WKNavigationResponse, didBecome download: WKDownload) {
    download.delegate = downloads
  }

  // A page that stops (WebKit ran out of memory, say) comes back on its own instead of going blank.
  func webViewWebContentProcessDidTerminate(_ webView: WKWebView) { webView.reload() }

  // MARK: new windows
  func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
               for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
    let url = action.request.url
    if Links.place(url) == .browser, let url { NSWorkspace.shared.open(url); return nil }
    if let url, url.scheme == Files.scheme { webView.load(URLRequest(url: url)); return nil }
    // A blank window the page fills in itself (a PDF preview): a plain window of its own.
    let child = WKWebView(frame: NSRect(x: 0, y: 0, width: 900, height: 1000), configuration: configuration)
    child.navigationDelegate = self
    child.uiDelegate = self
    let win = NSWindow(contentRect: child.frame, styleMask: [.titled, .closable, .resizable, .miniaturizable],
                       backing: .buffered, defer: false)
    win.isReleasedWhenClosed = false
    win.contentView = child
    win.title = "Documenting Fictions"
    win.center()
    win.makeKeyAndOrderFront(nil)
    popups.append(win)
    return child
  }

  func webViewDidClose(_ webView: WKWebView) {
    popups.removeAll { win in
      guard win.contentView === webView else { return false }
      win.close()
      return true
    }
  }

  // MARK: the page's questions
  func webView(_ webView: WKWebView, runJavaScriptAlertPanelWithMessage message: String,
               initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping () -> Void) {
    let alert = NSAlert()
    alert.messageText = message
    alert.addButton(withTitle: "OK")
    alert.runModal()
    completionHandler()
  }

  func webView(_ webView: WKWebView, runJavaScriptConfirmPanelWithMessage message: String,
               initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (Bool) -> Void) {
    let alert = NSAlert()
    alert.messageText = message
    alert.addButton(withTitle: "OK")
    alert.addButton(withTitle: "Cancel")
    completionHandler(alert.runModal() == .alertFirstButtonReturn)
  }

  func webView(_ webView: WKWebView, runJavaScriptTextInputPanelWithPrompt prompt: String, defaultText: String?,
               initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping (String?) -> Void) {
    let alert = NSAlert()
    alert.messageText = prompt
    let field = NSTextField(frame: NSRect(x: 0, y: 0, width: 280, height: 24))
    field.stringValue = defaultText ?? ""
    alert.accessoryView = field
    alert.addButton(withTitle: "OK")
    alert.addButton(withTitle: "Cancel")
    completionHandler(alert.runModal() == .alertFirstButtonReturn ? field.stringValue : nil)
  }

  // "Choose photos" and the backup's "Restore": a Mac file picker.
  func webView(_ webView: WKWebView, runOpenPanelWith parameters: WKOpenPanelParameters,
               initiatedByFrame frame: WKFrameInfo, completionHandler: @escaping ([URL]?) -> Void) {
    let panel = NSOpenPanel()
    panel.allowsMultipleSelection = parameters.allowsMultipleSelection
    panel.canChooseDirectories = parameters.allowsDirectories
    panel.canChooseFiles = true
    guard let win = webView.window else { return completionHandler(panel.runModal() == .OK ? panel.urls : nil) }
    panel.beginSheetModal(for: win) { completionHandler($0 == .OK ? panel.urls : nil) }
  }
}
