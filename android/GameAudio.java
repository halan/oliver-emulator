package br.com.halan.oliveremu;

import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.media.AudioManager;
import android.media.AudioDeviceInfo;
import android.media.AudioFocusRequest;
import android.util.Base64;
import android.webkit.JavascriptInterface;

// Called from WebView's bridge thread and the activity lifecycle.
public final class GameAudio {
    private final AudioManager manager;
    private final AudioAttributes attributes = new AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_MEDIA)
        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build();
    private final AudioFocusRequest focus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN)
        .setAudioAttributes(attributes).build();
    private boolean focused;
    private int stalled;
    private int position;
    private AudioTrack track;

    GameAudio(AudioManager manager) { this.manager = manager; }

    @JavascriptInterface public synchronized String status() {
        int stream = AudioManager.STREAM_MUSIC;
        String volume = manager.isStreamMute(stream) ? "Mídia silenciada" :
            "Mídia " + manager.getStreamVolume(stream) + "/" + manager.getStreamMaxVolume(stream);
        AudioDeviceInfo device = track == null ? null : track.getRoutedDevice();
        if (device == null) return volume;
        switch (device.getType()) {
            case AudioDeviceInfo.TYPE_BUILTIN_SPEAKER: return volume + " · Alto-falante";
            case AudioDeviceInfo.TYPE_BLUETOOTH_A2DP:
            case AudioDeviceInfo.TYPE_BLUETOOTH_SCO: return volume + " · Bluetooth";
            default: return volume + " · Saída externa";
        }
    }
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
                focused = manager.requestAudioFocus(focus) == AudioManager.AUDIOFOCUS_REQUEST_GRANTED;
                if (!focused) return false;
                position = stalled = 0;
                track = new AudioTrack.Builder()
                    .setAudioAttributes(attributes)
                    .setAudioFormat(new AudioFormat.Builder()
                        .setSampleRate(48000).setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT).build())
                    .setBufferSizeInBytes(Math.max(minimum, 8192))
                    .setTransferMode(AudioTrack.MODE_STREAM).build();
            }
            track.play();
            if (track.getPlayState() == AudioTrack.PLAYSTATE_PLAYING) return true;
            stop();
            return false;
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
            if (data.length != 2048) return false;
            int written = track.write(data, 0, data.length, AudioTrack.WRITE_NON_BLOCKING);
            if (written < 0) return false;
            int head = track.getPlaybackHeadPosition();
            // Allow startup and short bursts of backpressure. Switch to Web Audio
            // if playback stops advancing for about half a second.
            stalled = written == 0 || head == position ? stalled + 1 : 0;
            position = head;
            return stalled < 24;
        } catch (RuntimeException ex) {
            return false;
        }
    }

    @JavascriptInterface public synchronized void stop() {
        if (focused) {
            manager.abandonAudioFocusRequest(focus);
            focused = false;
        }
        if (track != null) {
            track.release();
            track = null;
        }
    }
}
