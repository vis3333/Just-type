package `in`.vishalrana.justtype.engine

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import org.json.JSONArray
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.Collections
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicInteger

/**
 * Lightweight, key-free HTTPS suggestion engine backed by Datamuse with local LRU caching.
 * Only sends sanitized word tokens (never emails, numbers, URLs, passwords, or incognito input).
 */
class OnlineSuggestionEngine(context: Context) {

    private val appContext = context.applicationContext
    private val executor = Executors.newSingleThreadExecutor { runnable ->
        Thread(runnable, "justtype-online-sug").apply { isDaemon = true }
    }
    private val requestSeq = AtomicInteger(0)

    private val cache: MutableMap<String, List<String>> = Collections.synchronizedMap(
        object : LinkedHashMap<String, List<String>>(256, 0.75f, true) {
            override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, List<String>>?): Boolean {
                return size > 250
            }
        }
    )

    private val safeWordRegex = Regex("^[a-zA-Z][a-zA-Z'-]{1,23}$")

    fun getCached(langId: String, currentWord: String, prevWord: String): List<String>? {
        val key = buildCacheKey(langId, currentWord, prevWord) ?: return null
        return cache[key]
    }

    fun fetchSuggestions(
        langId: String,
        currentWord: String,
        prevWord: String,
        onResult: (List<String>) -> Unit,
    ) {
        if (langId != "en" && langId != "hinglish") return
        val cur = currentWord.trim().lowercase()
        val prev = prevWord.trim().lowercase()
        val hasCur = cur.length >= 2 && safeWordRegex.matches(cur)
        val hasPrev = prev.length >= 2 && safeWordRegex.matches(prev)
        if (!hasCur && !hasPrev) return

        val key = buildCacheKey(langId, cur, prev) ?: return
        cache[key]?.let { cached ->
            onResult(cached)
            return
        }

        if (!hasInternetConnection()) return

        val seq = requestSeq.incrementAndGet()
        executor.execute {
            if (seq != requestSeq.get()) return@execute
            try {
                val results = mutableListOf<String>()
                if (hasCur && hasPrev) {
                    val encPrev = URLEncoder.encode(prev, "UTF-8")
                    val encCur = URLEncoder.encode(cur, "UTF-8")
                    results.addAll(queryWordList("https://api.datamuse.com/words?lc=$encPrev&sp=$encCur*&max=5"))
                }
                if (results.size < 3 && hasCur) {
                    val encCur = URLEncoder.encode(cur, "UTF-8")
                    for (w in queryWordList("https://api.datamuse.com/sug?s=$encCur&max=5")) {
                        if (results.none { it.equals(w, ignoreCase = true) }) results.add(w)
                    }
                } else if (results.isEmpty() && hasPrev) {
                    val encPrev = URLEncoder.encode(prev, "UTF-8")
                    results.addAll(queryWordList("https://api.datamuse.com/words?lc=$encPrev&max=5"))
                }
                if (results.size < 3) {
                    val q = when {
                        hasPrev && hasCur -> "$prev $cur"
                        hasCur -> cur
                        else -> "$prev "
                    }
                    for (w in queryGoogleSuggest(q, prev, cur)) {
                        if (results.none { it.equals(w, ignoreCase = true) }) results.add(w)
                    }
                }

                val clean = results
                    .map { it.trim() }
                    .filter { it.length in 2..24 && !it.contains(" ") }
                    .distinctBy { it.lowercase() }
                    .take(4)

                if (clean.isNotEmpty()) {
                    cache[key] = clean
                    if (seq == requestSeq.get()) {
                        onResult(clean)
                    }
                }
            } catch (_: Exception) {
                // Network failure gracefully falls back to local dictionary predictions
            }
        }
    }

    fun cancelPending() {
        requestSeq.incrementAndGet()
    }

    fun clearCache() {
        cache.clear()
    }

    fun shutdown() {
        cancelPending()
        executor.shutdownNow()
    }

    private fun buildCacheKey(langId: String, currentWord: String, prevWord: String): String? {
        if (langId != "en" && langId != "hinglish") return null
        val c = currentWord.trim().lowercase()
        val p = prevWord.trim().lowercase()
        if (c.length < 2 && p.length < 2) return null
        return "$langId|$p|$c"
    }

    private fun hasInternetConnection(): Boolean {
        val cm = appContext.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return false
        val network = cm.activeNetwork ?: return false
        val caps = cm.getNetworkCapabilities(network) ?: return false
        return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) &&
            caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED)
    }

    private fun queryWordList(urlString: String): List<String> {
        val conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 1600
            readTimeout = 1800
            useCaches = true
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "JustTypeKeyboard/1.0")
        }
        return try {
            if (conn.responseCode != HttpURLConnection.HTTP_OK) return emptyList()
            val body = BufferedReader(InputStreamReader(conn.inputStream, Charsets.UTF_8)).use { reader ->
                val sb = StringBuilder()
                val buf = CharArray(1024)
                var total = 0
                while (total < 16_384) {
                    val read = reader.read(buf)
                    if (read == -1) break
                    sb.append(buf, 0, read)
                    total += read
                }
                sb.toString()
            }
            val arr = JSONArray(body)
            buildList {
                for (i in 0 until arr.length()) {
                    val word = arr.optJSONObject(i)?.optString("word").orEmpty().trim()
                    if (word.isNotEmpty()) add(word)
                }
            }
        } finally {
            conn.disconnect()
        }
    }

    private fun queryGoogleSuggest(query: String, prev: String, cur: String): List<String> {
        val enc = URLEncoder.encode(query, "UTF-8")
        val urlString = "https://suggestqueries.google.com/complete/search?client=firefox&q=$enc"
        val conn = (URL(urlString).openConnection() as HttpURLConnection).apply {
            requestMethod = "GET"
            connectTimeout = 1400
            readTimeout = 1600
            useCaches = true
            setRequestProperty("Accept", "application/json")
            setRequestProperty("User-Agent", "JustTypeKeyboard/1.0")
        }
        return try {
            if (conn.responseCode != HttpURLConnection.HTTP_OK) return emptyList()
            val body = BufferedReader(InputStreamReader(conn.inputStream, Charsets.UTF_8)).use { reader ->
                val sb = StringBuilder()
                val buf = CharArray(1024)
                var total = 0
                while (total < 16_384) {
                    val read = reader.read(buf)
                    if (read == -1) break
                    sb.append(buf, 0, read)
                    total += read
                }
                sb.toString()
            }
            val outer = JSONArray(body)
            val list = outer.optJSONArray(1) ?: return emptyList()
            val out = mutableListOf<String>()
            val prefix = if (prev.isNotEmpty() && cur.isNotEmpty()) "$prev $cur" else if (prev.isNotEmpty()) "$prev " else cur
            for (i in 0 until list.length()) {
                val phrase = list.optString(i).trim().lowercase()
                if (!phrase.startsWith(prefix.lowercase())) continue
                val tokens = phrase.split(Regex("\\s+"))
                val candidate = if (cur.isEmpty() && prev.isNotEmpty() && tokens.size >= 2) {
                    tokens[1]
                } else if (cur.isNotEmpty() && prev.isNotEmpty() && tokens.size >= 2) {
                    tokens[1]
                } else {
                    tokens.firstOrNull().orEmpty()
                }
                if (safeWordRegex.matches(candidate) && out.none { it.equals(candidate, ignoreCase = true) }) {
                    out.add(candidate)
                }
                if (out.size >= 4) break
            }
            out
        } finally {
            conn.disconnect()
        }
    }
}
