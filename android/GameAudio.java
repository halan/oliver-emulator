package br.com.halan.oliveremu;

import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.util.Base64;
import android.webkit.JavascriptInterface;

// Called from WebView's bridge thread and the activity lifecycle.
public final class GameAudio {
    private AudioTrack track;
    private boolean foreground;

    synchronized void setForeground(boolean active) {
        foreground = active;
        if (!active) stop();
    }

    @JavascriptInterface public synchronized boolean start() {
        if (!foreground) return false;
        try {
            if (track == null) {
                int minimum = AudioTrack.getMinBufferSize(48000, AudioFormat.CHANNEL_OUT_MONO,
                        AudioFormat.ENCODING_PCM_16BIT);
                if (minimum <= 0) return false;
                track = new AudioTrack.Builder()
                    .setAudioAttributes(new AudioAttributes.Builder()
                        .setUsage(AudioAttributes.USAGE_GAME)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                    .setAudioFormat(new AudioFormat.Builder()
                        .setSampleRate(48000).setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT).build())
                    .setBufferSizeInBytes(Math.max(minimum, 8192))
                    .setTransferMode(AudioTrack.MODE_STREAM).build();
            }
            track.play();
            return track.getPlayState() == AudioTrack.PLAYSTATE_PLAYING;
        } catch (RuntimeException ex) {
            stop();
            return false;
        }
    }

    @JavascriptInterface public synchronized boolean write(String encoded) {
        if (!foreground || track == null || encoded == null || encoded.length() != 2732) return false;
        try {
            byte[] data = Base64.decode(encoded, Base64.NO_WRAP);
            // Do not block the render loop when Android's mixer is full.
            return data.length == 2048 &&
                track.write(data, 0, data.length, AudioTrack.WRITE_NON_BLOCKING) >= 0;
        } catch (RuntimeException ex) {
            return false;
        }
    }

    @JavascriptInterface public synchronized void stop() {
        if (track != null) {
            track.release();
            track = null;
        }
    }
}
