import AppKit
import WebKit

final class Check: NSObject, WKNavigationDelegate {
    let web:WKWebView
    let window:NSWindow
    var cases=["gbc","gba","z64"]
    init(url:URL){
        window=NSWindow(contentRect:NSRect(x:0,y:0,width:1000,height:640),styleMask:[.titled],backing:.buffered,defer:false)
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        web=WKWebView(frame:window.contentView!.bounds,configuration:config)
        super.init()
        web.navigationDelegate=self
        window.contentView=web
        window.title="Oliver Arcade QA"
        window.orderFrontRegardless()
        web.loadFileURL(url,allowingReadAccessTo:url)
    }
    func webView(_ view:WKWebView,didFinish navigation:WKNavigation!){next()}
    func next(){
        if cases.isEmpty{exit(0)}
        let ext=cases.removeFirst()
        let data=try! Data(contentsOf:URL(fileURLWithPath:"dist/test-"+ext+".zip"))
        web.callAsyncJavaScript("""
        await importBytes(binaryBytes(atob(content)))
        if(loading || !snes) throw Error("No core")
        for(let i=0;i<4;i++)snes.frame()
        document.querySelector("aside").hidden=true;return system
        """,arguments:["content":data.base64EncodedString()],in:nil,in:.page){ result in
            print(ext,result)
            guard case .success(let value)=result,value as? String == (ext=="z64" ? "n64" : ext) else {exit(1)}
            DispatchQueue.main.asyncAfter(deadline:.now()+0.4){
                self.web.takeSnapshot(with:nil){ image,error in
                    guard let tiff=image?.tiffRepresentation,let bmp=NSBitmapImageRep(data:tiff) else {exit(2)}
                    try! bmp.representation(using:.png,properties:[:])!.write(to:URL(fileURLWithPath:"dist/mac-"+ext+".png"))
                    self.next()
                }
            }
        }
    }
}
let app=NSApplication.shared
app.setActivationPolicy(.accessory)
let test=Check(url:URL(fileURLWithPath:FileManager.default.currentDirectoryPath+"/dist/Oliver Arcade.app/Contents/Resources/index.html"))
DispatchQueue.main.asyncAfter(deadline:.now()+90){exit(3)}
app.run()
