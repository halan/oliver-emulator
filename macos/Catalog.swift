import AppKit
import WebKit

// The remote browser has no script handlers and never shares the player's storage.
@MainActor
final class Catalog: NSObject, WKNavigationDelegate, WKDownloadDelegate, NSWindowDelegate {
    static let home=URL(string:"https://www.emurom.net/us/")!
    static let limit=72*1024*1024
    static let formats=Set(["zip","nes","sfc","smc","gb","gbc","gba","n64","v64","z64"])
    let window=NSWindow(contentRect:NSRect(x:0,y:0,width:1080,height:740),
                        styleMask:[.titled,.resizable,.closable,.miniaturizable],backing:.buffered,defer:false)
    let browser:WKWebView
    let player:WKWebView
    private let status=NSTextField(labelWithString:"Selecione um jogo no site e use o link de download do arquivo.")
    private let cancel=NSButton(title:"Cancelar",target:nil,action:nil)
    private let open=NSButton(title:"Jogar",target:nil,action:nil)
    private let reveal=NSButton(title:"Ver no Finder",target:nil,action:nil)
    private var active:WKDownload?
    private var observation:NSKeyValueObservation?
    private var temp:URL?
    private var filename=""
    private var saved:URL?
    private var checking=false
    #if CATALOG_TEST
    var testResult:((URL?)->Void)?
    #endif

