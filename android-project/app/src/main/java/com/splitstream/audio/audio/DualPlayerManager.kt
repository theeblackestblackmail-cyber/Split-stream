package com.splitstream.audio.audio

import android.content.Context
import android.media.AudioDeviceInfo
import android.net.Uri
import androidx.annotation.OptIn
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.MediaMetadata
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.DefaultRenderersFactory
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.audio.AudioSink
import androidx.media3.exoplayer.audio.DefaultAudioSink
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

enum class StreamSlot { A, B }

data class StreamPlaybackState(
    val slot: StreamSlot,
    val title: String,
    val subtitle: String,
    val sourceUri: String = "",
    val isPlaying: Boolean = false,
    val volume: Float = 0.85f,
    val preferredDeviceId: Int? = null,
    val preferredDeviceName: String = "System Default",
    val channelMode: ChannelRouteMode = ChannelRouteMode.NORMAL_STEREO
)

/**
 * Tier 1 (Zero Root — Works Everywhere): Concurrent Dual-Player Manager.
 *
 * Architecture highlights:
 * 1. Runs TWO independent [ExoPlayer] instances (`playerA` and `playerB`).
 * 2. Passes `handleAudioFocus = false` to `setAudioAttributes(...)` so Stream A and Stream B
 *    never request or abandon Android audio focus from each other — both play simultaneously.
 * 3. Injects an independent [ChannelSplitAudioProcessor] into each player's [DefaultAudioSink]
 *    for instant Left/Right Earbud Pod Split Mode.
 * 4. Calls `player.setPreferredAudioDevice(audioDeviceInfo)` (native Android API 23+ Media3)
 *    to route Stream A and Stream B to different available output devices (e.g., Stream A ->
 *    Bluetooth Speaker / LE Audio buds, Stream B -> Phone Speaker or USB-C Headphones).
 *
 * Note on Classic Bluetooth A2DP: Android's native AudioTrack/ExoPlayer `setPreferredAudioDevice`
 * lets you split between Bluetooth + Phone Speaker or Bluetooth + USB-C natively. Playing to TWO
 * separate Bluetooth audio sinks simultaneously requires Bluetooth LE Audio (Android 13+ hardware)
 * or OEM Dual Audio HAL extensions.
 */
@OptIn(UnstableApi::class)
class DualPlayerManager(private val context: Context) {

    private val processorA = ChannelSplitAudioProcessor(ChannelRouteMode.NORMAL_STEREO)
    private val processorB = ChannelSplitAudioProcessor(ChannelRouteMode.NORMAL_STEREO)

    private val playerA: ExoPlayer = buildIndependentPlayer(processorA, StreamSlot.A)
    private val playerB: ExoPlayer = buildIndependentPlayer(processorB, StreamSlot.B)

    private val _streamA = MutableStateFlow(
        StreamPlaybackState(
            slot = StreamSlot.A,
            title = "Midnight Architecture (Lo-Fi)",
            subtitle = "Stream A · ExoPlayer Instance 1",
            volume = 0.82f
        )
    )
    val streamA: StateFlow<StreamPlaybackState> = _streamA.asStateFlow()

    private val _streamB = MutableStateFlow(
        StreamPlaybackState(
            slot = StreamSlot.B,
            title = "Studio Sessions Podcast",
            subtitle = "Stream B · ExoPlayer Instance 2",
            volume = 0.76f
        )
    )
    val streamB: StateFlow<StreamPlaybackState> = _streamB.asStateFlow()

    private val _podSplitEnabled = MutableStateFlow(false)
    val podSplitEnabled: StateFlow<Boolean> = _podSplitEnabled.asStateFlow()

    private val _podSplitSwapped = MutableStateFlow(false)
    val podSplitSwapped: StateFlow<Boolean> = _podSplitSwapped.asStateFlow()

