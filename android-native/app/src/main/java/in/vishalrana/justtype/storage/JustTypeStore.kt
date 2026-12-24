package `in`.vishalrana.justtype.storage

import android.content.Context
import android.content.SharedPreferences
import `in`.vishalrana.justtype.data.*
import org.json.JSONArray
import org.json.JSONObject

class JustTypeStore(context: Context) {
    private val prefs: SharedPreferences =
        context.applicationContext.getSharedPreferences("just_type_offline_store", Context.MODE_PRIVATE)

    fun loadSettings(): KeyboardSettings {
        val raw = prefs.getString("settings", null) ?: return KeyboardSettings()
        return try {
            val o = JSONObject(raw)
            val langsJson = o.optJSONArray("enabledLanguages")
            val enabledLangs = if (langsJson != null && langsJson.length() > 0) {
                (0 until langsJson.length()).map { langsJson.getString(it) }
            } else listOf("en", "hinglish", "hi", "pa")
            KeyboardSettings(
                themeId = o.optString("themeId", "one-ui-slate"),
                layoutId = o.optString("layoutId", "samsung-one-ui"),
                activeLanguage = o.optString("activeLanguage", "en"),
                enabledLanguages = enabledLangs,
                showNumberRow = o.optBoolean("showNumberRow", true),
                showSecondaryHints = o.optBoolean("showSecondaryHints", true),
                showToolbar = o.optBoolean("showToolbar", true),
                showToolbarThemeIcon = o.optBoolean("showToolbarThemeIcon", true),
                showToolbarEmojiIcon = o.optBoolean("showToolbarEmojiIcon", true),
                showPredictions = o.optBoolean("showPredictions", true),
                showCursorRow = o.optBoolean("showCursorRow", false),
                gestureTyping = o.optBoolean("gestureTyping", true),
                gestureTrailWidthDp = o.optDouble("gestureTrailWidthDp", 5.0).toFloat(),
                spacebarCursorSwipe = o.optBoolean("spacebarCursorSwipe", true),
                backspaceWordSwipe = o.optBoolean("backspaceWordSwipe", true),
                autoCapitalize = o.optBoolean("autoCapitalize", true),
                doubleSpacePeriod = o.optBoolean("doubleSpacePeriod", true),
                autoCorrect = o.optBoolean("autoCorrect", false),
                soundProfile = SoundProfile.entries.firstOrNull { it.name == o.optString("soundProfile") } ?: SoundProfile.CRISP,
                soundVolume = o.optDouble("soundVolume", 0.45).toFloat(),
                hapticsEnabled = o.optBoolean("hapticsEnabled", true),
                hapticMs = o.optInt("hapticMs", 14),
                keyPopupPreview = o.optBoolean("keyPopupPreview", true),
                keyHeightDp = o.optDouble("keyHeightDp", 50.0).toFloat(),
                horizontalPaddingDp = o.optInt("horizontalPaddingDp", 5).coerceIn(0, 24),
                bottomGesturePaddingDp = o.optInt("bottomGesturePaddingDp", 6).coerceIn(0, 40),
                longPressSettingsTarget = LongPressSettingsTarget.entries.firstOrNull { it.name == o.optString("longPressSettingsTarget") } ?: LongPressSettingsTarget.OFF,
                longPressSettingsDelayMs = o.optInt("longPressSettingsDelayMs", 550).coerceIn(350, 900),
                keyboardMode = KeyboardMode.entries.firstOrNull { it.name == o.optString("keyboardMode") } ?: KeyboardMode.STANDARD,
                activeFontStyle = FontStyleId.entries.firstOrNull { it.name == o.optString("activeFontStyle") } ?: FontStyleId.NORMAL,
                incognitoMode = o.optBoolean("incognitoMode", false),
                flowTone = FlowTone.entries.firstOrNull { it.name == o.optString("flowTone") } ?: FlowTone.NATURAL,
                voiceSmartCleanup = o.optBoolean("voiceSmartCleanup", true),
                voiceAutoPunctuate = o.optBoolean("voiceAutoPunctuate", true),
                voiceWhisperMode = o.optBoolean("voiceWhisperMode", false),
                voiceLanguage = o.optString("voiceLanguage", "auto"),
                floatingBubbleEnabled = o.optBoolean("floatingBubbleEnabled", false),
                showToolbarMicIcon = o.optBoolean("showToolbarMicIcon", true),
                onlineSuggestionsEnabled = o.optBoolean("onlineSuggestionsEnabled", true),
                onlineVoiceEnabled = o.optBoolean("onlineVoiceEnabled", true),
            )
        } catch (_: Exception) {
            KeyboardSettings()
        }
    }

