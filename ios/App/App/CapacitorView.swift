import SwiftUI
import UIKit
import WebKit
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> CAPBridgeViewController {
        TNBridgeViewController()
    }

    public func updateUIViewController(_ vc: CAPBridgeViewController, context: Context) {}
}

// targetnote's web view. Adds the "targetnoteBrowse" message handler that src/09g_browse.js looks for:
// the page posts { url }, this opens the forum browser, and a tapped irealb:// / irealbook:// link comes
// back through window.targetnoteImportLink(uri). Closing without a pick calls window.targetnoteBrowseClosed().
final class TNBridgeViewController: CAPBridgeViewController, WKScriptMessageHandler {
    override func capacitorDidLoad() {
        super.capacitorDidLoad()
        // a weak proxy, so the content controller doesn't keep this controller alive
        webView?.configuration.userContentController.add(WeakScriptHandler(self), name: "targetnoteBrowse")
    }

    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        guard message.name == "targetnoteBrowse" else { return }
        var start = URL(string: "https://www.irealb.com/forums/")!
        if let body = message.body as? [String: Any], let s = body["url"] as? String,
           let u = URL(string: s), u.scheme == "https" {
            start = u
        }
        let browser = ForumBrowserViewController(start: start) { [weak self] uri in self?.deliver(uri) }
        let nav = UINavigationController(rootViewController: browser)
        nav.modalPresentationStyle = .pageSheet
        present(nav, animated: true)
    }

    private func deliver(_ uri: String?) {
        let js: String
        if let uri, let data = try? JSONSerialization.data(withJSONObject: [uri]),
           let arr = String(data: data, encoding: .utf8) {
            js = "window.targetnoteImportLink && window.targetnoteImportLink(\(arr)[0])"
        } else {
            js = "window.targetnoteBrowseClosed && window.targetnoteBrowseClosed()"
        }
        webView?.evaluateJavaScript(js, completionHandler: nil)
    }
}

private final class WeakScriptHandler: NSObject, WKScriptMessageHandler {
    weak var target: WKScriptMessageHandler?
    init(_ target: WKScriptMessageHandler) { self.target = target }
    func userContentController(_ ucc: WKUserContentController, didReceive message: WKScriptMessage) {
        target?.userContentController(ucc, didReceive: message)
    }
}

// The iReal Pro forums in a sheet: Close on the left, the page title in the middle, back and forward
// in the toolbar. Chart links never reach iOS: the navigation is cancelled and the link handed back.
final class ForumBrowserViewController: UIViewController, WKNavigationDelegate, WKUIDelegate, UIAdaptivePresentationControllerDelegate {
    private let start: URL
    private let done: (String?) -> Void
    private var finished = false
    private let web: WKWebView
    private let progress = UIProgressView(progressViewStyle: .bar)
    private var observers: [NSKeyValueObservation] = []
    private lazy var backItem = UIBarButtonItem(image: UIImage(systemName: "chevron.backward"), style: .plain, target: self, action: #selector(goBack))
    private lazy var forwardItem = UIBarButtonItem(image: UIImage(systemName: "chevron.forward"), style: .plain, target: self, action: #selector(goForward))

    init(start: URL, done: @escaping (String?) -> Void) {
        self.start = start
        self.done = done
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()   // keeps the forum sign-in between visits
        web = WKWebView(frame: .zero, configuration: config)
        super.init(nibName: nil, bundle: nil)
    }
    required init?(coder: NSCoder) { fatalError("init(coder:) is not used") }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = .systemBackground
        web.navigationDelegate = self
        web.uiDelegate = self
        web.allowsBackForwardNavigationGestures = true
        web.translatesAutoresizingMaskIntoConstraints = false
        progress.translatesAutoresizingMaskIntoConstraints = false
        view.addSubview(web)
        view.addSubview(progress)
        NSLayoutConstraint.activate([
            web.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            web.bottomAnchor.constraint(equalTo: view.bottomAnchor),
            web.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            web.trailingAnchor.constraint(equalTo: view.trailingAnchor),
            progress.topAnchor.constraint(equalTo: view.safeAreaLayoutGuide.topAnchor),
            progress.leadingAnchor.constraint(equalTo: view.leadingAnchor),
            progress.trailingAnchor.constraint(equalTo: view.trailingAnchor)
        ])
        title = "iReal Pro forums"
        navigationItem.leftBarButtonItem = UIBarButtonItem(title: "Close", style: .done, target: self, action: #selector(close))
        navigationItem.rightBarButtonItem = UIBarButtonItem(barButtonSystemItem: .refresh, target: self, action: #selector(reload))
        toolbarItems = [backItem, UIBarButtonItem(systemItem: .fixedSpace), forwardItem, UIBarButtonItem(systemItem: .flexibleSpace)]
        navigationController?.isToolbarHidden = false
        navigationController?.presentationController?.delegate = self
        observers = [
            web.observe(\.title) { [weak self] w, _ in
                if let t = w.title, !t.isEmpty { self?.title = t }
            },
            web.observe(\.estimatedProgress) { [weak self] w, _ in
                self?.progress.progress = Float(w.estimatedProgress)
                self?.progress.isHidden = w.estimatedProgress >= 1
            },
            web.observe(\.canGoBack) { [weak self] w, _ in self?.backItem.isEnabled = w.canGoBack },
            web.observe(\.canGoForward) { [weak self] w, _ in self?.forwardItem.isEnabled = w.canGoForward }
        ]
        backItem.isEnabled = false
        forwardItem.isEnabled = false
        web.load(URLRequest(url: start))
    }

    // swiped down without a pick
    func presentationControllerDidDismiss(_ presentationController: UIPresentationController) { finish(nil) }

    private func finish(_ uri: String?) {
        guard !finished else { return }
        finished = true
        done(uri)
    }

    @objc private func close() { dismiss(animated: true) { self.finish(nil) } }
    @objc private func reload() { web.reload() }
    @objc private func goBack() { web.goBack() }
    @objc private func goForward() { web.goForward() }

    private static func isChart(_ url: URL?) -> Bool {
        guard let s = url?.scheme?.lowercased() else { return false }
        return s == "irealb" || s == "irealbook"
    }

    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction,
                 decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
        let url = action.request.url
        if Self.isChart(url), let uri = url?.absoluteString {
            decisionHandler(.cancel)
            finished = true
            dismiss(animated: true) { self.done(uri) }
            return
        }
        // other app links (mailto:, tel:, App Store) leave the app as usual
        if let s = url?.scheme?.lowercased(), s != "https", s != "http", s != "about", s != "blob", s != "data" {
            decisionHandler(.cancel)
            if let url { UIApplication.shared.open(url) }
            return
        }
        decisionHandler(.allow)
    }

    // links that open a new window load here instead
    func webView(_ webView: WKWebView, createWebViewWith configuration: WKWebViewConfiguration,
                 for action: WKNavigationAction, windowFeatures: WKWindowFeatures) -> WKWebView? {
        if action.targetFrame == nil {
            if Self.isChart(action.request.url), let uri = action.request.url?.absoluteString {
                finished = true
                dismiss(animated: true) { self.done(uri) }
            } else {
                webView.load(action.request)
            }
        }
        return nil
    }

    func webView(_ webView: WKWebView, didFailProvisionalNavigation navigation: WKNavigation!, withError error: Error) {
        let e = error as NSError
        if e.code == NSURLErrorCancelled || e.domain == "WebKitErrorDomain" { return }
        title = "Can't load the forums"
    }
}
