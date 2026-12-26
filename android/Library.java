package br.com.halan.oliveremu;

import android.app.Activity;
import android.content.Intent;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;
import android.provider.DocumentsContract.Document;
import android.util.Base64;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;
import java.io.*;
import java.net.URL;
import java.util.*;
import java.util.concurrent.*;
import javax.net.ssl.HttpsURLConnection;
import org.json.*;

public final class Library {
    private static final int MAX = 72*1024*1024;
    private final Activity activity;
    private final WebView view;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final ExecutorService covers = Executors.newFixedThreadPool(3);
    private final Map<String,Uri> files = new HashMap<>();
    private int pending;
    Library(Activity activity, WebView view) {this.activity=activity;this.view=view;}
    void close(){worker.shutdownNow();covers.shutdownNow();}
    private void reply(int token,Object data,boolean error){
        String js="window.libraryResult("+token+","+JSONObject.quote(String.valueOf(data))+","+error+")";
        activity.runOnUiThread(()->{if(!activity.isDestroyed())view.evaluateJavascript(js,null);});
    }
    @JavascriptInterface public void request(int token,String op,String arg,int limit){
        if ("choose".equals(op)){
            activity.runOnUiThread(()->{
                pending=token;
                try{
                    activity.startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT_TREE)
                        .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION|Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION),2);
                }catch(Exception ex){reply(token,"Seletor de pasta indisponível.",true);}
            });
            return;
        }
        if ("cover".equals(op)){
            covers.execute(()->{
                try{
                    URL url=new URL(arg);
                    if(!"https".equals(url.getProtocol()) || !"raw.githubusercontent.com".equals(url.getHost())
                       || url.getUserInfo()!=null || url.getPort()!=-1 || !url.getPath().matches("/libretro-thumbnails/Nintendo_[A-Za-z_0-9-]+/master/Named_Boxarts/[^/]+\\.png"))throw new IOException();
                    HttpsURLConnection conn=(HttpsURLConnection)url.openConnection();
                    conn.setInstanceFollowRedirects(false);
                    conn.setConnectTimeout(4500);conn.setReadTimeout(5500);
                    try{
                        if(conn.getResponseCode()!=200)throw new IOException();
                        reply(token,read(conn.getInputStream(),4*1024*1024),false);
                    }finally{conn.disconnect();}
                }catch(Exception ex){reply(token,"Capa indisponível",true);}
            });
            return;
        }
        worker.execute(()->{
            try{
                if("refresh".equals(op)){
                    String saved=activity.getPreferences(0).getString("tree",null);
                    reply(token,saved==null?"":scan(Uri.parse(saved)),false);
                }else if("read".equals(op) && files.containsKey(arg)){
                    streamFile(token,files.get(arg),Math.min(limit,MAX));
                }else throw new IOException();
            }catch(Exception ex){reply(token,"Não foi possível ler. Escolha a pasta novamente.",true);}
        });
    }
    void picked(Intent result){
        final int token=pending;
        if(result==null || result.getData()==null){reply(token,"",false);return;}
        Uri tree=result.getData();
        worker.execute(()->{
            try{
                activity.getContentResolver().takePersistableUriPermission(tree,Intent.FLAG_GRANT_READ_URI_PERMISSION);
                JSONObject data=scan(tree);
                String old=activity.getPreferences(0).getString("tree",null);
                activity.getPreferences(0).edit().putString("tree",tree.toString()).apply();
                if(old!=null && !old.equals(tree.toString())){
                    try{activity.getContentResolver().releasePersistableUriPermission(Uri.parse(old),Intent.FLAG_GRANT_READ_URI_PERMISSION);}
                    catch(SecurityException ignored){}
                }
                reply(token,data,false);
            }catch(Exception ex){reply(token,"Não foi possível abrir a pasta.",true);}
        });
    }
    // Wait for each block so a large ROM cannot fill the WebView message queue.
    private void streamFile(int token,Uri uri,int limit)throws Exception{
        try(InputStream stream=activity.getContentResolver().openInputStream(uri)){
            byte[] block=new byte[384*1024];
            while(limit>0){
                int count=stream.read(block,0,Math.min(block.length,limit));
                if(count<=0)break;
                limit-=count;
                String js="window.libraryChunk("+token+",'"+Base64.encodeToString(block,0,count,Base64.NO_WRAP)+"')";
                CountDownLatch received=new CountDownLatch(1);
                activity.runOnUiThread(()->{
                    if(!activity.isDestroyed())view.evaluateJavascript(js,value->received.countDown());
                });
                if(!received.await(20,TimeUnit.SECONDS))throw new IOException();
            }
            if(stream.read()!=-1)throw new IOException();
            reply(token,"",false);
        }
    }
    private String read(InputStream input,int limit)throws IOException{
        try(InputStream stream=input; ByteArrayOutputStream out=new ByteArrayOutputStream()){
            byte[] block=new byte[32768];
            int n;
            while(out.size()<limit && (n=stream.read(block,0,Math.min(block.length,limit-out.size())))>0)
                out.write(block,0,n);
            return Base64.encodeToString(out.toByteArray(),Base64.NO_WRAP);
        }
    }
    private JSONObject scan(Uri tree)throws Exception{
        String root=DocumentsContract.getTreeDocumentId(tree);
        Map<String,Uri> found=new HashMap<>();
        JSONArray list=new JSONArray();
        ArrayDeque<String[]> queue=new ArrayDeque<>();
        Set<String> seen=new HashSet<>();
        queue.add(new String[]{root,""});
        while(!queue.isEmpty()){
            String[] dir=queue.remove();
            if(!seen.add(dir[0]))continue;
            Uri children=DocumentsContract.buildChildDocumentsUriUsingTree(tree,dir[0]);
            try(Cursor c=activity.getContentResolver().query(children,new String[]{
                Document.COLUMN_DOCUMENT_ID,Document.COLUMN_DISPLAY_NAME,Document.COLUMN_MIME_TYPE,Document.COLUMN_SIZE},null,null,null)){
                if(c==null)throw new IOException();
                while(c.moveToNext()){
                    String id=c.getString(0),name=c.getString(1);
                    if(name==null || name.startsWith("."))continue;
                    if(Document.MIME_TYPE_DIR.equals(c.getString(2))){
                        queue.add(new String[]{id,dir[1]+name+"/"});
                    }else if(name.matches("(?i).+\\.(nes|gbc?|gba|sfc|smc|z64|n64|v64|zip|png|jpe?g|webp)") && c.getLong(3)<=MAX){
                        String key=UUID.randomUUID().toString();
                        found.put(key,DocumentsContract.buildDocumentUriUsingTree(tree,id));
                        list.put(new JSONObject().put("id",key).put("path",dir[1]+name));
                    }
                }
            }
        }
        files.clear();files.putAll(found);
        return new JSONObject().put("folder",root.substring(Math.max(root.lastIndexOf('/'),root.lastIndexOf(':'))+1)).put("files",list);
    }
}
