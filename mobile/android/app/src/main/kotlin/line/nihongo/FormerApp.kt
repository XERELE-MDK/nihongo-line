package line.nihongo

import android.annotation.SuppressLint
import android.app.Activity
import android.os.Handler
import android.os.Looper
import android.util.AndroidRuntimeException
import android.webkit.JavascriptInterface
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import io.flutter.plugin.common.MethodChannel
import java.io.File

/**
 * Up to version 2.8 the app was a web page: its settings and its journal lie in the storage of that page.
 * A hidden page at the same address reads them. Nothing is changed or erased there.
 */
class FormerApp(private val activity: Activity) {
    private var web: WebView? = null
    private var waiting: MethodChannel.Result? = null
    private val clock = Handler(Looper.getMainLooper())

    @SuppressLint("SetJavaScriptEnabled")
    fun read(result: MethodChannel.Result) {
        if (!File(activity.dataDir, "app_webview").exists()) return result.success(null)
        waiting = result
        clock.postDelayed({ end { it.error("former", "L’ancienne application n’a pas répondu.", null) } }, 15_000)
        web = try {
            WebView(activity)
        } catch (e: AndroidRuntimeException) { // no WebView on this phone any more
            return end { it.error("former", e.message, null) }
        }.apply {
            settings.javaScriptEnabled = true
            settings.domStorageEnabled = true
            addJavascriptInterface(Reply(), "former")
            webViewClient = object : WebViewClient() {
                /** The only page there is. Nothing is asked of the network. */
                override fun shouldInterceptRequest(v: WebView, r: WebResourceRequest) =
                    WebResourceResponse("text/html", "utf-8", (if (r.isForMainFrame) PAGE else "").byteInputStream())
            }
            loadUrl("https://nihongo-line.localhost/index.html")
        }
    }

    private inner class Reply {
        @JavascriptInterface
        fun done(json: String) = clock.post { end { it.success(json.ifEmpty { null }) } }

        @JavascriptInterface
        fun failed(why: String) = clock.post { end { it.error("former", why, null) } }
    }

    private fun end(say: (MethodChannel.Result) -> Unit) {
        clock.removeCallbacksAndMessages(null)
        web?.destroy()
        web = null
        waiting?.let(say)
        waiting = null
    }

    private companion object {
        const val PAGE = """<!doctype html><script>
const settings = JSON.parse(localStorage.getItem('jap') || 'null');
const send = (events) => former.done(settings || events.length ? JSON.stringify({ settings: settings || {}, events }) : '');
const fail = (e) => former.failed(String(e && e.message || e));
const r = indexedDB.open('jap', 1);
let made = false;
r.onupgradeneeded = () => { made = true; r.transaction.abort(); };
r.onerror = () => made ? send([]) : fail(r.error);
r.onsuccess = () => {
  const q = r.result.transaction('events').objectStore('events').getAll();
  q.onsuccess = () => send(q.result);
  q.onerror = () => fail(q.error);
};
</script>"""
    }
}
