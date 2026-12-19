package com.splitstream.audio.ui

import android.app.Application
import android.net.Uri
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.splitstream.audio.audio.DualPlayerManager
import com.splitstream.audio.audio.StreamPlaybackState
import com.splitstream.audio.audio.StreamSlot
import com.splitstream.audio.data.AudioDeviceRepository
import com.splitstream.audio.data.AudioOutputDevice
import com.splitstream.audio.data.DeviceAudioCapabilities
import com.splitstream.audio.data.DualDeviceCompatibility
import com.splitstream.audio.data.ExternalMediaApp
import com.splitstream.audio.data.PairCompatibilityLevel
import com.splitstream.audio.data.ShizukuRouterHelper
import com.splitstream.audio.data.ShizukuStatus
import com.splitstream.audio.service.SplitStreamService
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.combine
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class MediaOutputUiState(
    val connectedDevices: List<AudioOutputDevice> = emptyList(),
    val streamA: StreamPlaybackState = StreamPlaybackState(StreamSlot.A, "Device 1 Audio", "Ready"),
    val streamB: StreamPlaybackState = StreamPlaybackState(StreamSlot.B, "Device 2 Audio", "Ready"),
    val podSplitEnabled: Boolean = false,
    val podSplitSwapped: Boolean = false,
    val capabilities: DeviceAudioCapabilities = DeviceAudioCapabilities(35, false, false, false, false),
    val shizukuStatus: ShizukuStatus = ShizukuStatus.NOT_INSTALLED,
    val externalApps: List<ExternalMediaApp> = emptyList(),
    val primaryDeviceId: Int? = null,
    val otherAppsDeviceId: Int? = null,
    val primaryAppPackage: String? = null,
    val compatibility: DualDeviceCompatibility = DualDeviceCompatibility(
        PairCompatibilityLevel.NATIVE_SPLIT,
        "Connect two outputs",
        "Pick Device 1 for your primary app and Device 2 for all other apps."
    ),
    val statusBannerMessage: String? = null
)

/**
 * Clean MVVM ViewModel unifying:
 * - Tier 1 [DualPlayerManager] (concurrent ExoPlayer instances + L/R ChannelSplitAudioProcessor)
 * - [AudioDeviceRepository] (live AudioDeviceCallback outputs + LE Audio / MediaSession discovery)
 * - Tier 2 [ShizukuRouterHelper] (Device 1 vs Device 2 routing policy + Samsung shortcuts)
 */
class MediaOutputViewModel(application: Application) : AndroidViewModel(application) {

    private val repository = AudioDeviceRepository(application)
    private val dualPlayerManager = DualPlayerManager(application)
    private val shizukuHelper = ShizukuRouterHelper(application)

    private val _uiState = MutableStateFlow(MediaOutputUiState())
    val uiState: StateFlow<MediaOutputUiState> = _uiState.asStateFlow()

    init {
        refreshSystemStatus()

        viewModelScope.launch {
            combine(
                repository.observeOutputDevices(),
                dualPlayerManager.streamA,
                dualPlayerManager.streamB,
                dualPlayerManager.podSplitEnabled,
                dualPlayerManager.podSplitSwapped
            ) { devices, a, b, split, swapped ->
                val current = _uiState.value
                val dev1Id = current.primaryDeviceId ?: devices.getOrNull(0)?.id
                val dev2Id = current.otherAppsDeviceId ?: devices.getOrNull(1)?.id ?: dev1Id
                val dev1 = devices.firstOrNull { it.id == dev1Id }
                val dev2 = devices.firstOrNull { it.id == dev2Id }
                val compat = shizukuHelper.evaluateDualDeviceCompatibility(dev1, dev2, current.capabilities)

                current.copy(
                    connectedDevices = devices,
                    streamA = a,
                    streamB = b,
                    podSplitEnabled = split,
                    podSplitSwapped = swapped,
                    primaryDeviceId = dev1Id,
                    otherAppsDeviceId = dev2Id,
                    compatibility = compat
                )
            }.collect { updated ->
                _uiState.value = updated
                syncForegroundNotification(updated)
            }
        }
    }

    fun refreshSystemStatus() {
        val capabilities = repository.inspectCapabilities()
        val shizukuStatus = shizukuHelper.getShizukuStatus()
        val externalSessions = repository.getActiveExternalMediaSessions()

        _uiState.update { current ->
            val dev1 = current.connectedDevices.firstOrNull { it.id == current.primaryDeviceId }
            val dev2 = current.connectedDevices.firstOrNull { it.id == current.otherAppsDeviceId }
            val compat = shizukuHelper.evaluateDualDeviceCompatibility(dev1, dev2, capabilities)
            current.copy(
                capabilities = capabilities,
                shizukuStatus = shizukuStatus,
                externalApps = externalSessions,
                primaryAppPackage = current.primaryAppPackage ?: externalSessions.firstOrNull()?.packageName,
                compatibility = compat
            )
        }
    }

