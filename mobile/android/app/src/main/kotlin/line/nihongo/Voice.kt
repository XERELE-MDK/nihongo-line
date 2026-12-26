package line.nihongo

import android.app.Activity
import android.content.Context
import android.media.AudioAttributes
import android.media.AudioFocusRequest
import android.media.AudioManager
import android.media.MediaPlayer
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import io.flutter.plugin.common.MethodChannel
import java.io.File
import java.io.IOException
import java.util.Locale

/**
 * One voice at a time: a recording of the app, the learner's own, or the Japanese voice of Android.
 * Each request is answered when its voice ends: true when heard to the end, false when something stopped it.
 */
class Voice(private val activity: Activity) {
    private val attributes = AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build()
    private val audio = activity.getSystemService(Context.AUDIO_SERVICE) as AudioManager

    /** A call or another player takes the sound: the voice gives way. */
    private val focus = AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
        .setAudioAttributes(attributes)
        .setOnAudioFocusChangeListener { if (it == AudioManager.AUDIOFOCUS_LOSS || it == AudioManager.AUDIOFOCUS_LOSS_TRANSIENT) stop() }
        .build()
    private var player: MediaPlayer? = null
    private var waiting: MethodChannel.Result? = null
    private var turn = 0

    private enum class Tts { STARTING, READY, NONE }

    private var ttsState = Tts.STARTING
    private var tts: TextToSpeech? = null

    /** What was asked while the voice of Android was still waking up. */
    private var early: (() -> Unit)? = null

    init {
        tts = TextToSpeech(activity) { status -> activity.runOnUiThread { started(status) } }
    }

    private fun started(status: Int) {
        val t = tts
        val language = if (t != null && status == TextToSpeech.SUCCESS) t.setLanguage(Locale.JAPAN) else TextToSpeech.LANG_NOT_SUPPORTED
        ttsState = if (language >= TextToSpeech.LANG_AVAILABLE) Tts.READY else Tts.NONE
        listenTo(t)
        early?.invoke()
        early = null
    }

    private fun listenTo(t: TextToSpeech?) {
        t?.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            private fun end(id: String?, whole: Boolean) = activity.runOnUiThread { if (id == turn.toString()) finish(whole) }
            override fun onStart(id: String?) {}
            override fun onDone(id: String?) {
                end(id, true)
            }

            @Deprecated("Asked for by the interface")
            override fun onError(id: String?) {
                end(id, false)
            }

            override fun onError(id: String?, code: Int) {
                end(id, false)
            }

            override fun onStop(id: String?, interrupted: Boolean) {
                end(id, false)
            }
        })
    }

    fun play(name: String, rate: Float, result: MethodChannel.Result) = start(result) {
        activity.assets.openFd("$name.mp3").use { f -> setDataSource(f.fileDescriptor, f.startOffset, f.length) }
        rate
    }

    fun playFile(f: File, result: MethodChannel.Result) = start(result) {
        setDataSource(f.path)
        1f
    }

    private fun start(result: MethodChannel.Result, source: MediaPlayer.() -> Float) {
        stop()
        val me = turn
        waiting = result
        val p = MediaPlayer()
        player = p
        try {
            p.setAudioAttributes(attributes)
            val rate = p.source()
            p.setOnPreparedListener {
                if (me != turn) return@setOnPreparedListener
                audio.requestAudioFocus(focus)
                if (rate != 1f) it.playbackParams = it.playbackParams.setSpeed(rate)
                it.start()
            }
            p.setOnCompletionListener { if (me == turn) finish(true) }
            p.setOnErrorListener { _, _, _ ->
                if (me == turn) finish(false)
                true
            }
            p.prepareAsync()
        } catch (_: IOException) {
            waiting = null
            finish(false)
            throw Refused("Cette voix manque dans l’application.")
        }
    }

    fun speak(text: String, rate: Float, result: MethodChannel.Result) {
        stop()
        waiting = result
        if (ttsState == Tts.STARTING) early = { say(text, rate) } else say(text, rate)
    }

    private fun say(text: String, rate: Float) {
        if (ttsState != Tts.READY) return refuse("Aucune voix japonaise sur ce téléphone. Installez-la depuis Profil, « Régler la voix d’Android ».")
        audio.requestAudioFocus(focus)
        tts!!.setSpeechRate(rate)
        if (tts!!.speak(text, TextToSpeech.QUEUE_FLUSH, null, turn.toString()) != TextToSpeech.SUCCESS) {
            refuse("La voix d’Android n’a pas répondu.")
        }
    }

    private fun refuse(message: String) {
        val r = waiting
        waiting = null
        finish(false)
        r?.error("refused", message, null)
    }

    fun stop() {
        if (waiting == null && player == null) return
        tts?.stop()
        finish(false)
    }

    private fun finish(whole: Boolean) {
        turn++
        early = null
        player?.release()
        player = null
        audio.abandonAudioFocusRequest(focus)
        val r = waiting
        waiting = null
        r?.success(whole)
    }

    fun close() {
        stop()
        tts?.shutdown()
        tts = null
    }
}
