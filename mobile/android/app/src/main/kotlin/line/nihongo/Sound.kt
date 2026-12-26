package line.nihongo

import android.annotation.SuppressLint
import android.content.res.AssetFileDescriptor
import android.media.AudioFormat
import android.media.AudioRecord
import android.media.MediaCodec
import android.media.MediaExtractor
import android.media.MediaFormat
import android.media.MediaRecorder
import java.io.ByteArrayOutputStream
import java.io.File
import java.nio.ByteBuffer
import java.nio.ByteOrder
import kotlin.concurrent.thread
import kotlin.math.abs
import kotlin.math.max
import kotlin.math.sqrt

/** One channel of 16-bit sound. */
class Sound(val rate: Int, val samples: ShortArray) {
    /** Loudness over time in 64 steps, silence trimmed at both ends, and the length left in seconds. */
    fun loudness(): Map<String, Any> {
        val peak = max(1, samples.maxOfOrNull { abs(it.toInt()) } ?: 0)
        val loud = { s: Short -> abs(s.toInt()) >= peak * .08 }
        val a = samples.indexOfFirst(loud)
        val b = samples.indexOfLast(loud)
        if (peak < 200 || b - a < STEPS) throw Refused("Enregistrement trop court. Recommencez.")
        val w = (b - a) / STEPS
        val e = List(STEPS) { i ->
            var sum = 0.0
            for (j in 0 until w) samples[a + i * w + j].toDouble().let { sum += it * it }
            sqrt(sum / w)
        }
        val top = e.max()
        return mapOf("e" to e.map { it / top }, "sec" to (b - a).toDouble() / rate)
    }

    fun wav(): ByteArray {
        val size = samples.size * 2
        val b = ByteBuffer.allocate(44 + size).order(ByteOrder.LITTLE_ENDIAN)
        b.put("RIFF".toByteArray()).putInt(36 + size).put("WAVEfmt ".toByteArray()).putInt(16)
        b.putShort(1).putShort(1).putInt(rate).putInt(rate * 2).putShort(2).putShort(16)
        b.put("data".toByteArray()).putInt(size)
        b.asShortBuffer().put(samples)
        return b.array()
    }

    private companion object {
        const val STEPS = 64
    }
}

/** Reads a recorded voice of the app down to its samples. */
fun decode(f: AssetFileDescriptor): Sound {
    val x = MediaExtractor()
    var codec: MediaCodec? = null
    try {
        x.setDataSource(f.fileDescriptor, f.startOffset, f.length)
        x.selectTrack(0)
        val format = x.getTrackFormat(0)
        codec = MediaCodec.createDecoderByType(format.getString(MediaFormat.KEY_MIME)!!)
        codec.configure(format, null, null, 0)
        codec.start()
        var rate = format.getInteger(MediaFormat.KEY_SAMPLE_RATE)
        var channels = format.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
        val out = ByteArrayOutputStream()
        val info = MediaCodec.BufferInfo()
        var fed = false
        while (true) {
            if (!fed) {
                val i = codec.dequeueInputBuffer(10_000)
                if (i >= 0) {
                    val n = x.readSampleData(codec.getInputBuffer(i)!!, 0)
                    fed = n < 0
                    codec.queueInputBuffer(i, 0, max(0, n), max(0, x.sampleTime), if (fed) MediaCodec.BUFFER_FLAG_END_OF_STREAM else 0)
                    x.advance()
                }
            }
            val o = codec.dequeueOutputBuffer(info, 10_000)
            if (o == MediaCodec.INFO_OUTPUT_FORMAT_CHANGED) {
                rate = codec.outputFormat.getInteger(MediaFormat.KEY_SAMPLE_RATE)
                channels = codec.outputFormat.getInteger(MediaFormat.KEY_CHANNEL_COUNT)
            }
            if (o < 0) continue
            val part = ByteArray(info.size)
            codec.getOutputBuffer(o)!!.apply { position(info.offset) }.get(part)
            out.write(part)
            codec.releaseOutputBuffer(o, false)
            if (info.flags and MediaCodec.BUFFER_FLAG_END_OF_STREAM != 0) break
        }
        val all = ByteBuffer.wrap(out.toByteArray()).order(ByteOrder.nativeOrder()).asShortBuffer()
        return Sound(rate, ShortArray(all.remaining() / channels) { all.get(it * channels) })
    } finally {
        codec?.release()
        x.release()
    }
}

/** The learner's voice, kept in memory until the next one. */
class Mic {
    private var last: Sound? = null
    private var reader: Thread? = null

    @Volatile
    private var on = false

    @SuppressLint("MissingPermission") // asked for by MainActivity.withMic
    fun start() {
        on = false
        reader?.join() // one left open by a page that was closed
        val least = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT)
        val r = AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT, max(least, RATE))
        if (r.state != AudioRecord.STATE_INITIALIZED) {
            r.release()
            throw Refused("Micro indisponible. Une autre application l’utilise peut-être.")
        }
        last = null
        on = true
        reader = thread {
            val all = ShortArray(RATE * LONGEST)
            var n = 0
            try {
                r.startRecording()
                while (on && n < all.size) {
                    val k = r.read(all, n, minOf(all.size - n, RATE / 10))
                    if (k < 0) break
                    n += k
                }
                r.stop()
            } catch (_: IllegalStateException) {
                // Taken by another app meanwhile: what was heard before is kept.
            } finally {
                r.release()
                last = Sound(RATE, all.copyOf(n))
            }
        }
    }

    fun stop(): Map<String, Any> {
        on = false
        reader?.join()
        return (last ?: throw Refused("Enregistrement trop court. Recommencez.")).loudness()
    }

    fun save(dir: File): File {
        val s = last ?: throw Refused("Aucun enregistrement à réécouter.")
        return File(dir, "voix.wav").apply { writeBytes(s.wav()) }
    }

    private companion object {
        const val RATE = 16_000

        /** Seconds. The interface stops earlier. */
        const val LONGEST = 15
    }
}
