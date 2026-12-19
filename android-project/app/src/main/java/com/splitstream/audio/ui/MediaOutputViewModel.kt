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
import com.splitstream.audio.data.ExternalMediaApp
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
    val streamA: StreamPlaybackState = StreamPlaybackState(StreamSlot.A, "Stream A", "Ready"),
    val streamB: StreamPlaybackState = StreamPlaybackState(StreamSlot.B, "Stream B", "Ready"),
    val podSplitEnabled: Boolean = false,
    val podSplitSwapped: Boolean = false,
    val capabilities: DeviceAudioCapabilities = DeviceAudioCapabilities(34, false, false, false, false),
    val shizukuStatus: ShizukuStatus = ShizukuStatus.NOT_INSTALLED,
    val externalApps: List<ExternalMediaApp> = emptyList(),
    val statusBannerMessage: String? = null
)

/**
 * Clean MVVM ViewModel unifying:
 * - Tier 1 [DualPlayerManager] (concurrent ExoPlayer instances + L/R ChannelSplitAudioProcessor)
 * - [AudioDeviceRepository] (live AudioDeviceCallback outputs + LE Audio / MediaSession discovery)
 * - Tier 2 [ShizukuRouterHelper] (Shizuku status + Samsung Separate App Sound companion)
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
                _uiState.value.copy(
                    connectedDevices = devices,
                    streamA = a,
                    streamB = b,
                    podSplitEnabled = split,
                    podSplitSwapped = swapped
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

        _uiState.update {
            it.copy(
                capabilities = capabilities,
                shizukuStatus = shizukuStatus,
                externalApps = externalSessions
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

    fun routeExternalApp(app: ExternalMediaApp, target: AudioOutputDevice) {
        val result = shizukuHelper.attemptExternalAppRoute(app.packageName, app.uid, target)
        _uiState.update { current ->
            val updatedApps = if (result.success) {
                current.externalApps.map {
                    if (it.packageName == app.packageName) it.copy(assignedOutputName = target.name) else it
                }
            } else current.externalApps
            current.copy(
                externalApps = updatedApps,
                statusBannerMessage = result.message
            )
        }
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

    fun dismissBanner() {
        _uiState.update { it.copy(statusBannerMessage = null) }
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
