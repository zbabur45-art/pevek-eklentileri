package com.pevek.core

import android.annotation.SuppressLint
import android.content.Context
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.view.MotionEvent
import android.view.View
import android.webkit.CookieManager
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONTokener
import kotlin.coroutines.resume
import kotlin.coroutines.suspendCoroutine

/**
 * Görünmez tarayıcıda oynatıcı sayfasını açıp giden istekleri toplayan yakalayıcı (Pêvek uygulamasındakinin eşi).
 * CloudStream'in WebViewResolver'ından farkı: tarayıcıya telefon boyutu verilir, otomatik oynatmaya izin verilir,
 * oynat düğmelerine basılır ve görsel/parça istekleri engellenmez. Pek çok oynatıcı boyutsuz ya da oynatılmamış
 * sayfada yayın listesini hiç istemez.
 */
object PevekSniffer {
    data class Hit(val url: String, val headers: Map<String, String>)

    private val VIDEO = Regex("\\.(m3u8|mpd)(\\?|#|$)|\\.mp4(\\?|#|$)|master\\.(m3u8|txt)|/manifest|/playlist|/(stream|nm|master|playlist|hls|m3u8?|video|source)\\.php\\?", RegexOption.IGNORE_CASE)
    private val LIB = Regex("\\.(js|css|map)(\\?|#|$)", RegexOption.IGNORE_CASE)
    private val ADS = Regex("(doubleclick|googlesyndication|googletagmanager|google-analytics|adservice|adsystem|popads|propeller|histats|yandex\\.ru/metrika|mc\\.yandex|facebook|hotjar|clarity\\.ms|onesignal|cloudflareinsights|disqus|a-ads)", RegexOption.IGNORE_CASE)

    fun isVideo(u: String) = (VIDEO.containsMatchIn(u) || RecipeEngine.isAudio(u)) && !LIB.containsMatchIn(u)

    private const val CLICK_JS = """
(function(){
  try { document.querySelectorAll('video').forEach(function(v){ v.muted = true; var p = v.play && v.play(); if (p && p.catch) p.catch(function(){}); }); } catch(e){}
  var sel = ['.vjs-big-play-button','.jw-icon-display','.plyr__control--overlaid','.play-button','.btn-play','#play','.play','[class*=play-btn]','[class*=playbtn]','[aria-label*=Play i]','[aria-label*=Oynat i]','.fp-play','.dplayer-mobile-play','button[class*=play]','a[class*=play]','div[class*=play]'];
  sel.forEach(function(s){ try { var e = document.querySelector(s); if (e) e.click(); } catch(e){} });
  var best = null, area = 0;
  document.querySelectorAll('iframe').forEach(function(f){ var r = f.getBoundingClientRect(); var a = r.width * r.height; if (a > area && r.width > 120 && r.height > 80) { area = a; best = r; } });
  if (!best) return '';
  return (best.left + best.width / 2) + ',' + (best.top + best.height / 2);
})()"""

    /** Uygulama bağlamı: CloudStream sürümünden bağımsız (eski sürümlerde com.lagradost.api.getContext yok). */
    private fun appContext(): Context? {
        runCatching { (Class.forName("android.app.ActivityThread").getMethod("currentApplication").invoke(null) as? Context)?.let { return it } }
        runCatching { (Class.forName("com.lagradost.api.ContextHelperKt").getMethod("getContext").invoke(null) as? Context)?.let { return it } }
        return null
    }

    /** Sayfayı açar; bir video isteği görülünce kısa süre sonra, en geç [timeoutMs] sonra istek listesini döndürür. */
    @SuppressLint("SetJavaScriptEnabled")
    suspend fun sniff(url: String, referer: String?, userAgent: String, timeoutMs: Long = 25_000): List<Hit> {
        val ctx = appContext()
        android.util.Log.i("PevekSniff", "basla ctx=${ctx != null} $url")
        if (ctx == null) return emptyList()
        val handler = Handler(Looper.getMainLooper())
        return suspendCoroutine { cont ->
            handler.post {
                val out = java.util.Collections.synchronizedList(ArrayList<Hit>())
                val wv = WebView(ctx.applicationContext)
                wv.settings.javaScriptEnabled = true
                wv.settings.domStorageEnabled = true
                wv.settings.mediaPlaybackRequiresUserGesture = false
                wv.settings.userAgentString = userAgent
                wv.settings.javaScriptCanOpenWindowsAutomatically = false
                runCatching { CookieManager.getInstance().setAcceptThirdPartyCookies(wv, true) }
                val w = 1080; val h = 1920
                wv.measure(View.MeasureSpec.makeMeasureSpec(w, View.MeasureSpec.EXACTLY), View.MeasureSpec.makeMeasureSpec(h, View.MeasureSpec.EXACTLY))
                wv.layout(0, 0, w, h)
                var done = false
                var videoSeen = false
                var clicking = false
                fun finish() {
                    if (done) return
                    done = true
                    handler.removeCallbacksAndMessages(null)
                    runCatching { wv.stopLoading(); wv.destroy() }
                    android.util.Log.i("PevekSniff", "bitti ${out.size} istek: " + out.joinToString(" | ") { it.url.take(140) }.take(3500))
                    cont.resume(out.toList())
                }
                fun tap(x: Float, y: Float) {
                    val t = SystemClock.uptimeMillis()
                    val d = wv.resources.displayMetrics.density
                    runCatching {
                        val down = MotionEvent.obtain(t, t, MotionEvent.ACTION_DOWN, x * d, y * d, 0)
                        val up = MotionEvent.obtain(t, t + 60, MotionEvent.ACTION_UP, x * d, y * d, 0)
                        wv.dispatchTouchEvent(down); wv.dispatchTouchEvent(up)
                        down.recycle(); up.recycle()
                    }
                }
                fun click(round: Int) {
                    if (done || round > 4) return
                    wv.evaluateJavascript(CLICK_JS) { raw ->
                        val p = runCatching { JSONTokener(raw).nextValue() as? String }.getOrNull().orEmpty().split(',').mapNotNull { it.toFloatOrNull() }
                        if (p.size == 2) tap(p[0], p[1])
                    }
                    handler.postDelayed({ click(round + 1) }, 3500)
                }
                wv.webViewClient = object : WebViewClient() {
                    override fun shouldInterceptRequest(view: WebView?, request: WebResourceRequest?): WebResourceResponse? {
                        val r = request ?: return null
                        val u = r.url.toString()
                        if (done || !u.startsWith("http") || ADS.containsMatchIn(u)) return null
                        out += Hit(u, r.requestHeaders.orEmpty())
                        if (!videoSeen && isVideo(u)) {
                            videoSeen = true
                            handler.postDelayed({ finish() }, 2000)
                        }
                        return null
                    }
                    override fun shouldOverrideUrlLoading(view: WebView?, request: WebResourceRequest?): Boolean {
                        val u = request?.url?.toString() ?: return true
                        return !u.startsWith("http") || ADS.containsMatchIn(u) || (request.isForMainFrame && request.hasGesture())
                    }
                    override fun onPageFinished(view: WebView?, u: String?) {
                        if (clicking) return
                        clicking = true
                        handler.postDelayed({ click(0) }, 1500)
                    }
                }
                handler.postDelayed({ finish() }, timeoutMs)
                if (referer != null) wv.loadUrl(url, mapOf("Referer" to referer)) else wv.loadUrl(url)
            }
        }
    }

    /** Bekleyen işleri kısaltmak için: yakalanan istek bir video listesi mi (ad olarak)? */
    fun firstVideo(hits: List<Hit>): Hit? = hits.firstOrNull { isVideo(it.url) }
}
