package `in`.vishalrana.justtype.ime

import android.Manifest
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.inputmethodservice.InputMethodService
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.text.InputType
import android.view.KeyEvent
import android.view.View
import android.view.inputmethod.EditorInfo
import androidx.core.content.ContextCompat
import `in`.vishalrana.justtype.MainActivity
import `in`.vishalrana.justtype.data.*
import `in`.vishalrana.justtype.engine.FeedbackEngine
import `in`.vishalrana.justtype.engine.FlowEngine
import `in`.vishalrana.justtype.engine.OnlineSuggestionEngine
import `in`.vishalrana.justtype.engine.PredictionEngine
import `in`.vishalrana.justtype.storage.JustTypeStore

class JustTypeInputMethodService : InputMethodService(), KeyboardView.Listener {

    private lateinit var store: JustTypeStore
    private lateinit var feedback: FeedbackEngine
    private lateinit var onlineSuggestions: OnlineSuggestionEngine
    private var keyboardView: KeyboardView? = null
    private var settings: KeyboardSettings = KeyboardSettings()
    private var customThemes: List<KeyboardTheme> = emptyList()
    private var clips: List<ClipboardItem> = emptyList()
    private var snippets: List<SnippetItem> = emptyList()
    private var userWords: MutableMap<String, Int> = mutableMapOf()
    private var personalVocab: List<String> = emptyList()
    private var recentEmojis: List<String> = EmojiCatalog.defaultRecent
    private var dictationHistory: List<DictationEntry> = emptyList()
    private var activeTheme: KeyboardTheme = BuiltInThemes.all.first()
    private var activeLayout: CustomLayout = BuiltInLayouts.all.first()
    private var activeLang: LanguagePack = Languages.byId("en")
    private var currentPreds: List<String> = emptyList()
    private var speechRecognizer: SpeechRecognizer? = null
    private var voiceListening: Boolean = false
    private var voiceStatusText: String = ""
    private val uiHandler = Handler(Looper.getMainLooper())
    private val ioExecutor = java.util.concurrent.Executors.newSingleThreadExecutor { r ->
        Thread(r, "justtype-io").apply { isDaemon = true }
    }
    private var onlineFetchRunnable: Runnable? = null
    private var refreshRunnable: Runnable? = null
    private var lastOnlineKey: String = ""
    private var lastOnlineWords: List<String> = emptyList()
    private var shiftState: Int = 0
    private var isPasswordField: Boolean = false
    private var lastSpaceMs: Long = 0L

    private val clipListener = ClipboardManager.OnPrimaryClipChangedListener {
        if (settings.incognitoMode || isPasswordField) return@OnPrimaryClipChangedListener
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager ?: return@OnPrimaryClipChangedListener
        val text = cm.primaryClip?.getItemAt(0)?.text?.toString()?.trim().orEmpty()
        if (text.isNotEmpty()) {
            val updated = listOf(ClipboardItem("cl-${System.currentTimeMillis()}", text)) +
                clips.filter { it.text != text }
            clips = updated.take(30)
            store.saveClips(clips)
            refreshView()
        }
    }

    override fun onCreate() {
        super.onCreate()
        store = JustTypeStore(this)
        feedback = FeedbackEngine(this)
        onlineSuggestions = OnlineSuggestionEngine(this)
        reloadAll()
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        cm?.addPrimaryClipChangedListener(clipListener)
    }

    override fun onDestroy() {
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        cm?.removePrimaryClipChangedListener(clipListener)
        onlineFetchRunnable?.let { uiHandler.removeCallbacks(it) }
        onlineFetchRunnable = null
        refreshRunnable?.let { uiHandler.removeCallbacks(it) }
        refreshRunnable = null
        onlineSuggestions.shutdown()
        feedback.release()
        ioExecutor.shutdownNow()
        stopVoiceDictation()
        speechRecognizer?.destroy()
        speechRecognizer = null
        super.onDestroy()
    }

    override fun onCreateInputView(): View {
        val kv = KeyboardView(this)
        kv.listener = this
        keyboardView = kv
        refreshView()
        return kv
    }