    fun saveSettings(s: KeyboardSettings) {
        val o = JSONObject().apply {
            put("themeId", s.themeId)
            put("layoutId", s.layoutId)
            put("activeLanguage", s.activeLanguage)
            put("enabledLanguages", JSONArray(s.enabledLanguages))
            put("showNumberRow", s.showNumberRow)
            put("showSecondaryHints", s.showSecondaryHints)
            put("showToolbar", s.showToolbar)
            put("showToolbarThemeIcon", s.showToolbarThemeIcon)
            put("showToolbarEmojiIcon", s.showToolbarEmojiIcon)
            put("showPredictions", s.showPredictions)
            put("showCursorRow", s.showCursorRow)
            put("gestureTyping", s.gestureTyping)
            put("gestureTrailWidthDp", s.gestureTrailWidthDp.toDouble())
            put("spacebarCursorSwipe", s.spacebarCursorSwipe)
            put("backspaceWordSwipe", s.backspaceWordSwipe)
            put("autoCapitalize", s.autoCapitalize)
            put("doubleSpacePeriod", s.doubleSpacePeriod)
            put("autoCorrect", s.autoCorrect)
            put("soundProfile", s.soundProfile.name)
            put("soundVolume", s.soundVolume.toDouble())
            put("hapticsEnabled", s.hapticsEnabled)
            put("hapticMs", s.hapticMs)
            put("keyPopupPreview", s.keyPopupPreview)
            put("keyHeightDp", s.keyHeightDp.toDouble())
            put("horizontalPaddingDp", s.horizontalPaddingDp.coerceIn(0, 24))
            put("bottomGesturePaddingDp", s.bottomGesturePaddingDp.coerceIn(0, 40))
            put("longPressSettingsTarget", s.longPressSettingsTarget.name)
            put("longPressSettingsDelayMs", s.longPressSettingsDelayMs.coerceIn(350, 900))
            put("keyboardMode", s.keyboardMode.name)
            put("activeFontStyle", s.activeFontStyle.name)
            put("incognitoMode", s.incognitoMode)
            put("flowTone", s.flowTone.name)
            put("voiceSmartCleanup", s.voiceSmartCleanup)
            put("voiceAutoPunctuate", s.voiceAutoPunctuate)
            put("voiceWhisperMode", s.voiceWhisperMode)
            put("voiceLanguage", s.voiceLanguage)
            put("floatingBubbleEnabled", s.floatingBubbleEnabled)
            put("showToolbarMicIcon", s.showToolbarMicIcon)
            put("onlineSuggestionsEnabled", s.onlineSuggestionsEnabled)
            put("onlineVoiceEnabled", s.onlineVoiceEnabled)
        }
        prefs.edit().putString("settings", o.toString()).apply()
    }

