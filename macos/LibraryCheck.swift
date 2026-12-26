import AppKit
import WebKit

@main @MainActor
struct LibraryCheck {
    static func main(){
        let app=NSApplication.shared
        app.setActivationPolicy(.accessory)
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        let dir=URL(fileURLWithPath:FileManager.default.currentDirectoryPath)
        let folder=dir.appendingPathComponent("dist/shelf-test")
        let bookmark=try! folder.bookmarkData(options:.minimalBookmark,includingResourceValuesForKeys:nil,relativeTo:nil)
        UserDefaults.standard.register(defaults:["OliverLibraryBookmark":bookmark])
        config.userContentController.addScriptMessageHandler(Library(),contentWorld:.page,name:"library")
        let window=NSWindow(contentRect:NSRect(x:0,y:0,width:1080,height:680),styleMask:[.titled],backing:.buffered,defer:false)
        let web=WKWebView(frame:window.contentView!.bounds,configuration:config)
        window.contentView=web
        window.title="Biblioteca · QA"
        window.orderFrontRegardless()
        let html=dir.appendingPathComponent("dist/Oliver Arcade.app/Contents/Resources/index.html")
        web.loadFileURL(html,allowingReadAccessTo:html)
        DispatchQueue.main.asyncAfter(deadline:.now()+6){
            web.takeSnapshot(with:nil){image,_ in
                if let tiff=image?.tiffRepresentation,let bmp=NSBitmapImageRep(data:tiff){
                    try? bmp.representation(using:.png,properties:[:])?.write(to:dir.appendingPathComponent("dist/library-mac.png"))
                }
                web.evaluateJavaScript("[games.length,info.textContent,grid.querySelectorAll('img').length,grid.innerText]"){value,e in
                    print(value as Any,e as Any)
                    guard let arr=value as? [Any],arr[0] as? Int==3 else{exit(1)}
                    exit(0)
                }
            }
        }
        DispatchQueue.main.asyncAfter(deadline:.now()+25){exit(2)}
        app.run()
    }
}