    override fun onStartInputView(info: EditorInfo?, restarting: Boolean) {
        super.onStartInputView(info, restarting)
        reloadAll()
        val variation = (info?.inputType ?: 0) and InputType.TYPE_MASK_VARIATION
        isPasswordField = variation == InputType.TYPE_TEXT_VARIATION_PASSWORD ||
            variation == InputType.TYPE_TEXT_VARIATION_WEB_PASSWORD ||
            variation == InputType.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD ||
            variation == InputType.TYPE_NUMBER_VARIATION_PASSWORD

        shiftState = if (settings.autoCapitalize && !isPasswordField && shouldCapitalize()) 1 else 0
        refreshView()
    }

    private fun reloadAll() {
        settings = store.loadSettings()
        customThemes = store.loadCustomThemes()
        clips = store.loadClips()
        snippets = store.loadSnippets()
        userWords = store.loadUserWords().toMutableMap()
        personalVocab = store.loadPersonalVocab()
        recentEmojis = store.loadRecentEmojis()
        dictationHistory = store.loadDictationHistory()
        syncCaches()
    }

    private fun syncCaches() {
        activeTheme = BuiltInThemes.byId(settings.themeId, customThemes)
        activeLayout = BuiltInLayouts.byId(settings.layoutId)
        activeLang = Languages.byId(settings.activeLanguage)
    }

    private fun learnWordAsync(word: String) {
        if (settings.incognitoMode || isPasswordField) return
        val clean = word.trim()
        if (clean.length < 2 || clean.any { it.isDigit() }) return
        userWords[clean] = (userWords[clean] ?: 0) + 1
        val snapshot = HashMap(userWords)
        ioExecutor.execute { store.saveUserWords(snapshot) }
    }

    private fun parseWordPair(before: String): Pair<String, String> {
        if (before.isEmpty()) return "" to ""
        var end = before.length
        while (end > 0 && isWordBreak(before[end - 1])) {
            // Trailing separator means cursor is starting a brand-new word
            var pEnd = end
            while (pEnd > 0 && isWordBreak(before[pEnd - 1])) pEnd--
            var pStart = pEnd
            while (pStart > 0 && !isWordBreak(before[pStart - 1])) pStart--
            return "" to before.substring(pStart, pEnd)
        }
        var cStart = end
        while (cStart > 0 && !isWordBreak(before[cStart - 1])) cStart--
        val cur = before.substring(cStart, end)
        var pEnd = cStart
        while (pEnd > 0 && isWordBreak(before[pEnd - 1])) pEnd--
        var pStart = pEnd
        while (pStart > 0 && !isWordBreak(before[pStart - 1])) pStart--
        val prev = before.substring(pStart, pEnd)
        return cur to prev
    }

    private fun isWordBreak(ch: Char): Boolean =
        ch.isWhitespace() || ch == '.' || ch == ',' || ch == '!' || ch == '?' || ch == ';' || ch == ':' || ch == '(' || ch == ')'

    private fun currentWordPair(): Pair<String, String> {
        val ic = currentInputConnection ?: return "" to ""
        val before = ic.getTextBeforeCursor(48, 0)?.toString().orEmpty()
        return parseWordPair(before)
    }

    private fun shouldCapitalize(): Boolean {
        val ic = currentInputConnection ?: return false
        val before = ic.getTextBeforeCursor(3, 0)?.toString().orEmpty()
        return before.isEmpty() || before.endsWith("\n") || Regex("[.!?]\\s$").containsMatchIn(before)
    }

    private fun mergePredictions(local: List<String>, online: List<String>, curWord: String): List<String> {
        if (online.isEmpty()) return local.take(4)
        val out = mutableListOf<String>()
        val seen = mutableSetOf<String>()
        fun push(w: String) {
            val clean = w.trim()
            if (clean.isNotEmpty() && seen.add(clean.lowercase())) out.add(clean)
        }
        // Keep exact personal vocab / local lead suggestion first, then weave in live online suggestions
        local.take(if (curWord.isEmpty()) 1 else 2).forEach(::push)
        online.forEach(::push)
        local.forEach(::push)
        return out.take(4)
    }

