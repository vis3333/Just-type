package `in`.vishalrana.justtype.ime

import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.inputmethodservice.InputMethodService
import android.text.InputType
import android.view.KeyEvent
import android.view.View
import android.view.inputmethod.EditorInfo
import `in`.vishalrana.justtype.MainActivity
import `in`.vishalrana.justtype.data.*
import `in`.vishalrana.justtype.engine.FeedbackEngine
import `in`.vishalrana.justtype.engine.PredictionEngine
import `in`.vishalrana.justtype.storage.JustTypeStore

class JustTypeInputMethodService : InputMethodService(), KeyboardView.Listener {

    private lateinit var store: JustTypeStore
    private lateinit var feedback: FeedbackEngine
    private var keyboardView: KeyboardView? = null
    private var settings: KeyboardSettings = KeyboardSettings()
    private var customThemes: List<KeyboardTheme> = emptyList()
    private var clips: List<ClipboardItem> = emptyList()
    private var snippets: List<SnippetItem> = emptyList()
    private var userWords: Map<String, Int> = emptyMap()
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
        reloadAll()
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        cm?.addPrimaryClipChangedListener(clipListener)
    }

    override fun onDestroy() {
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        cm?.removePrimaryClipChangedListener(clipListener)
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
        userWords = store.loadUserWords()
    }

    private fun currentWordPair(): Pair<String, String> {
        val ic = currentInputConnection ?: return "" to ""
        val before = ic.getTextBeforeCursor(48, 0)?.toString().orEmpty()
        val parts = before.split(Regex("[\\s\\n.,!?;:()]+"))
        val cur = parts.lastOrNull().orEmpty()
        val prev = if (parts.size >= 2) parts[parts.size - 2] else ""
        return cur to prev
    }

    private fun shouldCapitalize(): Boolean {
        val ic = currentInputConnection ?: return false
        val before = ic.getTextBeforeCursor(3, 0)?.toString().orEmpty()
        return before.isEmpty() || before.endsWith("\n") || Regex("[.!?]\\s$").containsMatchIn(before)
    }

    private fun refreshView() {
        val kv = keyboardView ?: return
        val theme = BuiltInThemes.byId(settings.themeId, customThemes)
        val layout = BuiltInLayouts.byId(settings.layoutId)
        val lang = Languages.byId(settings.activeLanguage)
        val (curWord, prevWord) = currentWordPair()
        val preds = if (isPasswordField) emptyList() else PredictionEngine.getPredictions(lang, curWord, prevWord, userWords, 4)
        val effectiveSettings = if (isPasswordField) settings.copy(incognitoMode = true, showPredictions = false) else settings
        kv.updateState(theme, layout, effectiveSettings, preds, clips, snippets, userWords, shiftState)
    }

    override fun onInsertText(text: String, fromGesture: Boolean) {
        val ic = currentInputConnection ?: return
        if (text == " " && !fromGesture) {
            val now = System.currentTimeMillis()
            val (curWord, prevWord) = currentWordPair()

            // Snippet expansion
            if (curWord.isNotEmpty()) {
                val sn = snippets.firstOrNull { it.trigger.equals(curWord, ignoreCase = true) }
                if (sn != null) {
                    ic.deleteSurroundingText(curWord.length, 0)
                    ic.commitText("${sn.expansion} ", 1)
                    lastSpaceMs = 0L
                    refreshView()
                    return
                }
            }

            // Double space period
            val before = ic.getTextBeforeCursor(2, 0)?.toString().orEmpty()
            if (settings.doubleSpacePeriod && now - lastSpaceMs < 380L && before.endsWith(" ") && !before.endsWith(". ")) {
                ic.deleteSurroundingText(1, 0)
                ic.commitText(". ", 1)
                lastSpaceMs = 0L
                if (settings.autoCapitalize && shiftState == 0) shiftState = 1
                refreshView()
                return
            }

            // Optional autocorrect
            if (settings.autoCorrect && !isPasswordField && curWord.length >= 2) {
                val lang = Languages.byId(settings.activeLanguage)
                if (!lang.dictionary.contains(curWord.lowercase())) {
                    val best = PredictionEngine.getPredictions(lang, curWord, prevWord, userWords, 1).firstOrNull()
                    if (best != null && !best.equals(curWord, ignoreCase = true)) {
                        ic.deleteSurroundingText(curWord.length, 0)
                        ic.commitText("$best ", 1)
                        store.learnWord(best, settings.incognitoMode || isPasswordField)
                        lastSpaceMs = now
                        refreshView()
                        return
                    }
                }
            }

            if (curWord.isNotEmpty() && !isPasswordField) {
                store.learnWord(curWord, settings.incognitoMode)
                userWords = store.loadUserWords()
            }
            lastSpaceMs = now
        }

        ic.commitText(text, 1)
        if (shiftState == 1 && !fromGesture) shiftState = 0
        if (settings.autoCapitalize && !isPasswordField && shouldCapitalize() && shiftState == 0) {
            shiftState = 1
        }
        refreshView()
    }

    override fun onBackspace(wholeWord: Boolean) {
        val ic = currentInputConnection ?: return
        if (wholeWord) {
            val before = ic.getTextBeforeCursor(40, 0)?.toString().orEmpty()
            val trimmed = before.trimEnd(' ')
            val lastSpace = trimmed.lastIndexOfAny(charArrayOf(' ', '\n'))
            val deleteCount = before.length - (lastSpace + 1)
            if (deleteCount > 0) ic.deleteSurroundingText(deleteCount, 0)
        } else {
            val selected = ic.getSelectedText(0)
            if (!selected.isNullOrEmpty()) {
                ic.commitText("", 1)
            } else {
                sendDownUpKeyEvents(KeyEvent.KEYCODE_DEL)
            }
        }
        refreshView()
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
            store.learnWord(word, settings.incognitoMode)
            userWords = store.loadUserWords()
        }
        refreshView()
    }

    override fun onSwitchLanguage(langId: String) {
        settings = settings.copy(activeLanguage = langId)
        store.saveSettings(settings)
        refreshView()
    }

    override fun onCycleTheme() {
        val all = customThemes + BuiltInThemes.all
        val idx = all.indexOfFirst { it.id == settings.themeId }.coerceAtLeast(0)
        val next = all[(idx + 1) % all.size]
        settings = settings.copy(themeId = next.id)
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
}
