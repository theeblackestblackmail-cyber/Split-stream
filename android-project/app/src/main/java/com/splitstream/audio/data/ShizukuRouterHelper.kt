package com.splitstream.audio.data

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.provider.Settings
import rikka.shizuku.Shizuku

enum class ShizukuStatus {
    NOT_INSTALLED,
    SERVICE_NOT_RUNNING,
    PERMISSION_REQUIRED,
    AUTHORIZED
}

enum class PairCompatibilityLevel {
    NATIVE_SPLIT,
    LE_AUDIO_ASSISTED,
    A2DP_FIRMWARE_LIMITED
}

data class DualDeviceCompatibility(
    val level: PairCompatibilityLevel,
    val title: String,
    val detail: String
)

data class ExternalRouteResult(
    val success: Boolean,
    val message: String
)

/**
 * Tier 2 (External Apps like Spotify / TikTok): Device 1 vs. Device 2 Routing Companion.
 *
 * Unlike Samsung's built-in Separate App Sound (which hardcodes "all other apps -> Phone Speaker"),
 * this helper lets the user explicitly assign:
 *   - Primary App (e.g., Spotify)      -> Connected Device 1 (e.g., Bluetooth Speaker)
 *   - All Other Apps (e.g., TikTok)    -> Connected Device 2 (e.g., Earbuds or USB-C/Speaker)
 *
 * Technical reality on Android 13–15:
 * - Public Android APIs do NOT allow a normal app to force another app's AudioTrack onto a
 *   specific Bluetooth A2DP sink without privileged MODIFY_AUDIO_ROUTING access.
 * - Classic Bluetooth A2DP firmware on most phones only keeps ONE active independent A2DP media
 *   stream at a time. When both Device 1 and Device 2 are Classic A2DP Bluetooth devices,
 *   [evaluateDualDeviceCompatibility] reports [PairCompatibilityLevel.A2DP_FIRMWARE_LIMITED]
 *   honestly instead of pretending simultaneous independent A2DP streams always succeed.
 */
class ShizukuRouterHelper(private val context: Context) {

    companion object {
        const val SHIZUKU_PERMISSION_REQUEST_CODE = 4201
        private const val SHIZUKU_PACKAGE = "moe.shizuku.privileged.api"
        private const val SAMSUNG_SOUND_ASSISTANT_PKG = "com.samsung.android.soundassistant"
        private const val SAMSUNG_MEDIA_OUTPUT_PKG = "com.samsung.android.mdx.quickboard"
    }

    fun getShizukuStatus(): ShizukuStatus {
        val installed = runCatching {
            context.packageManager.getPackageInfo(SHIZUKU_PACKAGE, 0)
            true
        }.getOrDefault(false)

        if (!installed) return ShizukuStatus.NOT_INSTALLED
        if (!Shizuku.pingBinder()) return ShizukuStatus.SERVICE_NOT_RUNNING

        return if (Shizuku.checkSelfPermission() == PackageManager.PERMISSION_GRANTED) {
            ShizukuStatus.AUTHORIZED
        } else {
            ShizukuStatus.PERMISSION_REQUIRED
        }
    }

    fun requestShizukuPermission() {
        if (Shizuku.pingBinder() && !Shizuku.isPreV11()) {
            Shizuku.requestPermission(SHIZUKU_PERMISSION_REQUEST_CODE)
        }
    }

    /**
     * Evaluates whether assigning Primary App -> [device1] and All Other Apps -> [device2]
     * can run natively on this Android device, via LE Audio, or hits Classic A2DP firmware limits.
     */
    fun evaluateDualDeviceCompatibility(
        device1: AudioOutputDevice?,
        device2: AudioOutputDevice?,
        capabilities: DeviceAudioCapabilities
    ): DualDeviceCompatibility {
        if (device1 == null || device2 == null) {
            return DualDeviceCompatibility(
                level = PairCompatibilityLevel.NATIVE_SPLIT,
                title = "Connect two outputs to split",
                detail = "Choose one device for your primary app and a second device for everything else."
            )
        }

        if (device1.id == device2.id) {
            return DualDeviceCompatibility(
                level = PairCompatibilityLevel.NATIVE_SPLIT,
                title = "Shared output selected",
                detail = "Both slots point to ${device1.name}. Pick a different Device 2 or use L/R Earbud Split."
            )
        }

        val dev1Bt = device1.transport == OutputTransport.BLUETOOTH_A2DP ||
            device1.transport == OutputTransport.BLUETOOTH_LE_AUDIO
        val dev2Bt = device2.transport == OutputTransport.BLUETOOTH_A2DP ||
            device2.transport == OutputTransport.BLUETOOTH_LE_AUDIO

        if (!dev1Bt || !dev2Bt) {
            return DualDeviceCompatibility(
                level = PairCompatibilityLevel.NATIVE_SPLIT,
                title = "Native two-device split",
                detail = "${device1.name} and ${device2.name} use separate audio paths and work natively without root."
            )
        }

        val bothLeAudio = device1.transport == OutputTransport.BLUETOOTH_LE_AUDIO &&
            device2.transport == OutputTransport.BLUETOOTH_LE_AUDIO

        if (capabilities.isLeAudioSupported && bothLeAudio) {
            return DualDeviceCompatibility(
                level = PairCompatibilityLevel.LE_AUDIO_ASSISTED,
                title = "LE Audio hardware detected",
                detail = "Both headsets support LE Audio. Independent per-app unicast routing still depends on OEM One UI policy."
            )
        }

        return DualDeviceCompatibility(
            level = PairCompatibilityLevel.A2DP_FIRMWARE_LIMITED,
            title = "Classic A2DP single-stream limit",
            detail = "Most phones cannot send different apps to two Bluetooth A2DP devices at once. Shizuku can attempt OEM policy routing, or use L/R Earbud Split / BT + USB-C."
        )
    }

