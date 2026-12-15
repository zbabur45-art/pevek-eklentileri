package com.pevek.core

/**
 * Sayfadaki schema.org (JSON-LD) verisinden film/dizi bilgisi. Sitelerin çoğu bunu arama motorları için
 * koyar; seçici bulamadığında yedek kaynak olarak kullanılır. Nuvio motorundaki pevekLd ile aynı mantık.
 */
data class LdInfo(
    val title: String? = null,
    val poster: String? = null,
    val plot: String? = null,
    val year: Int? = null,
    val tags: List<String> = emptyList(),
    val actors: List<String> = emptyList(),
    val rating: Double? = null,
    val duration: Int? = null,
    val trailer: String? = null,
)

object Meta {
    private val TYPES = Regex("^(Movie|TVSeries|TVSeason|TVEpisode|Episode|VideoObject|CreativeWork|CreativeWorkSeries)$", RegexOption.IGNORE_CASE)
    private val YEAR = Regex("(19|20)\\d{2}")
    private val ISO_DUR = Regex("^P(?:\\d+D)?T?(?:(\\d+)H)?(?:(\\d+)M)?(?:(\\d+)S)?$", RegexOption.IGNORE_CASE)
    private val NUM = Regex("\\d+(?:[.,]\\d+)?")

    /** JSON-LD betiklerinin metinlerinden ilk uygun nesneyi çıkarır. */
    fun ld(scripts: List<String>): LdInfo? {
        for (s in scripts) {
            val root = runCatching { MiniJson.parse(s.trim()) }.getOrNull() ?: continue
            val obj = find(root, 0) ?: continue
            return LdInfo(
                title = str(obj["name"]),
                poster = image(obj["image"]) ?: image(obj["thumbnailUrl"]),
                plot = str(obj["description"]),
                year = listOf("datePublished", "dateCreated", "startDate", "uploadDate").firstNotNullOfOrNull { k ->
                    str(obj[k])?.let { YEAR.find(it)?.value?.toIntOrNull() }
                },
                tags = strings(obj["genre"]).take(12),
                actors = names(obj["actor"] ?: obj["actors"]).take(20),
                rating = (obj["aggregateRating"] as? Map<*, *>)?.let { r ->
                    rating(str(r["ratingValue"]), str(r["bestRating"]))
                },
                duration = str(obj["duration"])?.let { duration(it) },
                trailer = (obj["trailer"] as? Map<*, *>)?.let { t -> str(t["embedUrl"]) ?: str(t["url"]) } ?: str(obj["trailer"]),
            )
        }
        return null
    }

    private fun find(n: Any?, depth: Int): Map<*, *>? {
        if (depth > 4) return null
        when (n) {
            is Map<*, *> -> {
                val t = n["@type"]
                val types = if (t is List<*>) t.mapNotNull { it?.toString() } else listOfNotNull(t?.toString())
                if (types.any { TYPES.matches(it) }) return n
                (n["@graph"] as? List<*>)?.forEach { c -> find(c, depth + 1)?.let { return it } }
                n["mainEntity"]?.let { c -> find(c, depth + 1)?.let { return it } }
            }
            is List<*> -> n.forEach { c -> find(c, depth + 1)?.let { return it } }
        }
        return null
    }

    private fun str(v: Any?): String? = when (v) {
        is String -> v.trim().takeIf { it.isNotEmpty() }
        is Number -> v.toString()
        else -> null
    }

    private fun strings(v: Any?): List<String> = when (v) {
        is List<*> -> v.mapNotNull { str(it) }
        else -> listOfNotNull(str(v)).flatMap { it.split(',') }.map { it.trim() }.filter { it.isNotEmpty() }
    }

    private fun names(v: Any?): List<String> = when (v) {
        is List<*> -> v.flatMap { names(it) }
        is Map<*, *> -> listOfNotNull(str(v["name"]))
        else -> strings(v)
    }

    private fun image(v: Any?): String? = when (v) {
        is String -> v.takeIf { it.startsWith("http") || it.startsWith("/") }
        is Map<*, *> -> str(v["url"]) ?: str(v["contentUrl"])
        is List<*> -> v.firstNotNullOfOrNull { image(it) }
        else -> null
    }

    /** "7.8", "78" (100 üzerinden), "4,2" (5 üzerinden, best=5) → 10 üzerinden puan. */
    fun rating(value: String?, best: String? = null): Double? {
        val v = value?.let { NUM.find(it)?.value?.replace(',', '.')?.toDoubleOrNull() } ?: return null
        val b = best?.let { NUM.find(it)?.value?.replace(',', '.')?.toDoubleOrNull() }
        val r = when {
            b != null && b > 0 -> v / b * 10
            v > 10 && v <= 100 -> v / 10
            else -> v
        }
        return if (r > 0 && r <= 10) Math.round(r * 10) / 10.0 else null
    }

