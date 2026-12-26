import AppKit
import WebKit

@main @MainActor
struct CatalogCheck {
    static func main(){
        let app=NSApplication.shared
        app.setActivationPolicy(.accessory)
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        let player=WKWebView(frame:NSRect(x:0,y:0,width:800,height:600),configuration:config)
        let catalog=Catalog(player:player)
        let dir=URL(fileURLWithPath:FileManager.default.currentDirectoryPath)
        let html=dir.appendingPathComponent("dist/Oliver Arcade.app/Contents/Resources/index.html")
        let fixture=try! Data(contentsOf:dir.appendingPathComponent("dist/catalog-test.zip"))
        let base=URL(string:CommandLine.arguments[1])!
        precondition(Catalog.allowed(URL(string:"https://www.emurom.net/us/")))
        for url in ["http://emurom.net/","https://emurom.net.example.org","https://fakeemurom.net/","file:///tmp/game.zip","https://user@emurom.net/"] {
            precondition(!Catalog.allowed(URL(string:url)))
        }
        player.loadFileURL(html,allowingReadAccessTo:html)
        catalog.window.orderFrontRegardless()
        var stage=0
        catalog.testResult={ dest in
            if stage==0{
                guard let dest,let bytes=try? Data(contentsOf:dest),bytes==fixture else{exit(2)}
                print("Valid archive saved",bytes.count)
                try? FileManager.default.removeItem(at:dest)
                stage=1
                catalog.browser.load(URLRequest(url:base.appendingPathComponent("invalid")))
            }else{
                guard dest==nil else{exit(3)}
                print("Invalid archive rejected")
                exit(0)
            }
        }
        DispatchQueue.main.asyncAfter(deadline:.now()+2){
            catalog.browser.load(URLRequest(url:base.appendingPathComponent("valid")))
        }
        DispatchQueue.main.asyncAfter(deadline:.now()+28){
            print("Download test timeout",stage,catalog.window.contentView!.subviews.compactMap{($0 as? NSStackView)?.arrangedSubviews.compactMap{($0 as? NSTextField)?.stringValue}})
            exit(4)
        }
        app.run()
    }
}
