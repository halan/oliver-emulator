package br.com.halan.oliveremu;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.view.View;
import android.webkit.*;

public final class MainActivity extends Activity {
    private WebView game;
    private GameAudio audio;
    private Library library;
    private ValueCallback<Uri[]> pending;

    @Override public void onCreate(Bundle state) {
        super.onCreate(state);
        setVolumeControlStream(android.media.AudioManager.STREAM_MUSIC);
        audio = new GameAudio(getSystemService(android.media.AudioManager.class));
        game = new WebView(this);
        library = new Library(this,game);
        game.addJavascriptInterface(library,"OliverLibrary");
        game.addJavascriptInterface(audio, "OliverAudio");
        WebSettings settings = game.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setMediaPlaybackRequiresUserGesture(false);
        settings.setDomStorageEnabled(true);
        settings.setAllowFileAccess(false);
        settings.setAllowContentAccess(false);
        settings.setBlockNetworkLoads(true);
        game.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
                return true;
            }
        });
        game.setWebChromeClient(new WebChromeClient() {
            @Override public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> result,
                                                       FileChooserParams params) {
                if (pending != null) pending.onReceiveValue(null);
                pending = result;
                Intent pick = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                    .addCategory(Intent.CATEGORY_OPENABLE).setType("*/*");
                startActivityForResult(pick, 1);
                return true;
            }
        });
        setContentView(game);
        game.setKeepScreenOn(true);
        game.loadUrl("file:///android_asset/index.html");
    }

    @Override protected void onActivityResult(int code, int status, Intent data) {
        super.onActivityResult(code, status, data);
        if (code == 2) library.picked(status == RESULT_OK ? data : null);
        if (code == 1 && pending != null) {
            Uri uri = status == RESULT_OK && data != null ? data.getData() : null;
            pending.onReceiveValue(uri != null && "content".equals(uri.getScheme()) ? new Uri[]{uri} : null);
            pending = null;
        }
    }

    @Override public void onWindowFocusChanged(boolean focus) {
        super.onWindowFocusChanged(focus);
        if (focus) getWindow().getDecorView().setSystemUiVisibility(
            View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION |
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }

    @Override protected void onPause() {
        game.evaluateJavascript("window.dispatchEvent(new Event('blur'))", null);
        audio.setForeground(false);
        game.onPause();
        super.onPause();
    }
    @Override protected void onResume() {
        super.onResume();
        audio.setForeground(true);
        game.onResume();
    }
    @Override protected void onDestroy() {
        library.close();
        game.destroy();
        super.onDestroy();
    }
}
