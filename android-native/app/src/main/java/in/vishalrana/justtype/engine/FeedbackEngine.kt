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
import kotlin.math.PI
import kotlin.math.exp
import kotlin.math.sin
import kotlin.random.Random

class FeedbackEngine(private val context: Context) {
    private val sampleRate = 22050
    private val vibrator: Vibrator? by lazy {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            val vm = context.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as? VibratorManager
            vm?.defaultVibrator
        } else {
            @Suppress("DEPRECATION")
            context.getSystemService(Context.VIBRATOR_SERVICE) as? Vibrator
        }
    }

    fun playKeyFeedback(
        soundProfile: SoundProfile,
        volume: Float,
        hapticsEnabled: Boolean,
        hapticMs: Int,
        isSpecial: Boolean,
    ) {
        if (hapticsEnabled) vibrate(hapticMs)
        if (soundProfile == SoundProfile.SILENT || volume <= 0.01f) return
        Thread {
            try {
                playSynthesized(soundProfile, volume.coerceIn(0f, 1f), isSpecial)
            } catch (_: Exception) {
                // ignore audio busy errors
            }
        }.start()
    }

    private fun vibrate(ms: Int) {
        val vib = vibrator ?: return
        val dur = ms.coerceIn(4, 50).toLong()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            vib.vibrate(VibrationEffect.createOneShot(dur, VibrationEffect.DEFAULT_AMPLITUDE))
        } else {
            @Suppress("DEPRECATION")
            vib.vibrate(dur)
        }
    }

    private fun playSynthesized(profile: SoundProfile, volume: Float, isSpecial: Boolean) {
        val durationMs = if (profile == SoundProfile.THOCKY || profile == SoundProfile.WATER) 48 else 28
        val count = sampleRate * durationMs / 1000
        val samples = ShortArray(count)
        val pitchShift = if (isSpecial) 0.8f else 1f
        val gain = volume * 0.45f

        for (i in 0 until count) {
            val t = i.toFloat() / sampleRate
            val env = exp(-t * when (profile) {
                SoundProfile.THOCKY -> 65f
                SoundProfile.WATER -> 55f
                SoundProfile.MECHANICAL, SoundProfile.TYPEWRITER -> 130f
                else -> 110f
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
            samples[i] = (wave * env * gain * Short.MAX_VALUE).toInt().coerceIn(Short.MIN_VALUE.toInt(), Short.MAX_VALUE.toInt()).toShort()
        }

        val track = AudioTrack.Builder()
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

        track.write(samples, 0, samples.size)
        track.play()
        Thread.sleep((durationMs + 25).toLong())
        track.release()
    }
}
