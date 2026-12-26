import AppKit
import WebKit

final class Oliver: NSObject, NSApplicationDelegate, WKUIDelegate, WKNavigationDelegate {
    var window: NSWindow!
    var web: WKWebView!
    lazy var catalog=Catalog(player:web)
    @objc func browse(){catalog.show()}
    func applicationDidFinishLaunching(_ notification: Notification) {
        let menu = NSMenu()
        let appMenu = NSMenu()
        let item = menu.addItem(withTitle: "Oliver Arcade", action: nil, keyEquivalent: "")
        item.submenu = appMenu
        appMenu.addItem(withTitle: "Abrir ROM ou ZIP…", action: #selector(openGame), keyEquivalent: "o").target = self
        appMenu.addItem(withTitle: "Tela cheia", action: #selector(NSWindow.toggleFullScreen(_:)), keyEquivalent: "f").keyEquivalentModifierMask = [.control,.command]
        appMenu.addItem(withTitle: "Sair do Oliver Arcade", action: #selector(NSApplication.terminate(_:)), keyEquivalent: "q")
        let games=NSMenu()
        menu.addItem(withTitle:"Jogos",action:nil,keyEquivalent:"").submenu=games
        games.addItem(withTitle:"Catálogo Emurom…",action:#selector(browse),keyEquivalent:"d").target=self
        games.addItem(withTitle:"Abrir ROM ou ZIP…",action:#selector(openGame),keyEquivalent:"o").target=self
        NSApp.mainMenu = menu
        window = NSWindow(contentRect: NSRect(x:0,y:0,width:1120,height:710),
                          styleMask:[.titled,.resizable,.closable,.miniaturizable], backing:.buffered, defer:false)
        window.title = "Oliver Arcade"
        window.contentMinSize = NSSize(width:760,height:480)
        window.center()
        let config = WKWebViewConfiguration()
        config.userContentController.addScriptMessageHandler(Library(),contentWorld:.page,name:"library")
        config.mediaTypesRequiringUserActionForPlayback = []
        web = WKWebView(frame: window.contentView!.bounds, configuration:config)
        web.uiDelegate = self
        web.navigationDelegate = self
        window.contentView = web
        let url = Bundle.main.url(forResource:"index",withExtension:"html")!
        web.loadFileURL(url, allowingReadAccessTo:url)
        window.makeKeyAndOrderFront(nil)
        NSApp.activate(ignoringOtherApps:true)
    }
    @objc func openGame() {
        web.evaluateJavaScript("if(running)toggle()")
        let panel=NSOpenPanel()
        panel.beginSheetModal(for:window) { result in
            guard result == .OK, let url = panel.url else {return}
            do {
                let size=try url.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
                if size > 72*1024*1024 {throw CocoaError(.fileReadTooLarge)}
                let data=try Data(contentsOf:url)
                self.web.callAsyncJavaScript("return importBytes(binaryBytes(atob(content)))",
                    arguments:["content":data.base64EncodedString()], in:nil, in:.page) { result in
                    if case let .failure(err) = result { NSAlert(error:err).runModal() }
                }
            } catch {NSAlert(error:error).runModal()}
        }
    }
    func webView(_ webView:WKWebView, runOpenPanelWith parameters:WKOpenPanelParameters,
                 initiatedByFrame frame:WKFrameInfo, completionHandler:@escaping ([URL]?) -> Void) {
        let panel=NSOpenPanel()
        panel.beginSheetModal(for:window){ response in completionHandler(response == .OK ? panel.urls : nil) }
    }
    func webView(_ webView:WKWebView, runJavaScriptAlertPanelWithMessage message:String,
                 initiatedByFrame frame:WKFrameInfo, completionHandler:@escaping () -> Void){
        let alert=NSAlert()
        alert.messageText=message
        alert.beginSheetModal(for:window){ _ in completionHandler() }
    }
    func applicationShouldTerminateAfterLastWindowClosed(_ sender:NSApplication)->Bool { true }
}
let app=NSApplication.shared
let delegate=Oliver()
app.setActivationPolicy(.regular)
app.delegate=delegate
app.run()