    init(player:WKWebView){
        self.player=player
        let config=WKWebViewConfiguration()
        config.websiteDataStore = .nonPersistent()
        config.preferences.javaScriptCanOpenWindowsAutomatically=false
        browser=WKWebView(frame:.zero,configuration:config)
        super.init()
        window.title="Oliver Arcade · Emurom"
        window.isReleasedWhenClosed=false
        window.minSize=NSSize(width:740,height:480)
        window.delegate=self
        window.center()
        browser.navigationDelegate=self
        browser.allowsBackForwardNavigationGestures=true
        let toolbar=NSStackView(views:[
            NSButton(title:"‹ Voltar",target:self,action:#selector(back)),
            NSButton(title:"Início",target:self,action:#selector(homePage)),
            NSButton(title:"Recarregar",target:self,action:#selector(reload)),
            status,cancel,reveal,open])
        toolbar.spacing=10
        status.lineBreakMode = .byTruncatingMiddle
        status.setContentCompressionResistancePriority(.defaultLow,for:.horizontal)
        status.setContentHuggingPriority(.defaultLow,for:.horizontal)
        for button in [cancel,reveal,open]{button.target=self;button.isHidden=true}
        cancel.action = #selector(stop)
        reveal.action = #selector(showSaved)
        open.action = #selector(play)
        let root=window.contentView!
        for view in [toolbar,browser] as [NSView]{view.translatesAutoresizingMaskIntoConstraints=false;root.addSubview(view)}
        NSLayoutConstraint.activate([
            toolbar.topAnchor.constraint(equalTo:root.topAnchor,constant:12),
            toolbar.leadingAnchor.constraint(equalTo:root.leadingAnchor,constant:12),
            toolbar.trailingAnchor.constraint(equalTo:root.trailingAnchor,constant:-12),
            browser.topAnchor.constraint(equalTo:toolbar.bottomAnchor,constant:12),
            browser.bottomAnchor.constraint(equalTo:root.bottomAnchor),
            browser.leadingAnchor.constraint(equalTo:root.leadingAnchor),
            browser.trailingAnchor.constraint(equalTo:root.trailingAnchor)])
    }
    static func allowed(_ url:URL?) -> Bool {
        guard let url,let host=url.host?.lowercased(),url.user==nil,url.password==nil else{return false}
        #if CATALOG_TEST
        if host=="127.0.0.1" && url.scheme=="http" {return true}
        #endif
        return url.scheme=="https" && (url.port==nil || url.port==443) &&
            (host=="emurom.net" || host.hasSuffix(".emurom.net"))
    }
    func show(){
        player.evaluateJavaScript("if(running)toggle()")
        window.makeKeyAndOrderFront(nil)
        if browser.url==nil{homePage()}
    }
    @objc private func homePage(){browser.load(URLRequest(url:Self.home))}
    @objc private func back(){browser.goBack()}
    @objc private func reload(){browser.reload()}
    @objc private func showSaved(){if let saved{NSWorkspace.shared.activateFileViewerSelecting([saved])}}
    @objc private func play(){
        guard let saved else{return}
        do{
            let data=try Data(contentsOf:saved)
            guard data.count<=Self.limit else{throw CocoaError(.fileReadTooLarge)}
            player.window?.makeKeyAndOrderFront(nil)
            player.callAsyncJavaScript("if(running)toggle();return importBytes(binaryBytes(atob(content)))",
                arguments:["content":data.base64EncodedString()],in:nil,in:.page){[weak self] result in
                if case .failure(let e)=result{self?.status.stringValue=e.localizedDescription}
            }
        }catch{status.stringValue=error.localizedDescription}
    }
    func webView(_ webView:WKWebView,decidePolicyFor action:WKNavigationAction,
                 decisionHandler:@escaping(WKNavigationActionPolicy)->Void){
        guard Self.allowed(action.request.url) else{decisionHandler(.cancel);return}
        if action.shouldPerformDownload {decisionHandler(.download);return}
        if action.targetFrame==nil {
            decisionHandler(.cancel)
            if action.navigationType == .linkActivated {browser.load(action.request)}
            return
        }
        decisionHandler(.allow)
    }
    func webView(_ webView:WKWebView,decidePolicyFor response:WKNavigationResponse,
                 decisionHandler:@escaping(WKNavigationResponsePolicy)->Void){
        let r=response.response
        guard Self.allowed(r.url) else{decisionHandler(.cancel);return}
        let ext=((r.suggestedFilename ?? "") as NSString).pathExtension.lowercased()
        if !response.canShowMIMEType || Self.formats.contains(ext) {
            decisionHandler(Self.formats.contains(ext) ? .download : .cancel)
        }else{decisionHandler(.allow)}
    }
    func webView(_ webView:WKWebView,navigationAction:WKNavigationAction,didBecome download:WKDownload){download.delegate=self}
    func webView(_ webView:WKWebView,navigationResponse:WKNavigationResponse,didBecome download:WKDownload){download.delegate=self}
    func webView(_ webView:WKWebView,didFailProvisionalNavigation navigation:WKNavigation!,withError error:Error){
        if (error as NSError).code != NSURLErrorCancelled && active==nil {status.stringValue=error.localizedDescription}
    }
    func download(_ download:WKDownload,willPerformHTTPRedirection response:HTTPURLResponse,
                  newRequest request:URLRequest,decisionHandler:@escaping(WKDownload.RedirectPolicy)->Void){
        decisionHandler(Self.allowed(request.url) ? .allow : .cancel)
    }
    func download(_ download:WKDownload,decideDestinationUsing response:URLResponse,suggestedFilename name:String,
                  completionHandler:@escaping(URL?)->Void){
        guard active==nil,!checking,window.attachedSheet==nil else{completionHandler(nil);return}
        let ext=(name as NSString).pathExtension.lowercased()
        guard Self.allowed(response.url),Self.formats.contains(ext),
              response.expectedContentLength<=Self.limit, response.mimeType != "text/html",
              let http=response as? HTTPURLResponse,(200...299).contains(http.statusCode) else{
            status.stringValue="Arquivo incompatível, externo ou maior que 72 MB."
            completionHandler(nil)
            return
        }
        let base=((name as NSString).lastPathComponent as NSString).deletingPathExtension
        let safe=base.unicodeScalars.map{ CharacterSet.alphanumerics.contains($0) || " ()-_".unicodeScalars.contains($0) ? String($0) : "_" }.joined()
        filename=String(safe.prefix(52))+"."+ext
        let start={
            self.active=download
            self.cancel.isHidden=false
            self.open.isHidden=true
            self.reveal.isHidden=true
            let dest=FileManager.default.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            self.temp=dest
            self.status.stringValue="Baixando "+self.filename
            self.observation=download.progress.observe(\.completedUnitCount,options:[.new]){[weak self] progress,_ in
                let count=progress.completedUnitCount
                DispatchQueue.main.async{
                    guard let self,self.temp==dest else{return}
                    if count>Self.limit {self.stop();return}
                    self.status.stringValue=self.filename+" · "+ByteCountFormatter.string(fromByteCount:count,countStyle:.file)
                }
            }
            completionHandler(dest)
        }
        #if CATALOG_TEST
        if response.url?.host=="127.0.0.1" {start();return}
        #endif
        let alert=NSAlert()
        alert.messageText="Baixar "+filename+"?"
        alert.informativeText="Origem: "+(response.url?.host ?? "")+"\nDestino: Downloads/Oliver Arcade\nBaixe apenas arquivos que você tem autorização para usar."
        alert.addButton(withTitle:"Baixar")
        alert.addButton(withTitle:"Cancelar")
        alert.beginSheetModal(for:window){answer in
            if answer == .alertFirstButtonReturn {start()}else{completionHandler(nil)}
        }
    }
    @objc private func stop(){
        let pending=active
        finish("Download cancelado.")
        pending?.cancel(nil)
    }
    func windowWillClose(_ notification:Notification){
        browser.stopLoading()
        if active != nil {stop()}
        browser.loadHTMLString("",baseURL:nil)
    }
    private func finish(_ message:String){
        observation=nil
        active=nil
        checking=false
        cancel.isHidden=true
        status.stringValue=message
        if let temp {try? FileManager.default.removeItem(at:temp)}
        temp=nil
    }
    func download(_ download:WKDownload,didFailWithError error:Error,resumeData:Data?){
        if download===active {finish(error.localizedDescription)}
    }
    func downloadDidFinish(_ download:WKDownload){
        guard download===active,let temp else{return}
        checking=true
        observation=nil
        status.stringValue="Verificando "+filename
        do{
            let size=try temp.resourceValues(forKeys:[.fileSizeKey]).fileSize ?? 0
            guard size>0,size<=Self.limit else{throw CocoaError(.fileReadTooLarge)}
            let bytes=try Data(contentsOf:temp)
            player.callAsyncJavaScript("""
                const bytes=binaryBytes(atob(content))
                if(zip !== (bytes[0]===80 && bytes[1]===75))return false
                const archive=openArchive(bytes,fflate.unzipSync)
                const first=archive.read(0)
                return systemFor(first)!=='nes' || first.length>=16+first[4]*16384+first[5]*8192
                """,arguments:["content":bytes.base64EncodedString(),"zip":filename.hasSuffix(".zip")],in:nil,in:.page){
                [weak self] result in
                guard let self,self.temp==temp else{return}
                guard case .success(let ok)=result,ok as? Bool==true else{
                    self.finish("Arquivo inválido ou sem ROM compatível.")
                    #if CATALOG_TEST
                    self.testResult?(nil)
                    #endif
                    return
                }
                self.store(temp)
            }
        }catch{finish(error.localizedDescription)}
    }
    private func store(_ source:URL){
        do{
            let fm=FileManager.default
            #if CATALOG_TEST
            let folder=fm.temporaryDirectory.appendingPathComponent(UUID().uuidString)
            #else
            let folder=try fm.url(for:.downloadsDirectory,in:.userDomainMask,appropriateFor:nil,create:true).appendingPathComponent("Oliver Arcade")
            #endif
            try fm.createDirectory(at:folder,withIntermediateDirectories:true)
            var dest=folder.appendingPathComponent(filename)
            var n=1
            while fm.fileExists(atPath:dest.path){
                n+=1
                dest=folder.appendingPathComponent((filename as NSString).deletingPathExtension+" (\(n))."+(filename as NSString).pathExtension)
            }
            try fm.moveItem(at:source,to:dest)
            saved=dest
            finish("Salvo · "+dest.lastPathComponent)
            reveal.isHidden=false
            open.isHidden=false
            #if CATALOG_TEST
            testResult?(dest)
            #endif
        }catch{finish(error.localizedDescription)}
    }
}