    private fun refreshView(knownBefore: String? = null) {
        val kv = keyboardView ?: return
        val effectiveSettings = if (isPasswordField) settings.copy(incognitoMode = true, showPredictions = false) else settings
        if (isPasswordField || !settings.showPredictions) {
            currentPreds = emptyList()
            kv.updateState(activeTheme, activeLayout, effectiveSettings, emptyList(), clips, snippets, userWords, shiftState, personalVocab, voiceListening, voiceStatusText, recentEmojis)
            onlineFetchRunnable?.let { uiHandler.removeCallbacks(it) }
            onlineSuggestions.cancelPending()
            return
        }

        val before = knownBefore ?: currentInputConnection?.getTextBeforeCursor(48, 0)?.toString().orEmpty()
        val (curWord, prevWord) = parseWordPair(before)
        val localPreds = PredictionEngine.getPredictions(activeLang, curWord, prevWord, userWords, 4, personalVocab)

        val allowOnline = !settings.incognitoMode &&
            settings.onlineSuggestionsEnabled &&
            (activeLang.id == "en" || activeLang.id == "hinglish") &&
            (curWord.length >= 2 || prevWord.length >= 2)

        val queryKey = "${activeLang.id}|${prevWord.lowercase()}|${curWord.lowercase()}"
        val onlineMatches = if (allowOnline) {
            onlineSuggestions.getCached(activeLang.id, curWord, prevWord)
                ?: if (queryKey == lastOnlineKey) lastOnlineWords else emptyList()
        } else {
            emptyList()
        }

        currentPreds = mergePredictions(localPreds, onlineMatches, curWord)
        kv.updateState(activeTheme, activeLayout, effectiveSettings, currentPreds, clips, snippets, userWords, shiftState, personalVocab, voiceListening, voiceStatusText, recentEmojis)

        onlineFetchRunnable?.let { uiHandler.removeCallbacks(it) }
        if (!allowOnline) {
            onlineSuggestions.cancelPending()
            return
        }
        if (onlineSuggestions.getCached(activeLang.id, curWord, prevWord) != null) return

        val langId = activeLang.id
        val r = Runnable {
            onlineSuggestions.fetchSuggestions(langId, curWord, prevWord) { fetched ->
                uiHandler.post {
                    val (nowCur, nowPrev) = currentWordPair()
                    val nowKey = "${activeLang.id}|${nowPrev.lowercase()}|${nowCur.lowercase()}"
                    if (nowKey == queryKey && !isPasswordField && !settings.incognitoMode && settings.onlineSuggestionsEnabled) {
                        lastOnlineKey = queryKey
                        lastOnlineWords = fetched
                        currentPreds = mergePredictions(localPreds, fetched, curWord)
                        keyboardView?.updateState(
                            activeTheme,
                            activeLayout,
                            settings,
                            currentPreds,
                            clips,
                            snippets,
                            userWords,
                            shiftState,
                            personalVocab,
                            voiceListening,
                            voiceStatusText,
                            recentEmojis,
                        )
                    }
                }
            }
        }
        onlineFetchRunnable = r
        uiHandler.postDelayed(r, 240L)
    }

    override fun onInsertText(text: String, fromGesture: Boolean) {
        val ic = currentInputConnection ?: return
        if (text == " " && !fromGesture) {
            val now = System.currentTimeMillis()
            val before = ic.getTextBeforeCursor(48, 0)?.toString().orEmpty()
            val (curWord, prevWord) = parseWordPair(before)

            // Snippet expansion
            if (curWord.isNotEmpty()) {
                val sn = snippets.firstOrNull { it.trigger.equals(curWord, ignoreCase = true) }
                if (sn != null) {
                    ic.deleteSurroundingText(curWord.length, 0)
                    ic.commitText("${sn.expansion} ", 1)
                    lastSpaceMs = 0L
                    refreshView("${sn.expansion} ")
                    return
                }
            }

            // Double space period
            if (settings.doubleSpacePeriod && now - lastSpaceMs < 380L && before.endsWith(" ") && !before.endsWith(". ")) {
                ic.deleteSurroundingText(1, 0)
                ic.commitText(". ", 1)
                lastSpaceMs = 0L
                if (settings.autoCapitalize && shiftState == 0) shiftState = 1
                refreshView(". ")
                return
            }

            // Optional autocorrect (respects Personal Vocabulary protection)
            if (settings.autoCorrect && !isPasswordField && curWord.length >= 2 && !FlowEngine.isProtectedVocabWord(curWord, personalVocab)) {
                if (!activeLang.dictionary.contains(curWord.lowercase())) {
                    val best = PredictionEngine.getPredictions(activeLang, curWord, prevWord, userWords, 1, personalVocab).firstOrNull()
                    if (best != null && !best.equals(curWord, ignoreCase = true)) {
                        ic.deleteSurroundingText(curWord.length, 0)
                        ic.commitText("$best ", 1)
                        learnWordAsync(best)
                        lastSpaceMs = now
                        refreshView("$best ")
                        return
                    }
                }
            }

            if (curWord.isNotEmpty() && !isPasswordField) {
                learnWordAsync(curWord)
            }
            lastSpaceMs = now
            ic.commitText(" ", 1)
            if (shiftState == 1) shiftState = 0
            refreshView("$before ")
            return
        }

        // Fast path: commit character to editor FIRST for instant typewriter response
        ic.commitText(text, 1)
        val prevShift = shiftState
        if (shiftState == 1 && !fromGesture) shiftState = 0
        if (settings.autoCapitalize && !isPasswordField && shiftState == 0 && (text == "." || text == "!" || text == "?" || text == "\n")) {
            shiftState = 1
        }
        if (shiftState != prevShift) keyboardView?.setShiftState(shiftState)
        scheduleRefresh(if (fromGesture) 0L else 40L)
    }

