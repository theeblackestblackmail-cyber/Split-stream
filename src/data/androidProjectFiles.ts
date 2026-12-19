import settingsGradle from '../../android-project/settings.gradle.kts?raw';
import rootBuildGradle from '../../android-project/build.gradle.kts?raw';
import gradleProps from '../../android-project/gradle.properties?raw';
import appBuildGradle from '../../android-project/app/build.gradle.kts?raw';
import proguardRules from '../../android-project/app/proguard-rules.pro?raw';
import manifestXml from '../../android-project/app/src/main/AndroidManifest.xml?raw';
import stringsXml from '../../android-project/app/src/main/res/values/strings.xml?raw';
import themesXml from '../../android-project/app/src/main/res/values/themes.xml?raw';
import channelSplitProcessor from '../../android-project/app/src/main/java/com/splitstream/audio/audio/ChannelSplitAudioProcessor.kt?raw';
import dualPlayerManager from '../../android-project/app/src/main/java/com/splitstream/audio/audio/DualPlayerManager.kt?raw';
import audioDeviceRepo from '../../android-project/app/src/main/java/com/splitstream/audio/data/AudioDeviceRepository.kt?raw';
import shizukuRouterHelper from '../../android-project/app/src/main/java/com/splitstream/audio/data/ShizukuRouterHelper.kt?raw';
import splitStreamService from '../../android-project/app/src/main/java/com/splitstream/audio/service/SplitStreamService.kt?raw';
import splitStreamTileService from '../../android-project/app/src/main/java/com/splitstream/audio/service/SplitStreamTileService.kt?raw';
import activeSessionListener from '../../android-project/app/src/main/java/com/splitstream/audio/service/ActiveSessionListenerService.kt?raw';
import mediaOutputViewModel from '../../android-project/app/src/main/java/com/splitstream/audio/ui/MediaOutputViewModel.kt?raw';
import permissionHandler from '../../android-project/app/src/main/java/com/splitstream/audio/ui/PermissionHandler.kt?raw';
import themeKt from '../../android-project/app/src/main/java/com/splitstream/audio/ui/theme/Theme.kt?raw';
import mediaOutputScreen from '../../android-project/app/src/main/java/com/splitstream/audio/ui/MediaOutputScreen.kt?raw';
import mainActivity from '../../android-project/app/src/main/java/com/splitstream/audio/MainActivity.kt?raw';
import readmeMd from '../../android-project/README.md?raw';

export interface AndroidProjectFile {
  id: string;
  path: string;
  shortName: string;
  group: 'Audio Engine (Tier 1)' | 'Routing & Shizuku (Tier 2)' | 'Services & Tile' | 'Jetpack Compose UI' | 'Gradle & Manifest';
  language: 'kotlin' | 'xml' | 'gradle' | 'markdown';
  summary: string;
  content: string;
}

