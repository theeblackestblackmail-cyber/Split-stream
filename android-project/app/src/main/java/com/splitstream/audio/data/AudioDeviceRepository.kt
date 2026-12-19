package com.splitstream.audio.data

import android.Manifest
import android.annotation.SuppressLint
import android.bluetooth.BluetoothAdapter
import android.bluetooth.BluetoothDevice
import android.bluetooth.BluetoothManager
import android.bluetooth.BluetoothStatusCodes
import android.content.ComponentName
import android.content.Context
import android.content.pm.PackageManager
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.media.AudioPlaybackConfiguration
import android.media.session.MediaSessionManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import androidx.core.content.ContextCompat
import com.splitstream.audio.service.ActiveSessionListenerService
import kotlinx.coroutines.channels.awaitClose
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.callbackFlow

enum class OutputTransport {
    BLUETOOTH_LE_AUDIO,
    BLUETOOTH_A2DP,
    USB_WIRED,
    PHONE_SPEAKER,
    OTHER
}

data class AudioOutputDevice(
    val id: Int,
    val name: String,
    val transport: OutputTransport,
    val codecLabel: String,
    val batteryPercent: Int? = null,
    val rawDeviceInfo: AudioDeviceInfo? = null
)

data class ExternalMediaApp(
    val packageName: String,
    val appName: String,
    val trackTitle: String,
    val isPlaying: Boolean,
    val uid: Int? = null,
    val assignedOutputName: String = "System Default"
)

data class DeviceAudioCapabilities(
    val androidSdk: Int,
    val isLeAudioSupported: Boolean,
    val isLeAudioBroadcastSupported: Boolean,
    val hasBluetoothConnectPermission: Boolean,
    val isSamsungDevice: Boolean
)

/**
 * Repository for real-time Android [AudioDeviceInfo] enumeration, Bluetooth LE Audio capability
 * detection, and Tier 2 external media session discovery.
 *
 * - Tier 1 (Works natively without root): `AudioManager.getDevices(GET_DEVICES_OUTPUTS)`,
 *   `AudioDeviceCallback`, and `BluetoothAdapter.isLeAudioSupported()`.
 * - Tier 2 (External apps): `MediaSessionManager.getActiveSessions` (requires user-granted
 *   Notification Listener access) + `AudioManager.activePlaybackConfigurations`.
 */
class AudioDeviceRepository(private val context: Context) {

    private val audioManager = context.getSystemService(Context.AUDIO_SERVICE) as AudioManager
    private val bluetoothManager = context.getSystemService(Context.BLUETOOTH_SERVICE) as? BluetoothManager
    private val mediaSessionManager = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as? MediaSessionManager

    /**
     * Reactive stream of connected audio outputs updated live via [AudioDeviceCallback].
     */
    fun observeOutputDevices(): Flow<List<AudioOutputDevice>> = callbackFlow {
        val emitCurrent = {
            trySend(getAvailableOutputs())
        }

        val callback = object : AudioDeviceCallback() {
            override fun onAudioDevicesAdded(addedDevices: Array<out AudioDeviceInfo>) {
                emitCurrent()
            }

            override fun onAudioDevicesRemoved(removedDevices: Array<out AudioDeviceInfo>) {
                emitCurrent()
            }
        }

        emitCurrent()
        audioManager.registerAudioDeviceCallback(callback, Handler(Looper.getMainLooper()))

        awaitClose {
            audioManager.unregisterAudioDeviceCallback(callback)
        }
    }

    /**
     * Enumerates all usable media output sinks via [AudioManager.GET_DEVICES_OUTPUTS].
     */
    fun getAvailableOutputs(): List<AudioOutputDevice> {
        val rawDevices = audioManager.getDevices(AudioManager.GET_DEVICES_OUTPUTS)
        val batteryMap = readBondedBluetoothBatteries()

        return rawDevices
            .filter { isSupportedMediaOutput(it.type) }
            .distinctBy { "${it.type}_${it.productName}_${it.address}" }
            .map { info ->
                val transport = mapTransport(info.type)
                val friendlyName = when (info.type) {
                    AudioDeviceInfo.TYPE_BUILTIN_SPEAKER -> "Phone Speaker"
                    else -> info.productName?.toString()?.takeIf { it.isNotBlank() } ?: "Audio Output"
                }
                val codecLabel = when (transport) {
                    OutputTransport.BLUETOOTH_LE_AUDIO -> "LE Audio · LC3"
                    OutputTransport.BLUETOOTH_A2DP -> "Classic A2DP"
                    OutputTransport.USB_WIRED -> "USB-C / Wired PCM"
                    OutputTransport.PHONE_SPEAKER -> "Built-in Stereo"
                    OutputTransport.OTHER -> "System Sink"
                }
                val battery = if (
                    transport == OutputTransport.BLUETOOTH_LE_AUDIO ||
                    transport == OutputTransport.BLUETOOTH_A2DP
                ) {
                    batteryMap[info.address] ?: batteryMap[friendlyName]
                } else null

                AudioOutputDevice(
                    id = info.id,
                    name = friendlyName,
                    transport = transport,
                    codecLabel = codecLabel,
                    batteryPercent = battery,
                    rawDeviceInfo = info
                )
            }
            .sortedBy {
                when (it.transport) {
                    OutputTransport.BLUETOOTH_LE_AUDIO -> 0
                    OutputTransport.BLUETOOTH_A2DP -> 1
                    OutputTransport.USB_WIRED -> 2
                    OutputTransport.PHONE_SPEAKER -> 3
                    OutputTransport.OTHER -> 4
                }
            }
    }