    private fun scheduleRefresh(delayMs: Long) {
        refreshRunnable?.let { uiHandler.removeCallbacks(it) }
        if (delayMs <= 0L) {
            refreshView(null)
            return
        }
        val r = Runnable { refreshView(null) }
        refreshRunnable = r
        uiHandler.postDelayed(r, delayMs)
    }

    override fun onBackspace(wholeWord: Boolean) {
        val ic = currentInputConnection ?: return
        if (wholeWord) {
            val before = ic.getTextBeforeCursor(40, 0)?.toString().orEmpty()
            val trimmed = before.trimEnd(' ')
            val lastSpace = trimmed.lastIndexOfAny(charArrayOf(' ', '\n'))
            val deleteCount = before.length - (lastSpace + 1)
            if (deleteCount > 0) ic.deleteSurroundingText(deleteCount, 0)
            scheduleRefresh(0L)
        } else {
            val selected = ic.getSelectedText(0)
            if (!selected.isNullOrEmpty()) {
                ic.commitText("", 1)
            } else {
                sendDownUpKeyEvents(KeyEvent.KEYCODE_DEL)
            }
            scheduleRefresh(45L)
        }
    }

    override fun onEnter() {
        val ic = currentInputConnection ?: return
        val editorInfo = currentInputEditorInfo
        val action = editorInfo?.imeOptions?.and(EditorInfo.IME_MASK_ACTION) ?: EditorInfo.IME_ACTION_NONE
        if (action == EditorInfo.IME_ACTION_SEARCH || action == EditorInfo.IME_ACTION_SEND || action == EditorInfo.IME_ACTION_GO || action == EditorInfo.IME_ACTION_DONE) {
            ic.performEditorAction(action)
        } else {
            ic.commitText("\n", 1)
            if (settings.autoCapitalize && shiftState == 0) shiftState = 1
        }
        refreshView()
    }

    override fun onClear() {
        val ic = currentInputConnection ?: return
        val before = ic.getTextBeforeCursor(500, 0)?.length ?: 0
        val after = ic.getTextAfterCursor(500, 0)?.length ?: 0
        if (before > 0 || after > 0) ic.deleteSurroundingText(before, after)
        refreshView()
    }

    override fun onMoveCursor(direction: KeyAction) {
        val keyCode = when (direction) {
            KeyAction.LEFT -> KeyEvent.KEYCODE_DPAD_LEFT
            KeyAction.RIGHT -> KeyEvent.KEYCODE_DPAD_RIGHT
            KeyAction.UP -> KeyEvent.KEYCODE_DPAD_UP
            KeyAction.DOWN -> KeyEvent.KEYCODE_DPAD_DOWN
            KeyAction.HOME -> KeyEvent.KEYCODE_MOVE_HOME
            KeyAction.END -> KeyEvent.KEYCODE_MOVE_END
            else -> return
        }
        sendDownUpKeyEvents(keyCode)
    }

