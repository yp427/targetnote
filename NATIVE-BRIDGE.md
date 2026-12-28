# Forum browse bridge (native wrappers)

targetnote's **Import songs → Browse** opens the iReal Pro forums (`https://www.irealb.com/forums/`, which redirects to `forums.irealpro.com`) and imports whatever chart or playlist link the person taps.

A plain browser can't do that: a page can't see taps inside another site, and iOS offers no Copy Link on irealb:// links. So the Browse button only shows when a native wrapper is present. Inside a native wrapper, the wrapper does the browsing. `src/songs/forum-browser.js` looks for one of these, in order:

| Wrapper | How targetnote asks | How the link comes back |
|---|---|---|
| WKWebView (iOS, macOS) | `webkit.messageHandlers.targetnoteBrowse.postMessage({ url, schemes })` | `targetnoteImportLink(uri)` |
| Electron preload, Android `addJavascriptInterface` | `targetnoteNative.openBrowser(url)` (may return a Promise of the uri) | the Promise, or `targetnoteImportLink(uri)` |
| Cordova / Capacitor with `cordova-plugin-inappbrowser` | `cordova.InAppBrowser.open(url, '_blank', '…beforeload=yes')` | handled in JS (`beforeload`, `loadstart`, `customscheme`) |

`targetnoteImportLink(uri)` returns `true` when it took the link. It runs the same importer as a pasted link or an `.html` export: playlists keep their name, a multi-song link with no title becomes "Imported Playlist", and a toast says how many songs came in. Call `targetnoteBrowseClosed()` when the person closes the browser without picking anything.

## iOS / macOS (WKWebView)

Register the handler on the web view that hosts targetnote:

```swift
config.userContentController.add(self, name: "targetnoteBrowse")
```

Then present a forum browser with a Close button and the page title, cancel chart links, and hand them back:

```swift
func userContentController(_ ucc: WKUserContentController, didReceive msg: WKScriptMessage) {
    guard msg.name == "targetnoteBrowse",
          let body = msg.body as? [String: Any],
          let s = body["url"] as? String, let url = URL(string: s) else { return }
    let vc = ForumBrowser(url: url) { [weak self] uri in
        guard let self else { return }
        let js: String
        if let uri, let data = try? JSONSerialization.data(withJSONObject: [uri]),
           let arr = String(data: data, encoding: .utf8) {
            js = "targetnoteImportLink(\(arr)[0])"
        } else {
            js = "targetnoteBrowseClosed()"
        }
        self.appWebView.evaluateJavaScript(js)
    }
    present(UINavigationController(rootViewController: vc), animated: true)
}

final class ForumBrowser: UIViewController, WKNavigationDelegate {
    private let web = WKWebView()
    private let start: URL
    private let done: (String?) -> Void
    private var titleObs: NSKeyValueObservation?

    init(url: URL, done: @escaping (String?) -> Void) { start = url; self.done = done; super.init(nibName: nil, bundle: nil) }
    required init?(coder: NSCoder) { fatalError() }

    override func viewDidLoad() {
        super.viewDidLoad()
        view = web
        web.navigationDelegate = self
        navigationItem.leftBarButtonItem = UIBarButtonItem(title: "Close", style: .done, target: self, action: #selector(close))
        titleObs = web.observe(\.title) { [weak self] w, _ in self?.title = w.title ?? "Loading…" }
        web.load(URLRequest(url: start))
    }
    @objc private func close() { dismiss(animated: true) { self.done(nil) } }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let scheme = action.request.url?.scheme?.lowercased()
        if scheme == "irealb" || scheme == "irealbook", let uri = action.request.url?.absoluteString {
            decisionHandler(.cancel)                       // never hand it to the OS
            dismiss(animated: true) { self.done(uri) }
            return
        }
        decisionHandler(.allow)
    }
}
```

Pass `absoluteString` unchanged. targetnote decodes it, and it copes with stray `%` signs that some community charts carry.

## Electron

```js
// preload.js
contextBridge.exposeInMainWorld('targetnoteNative', {
  openBrowser: url => ipcRenderer.invoke('tn-browse', url)   // resolves to the irealb:// uri, or null
});
// main.js
ipcMain.handle('tn-browse', (e, url) => new Promise(resolve => {
  const win = new BrowserWindow({ parent: BrowserWindow.fromWebContents(e.sender), modal: true, width: 900, height: 700 });
  const grab = (ev, u) => { if (/^irealb(ook)?:\/\//i.test(u)) { ev.preventDefault(); resolve(u); win.close(); } };
  win.webContents.on('will-navigate', grab);
  win.webContents.setWindowOpenHandler(({ url: u }) => { if (/^irealb(ook)?:\/\//i.test(u)) { resolve(u); win.close(); } return { action: 'deny' }; });
  win.on('closed', () => resolve(null));
  win.loadURL(url);
}));
```

## Android WebView

Add a `@JavascriptInterface` object named `targetnoteNative` with `openBrowser(String url)`. Open a second `WebView` in a dialog; in its `shouldOverrideUrlLoading`, return `true` for `irealb:`/`irealbook:` URLs, dismiss the dialog, and run `targetnoteImportLink(<json-quoted uri>)` on the app's WebView with `evaluateJavascript`.

## The iOS app in this repo

`ios/` is a Capacitor 9 shell (`capacitor.config.json`) that loads https://yp427.github.io/targetnote/, so every merge to main reaches the app the next time it opens. The service worker keeps the last version for offline use (`WKAppBoundDomains` in Info.plist turns service workers on in WKWebView). `native/www/offline.html` shows when the site has never loaded.

`ios/App/App/CapacitorView.swift` holds the bridge above: `TNBridgeViewController` registers `targetnoteBrowse`, and `ForumBrowserViewController` is the forum sheet.

`.github/workflows/ios.yml` builds an unsigned `targetnote-unsigned.ipa` on a macOS runner when native files change on main (or by hand from the Actions tab) and attaches it to the `ios-latest` release. Sign it with your own certificate and install. A new .ipa is only needed when something under `ios/`, `native/` or `capacitor.config.json` changes.

Local work needs Node 24: `npm ci && npx cap sync ios`, then open `ios/App/App.xcodeproj` in Xcode.
