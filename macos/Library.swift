import AppKit
import WebKit

@MainActor
final class Library:NSObject,WKScriptMessageHandlerWithReply {
    private var files=[String:URL]()
    private var root:URL?
    private let key="OliverLibraryBookmark"
    private let allowed=Set(["nes","sfc","smc","gb","gbc","gba","n64","v64","z64","zip","png","jpg","jpeg","webp"])

    nonisolated static func collect(_ folder:URL,_ types:Set<String>) throws -> [URL] {
            let keys:Set<URLResourceKey>=[.isRegularFileKey,.isSymbolicLinkKey,.fileSizeKey]
            guard let iterator=FileManager.default.enumerator(at:folder,includingPropertiesForKeys:Array(keys),
                options:[.skipsHiddenFiles,.skipsPackageDescendants]) else {throw CocoaError(.fileReadNoPermission)}
            var items=[URL]()
            for case let file as URL in iterator {
                guard types.contains(file.pathExtension.lowercased()),
                      let info=try? file.resourceValues(forKeys:keys),
                      info.isSymbolicLink != true,info.isRegularFile==true,
                      (info.fileSize ?? Int.max)<=72*1024*1024 else{continue}
                items.append(file)
            }
            return items
    }
    private func scan(_ url:URL,remember:Bool) async throws -> [String:Any] {
        let folder=url.resolvingSymlinksInPath()
        let types=allowed
        let result=try await Task.detached(priority:.userInitiated){try Self.collect(folder,types)}.value
        if remember {
            let bookmark=try folder.bookmarkData(options:.minimalBookmark,includingResourceValuesForKeys:nil,relativeTo:nil)
            UserDefaults.standard.set(bookmark,forKey:key)
        }
        root=folder
        files.removeAll()
        var list=[[String:Any]]()
        for file in result {
            let id=UUID().uuidString
            files[id]=file
            list.append(["id":id,"path":String(file.path.dropFirst(folder.path.count+1))])
        }
        return ["folder":folder.lastPathComponent,"files":list]
    }

    func userContentController(_ controller:WKUserContentController,didReceive message:WKScriptMessage,
        replyHandler:@escaping(Any?,String?)->Void){
        guard message.frameInfo.isMainFrame,message.frameInfo.request.url?.isFileURL==true,
              let body=message.body as? [String:Any],let op=body["op"] as? String else{
            replyHandler(nil,"Pedido inválido.");return
        }
        Task { @MainActor in
            do {
                switch op {
                case "choose":
                    let panel=NSOpenPanel()
                    panel.canChooseFiles=false
                    panel.canChooseDirectories=true
                    panel.prompt="Usar esta pasta"
                    guard let window=message.webView?.window,await panel.beginSheetModal(for:window) == .OK,let url=panel.url else{
                        replyHandler(nil,nil);return
                    }
                    replyHandler(try await scan(url,remember:true),nil)
                case "refresh":
                    guard let bookmark=UserDefaults.standard.data(forKey:key) else{replyHandler(nil,nil);return}
                    var stale=false
                    let url=try URL(resolvingBookmarkData:bookmark,options:[.withoutUI],relativeTo:nil,bookmarkDataIsStale:&stale)
                    replyHandler(try await scan(url,remember:stale),nil)
                case "read":
                    guard let root,let id=body["id"] as? String,let file=files[id],
                          file.resolvingSymlinksInPath().path.hasPrefix(root.path+"/") else{throw CocoaError(.fileReadNoPermission)}
                    let size=min(72*1024*1024, max(1,body["limit"] as? Int ?? 0))
                    let base64=try await Task.detached(priority:.userInitiated){
                        let stream=try FileHandle(forReadingFrom:file)
                        defer {try? stream.close()}
                        return try stream.read(upToCount:size)?.base64EncodedString() ?? ""
                    }.value
                    replyHandler(base64,nil)
                default:replyHandler(nil,"Comando desconhecido.")
                }
            }catch{replyHandler(nil,error.localizedDescription)}
        }
    }
}
