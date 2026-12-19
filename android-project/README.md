# SplitStream Audio — Native Android (Kotlin + Jetpack Compose)

Advanced multi-output audio router and dual-stream player inspired by Samsung One UI's Media Output panel.

## Two-Tier Architecture

### Tier 1 — Zero Root (Works Everywhere)
- **DualPlayerManager**: Runs two independent Media3 `ExoPlayer` instances (`Stream A` and `Stream B`) with `setAudioAttributes(attrs, handleAudioFocus = false)` so neither player interrupts the other.
- **Native Per-Stream Device Routing**: Calls `player.setPreferredAudioDevice(audioDeviceInfo)` to route Stream A and Stream B to different `AudioManager.GET_DEVICES_OUTPUTS` targets (e.g., Bluetooth Speaker + Phone Speaker, Bluetooth LE Audio + USB-C).
- **Left / Right Pod Split Mode**: Uses `ChannelSplitAudioProcessor` (custom Media3 `BaseAudioProcessor`) to downmix and pan Stream A 100% Left and Stream B 100% Right in real time, with instant Swap L/R.

### Tier 2 — External Apps (Spotify / TikTok) via Shizuku + Samsung Companion
- **ActiveSessionListenerService + AudioDeviceRepository**: Discovers external `MediaSession` apps and inspects `BluetoothAdapter.isLeAudioSupported()` (Android 13+).
- **ShizukuRouterHelper**: Checks Shizuku binder/authorization status, attempts privileged routing policy calls where supported by the OS build, and provides direct shortcuts to Samsung's native *Separate App Sound* and *Media Output* settings.

## Building in Android Studio
1. Open the `android-project` folder in Android Studio Ladybug (2024.2) or newer.
2. Ensure JDK 17 and Android SDK 35 are installed.
3. Sync Gradle and run on an Android 10–15 device (Android 13+ recommended for LE Audio & runtime notification controls).