    private fun buildIndependentPlayer(
        channelProcessor: ChannelSplitAudioProcessor,
        slot: StreamSlot
    ): ExoPlayer {
        val renderersFactory = object : DefaultRenderersFactory(context) {
            override fun buildAudioSink(
                context: Context,
                enableFloatOutput: Boolean,
                enableAudioTrackPlaybackParams: Boolean
            ): AudioSink? {
                return DefaultAudioSink.Builder(context)
                    .setAudioProcessors(arrayOf(channelProcessor))
                    .build()
            }
        }

        val audioAttributes = AudioAttributes.Builder()
            .setUsage(C.USAGE_MEDIA)
            .setContentType(C.AUDIO_CONTENT_TYPE_MUSIC)
            .build()

        return ExoPlayer.Builder(context, renderersFactory)
            .build()
            .apply {
                // CRITICAL: handleAudioFocus = false prevents Player A and Player B
                // from pausing or ducking each other during concurrent dual playback.
                setAudioAttributes(audioAttributes, /* handleAudioFocus = */ false)
                repeatMode = Player.REPEAT_MODE_ONE
                addListener(object : Player.Listener {
                    override fun onIsPlayingChanged(isPlaying: Boolean) {
                        updateSlotState(slot) { it.copy(isPlaying = isPlaying) }
                    }
                })
            }
    }

    /**
     * Loads a local file (`content://` from ActivityResultContracts.OpenDocument) or
     * direct media URL (`https://...mp3/.m3u8/.mp4`) into the requested stream slot.
     */
    fun loadMedia(slot: StreamSlot, uri: Uri, displayTitle: String, sourceLabel: String) {
        val player = getPlayer(slot)
        val item = MediaItem.Builder()
            .setUri(uri)
            .setMediaMetadata(
                MediaMetadata.Builder()
                    .setTitle(displayTitle)
                    .build()
            )
            .build()

        player.setMediaItem(item)
        player.prepare()
        player.play()

        updateSlotState(slot) {
            it.copy(
                title = displayTitle,
                subtitle = sourceLabel,
                sourceUri = uri.toString(),
                isPlaying = true
            )
        }
    }

    fun togglePlayPause(slot: StreamSlot) {
        val player = getPlayer(slot)
        if (player.isPlaying) {
            player.pause()
        } else {
            if (player.mediaItemCount > 0) {
                if (player.playbackState == Player.STATE_IDLE) {
                    player.prepare()
                }
                player.play()
            } else {
                // Keep UI responsive even before a local file/URL is loaded
                updateSlotState(slot) { it.copy(isPlaying = !it.isPlaying) }
            }
        }
    }

    fun setVolume(slot: StreamSlot, volume: Float) {
        val clamped = volume.coerceIn(0f, 1f)
        getPlayer(slot).volume = clamped
        updateSlotState(slot) { it.copy(volume = clamped) }
    }

    /**
     * Routes this ExoPlayer instance to a specific [AudioDeviceInfo] output natively (Tier 1).
     * Passing `null` resets the stream back to Android's default system output routing.
     */
    fun setPreferredAudioDevice(slot: StreamSlot, deviceInfo: AudioDeviceInfo?, label: String) {
        getPlayer(slot).setPreferredAudioDevice(deviceInfo)
        updateSlotState(slot) {
            it.copy(
                preferredDeviceId = deviceInfo?.id,
                preferredDeviceName = label
            )
        }
    }

    /**
     * Enables or disables Left / Right Earbud Pod Split Mode using [ChannelSplitAudioProcessor].
     * Stream A -> Left Pod, Stream B -> Right Pod (or reversed when swapped).
     */
    fun setPodSplitEnabled(enabled: Boolean) {
        _podSplitEnabled.value = enabled
        applyChannelModes()
    }

    fun swapPodChannels() {
        _podSplitSwapped.update { !it }
        applyChannelModes()
    }

    private fun applyChannelModes() {
        val enabled = _podSplitEnabled.value
        val swapped = _podSplitSwapped.value

        val modeA = when {
            !enabled -> ChannelRouteMode.NORMAL_STEREO
            swapped -> ChannelRouteMode.RIGHT_ONLY
            else -> ChannelRouteMode.LEFT_ONLY
        }
        val modeB = when {
            !enabled -> ChannelRouteMode.NORMAL_STEREO
            swapped -> ChannelRouteMode.LEFT_ONLY
            else -> ChannelRouteMode.RIGHT_ONLY
        }

        processorA.setRouteMode(modeA)
        processorB.setRouteMode(modeB)

        _streamA.update { it.copy(channelMode = modeA) }
        _streamB.update { it.copy(channelMode = modeB) }
    }

    private fun getPlayer(slot: StreamSlot): ExoPlayer =
        if (slot == StreamSlot.A) playerA else playerB

    private fun updateSlotState(
        slot: StreamSlot,
        transform: (StreamPlaybackState) -> StreamPlaybackState
    ) {
        if (slot == StreamSlot.A) _streamA.update(transform) else _streamB.update(transform)
    }

    fun release() {
        playerA.release()
        playerB.release()
    }
}