    fun togglePlayPause(slot: StreamSlot) {
        dualPlayerManager.togglePlayPause(slot)
    }

    fun setStreamVolume(slot: StreamSlot, volume: Float) {
        dualPlayerManager.setVolume(slot, volume)
    }

    fun assignOutputDevice(slot: StreamSlot, device: AudioOutputDevice?) {
        dualPlayerManager.setPreferredAudioDevice(
            slot = slot,
            deviceInfo = device?.rawDeviceInfo,
            label = device?.name ?: "System Default"
        )
        _uiState.update { current ->
            val newPrimaryId = if (slot == StreamSlot.A) device?.id else current.primaryDeviceId
            val newOtherId = if (slot == StreamSlot.B) device?.id else current.otherAppsDeviceId
            val dev1 = current.connectedDevices.firstOrNull { it.id == newPrimaryId }
            val dev2 = current.connectedDevices.firstOrNull { it.id == newOtherId }
            current.copy(
                primaryDeviceId = newPrimaryId,
                otherAppsDeviceId = newOtherId,
                compatibility = shizukuHelper.evaluateDualDeviceCompatibility(dev1, dev2, current.capabilities)
            )
        }
    }

    fun assignPrimaryExternalDevice(device: AudioOutputDevice) {
        _uiState.update { current ->
            val dev2 = current.connectedDevices.firstOrNull { it.id == current.otherAppsDeviceId }
            current.copy(
                primaryDeviceId = device.id,
                compatibility = shizukuHelper.evaluateDualDeviceCompatibility(device, dev2, current.capabilities)
            )
        }
    }

    fun assignOtherAppsDevice(device: AudioOutputDevice) {
        _uiState.update { current ->
            val dev1 = current.connectedDevices.firstOrNull { it.id == current.primaryDeviceId }
            current.copy(
                otherAppsDeviceId = device.id,
                compatibility = shizukuHelper.evaluateDualDeviceCompatibility(dev1, device, current.capabilities)
            )
        }
    }

    fun selectPrimaryExternalApp(packageName: String) {
        _uiState.update { it.copy(primaryAppPackage = packageName) }
    }

    fun applyDualExternalRouting() {
        val current = _uiState.value
        val primaryApp = current.externalApps.firstOrNull { it.packageName == current.primaryAppPackage }
            ?: current.externalApps.firstOrNull()
        val dev1 = current.connectedDevices.firstOrNull { it.id == current.primaryDeviceId }
        val dev2 = current.connectedDevices.firstOrNull { it.id == current.otherAppsDeviceId }

        if (dev1 == null || dev2 == null) {
            _uiState.update { it.copy(statusBannerMessage = "Connect two audio devices first.") }
            return
        }

        val result = shizukuHelper.applyPrimaryAndOtherDeviceRoute(
            packageName = primaryApp?.packageName ?: "com.spotify.music",
            appUid = primaryApp?.uid,
            primaryDevice = dev1,
            secondaryDevice = dev2,
            capabilities = current.capabilities
        )
        _uiState.update { it.copy(statusBannerMessage = result.message) }
    }

    fun loadMediaSource(slot: StreamSlot, uri: Uri, title: String, sourceLabel: String) {
        dualPlayerManager.loadMedia(slot, uri, title, sourceLabel)
    }

    fun setPodSplitEnabled(enabled: Boolean) {
        dualPlayerManager.setPodSplitEnabled(enabled)
    }

    fun swapPodChannels() {
        dualPlayerManager.swapPodChannels()
    }

    fun requestShizukuAuthorization() {
        shizukuHelper.requestShizukuPermission()
    }

    fun openSamsungSeparateAppSound() {
        shizukuHelper.openSamsungSeparateAppSound()
    }

    fun openSamsungMediaOutput() {
        shizukuHelper.openSamsungMediaOutput()
    }

    fun openNotificationAccessSettings() {
        shizukuHelper.openNotificationListenerSettings()
    }

    private fun syncForegroundNotification(state: MediaOutputUiState) {
        if (state.streamA.isPlaying || state.streamB.isPlaying) {
            SplitStreamService.updateNotification(
                context = getApplication(),
                streamASummary = "${state.streamA.title} (${state.streamA.preferredDeviceName})",
                streamBSummary = "${state.streamB.title} (${state.streamB.preferredDeviceName})",
                podSplitActive = state.podSplitEnabled
            )
        }
    }

    override fun onCleared() {
        dualPlayerManager.release()
        super.onCleared()
    }
}