    fun loadCustomThemes(): List<KeyboardTheme> {
        val raw = prefs.getString("custom_themes", null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                KeyboardTheme(
                    id = o.getString("id"),
                    name = o.getString("name"),
                    family = "Custom",
                    isDark = o.optBoolean("isDark", false),
                    isBuiltIn = false,
                    background = o.getInt("background"),
                    toolbarBg = o.getInt("toolbarBg"),
                    keyBg = o.getInt("keyBg"),
                    keyPressedBg = o.getInt("keyPressedBg"),
                    keyText = o.getInt("keyText"),
                    keySecondaryText = o.getInt("keySecondaryText"),
                    specialKeyBg = o.getInt("specialKeyBg"),
                    specialKeyText = o.getInt("specialKeyText"),
                    accentBg = o.getInt("accentBg"),
                    accentText = o.getInt("accentText"),
                    borderColor = o.optInt("borderColor", 0),
                    borderWidthDp = o.optDouble("borderWidthDp", 1.0).toFloat(),
                    keyRadiusDp = o.optDouble("keyRadiusDp", 9.0).toFloat(),
                    keyGapDp = o.optDouble("keyGapDp", 4.5).toFloat(),
                    keyElevationDp = o.optDouble("keyElevationDp", 1.0).toFloat(),
                    gestureColor = o.getInt("gestureColor"),
                    useMonoFont = o.optBoolean("useMonoFont", false),
                )
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun saveCustomThemes(themes: List<KeyboardTheme>) {
        val arr = JSONArray()
        for (t in themes) {
            arr.put(JSONObject().apply {
                put("id", t.id)
                put("name", t.name)
                put("isDark", t.isDark)
                put("background", t.background)
                put("toolbarBg", t.toolbarBg)
                put("keyBg", t.keyBg)
                put("keyPressedBg", t.keyPressedBg)
                put("keyText", t.keyText)
                put("keySecondaryText", t.keySecondaryText)
                put("specialKeyBg", t.specialKeyBg)
                put("specialKeyText", t.specialKeyText)
                put("accentBg", t.accentBg)
                put("accentText", t.accentText)
                put("borderColor", t.borderColor)
                put("borderWidthDp", t.borderWidthDp.toDouble())
                put("keyRadiusDp", t.keyRadiusDp.toDouble())
                put("keyGapDp", t.keyGapDp.toDouble())
                put("keyElevationDp", t.keyElevationDp.toDouble())
                put("gestureColor", t.gestureColor)
                put("useMonoFont", t.useMonoFont)
            })
        }
        prefs.edit().putString("custom_themes", arr.toString()).apply()
    }

    fun loadSnippets(): List<SnippetItem> {
        val raw = prefs.getString("snippets", null)
        if (raw == null) {
            return listOf(
                SnippetItem("sn-1", "omw", "On my way! Reaching in 10 minutes."),
                SnippetItem("sn-2", "sig", "Sent with Just Type — Made in India"),
                SnippetItem("sn-3", "gm", "Good morning! Have a great day ahead."),
                SnippetItem("sn-4", "namaste", "Namaste! Kaise hain aap?"),
            )
        }
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                SnippetItem(o.getString("id"), o.getString("trigger"), o.getString("expansion"))
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun saveSnippets(items: List<SnippetItem>) {
        val arr = JSONArray()
        items.forEach { sn ->
            arr.put(JSONObject().apply {
                put("id", sn.id); put("trigger", sn.trigger); put("expansion", sn.expansion)
            })
        }
        prefs.edit().putString("snippets", arr.toString()).apply()
    }

    fun loadClips(): List<ClipboardItem> {
        val raw = prefs.getString("clips", null) ?: return listOf(
            ClipboardItem("cl-1", "Just Type — Offline keyboard by Vishal Rana, Made in India.", pinned = true)
        )
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                ClipboardItem(o.getString("id"), o.getString("text"), o.optBoolean("pinned", false), o.optLong("createdAt", 0L))
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun saveClips(items: List<ClipboardItem>) {
        val arr = JSONArray()
        items.take(30).forEach { c ->
            arr.put(JSONObject().apply {
                put("id", c.id); put("text", c.text); put("pinned", c.pinned); put("createdAt", c.createdAt)
            })
        }
        prefs.edit().putString("clips", arr.toString()).apply()
    }

    fun loadUserWords(): Map<String, Int> {
        val raw = prefs.getString("user_words", null) ?: return emptyMap()
        return try {
            val o = JSONObject(raw)
            val map = mutableMapOf<String, Int>()
            o.keys().forEach { k -> map[k] = o.optInt(k, 1) }
            map
        } catch (_: Exception) {
            emptyMap()
        }
    }

    fun saveUserWords(words: Map<String, Int>) {
        val o = JSONObject()
        words.entries.sortedByDescending { it.value }.take(400).forEach { o.put(it.key, it.value) }
        prefs.edit().putString("user_words", o.toString()).apply()
    }

    fun learnWord(word: String, incognito: Boolean) {
        if (incognito) return
        val clean = word.trim()
        if (clean.length < 2 || clean.any { it.isDigit() }) return
        val map = loadUserWords().toMutableMap()
        map[clean] = (map[clean] ?: 0) + 1
        saveUserWords(map)
    }

    fun clearUserWords() {
        prefs.edit().remove("user_words").apply()
    }

    fun loadPersonalVocab(): List<String> {
        val raw = prefs.getString("personal_vocab", null)
            ?: return listOf("Just Type", "Vishal Rana", "Hinglish", "iOS", "AMOLED")
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).mapNotNull { i -> arr.optString(i).trim().takeIf { it.isNotEmpty() } }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun savePersonalVocab(items: List<String>) {
        val arr = JSONArray()
        items.map { it.trim() }.filter { it.isNotEmpty() }.distinctBy { it.lowercase() }.forEach { arr.put(it) }
        prefs.edit().putString("personal_vocab", arr.toString()).apply()
    }

    fun loadDictationHistory(): List<DictationEntry> {
        val raw = prefs.getString("dictation_history", null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).map { i ->
                val o = arr.getJSONObject(i)
                DictationEntry(
                    id = o.optString("id", "dict-$i"),
                    raw = o.optString("raw", ""),
                    cleaned = o.optString("cleaned", ""),
                    tone = FlowTone.entries.firstOrNull { it.name == o.optString("tone") } ?: FlowTone.NATURAL,
                    whisper = o.optBoolean("whisper", false),
                    fillersRemoved = o.optInt("fillersRemoved", 0),
                    correctionsApplied = o.optInt("correctionsApplied", 0),
                    createdAt = o.optLong("createdAt", 0L),
                )
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun saveDictationHistory(items: List<DictationEntry>) {
        val arr = JSONArray()
        items.take(40).forEach { d ->
            arr.put(JSONObject().apply {
                put("id", d.id)
                put("raw", d.raw)
                put("cleaned", d.cleaned)
                put("tone", d.tone.name)
                put("whisper", d.whisper)
                put("fillersRemoved", d.fillersRemoved)
                put("correctionsApplied", d.correctionsApplied)
                put("createdAt", d.createdAt)
            })
        }
        prefs.edit().putString("dictation_history", arr.toString()).apply()
    }

    fun loadRecentEmojis(): List<String> {
        val raw = prefs.getString("recent_emojis", null) ?: return EmojiCatalog.defaultRecent
        return try {
            val arr = JSONArray(raw)
            (0 until arr.length()).mapNotNull { i -> arr.optString(i).takeIf { it.isNotEmpty() } }
                .ifEmpty { EmojiCatalog.defaultRecent }
        } catch (_: Exception) {
            EmojiCatalog.defaultRecent
        }
    }

    fun saveRecentEmojis(items: List<String>) {
        val arr = JSONArray()
        items.distinct().take(48).forEach { arr.put(it) }
        prefs.edit().putString("recent_emojis", arr.toString()).apply()
    }
}