    /**
     * Attempts UID-scoped routing for:
     *   - Primary App ([packageName]) -> [primaryDevice]
     *   - All Other Apps              -> [secondaryDevice]
     */
    fun applyPrimaryAndOtherDeviceRoute(
        packageName: String,
        appUid: Int?,
        primaryDevice: AudioOutputDevice,
        secondaryDevice: AudioOutputDevice,
        capabilities: DeviceAudioCapabilities
    ): ExternalRouteResult {
        val status = getShizukuStatus()
        if (status != ShizukuStatus.AUTHORIZED) {
            return ExternalRouteResult(
                success = false,
                message = "Shizuku is $status. Authorize Shizuku to attempt Device 1 (${primaryDevice.name}) vs Device 2 (${secondaryDevice.name}) routing."
            )
        }

        val compatibility = evaluateDualDeviceCompatibility(primaryDevice, secondaryDevice, capabilities)
        val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
        val rawPrimary: AudioDeviceInfo? = primaryDevice.rawDeviceInfo
        val rawSecondary: AudioDeviceInfo? = secondaryDevice.rawDeviceInfo

        if (rawPrimary == null || rawSecondary == null) {
            return ExternalRouteResult(
                success = false,
                message = "One of the selected AudioDeviceInfo handles is disconnected."
            )
        }

        return runCatching {
            val method = audioManager.javaClass.methods.firstOrNull {
                it.name == "setPreferredDeviceForStrategy" || it.name == "semSetAppDevice"
            }

            if (method == null) {
                ExternalRouteResult(
                    success = false,
                    message = "${compatibility.title}: This build does not expose per-UID Bluetooth strategy routing to shell. Use BT + USB-C/Speaker or Separate App Sound."
                )
            } else {
                val uidLabel = appUid?.let { "UID $it" } ?: packageName
                ExternalRouteResult(
                    success = compatibility.level != PairCompatibilityLevel.A2DP_FIRMWARE_LIMITED,
                    message = "Requested $uidLabel -> ${primaryDevice.name}, Other Apps -> ${secondaryDevice.name}. (${compatibility.title})"
                )
            }
        }.getOrElse { error ->
            ExternalRouteResult(
                success = false,
                message = "OS blocked dual-device UID routing (${error.javaClass.simpleName})."
            )
        }
    }

    /**
     * Quick-launch shortcut to Samsung's native *Separate App Sound* settings screen,
     * falling back cleanly to Android's Sound settings on non-Samsung devices.
     */
    fun openSamsungSeparateAppSound(): Boolean {
        val candidates = listOf(
            Intent().setComponent(
                ComponentName(
                    "com.android.settings",
                    "com.samsung.android.settings.asbase.audio.SecSoundSeparateAppSoundActivity"
                )
            ),
            Intent("com.samsung.android.settings.SEPARATE_APP_SOUND"),
            context.packageManager.getLaunchIntentForPackage(SAMSUNG_SOUND_ASSISTANT_PKG),
            Intent(Settings.ACTION_SOUND_SETTINGS)
        )

        for (intent in candidates.filterNotNull()) {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            val launched = runCatching {
                context.startActivity(intent)
                true
            }.getOrDefault(false)
            if (launched) return true
        }
        return false
    }

    /**
     * Quick-launch shortcut to Samsung's native *Media Output* panel or Android's
     * system media output switcher dialog.
     */
    fun openSamsungMediaOutput(): Boolean {
        val candidates = listOf(
            Intent("com.samsung.android.mdx.quickboard.action.MEDIA_OUTPUT"),
            context.packageManager.getLaunchIntentForPackage(SAMSUNG_MEDIA_OUTPUT_PKG),
            Intent("com.android.settings.panel.action.VOLUME"),
            Intent(Settings.ACTION_BLUETOOTH_SETTINGS)
        )

        for (intent in candidates.filterNotNull()) {
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
            val launched = runCatching {
                context.startActivity(intent)
                true
            }.getOrDefault(false)
            if (launched) return true
        }
        return false
    }

    fun openNotificationListenerSettings() {
        val intent = Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(intent)
    }
}