    /** "PT1H30M", "120 dk", "1 sa 45 dk", "95 min" → dakika. */
    fun duration(text: String): Int? {
        val t = text.trim()
        ISO_DUR.find(t)?.let { m ->
            val h = m.groupValues[1].toIntOrNull() ?: 0
            val mi = m.groupValues[2].toIntOrNull() ?: 0
            return (h * 60 + mi).takeIf { it > 0 }
        }
        val h = Regex("(\\d+)\\s*(?:h|sa|saat|hour|std|ساعة)", RegexOption.IGNORE_CASE).find(t)?.groupValues?.get(1)?.toIntOrNull() ?: 0
        val m = Regex("(\\d+)\\s*(?:m|dk|dak|min|мин|دقيقة)", RegexOption.IGNORE_CASE).find(t)?.groupValues?.get(1)?.toIntOrNull()
        if (h > 0 || m != null) return (h * 60 + (m ?: 0)).takeIf { it in 1..900 }
        return Regex("^\\d{2,3}$").find(t)?.value?.toIntOrNull()?.takeIf { it in 10..900 }
    }

    /**
     * JSON yanıtını aranabilir HTML'e çevirir; JSON değilse null.
     * - İçinde HTML parçası olan metinler (`{"results":["<a href=…>…</a>"]}`) olduğu gibi eklenir.
     * - Adres ve ad alanı olan nesneler (`{"title":…,"url":…,"poster":…}`) karta dönüşür:
     *   `<div class="pevek-item"><a href="…" title="…">…</a><img src="…"><span class="year">…</span></div>`
     */
    fun jsonToHtml(body: String): String? {
        val t = body.trimStart().removePrefix("\uFEFF")
        if (!(t.startsWith("{") || t.startsWith("["))) return null
        val root = runCatching { MiniJson.parse(t) }.getOrNull() ?: return null
        val sb = StringBuilder()
        fun esc(x: String) = x.replace("&", "&amp;").replace("\"", "&quot;").replace("<", "&lt;").replace(">", "&gt;")
        fun str(m: Map<*, *>, keys: List<String>): String? {
            for (k in keys) {
                val v = m[k]
                if (v is String && v.isNotBlank()) return v
                if (v is Number) return if (v is Double && v % 1.0 == 0.0 && !v.isInfinite()) v.toLong().toString() else v.toString()
            }
            return null
        }
        fun walk(v: Any?, depth: Int) {
            if (depth > 8) return
            when (v) {
                is String -> if (HTML_FRAG.containsMatchIn(v)) sb.append(v).append('\n')
                is List<*> -> v.forEach { walk(it, depth + 1) }
                is Map<*, *> -> {
                    val url = str(v, JSON_URL)
                    val title = str(v, JSON_TITLE)
                    if (url != null && title != null && !HTML_FRAG.containsMatchIn(title)) {
                        sb.append("<div class=\"pevek-item\"><a href=\"").append(esc(url)).append("\" title=\"").append(esc(title)).append("\">")
                            .append(esc(title)).append("</a>")
                        str(v, JSON_POSTER)?.let { sb.append("<img src=\"").append(esc(it)).append("\" alt=\"").append(esc(title)).append("\">") }
                        str(v, JSON_YEAR)?.let { sb.append("<span class=\"year\">").append(esc(it)).append("</span>") }
                        str(v, JSON_TYPE)?.let { sb.append("<span class=\"type\">").append(esc(it)).append("</span>") }
                        sb.append("</div>\n")
                    }
                    v.values.forEach { walk(it, depth + 1) }
                }
            }
        }
        walk(root, 0)
        return "<html><body>$sb</body></html>"
    }

    private val HTML_FRAG = Regex("<(a|div|li|article|img|span|ul|section)[\\s>]", RegexOption.IGNORE_CASE)
    private val JSON_URL = listOf("url", "link", "href", "permalink", "page_url", "watch_url")
    private val JSON_TITLE = listOf("title", "name", "baslik", "original_title", "label", "post_title")
    private val JSON_POSTER = listOf("poster", "poster_url", "image", "img", "thumbnail", "thumb", "cover", "featured_image", "poster_path")
    private val JSON_YEAR = listOf("year", "yil", "release_date", "first_air_date", "date")
    private val JSON_TYPE = listOf("type", "media_type", "tur")
}