    override fun onSelectPrediction(word: String) {
        val ic = currentInputConnection ?: return
        val (curWord, _) = currentWordPair()
        if (curWord.isNotEmpty()) ic.deleteSurroundingText(curWord.length, 0)
        ic.commitText("$word ", 1)
        if (!isPasswordField) {
            learnWordAsync(word)
        }
        refreshView("$word ")
    }

    override fun onSwitchLanguage(langId: String) {
        settings = settings.copy(activeLanguage = langId)
        syncCaches()
        store.saveSettings(settings)
        refreshView()
    }

    override fun onCycleTheme() {
        val all = customThemes + BuiltInThemes.all
        val idx = all.indexOfFirst { it.id == settings.themeId }.coerceAtLeast(0)
        val next = all[(idx + 1) % all.size]
        settings = settings.copy(themeId = next.id)
        syncCaches()
        store.saveSettings(settings)
        refreshView()
    }

    override fun onToggleOneHand() {
        val next = when (settings.keyboardMode) {
            KeyboardMode.STANDARD -> KeyboardMode.ONE_HAND_RIGHT
            KeyboardMode.ONE_HAND_RIGHT -> KeyboardMode.ONE_HAND_LEFT
            KeyboardMode.ONE_HAND_LEFT -> KeyboardMode.SPLIT
            KeyboardMode.SPLIT -> KeyboardMode.STANDARD
        }
        settings = settings.copy(keyboardMode = next)
        store.saveSettings(settings)
        refreshView()
    }

    override fun onToggleIncognito() {
        settings = settings.copy(incognitoMode = !settings.incognitoMode)
        store.saveSettings(settings)
        refreshView()
    }

    override fun onToggleToolbar() {
        settings = settings.copy(showToolbar = !settings.showToolbar)
        store.saveSettings(settings)
        refreshView()
    }

    override fun onEmojiUsed(emoji: String) {
        if (settings.incognitoMode || isPasswordField) return
        val next = (listOf(emoji) + recentEmojis.filterNot { it == emoji }).take(48)
        recentEmojis = next
        ioExecutor.execute { store.saveRecentEmojis(next) }
    }

    override fun onSetFontStyle(style: FontStyleId) {
        settings = settings.copy(activeFontStyle = style)
        store.saveSettings(settings)
        refreshView()
    }