export const ANDROID_PROJECT_FILES: AndroidProjectFile[] = [
  {
    id: 'dual-player',
    path: 'SplitStreamAudio/app/src/main/java/com/splitstream/audio/audio/DualPlayerManager.kt',
    shortName: 'DualPlayerManager.kt',
    group: 'Audio Engine (Tier 1)',
    language: 'kotlin',
    summary: 'Two independent Media3 ExoPlayer instances with handleAudioFocus=false and native setPreferredAudioDevice().',
    content: dualPlayerManager,
  },
  {
    id: 'channel-split',
    path: 'SplitStreamAudio/app/src/main/java/com/splitstream/audio/audio/ChannelSplitAudioProcessor.kt',
    shortName: 'ChannelSplitAudioProcessor.kt',
    group: 'Audio Engine (Tier 1)',
    language: 'kotlin',
    summary: 'Custom Media3 BaseAudioProcessor panning Stream A 100% Left and Stream B 100% Right in PCM.',
    content: channelSplitProcessor,
  },
  {
    id: 'audio-repo',
    path: 'SplitStreamAudio/app/src/main/java/com/splitstream/audio/data/AudioDeviceRepository.kt',
    shortName: 'AudioDeviceRepository.kt',
    group: 'Routing & Shizuku (Tier 2)',
    language: 'kotlin',
    summary: 'Live AudioDeviceCallback enumeration, Bluetooth LE Audio detection (API 33+), and MediaSessionManager discovery.',
    content: audioDeviceRepo,
  },
  {
    id: 'shizuku-helper',
    path: 'SplitStreamAudio/app/src/main/java/com/splitstream/audio/data/ShizukuRouterHelper.kt',
    shortName: 'ShizukuRouterHelper.kt',
    group: 'Routing & Shizuku (Tier 2)',
    language: 'kotlin',
    summary: 'Shizuku authorization checks, realistic external UID routing diagnostics, and Samsung Separate App Sound shortcuts.',
    content: shizukuRouterHelper,
  },
  {
    id: 'fg-service',
    path: 'SplitStreamAudio/app/src/main/java/com/splitstream/audio/service/SplitStreamService.kt',
    shortName: 'SplitStreamService.kt',
    group: 'Services & Tile',
    language: 'kotlin',
    summary: 'Android 14+ mediaPlayback foreground service with compact dual-stream routing notification.',
    content: splitStreamService,
  },
  {
    id: 'qs-tile',
    path: 'SplitStreamAudio/app/src/main/java/com/splitstream/audio/service/SplitStreamTileService.kt',
    shortName: 'SplitStreamTileService.kt',
    group: 'Services & Tile',
    language: 'kotlin',
    summary: 'Quick Settings TileService launching SplitStream straight from the Android notification shade.',
    content: splitStreamTileService,
  },
  {
    id: 'session-listener',
    path: 'SplitStreamAudio/app/src/main/java/com/splitstream/audio/service/ActiveSessionListenerService.kt',
    shortName: 'ActiveSessionListenerService.kt',
    group: 'Services & Tile',
    language: 'kotlin',
    summary: 'NotificationListenerService token enabling MediaSessionManager external app detection.',
    content: activeSessionListener,
  },
  {
    id: 'viewmodel',
    path: 'SplitStreamAudio/app/src/main/java/com/splitstream/audio/ui/MediaOutputViewModel.kt',
    shortName: 'MediaOutputViewModel.kt',
    group: 'Jetpack Compose UI',
    language: 'kotlin',
    summary: 'MVVM StateFlow coordinator uniting DualPlayerManager, AudioDeviceRepository, Shizuku, and foreground notification.',
    content: mediaOutputViewModel,
  },
  {
    id: 'compose-screen',
    path: 'SplitStreamAudio/app/src/main/java/com/splitstream/audio/ui/MediaOutputScreen.kt',
    shortName: 'MediaOutputScreen.kt',
    group: 'Jetpack Compose UI',
    language: 'kotlin',
    summary: 'Material 3 dark-mode Samsung One UI Media Output interface with Output Device ModalBottomSheet and Pod Split card.',
    content: mediaOutputScreen,
  },
  {
    id: 'permissions',
    path: 'SplitStreamAudio/app/src/main/java/com/splitstream/audio/ui/PermissionHandler.kt',
    shortName: 'PermissionHandler.kt',
    group: 'Jetpack Compose UI',
    language: 'kotlin',
    summary: 'Android 13–15 runtime permission requester for BLUETOOTH_CONNECT, POST_NOTIFICATIONS, and READ_MEDIA_AUDIO.',
    content: permissionHandler,
  },
  {
    id: 'theme',
    path: 'SplitStreamAudio/app/src/main/java/com/splitstream/audio/ui/theme/Theme.kt',
    shortName: 'Theme.kt',
    group: 'Jetpack Compose UI',
    language: 'kotlin',
    summary: 'One UI OLED dark color tokens and Material 3 theme setup.',
    content: themeKt,
  },
  {
    id: 'main-activity',
    path: 'SplitStreamAudio/app/src/main/java/com/splitstream/audio/MainActivity.kt',
    shortName: 'MainActivity.kt',
    group: 'Jetpack Compose UI',
    language: 'kotlin',
    summary: 'Edge-to-edge Compose activity entry point.',
    content: mainActivity,
  },
  {
    id: 'manifest',
    path: 'SplitStreamAudio/app/src/main/AndroidManifest.xml',
    shortName: 'AndroidManifest.xml',
    group: 'Gradle & Manifest',
    language: 'xml',
    summary: 'Declares BLUETOOTH_CONNECT, FOREGROUND_SERVICE_MEDIA_PLAYBACK, MODIFY_AUDIO_SETTINGS, TileService, and ShizukuProvider.',
    content: manifestXml,
  },
  {
    id: 'app-gradle',
    path: 'SplitStreamAudio/app/build.gradle.kts',
    shortName: 'app/build.gradle.kts',
    group: 'Gradle & Manifest',
    language: 'gradle',
    summary: 'Module Gradle config with compileSdk 35, Media3 ExoPlayer 1.5.1, Compose BOM, and Shizuku 13.1.5.',
    content: appBuildGradle,
  },
  {
    id: 'root-gradle',
    path: 'SplitStreamAudio/build.gradle.kts',
    shortName: 'build.gradle.kts',
    group: 'Gradle & Manifest',
    language: 'gradle',
    summary: 'Top-level Gradle plugin configuration.',
    content: rootBuildGradle,
  },
  {
    id: 'settings-gradle',
    path: 'SplitStreamAudio/settings.gradle.kts',
    shortName: 'settings.gradle.kts',
    group: 'Gradle & Manifest',
    language: 'gradle',
    summary: 'Gradle repositories and :app module declaration.',
    content: settingsGradle,
  },
  {
    id: 'gradle-props',
    path: 'SplitStreamAudio/gradle.properties',
    shortName: 'gradle.properties',
    group: 'Gradle & Manifest',
    language: 'gradle',
    summary: 'AndroidX and Kotlin official style flags.',
    content: gradleProps,
  },
  {
    id: 'proguard',
    path: 'SplitStreamAudio/app/proguard-rules.pro',
    shortName: 'proguard-rules.pro',
    group: 'Gradle & Manifest',
    language: 'gradle',
    summary: 'Keep rules for ChannelSplitAudioProcessor and Shizuku reflection.',
    content: proguardRules,
  },
  {
    id: 'strings-xml',
    path: 'SplitStreamAudio/app/src/main/res/values/strings.xml',
    shortName: 'strings.xml',
    group: 'Gradle & Manifest',
    language: 'xml',
    summary: 'App name, Quick Settings tile label, and notification channel strings.',
    content: stringsXml,
  },
  {
    id: 'themes-xml',
    path: 'SplitStreamAudio/app/src/main/res/values/themes.xml',
    shortName: 'themes.xml',
    group: 'Gradle & Manifest',
    language: 'xml',
    summary: 'Dark splash and transparent system bar window theme.',
    content: themesXml,
  },
  {
    id: 'readme',
    path: 'SplitStreamAudio/README.md',
    shortName: 'README.md',
    group: 'Gradle & Manifest',
    language: 'markdown',
    summary: 'Architecture summary and Android Studio setup instructions.',
    content: readmeMd,
  },
];
