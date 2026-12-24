package `in`.vishalrana.justtype.engine

import `in`.vishalrana.justtype.data.KeyHitRect
import `in`.vishalrana.justtype.data.LanguagePack
import `in`.vishalrana.justtype.data.Languages
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min

data class GesturePoint(val x: Float, val y: Float)

object PredictionEngine {
    private fun levenshtein(a: String, b: String): Int {
        if (a.isEmpty()) return b.length
        if (b.isEmpty()) return a.length
        val dp = IntArray(b.length + 1) { it }
        for (i in 1..a.length) {
            var prev = dp[0]
            dp[0] = i
            for (j in 1..b.length) {
                val tmp = dp[j]
                val cost = if (a[i - 1] == b[j - 1]) 0 else 1
                dp[j] = min(min(dp[j] + 1, dp[j - 1] + 1), prev + cost)
                prev = tmp
            }
        }
        return dp[b.length]
    }

    fun getPredictions(
        lang: LanguagePack,
        currentWord: String,
        prevWord: String,
        userWords: Map<String, Int>,
        limit: Int = 4,
        personalVocab: List<String> = emptyList(),
    ): List<String> {
        val lower = currentWord.trim().lowercase()
        if (lower.isEmpty()) {
            val next = lang.bigrams[prevWord.lowercase()]
            if (!next.isNullOrEmpty()) return next.take(limit)
            return lang.dictionary.take(limit)
        }

        val scored = mutableListOf<Pair<String, Double>>()
        val seen = mutableSetOf<String>()

        fun push(word: String, score: Double) {
            val key = word.lowercase()
            if (seen.add(key)) scored.add(word to score)
        }

        if (lang.id == "hinglish") {
            Languages.hinglishToDevanagari[lower]?.let { push(it, 1200.0) }
        }

        for (term in personalVocab) {
            val t = term.trim()
            val tl = t.lowercase()
            if (t.isEmpty()) continue
            when {
                tl == lower -> push(t, 1300.0)
                tl.startsWith(lower) -> push(t, 1080.0 - (tl.length - lower.length) * 3)
                lower.length >= 2 && abs(tl.length - lower.length) <= 2 -> {
                    val d = levenshtein(lower, tl)
                    if (d <= if (lower.length <= 4) 1 else 2) {
                        push(t, 920.0 - d * 100)
                    }
                }
            }
        }

        for ((w, count) in userWords) {
            val wl = w.lowercase()
            if (wl.startsWith(lower)) {
                push(w, 800.0 + min(200, count * 20) - (wl.length - lower.length) * 4)
            }
        }

        lang.dictionary.forEachIndexed { idx, w ->
            val wl = w.lowercase()
            val freqBoost = max(0.0, 140.0 - idx * 0.6)
            when {
                wl == lower -> push(w, 950.0 + freqBoost)
                wl.startsWith(lower) -> push(w, 550.0 + freqBoost - (wl.length - lower.length) * 6)
                lower.length >= 2 && abs(wl.length - lower.length) <= 2 -> {
                    val d = levenshtein(lower, wl)
                    if (d <= if (lower.length <= 4) 1 else 2) {
                        push(w, 320.0 + freqBoost - d * 110)
                    }
                }
            }
        }

        return scored.sortedByDescending { it.second }.take(limit).map { it.first }
    }

    fun decodeGesturePath(
        points: List<GesturePoint>,
        rects: List<KeyHitRect>,
        lang: LanguagePack,
        userWords: Map<String, Int>,
        personalVocab: List<String> = emptyList(),
    ): List<String> {
        if (points.size < 2 || rects.isEmpty()) return emptyList()
        val keyByChar = mutableMapOf<String, KeyHitRect>()
        for (r in rects) {
            keyByChar[r.key.value.lowercase()] = r
        }

        val startPt = points.first()
        val endPt = points.last()
        val sampleCount = 14
        val resampled = List(sampleCount) { i ->
            val t = i.toFloat() / (sampleCount - 1) * (points.size - 1)
            val idx = t.toInt()
            val frac = t - idx
            val p1 = points[idx]
            val p2 = points[min(points.lastIndex, idx + 1)]
            GesturePoint(p1.x + (p2.x - p1.x) * frac, p1.y + (p2.y - p1.y) * frac)
        }

        val pool = (lang.dictionary + userWords.keys + personalVocab.map { it.trim() }.filter { it.isNotEmpty() && !it.contains(" ") }).toSet()
        val matches = mutableListOf<Pair<String, Float>>()

        for (rawWord in pool) {
            val w = rawWord.lowercase()
            if (w.length < 2) continue
            val wStart = keyByChar[w.first().toString()] ?: continue
            val wEnd = keyByChar[w.last().toString()] ?: continue
            val maxAnchor = max(wStart.width, wStart.height) * 2.2f
            val startDist = hypot(startPt.x - wStart.cx, startPt.y - wStart.cy)
            val endDist = hypot(endPt.x - wEnd.cx, endPt.y - wEnd.cy)
            if (startDist > maxAnchor || endDist > maxAnchor) continue

            val ideal = mutableListOf<GesturePoint>()
            var valid = true
            for (ch in w) {
                val k = keyByChar[ch.toString()]
                if (k == null) { valid = false; break }
                ideal.add(GesturePoint(k.cx, k.cy))
            }
            if (!valid || ideal.isEmpty()) continue

            var shapeErr = 0f
            for (i in 0 until sampleCount) {
                val t = i.toFloat() / (sampleCount - 1) * (ideal.size - 1)
                val idx = t.toInt()
                val frac = t - idx
                val a = ideal[idx]
                val b = ideal[min(ideal.lastIndex, idx + 1)]
                val ix = a.x + (b.x - a.x) * frac
                val iy = a.y + (b.y - a.y) * frac
                shapeErr += hypot(resampled[i].x - ix, resampled[i].y - iy)
            }
            val score = (shapeErr / sampleCount) + startDist * 0.45f + endDist * 0.45f - (userWords[rawWord] ?: 0) * 8f
            matches.add(rawWord to score)
        }
        return matches.sortedBy { it.second }.take(4).map { it.first }
    }
}
