package `in`.vishalrana.justtype.engine

import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import `in`.vishalrana.justtype.data.SoundProfile
import java.util.concurrent.Executors
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin
import kotlin.random.Random

/**
 * Low-latency key feedback engine using a single background executor and pre-allocated
 * PCM AudioTracks so rapid typewriter typing never spawns threads or stutters.
 */
class FeedbackEngine(private val context: Context) {
    private val sampleRate = 22050
    private val executor = Executors.newSingleThreadExecutor { r ->
        Thread(r, "justtype-feedback").apply {
            isDaemon = true
            priority = Thread.MAX_PRIORITY - 1
        }
    }

    private val vibrator: Vibrator? by lazy {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
            vm?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        }
    }

    private val trackCache = HashMap<Int, AudioTrack>()
    private val trackLock = Any()

    fun playKeyFeedback(
        soundProfile: SoundProfile,
        volume: Float,
        hapticsEnabled: Boolean,
        hapticMs: Int,
        isSpecial: Boolean,
    ) {
        if (hapticsEnabled) {
            val dur = hapticMs.coerceIn(4, 50).toLong()
            executor.execute { vibrate(dur) }
        }
        if (soundProfile == SoundProfile.SILENT || volume <= 0.01f) return
        val vol = volume.coerceIn(0f, 1f)
        executor.execute {
            try {
                playPooled(soundProfile, vol, isSpecial)
            } catch (_: Exception) {
                // ignore audio busy errors
            }
        }
    }

    fun release() {
        synchronized(trackLock) {
            trackCache.values.forEach { track ->
                try {
                    track.release()
                } catch (_: Exception) {
                    // ignore
                }
            }
            trackCache.clear()
        }
        executor.shutdownNow()
    }

    private fun vibrate(dur: Long) {
        val vib = vibrator ?: return
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                vib.vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE))
            } else {
                @Suppress("DEPRECATION")
                vib.vibrate(dur)
            }
        } catch (_: Exception) {
            // ignore
        }
    }

    private fun playPooled(profile: SoundProfile, volume: Float, isSpecial: Boolean) {
        val key = profile.ordinal * 2 + if (isSpecial) 1 else 0
        val track = synchronized(trackLock) {
            trackCache.getOrPut(key) { buildStaticTrack(profile, isSpecial) }
        }
        if (track.state != AudioTrack.STATE_INITIALIZED) return
        track.setVolume(volume)
        if (track.playState == AudioTrack.PLAYSTATE_PLAYING) {
            track.stop()
        }
        track.reloadStaticData()
        track.play()
    }

    private fun buildStaticTrack(profile: SoundProfile, isSpecial: Boolean): AudioTrack {
        val durationMs = if (profile == SoundProfile.THOCKY || profile == SoundProfile.WATER) 44 else 24
        val count = sampleRate * durationMs / 1000
        val samples = ShortArray(count)
        val pitchShift = if (isSpecial) 0.8f else 1f
        val baseGain = 0.5f

        for (i in 0 until count) {
            val t = i.toFloat() / sampleRate
            val env = exp(-t * when (profile) {
                SoundProfile.THOCKY -> 72f
                SoundProfile.WATER -> 60f
                SoundProfile.MECHANICAL, SoundProfile.TYPEWRITER -> 145f
                else -> 125f
            })
            val wave = when (profile) {
                SoundProfile.CRISP -> sin(2.0 * PI * (820.0 - 520.0 * (i.toDouble() / count)) * pitchShift * t).toFloat()
                SoundProfile.THOCKY -> sin(2.0 * PI * (210.0 - 120.0 * (i.toDouble() / count)) * pitchShift * t).toFloat()
                SoundProfile.WATER -> sin(2.0 * PI * (420.0 + 480.0 * (i.toDouble() / count)) * pitchShift * t).toFloat()
                SoundProfile.MECHANICAL -> {
                    val noise = (Random.nextFloat() * 2f - 1f) * 0.65f
                    val body = sin(2.0 * PI * 280.0 * pitchShift * t).toFloat() * 0.45f
                    noise + body
                }
                SoundProfile.TYPEWRITER -> {
                    val noise = (Random.nextFloat() * 2f - 1f) * 0.8f
                    val clack = sin(2.0 * PI * 195.0 * pitchShift * t).toFloat() * 0.5f
                    noise + clack
                }
                else -> sin(2.0 * PI * (330.0 - 180.0 * (i.toDouble() / count)) * pitchShift * t).toFloat()
            }
            samples[i] = (wave * env * baseGain * Short.MAX_VALUE)
                .toInt()
                .coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt())
                .toShort()
        }

        return AudioTrack.Builder()
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(AudioAttributes.USAGE_ASSISTANCE_SONIFICATION)
                    .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                    .build()
            )
            .setAudioFormat(
                AudioFormat.Builder()
                    .setEncoding(AudioFormat.ENCODING_PCM_16BIT)
                    .setSampleRate(sampleRate)
                    .setChannelMask(AudioFormat.CHANNEL_OUT_MONO)
                    .build()
            )
            .setBufferSizeInBytes(samples.size * 2)
            .setTransferMode(AudioTrack.MODE_STATIC)
            .build()
            .apply {
                write(samples, 0, samples.size)
            }
    }
}
