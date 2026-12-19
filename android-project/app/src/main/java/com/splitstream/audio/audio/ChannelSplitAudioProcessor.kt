package com.splitstream.audio.audio

import androidx.media3.common.C
import androidx.media3.common.audio.AudioProcessor.AudioFormat
import androidx.media3.common.audio.AudioProcessor.UnhandledAudioFormatException
import androidx.media3.common.audio.BaseAudioProcessor
import androidx.media3.common.util.UnstableApi
import java.nio.ByteBuffer
import java.util.concurrent.atomic.AtomicReference
import kotlin.math.roundToInt

/**
 * Channel routing mode for Tier 1 (Zero Root) Left/Right Earbud Pod Split Mode.
 *
 * Works natively on EVERY Android device and EVERY pair of Bluetooth/wired stereo
 * earbuds without root, Shizuku, or LE Audio — because channel mixing runs directly
 * in the PCM audio pipeline inside each ExoPlayer's DefaultAudioSink.
 */
enum class ChannelRouteMode {
    /** Standard stereo pass-through (L -> L, R -> R). */
    NORMAL_STEREO,

    /** Downmixes input to mono and pans 100% to the Left earbud channel (L = mono, R = 0). */
    LEFT_ONLY,

    /** Downmixes input to mono and pans 100% to the Right earbud channel (L = 0, R = mono). */
    RIGHT_ONLY
}

/**
 * Custom Media3 [BaseAudioProcessor] that enables real-time Left / Right Pod Split Mode.
 *
 * Attached independently to Stream A's and Stream B's [androidx.media3.exoplayer.ExoPlayer]
 * audio sinks. When Pod Split Mode is active:
 *   - Stream A's processor runs in [ChannelRouteMode.LEFT_ONLY]  (100% Left Earbud)
 *   - Stream B's processor runs in [ChannelRouteMode.RIGHT_ONLY] (100% Right Earbud)
 *   - Tapping "Swap L/R" flips both atomic mode references instantaneously with zero rebuffering.
 */
@UnstableApi
class ChannelSplitAudioProcessor(
    initialMode: ChannelRouteMode = ChannelRouteMode.NORMAL_STEREO
) : BaseAudioProcessor() {

    private val routeMode = AtomicReference(initialMode)

    fun setRouteMode(mode: ChannelRouteMode) {
        routeMode.set(mode)
    }

    fun getRouteMode(): ChannelRouteMode = routeMode.get()

    @Throws(UnhandledAudioFormatException::class)
    override fun onConfigure(inputAudioFormat: AudioFormat): AudioFormat {
        // Support 16-bit PCM (standard ExoPlayer decoder output) for mono or stereo streams.
        if (inputAudioFormat.encoding != C.ENCODING_PCM_16BIT) {
            throw UnhandledAudioFormatException(inputAudioFormat)
        }
        if (inputAudioFormat.channelCount != 1 && inputAudioFormat.channelCount != 2) {
            // Pass through multi-channel surround unmodified if encountered.
            return AudioFormat.NOT_SET
        }
        // Always output 2-channel stereo PCM so mono sources can also be panned hard Left or Right.
        return AudioFormat(
            inputAudioFormat.sampleRate,
            /* channelCount = */ 2,
            C.ENCODING_PCM_16BIT
        )
    }

    override fun queueInput(inputBuffer: ByteBuffer) {
        val remaining = inputBuffer.remaining()
        if (remaining == 0) return

        val inChannels = inputAudioFormat.channelCount
        val bytesPerInputFrame = inChannels * 2 // 16-bit (2 bytes) per sample
        val frameCount = remaining / bytesPerInputFrame
        val outBytes = frameCount * 4 // 2 output channels * 2 bytes

        val outputBuffer = replaceOutputBuffer(outBytes)
        val mode = routeMode.get()

        for (i in 0 until frameCount) {
            val leftSample: Short
            val rightSample: Short

            if (inChannels == 2) {
                leftSample = inputBuffer.short
                rightSample = inputBuffer.short
            } else {
                val mono = inputBuffer.short
                leftSample = mono
                rightSample = mono
            }

            when (mode) {
                ChannelRouteMode.NORMAL_STEREO -> {
                    outputBuffer.putShort(leftSample)
                    outputBuffer.putShort(rightSample)
                }

                ChannelRouteMode.LEFT_ONLY -> {
                    val monoMix = ((leftSample.toInt() + rightSample.toInt()) * 0.5f)
                        .roundToInt()
                        .coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
                        .toShort()
                    outputBuffer.putShort(monoMix)
                    outputBuffer.putShort(0)
                }

                ChannelRouteMode.RIGHT_ONLY -> {
                    val monoMix = ((leftSample.toInt() + rightSample.toInt()) * 0.5f)
                        .roundToInt()
                        .coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
                        .toShort()
                    outputBuffer.putShort(0)
                    outputBuffer.putShort(monoMix)
                }
            }
        }

        outputBuffer.flip()
    }
}