    override fun onOpenSettings() {
        val intent = Intent(this, MainActivity::class.java).apply {
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP)
            putExtra("open_tab", "settings")
        }
        startActivity(intent)
    }

    override fun onFeedback(isSpecial: Boolean) {
        feedback.playKeyFeedback(
            soundProfile = settings.soundProfile,
            volume = settings.soundVolume,
            hapticsEnabled = settings.hapticsEnabled,
            hapticMs = settings.hapticMs,
            isSpecial = isSpecial,
        )
    }

    override fun onToggleVoice() {
        if (voiceListening) {
            stopVoiceDictation()
        } else {
            startVoiceDictation()
        }
    }

    override fun onToggleWhisper() {
        settings = settings.copy(voiceWhisperMode = !settings.voiceWhisperMode)
        store.saveSettings(settings)
        voiceStatusText = if (settings.voiceWhisperMode) "Whisper Mode on" else "Whisper Mode off"
        refreshView()
    }

    override fun onToggleSmartCleanup() {
        settings = settings.copy(voiceSmartCleanup = !settings.voiceSmartCleanup)
        store.saveSettings(settings)
        voiceStatusText = if (settings.voiceSmartCleanup) "Smart cleanup on" else "Smart cleanup off"
        refreshView()
    }

    override fun onSetFlowTone(tone: FlowTone) {
        settings = settings.copy(flowTone = tone)
        store.saveSettings(settings)
        voiceStatusText = "Tone: ${tone.label}"
        refreshView()
    }

    override fun onRewriteBeforeCursor(tone: FlowTone) {
        val ic = currentInputConnection ?: return
        val before = ic.getTextBeforeCursor(600, 0)?.toString().orEmpty()
        if (before.isBlank()) {
            voiceStatusText = "Type text first to rewrite"
            refreshView()
            return
        }
        val res = FlowEngine.cleanupTranscript(
            raw = before,
            removeFillers = settings.voiceSmartCleanup,
            autoPunctuate = settings.voiceAutoPunctuate,
            fixSelfCorrections = settings.voiceSmartCleanup,
            tone = tone,
            personalVocab = personalVocab,
        )
        if (res.cleaned.isNotEmpty() && res.cleaned != before) {
            ic.deleteSurroundingText(before.length, 0)
            ic.commitText(res.cleaned, 1)
            voiceStatusText = "Rewritten (${tone.label}) · ${res.fillersRemoved} fillers cut"
        } else {
            voiceStatusText = "Already clean (${tone.label})"
        }
        refreshView()
    }

    private fun startVoiceDictation() {
        uiHandler.post {
            val granted = ContextCompat.checkSelfPermission(this, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                voiceStatusText = "Grant mic permission in Settings"
                refreshView()
                onOpenSettings()
                return@post
            }
            if (!SpeechRecognizer.isRecognitionAvailable(this)) {
                voiceStatusText = "On-device speech unavailable"
                refreshView()
                return@post
            }
            val sr = speechRecognizer ?: SpeechRecognizer.createSpeechRecognizer(this).also { created ->
                created.setRecognitionListener(object : RecognitionListener {
                    override fun onReadyForSpeech(params: Bundle?) {
                        voiceListening = true
                        voiceStatusText = if (settings.voiceWhisperMode) "Whisper listening…" else "Listening…"
                        refreshView()
                    }
                    override fun onBeginningOfSpeech() {}
                    override fun onRmsChanged(rmsdB: Float) {}
                    override fun onBufferReceived(buffer: ByteArray?) {}
                    override fun onEndOfSpeech() {
                        voiceListening = false
                        refreshView()
                    }
                    override fun onError(error: Int) {
                        voiceListening = false
                        voiceStatusText = "Voice paused (code $error)"
                        refreshView()
                    }
                    override fun onResults(results: Bundle?) {
                        voiceListening = false
                        val raw = results?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty().trim()
                        if (raw.isNotEmpty()) {
                            val res = FlowEngine.cleanupTranscript(
                                raw = raw,
                                removeFillers = settings.voiceSmartCleanup,
                                autoPunctuate = settings.voiceAutoPunctuate,
                                fixSelfCorrections = settings.voiceSmartCleanup,
                                tone = settings.flowTone,
                                personalVocab = personalVocab,
                            )
                            if (res.cleaned.isNotEmpty()) {
                                currentInputConnection?.commitText("${res.cleaned} ", 1)
                                voiceStatusText = "Inserted · ${res.fillersRemoved} fillers cut"
                                if (!settings.incognitoMode && !isPasswordField) {
                                    val entry = DictationEntry(
                                        id = "dict-${System.currentTimeMillis()}",
                                        raw = raw,
                                        cleaned = res.cleaned,
                                        tone = settings.flowTone,
                                        whisper = settings.voiceWhisperMode,
                                        fillersRemoved = res.fillersRemoved,
                                        correctionsApplied = res.correctionsApplied,
                                    )
                                    dictationHistory = (listOf(entry) + dictationHistory).take(40)
                                    store.saveDictationHistory(dictationHistory)
                                }
                            }
                        }
                        refreshView()
                    }
                    override fun onPartialResults(partialResults: Bundle?) {
                        val partial = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
                        if (partial.isNotBlank()) {
                            voiceStatusText = partial.take(44)
                            refreshView()
                        }
                    }
                    override fun onEvent(eventType: Int, params: Bundle?) {}
                })
                speechRecognizer = created
            }

            val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
                putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                putExtra(RecognizerIntent.EXTRA_LANGUAGE, FlowEngine.resolveVoiceLocale(settings.voiceLanguage, settings.activeLanguage))
                putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, !settings.onlineVoiceEnabled)
                if (settings.voiceWhisperMode) {
                    putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 4500L)
                    putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 3500L)
                }
            }
            try {
                sr.startListening(intent)
                voiceListening = true
                voiceStatusText = if (settings.voiceWhisperMode) "Whisper listening…" else "Listening…"
                refreshView()
            } catch (_: Exception) {
                voiceListening = false
                voiceStatusText = "Could not start mic"
                refreshView()
            }
        }
    }

    private fun stopVoiceDictation() {
        uiHandler.post {
            try {
                speechRecognizer?.stopListening()
            } catch (_: Exception) {
                // ignore
            }
            voiceListening = false
            refreshView()
        }
    }
}