    /**
     * Checks hardware/OS Bluetooth LE Audio capability on Android 13+ (API 33+).
     */
    fun inspectCapabilities(): DeviceAudioCapabilities {
        val adapter = bluetoothManager?.adapter
        val leSupported = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && adapter != null) {
            adapter.isLeAudioSupported == BluetoothStatusCodes.FEATURE_SUPPORTED
        } else {
            false
        }
        val broadcastSupported = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU && adapter != null) {
            adapter.isLeAudioBroadcastSourceSupported == BluetoothStatusCodes.FEATURE_SUPPORTED
        } else {
            false
        }

        val btGranted = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.BLUETOOTH_CONNECT
            ) == PackageManager.PERMISSION_GRANTED
        } else true

        val isSamsung = Build.MANUFACTURER.equals("samsung", ignoreCase = true)

        return DeviceAudioCapabilities(
            androidSdk = Build.VERSION.SDK_INT,
            isLeAudioSupported = leSupported,
            isLeAudioBroadcastSupported = broadcastSupported,
            hasBluetoothConnectPermission = btGranted,
            isSamsungDevice = isSamsung
        )
    }

    /**
     * Tier 2: Detects active external media apps (Spotify, TikTok, YouTube, etc.) using
     * [MediaSessionManager.getActiveSessions]. Requires the user to enable SplitStream in
     * Notification Access settings (`ACTION_NOTIFICATION_LISTENER_SETTINGS`).
     */
    fun getActiveExternalMediaSessions(): List<ExternalMediaApp> {
        val manager = mediaSessionManager ?: return emptyList()
        val listenerComponent = ComponentName(context, ActiveSessionListenerService::class.java)

        return try {
            val controllers = manager.getActiveSessions(listenerComponent)
            val pm = context.packageManager
            controllers
                .filter { it.packageName != context.packageName }
                .map { controller ->
                    val pkg = controller.packageName
                    val appLabel = runCatching {
                        val appInfo = pm.getApplicationInfo(pkg, 0)
                        pm.getApplicationLabel(appInfo).toString()
                    }.getOrDefault(pkg)

                    val uid = runCatching {
                        pm.getApplicationInfo(pkg, 0).uid
                    }.getOrNull()

                    val metadataTitle = controller.metadata?.description?.title?.toString()
                        ?: "Active Media Session"
                    val isPlaying = controller.playbackState?.state ==
                        android.media.session.PlaybackState.STATE_PLAYING

                    ExternalMediaApp(
                        packageName = pkg,
                        appName = appLabel,
                        trackTitle = metadataTitle,
                        isPlaying = isPlaying,
                        uid = uid
                    )
                }
        } catch (_: SecurityException) {
            // Notification Listener permission not granted yet — caller prompts user cleanly.
            emptyList()
        }
    }

    /**
     * Reads active [AudioPlaybackConfiguration] count to show active OS audio pipelines.
     */
    fun getActivePlaybackConfigurations(): List<AudioPlaybackConfiguration> {
        return audioManager.activePlaybackConfigurations
    }

    private fun isSupportedMediaOutput(type: Int): Boolean {
        val isBle = Build.VERSION.SDK_INT >= Build.VERSION_CODES.S && (
            type == AudioDeviceInfo.TYPE_BLE_HEADSET ||
                type == AudioDeviceInfo.TYPE_BLE_SPEAKER ||
                (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                    type == AudioDeviceInfo.TYPE_BLE_BROADCAST)
            )
        return isBle ||
            type == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP ||
            type == AudioDeviceInfo.TYPE_BUILTIN_SPEAKER ||
            type == AudioDeviceInfo.TYPE_WIRED_HEADSET ||
            type == AudioDeviceInfo.TYPE_WIRED_HEADPHONES ||
            type == AudioDeviceInfo.TYPE_USB_HEADSET ||
            type == AudioDeviceInfo.TYPE_USB_DEVICE
    }

    private fun mapTransport(type: Int): OutputTransport {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            if (type == AudioDeviceInfo.TYPE_BLE_HEADSET || type == AudioDeviceInfo.TYPE_BLE_SPEAKER) {
                return OutputTransport.BLUETOOTH_LE_AUDIO
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                type == AudioDeviceInfo.TYPE_BLE_BROADCAST
            ) {
                return OutputTransport.BLUETOOTH_LE_AUDIO
            }
        }
        return when (type) {
            AudioDeviceInfo.TYPE_BLUETOOTH_A2DP -> OutputTransport.BLUETOOTH_A2DP
            AudioDeviceInfo.TYPE_WIRED_HEADSET,
            AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
            AudioDeviceInfo.TYPE_USB_HEADSET,
            AudioDeviceInfo.TYPE_USB_DEVICE -> OutputTransport.USB_WIRED
            AudioDeviceInfo.TYPE_BUILTIN_SPEAKER -> OutputTransport.PHONE_SPEAKER
            else -> OutputTransport.OTHER
        }
    }

    /**
     * Safely reads Bluetooth headset battery level if BLUETOOTH_CONNECT is granted.
     * Uses Android's hidden `BluetoothDevice.getBatteryLevel()` reflectively with safe fallback.
     */
    @SuppressLint("MissingPermission")
    private fun readBondedBluetoothBatteries(): Map<String, Int> {
        val btGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
            ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.BLUETOOTH_CONNECT
            ) == PackageManager.PERMISSION_GRANTED
        if (!btGranted) return emptyMap()

        val adapter: BluetoothAdapter = bluetoothManager?.adapter ?: return emptyMap()
        val result = mutableMapOf<String, Int>()
        adapter.bondedDevices?.forEach { device: BluetoothDevice ->
            runCatching {
                val method = device.javaClass.getMethod("getBatteryLevel")
                val level = method.invoke(device) as? Int ?: -1
                if (level in 0..100) {
                    result[device.address] = level
                    device.name?.let { name -> result[name] = level }
                }
            }
        }
        return result
    }
}
