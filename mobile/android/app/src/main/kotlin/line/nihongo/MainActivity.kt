package line.nihongo

import android.Manifest
import android.content.ActivityNotFoundException
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Bundle
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.view.WindowManager
import io.flutter.embedding.android.FlutterActivity
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.plugin.common.MethodCall
import io.flutter.plugin.common.MethodChannel
import java.util.concurrent.Executors

/** A failure whose message is shown to the learner as it is. */
class Refused(message: String) : Exception(message)

/** Lends the Flutter app what only Android can do. The other end is lib/core/native.dart. */
class MainActivity : FlutterActivity() {
    private val io = Executors.newSingleThreadExecutor()
    private val voice by lazy { Voice(this) }
    private val mic = Mic()
    private var recognizer: SpeechRecognizer? = null

    /** Who waits for what is being listened to. */
    private var hearing: MethodChannel.Result? = null

    /** What waits for the answer to the microphone question. */
    private val asking = mutableListOf<Pair<MethodChannel.Result, () -> Unit>>()

    override fun configureFlutterEngine(engine: FlutterEngine) {
        super.configureFlutterEngine(engine)
        voice // wakes the voice of Android up before it is needed
        MethodChannel(engine.dartExecutor.binaryMessenger, "line.nihongo/native").setMethodCallHandler { call, result ->
            try {
                answer(call, result)
            } catch (e: Refused) {
                result.error("refused", e.message, null)
            }
        }
    }

    private fun answer(call: MethodCall, result: MethodChannel.Result) {
        when (call.method) {
            "filesDir" -> result.success(filesDir.path)
            // Lessons and voices lie at the root of the assets.
            "asset" -> aside(result) { assets.open(call.arguments<String>()!!.substringAfterLast('/')).use { it.readBytes() } }
            "play" -> voice.play(call.argument<String>("a")!!, call.argument<Double>("rate")!!.toFloat(), result)
            "speak" -> voice.speak(call.argument<String>("text")!!, call.argument<Double>("rate")!!.toFloat(), result)
            "stop" -> {
                voice.stop()
                result.success(null)
            }
            "awake" -> {
                val on = WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
                if (call.arguments<Boolean>()!!) window.addFlags(on) else window.clearFlags(on)
                result.success(null)
            }
            "openVideo" -> openVideo(call.arguments<String>()!!, result)
            "voiceSettings" -> {
                try {
                    startActivity(Intent("com.android.settings.TTS_SETTINGS"))
                } catch (_: ActivityNotFoundException) {
                    startActivity(Intent(Settings.ACTION_SETTINGS))
                }
                result.success(null)
            }
            "askMic" -> withMic(result) { result.success(null) }
            "listen" -> withMic(result) { listen(result) }
            "record" -> withMic(result) {
                voice.stop()
                mic.start()
                result.success(null)
            }
            "stopRecord" -> aside(result) { mic.stop() }
            "loudness" -> aside(result) { assets.openFd(call.arguments<String>()!! + ".mp3").use { decode(it) }.loudness() }
            "playMine" -> voice.playFile(mic.save(cacheDir), result)
            "formerApp" -> FormerApp(this).read(result)
            else -> result.notImplemented()
        }
    }

    /** Runs beside the interface, then answers on its thread. */
    private fun aside(result: MethodChannel.Result, work: () -> Any?) = io.execute {
        val r = runCatching(work)
        runOnUiThread { r.fold(result::success) { result.error("failed", it.message ?: it.toString(), null) } }
    }

    private val micAllowed get() = checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

    private fun withMic(result: MethodChannel.Result, then: () -> Unit) {
        if (micAllowed) return then()
        asking += result to then
        requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), MIC)
    }

    override fun onRequestPermissionsResult(code: Int, permissions: Array<out String>, grants: IntArray) {
        super.onRequestPermissionsResult(code, permissions, grants)
        if (code != MIC) return
        val waiting = asking.toList()
        asking.clear()
        for ((result, then) in waiting) {
            try {
                if (micAllowed) then() else throw Refused("Micro refusé. Autorisez-le dans les réglages d’Android.")
            } catch (e: Refused) {
                result.error("refused", e.message, null)
            }
        }
    }

    /** Leaves the app for a YouTube address, and for nothing else. */
    private fun openVideo(url: String, result: MethodChannel.Result) {
        val u = Uri.parse(url)
        if (u.scheme != "https" || u.host != "www.youtube.com") throw Refused("Adresse refusée.")
        try {
            startActivity(Intent(Intent.ACTION_VIEW, u).addCategory(Intent.CATEGORY_BROWSABLE))
        } catch (_: ActivityNotFoundException) {
            throw Refused("Aucune application ne peut ouvrir YouTube sur ce téléphone.")
        }
        result.success(null)
    }

    private fun listen(result: MethodChannel.Result) {
        if (!SpeechRecognizer.isRecognitionAvailable(this)) throw Refused("Ce téléphone n’a pas de reconnaissance vocale.")
        voice.stop()
        recognizer?.destroy()
        hearing?.error("refused", NOTHING, null)
        hearing = result
        recognizer = SpeechRecognizer.createSpeechRecognizer(this).apply {
            setRecognitionListener(object : RecognitionListener {
                // Some recognizers report an error after the results: the first word is the last.
                private fun end(say: () -> Unit) {
                    if (hearing !== result) return
                    hearing = null
                    say()
                }

                override fun onResults(b: Bundle) = end {
                    val heard = b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION).orEmpty()
                    if (heard.isEmpty()) result.error("refused", NOTHING, null) else result.success(heard)
                }

                override fun onError(e: Int) = end {
                    val message = when (e) {
                        12, 13 -> "Le japonais hors ligne n’est pas installé pour la reconnaissance vocale."
                        SpeechRecognizer.ERROR_NETWORK, SpeechRecognizer.ERROR_NETWORK_TIMEOUT, SpeechRecognizer.ERROR_SERVER ->
                            "La reconnaissance vocale demande Internet, ou le japonais hors ligne dans les réglages vocaux d’Android."
                        else -> NOTHING
                    }
                    result.error("refused", message, null)
                }

                override fun onReadyForSpeech(b: Bundle?) {}
                override fun onBeginningOfSpeech() {}
                override fun onRmsChanged(v: Float) {}
                override fun onBufferReceived(b: ByteArray?) {}
                override fun onEndOfSpeech() {}
                override fun onPartialResults(b: Bundle?) {}
                override fun onEvent(t: Int, b: Bundle?) {}
            })
            startListening(
                Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                    .putExtra(RecognizerIntent.EXTRA_LANGUAGE, "ja-JP")
                    .putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, 5),
            )
        }
    }

    override fun onStop() {
        voice.stop()
        super.onStop()
    }

    override fun onDestroy() {
        voice.close()
        recognizer?.destroy()
        io.shutdown()
        super.onDestroy()
    }

    private companion object {
        const val MIC = 1
        const val NOTHING = "Rien n’a été reconnu. Parlez plus près du micro."
    }
}
