// macOS only. Run with an isolated loopback build and nonpersistent storage.
import AppKit
import WebKit

let env = ProcessInfo.processInfo.environment
guard let origin = env["LEXI_PWA_ORIGIN"], origin == env["LEXI_APP_ORIGIN"],
      let url = URL(string: origin), url.host == "127.0.0.1", let port = url.port,
      ![3000, 3404, 3847, 41932, 41941, 41945].contains(port),
      env["LEXI_DATA_DIR"]?.hasPrefix("/tmp/lexi-") == true else { exit(2) }

let app = NSApplication.shared
app.setActivationPolicy(.accessory)
let config = WKWebViewConfiguration()
config.websiteDataStore = .nonPersistent()
config.preferences.inactiveSchedulingPolicy = .none
config.userContentController.addUserScript(WKUserScript(source: """
  window.errors = [];
  window.addEventListener("error", e=>errors.push(String(e.message)));
  window.addEventListener("unhandledrejection", e=>errors.push(String(e.reason)));
  """, injectionTime: .atDocumentStart, forMainFrameOnly: true))
let browser = WKWebView(frame: NSRect(x: 0, y: 0, width: 320, height: 680), configuration: config)
let window = NSWindow(contentRect: browser.frame, styleMask: .borderless, backing: .buffered, defer: false)
window.contentView = browser
window.setFrameOrigin(NSPoint(x: 10, y: 40))
window.ignoresMouseEvents = true
// The page must be visible for React to hydrate. Ignore clicks during this short check.
window.alphaValue = 0.01
window.orderFrontRegardless()

@MainActor
func evaluate(_ source: String) async throws -> String {
    let value = try await browser.evaluateJavaScript(source)
    return (value as? String) ?? String(describing: value)
}
@MainActor
func waitFor(_ condition: String) async throws {
    for _ in 0..<100 {
        if try await evaluate("String(Boolean(" + condition + "))") == "true" { return }
        try await Task.sleep(for: .milliseconds(80))
    }
    print("Timeout", condition, try await evaluate("document.body?.innerText.slice(0,200)"))
    print("Diagnostics", try await evaluate("JSON.stringify([document.visibilityState,document.readyState,innerWidth,window.errors,performance.getEntriesByType('resource').length])"))
    exit(1)
}
@MainActor
func check(_ condition: String) async throws {
    guard try await evaluate("String(Boolean(" + condition + "))") == "true" else {
        print("Failed", condition)
        exit(1)
    }
}
@MainActor
func load(_ path: String, when condition: String) async throws {
    browser.load(URLRequest(url: URL(string: origin + path)!))
    try await waitFor("location.pathname === '" + path + "' && (" + condition + ")")
}
@MainActor
func measure(_ width: Int, _ height: Int, _ font: Int) async throws {
    window.setContentSize(NSSize(width: width, height: height))
    _ = try await evaluate("document.documentElement.style.fontSize = '\(font)px'")
    try await waitFor("innerWidth === \(width)")
    print("Dimensions", try await evaluate("JSON.stringify([innerWidth,document.documentElement.clientWidth,document.documentElement.scrollWidth,document.body.scrollWidth])"))
    try await check("document.documentElement.scrollWidth <= document.documentElement.clientWidth && window.errors.length === 0")
    try await check("""
      [...document.querySelectorAll('main a,main button')].every(el => {
        const r = el.getBoundingClientRect();
        return !r.height || (r.width >= 44 && r.height >= 44 && r.right <= innerWidth + 1);
      })
      """)
    print("PASS", width, height, "root", font)
}
Task { @MainActor in
    do {
        try await load("/wordbooks", when: "document.body?.innerText.includes('游客可以在已打开的页面练习')")
        print("Dimensions", try await evaluate("JSON.stringify([innerWidth,document.documentElement.clientWidth,document.documentElement.scrollWidth,document.body.scrollWidth])"))
        try await check("document.documentElement.scrollWidth <= document.documentElement.clientWidth")
        print("PASS guest, WebKit", try await evaluate("navigator.userAgent + ' SW API ' + ('serviceWorker' in navigator)"))
        try await load("/offline.html", when: "document.querySelector('#practice')?.innerText.includes('尚未登录')")
        // Synthetic owner, no server account. Keep the shell online for loading
        // and simulate offline network status for the isolated local round.
        let fixture = """
          Object.defineProperty(navigator, 'onLine', {value: false, configurable: true});
          const id = 'webkit-fixture';
          const word = 'w'.repeat(80);
          const entry = (text) => ({
            id: text, word: text, choices: ['一', '二', '三', '四'], answerIndex: 0,
            context: text + ' ' + 'd'.repeat(418) + '.', prompt: '选择释义', explanation: '本机测试'
          });
          localStorage.setItem('lexi-active-account-v1', id);
          localStorage.setItem('lexi-offline-access-v1', id);
          localStorage.setItem('lexi-account-cache-v1:' + id, JSON.stringify({account:{id}, progress:{}, revision:0}));
          import('/offline-store.js').then(m => {
            m.prepareBook(id, {id:'test', name:'示例词书'}, [entry(word), entry('next')]);
            window.fixtureReady = true;
          });
          """
        _ = try await evaluate(fixture + "\nvoid 0")
        try await waitFor("window.fixtureReady")
        let offline = WKUserScript(source: "Object.defineProperty(navigator,'onLine',{value:false,configurable:true})", injectionTime: .atDocumentStart, forMainFrameOnly: true)
        browser.configuration.userContentController.addUserScript(offline)
        browser.reload()
        try await waitFor("document.querySelector('.row .primary')")
        try await measure(320, 680, 16)
        _ = try await evaluate("document.querySelector('.row .primary').click()")
        try await check("document.querySelector('h3').textContent.length === 80 && document.querySelector('blockquote').textContent.length === 500")
        try await measure(320, 680, 24)
        try await measure(390, 844, 16)
        try await measure(844, 390, 16)
        try await measure(1280, 900, 16)
        _ = try await evaluate("window.dispatchEvent(new KeyboardEvent('keydown',{key:'1'}))")
        try await check("document.querySelectorAll('.choice:disabled').length === 4 && document.querySelector('#status').innerText.includes('1 条待同步')")
        try await check("document.activeElement.classList.contains('feedback')")
        browser.reload()
        try await waitFor("document.querySelector('h3')?.innerText === 'next'")
        try await check("document.querySelector('#status').innerText.includes('1 条待同步')")
        print("PASS WebKit offline shell, local fixture, 1 key, focus, storage and reload. No SW, Safari or device claim.")
        exit(0)
    } catch {
        print("WebKit failed", error)
        exit(1)
    }
}
DispatchQueue.main.asyncAfter(deadline: .now() + 35) { print("WebKit timed out"); exit(1) }
app.run()
