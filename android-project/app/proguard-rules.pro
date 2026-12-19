# Keep Media3 AudioProcessor and Shizuku binder reflection entries intact
-keep class com.splitstream.audio.audio.ChannelSplitAudioProcessor { *; }
-keep class rikka.shizuku.** { *; }
-dontwarn rikka.shizuku.**
