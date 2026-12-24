package `in`.vishalrana.justtype.data

enum class SoundProfile(val label: String) {
    SILENT("Silent"),
    CRISP("Crisp Click"),
    MECHANICAL("Mechanical"),
    THOCKY("Thocky"),
    SOFT("Soft Tap"),
    WATER("Water Drop"),
    TYPEWRITER("Typewriter"),
}

enum class KeyboardMode(val label: String) {
    STANDARD("Standard"),
    ONE_HAND_LEFT("One-Hand Left"),
    ONE_HAND_RIGHT("One-Hand Right"),
    SPLIT("Split Ergo"),
}

enum class LongPressSettingsTarget(val label: String) {
    OFF("Off"),
    ANY("Any key"),
    COMMA("Comma (,)"),
    SPACEBAR("Spacebar"),
    ENTER("Enter"),
}

enum class FlowTone(val label: String) {
    NATURAL("Natural"),
    CASUAL("Casual"),
    PROFESSIONAL("Professional"),
    STRUCTURED("Structured"),
    CONCISE("Concise"),
}

enum class KeyAction {
    CHAR,
    SHIFT,
    BACKSPACE,
    ENTER,
    SPACE,
    SYMBOLS,
    SYMBOLS2,
    ALPHA,
    GLOBE,
    EMOJI,
    TAB,
    LEFT,
    RIGHT,
    UP,
    DOWN,
    HOME,
    END,
    CLEAR,
}

enum class KeyKind {
    NORMAL,
    SPECIAL,
    ACCENT,
}

enum class FontStyleId(val label: String, val sample: String) {
    NORMAL("Normal", "Just Type"),
    BOLD("Bold", "𝐉𝐮𝐬𝐭 𝐓𝐲𝐩𝐞"),
    ITALIC("Italic", "𝐽𝑢𝑠𝑡 𝑇𝑦𝑝𝑒"),
    SANS_BOLD("Sans Bold", "𝗝𝘂𝘀𝘁 𝗧𝘆𝗽𝗲"),
    SCRIPT("Script", "𝒥𝓊𝓈𝓉 𝒯𝓎𝓅𝑒"),
    DOUBLE_STRUCK("Outline", "𝕁𝕦𝕤𝕥 𝕋𝕪𝕡𝕖"),
    MONO("Mono", "𝙹𝚞𝚜𝚝 𝚃𝚢𝚙𝚎"),
    SMALL_CAPS("Small Caps", "ᴊᴜsᴛ ᴛʏᴘᴇ"),
}

data class KeyDef(
    val id: String,
    val label: String,
    val value: String = label,
    val secondary: String? = null,
    val width: Float = 1f,
    val action: KeyAction = KeyAction.CHAR,
    val kind: KeyKind = KeyKind.NORMAL,
)

data class CustomLayout(
    val id: String,
    val name: String,
    val base: String,
    val description: String,
    val isBuiltIn: Boolean = false,
    val rows: List<List<KeyDef>>,
)

data class KeyboardTheme(
    val id: String,
    val name: String,
    val family: String,
    val isDark: Boolean,
    val isBuiltIn: Boolean = false,
    val background: Int,
    val toolbarBg: Int,
    val keyBg: Int,
    val keyPressedBg: Int,
    val keyText: Int,
    val keySecondaryText: Int,
    val specialKeyBg: Int,
    val specialKeyText: Int,
    val accentBg: Int,
    val accentText: Int,
    val borderColor: Int,
    val borderWidthDp: Float,
    val keyRadiusDp: Float,
    val keyGapDp: Float,
    val keyElevationDp: Float,
    val gestureColor: Int,
    val useMonoFont: Boolean = false,
)

data class LanguagePack(
    val id: String,
    val name: String,
    val nativeName: String,
    val shortCode: String,
    val rtl: Boolean = false,
    val spaceLabel: String,
    val rows: List<List<String>>,
    val shiftRows: List<List<String>>? = null,
    val secondaryHints: Map<String, String> = emptyMap(),
    val dictionary: List<String>,
    val bigrams: Map<String, List<String>> = emptyMap(),
)

data class ClipboardItem(
    val id: String,
    val text: String,
    val pinned: Boolean = false,
    val createdAt: Long = System.currentTimeMillis(),
)

data class SnippetItem(
    val id: String,
    val trigger: String,
    val expansion: String,
)

data class DictationEntry(
    val id: String,
    val raw: String,
    val cleaned: String,
    val tone: FlowTone = FlowTone.NATURAL,
    val whisper: Boolean = false,
    val fillersRemoved: Int = 0,
    val correctionsApplied: Int = 0,
    val createdAt: Long = System.currentTimeMillis(),
)

data class KeyboardSettings(
    val themeId: String = "one-ui-slate",
    val layoutId: String = "samsung-one-ui",
    val activeLanguage: String = "en",
    val enabledLanguages: List<String> = listOf("en", "hinglish", "hi", "pa"),
    val showNumberRow: Boolean = true,
    val showSecondaryHints: Boolean = true,
    val showToolbar: Boolean = true,
    val showToolbarThemeIcon: Boolean = true,
    val showToolbarEmojiIcon: Boolean = true,
    val showPredictions: Boolean = true,
    val showCursorRow: Boolean = false,
    val gestureTyping: Boolean = true,
    val gestureTrailWidthDp: Float = 5f,
    val spacebarCursorSwipe: Boolean = true,
    val backspaceWordSwipe: Boolean = true,
    val autoCapitalize: Boolean = true,
    val doubleSpacePeriod: Boolean = true,
    val autoCorrect: Boolean = false,
    val soundProfile: SoundProfile = SoundProfile.CRISP,
    val soundVolume: Float = 0.45f,
    val hapticsEnabled: Boolean = true,
    val hapticMs: Int = 14,
    val keyPopupPreview: Boolean = true,
    val keyHeightDp: Float = 50f,
    val horizontalPaddingDp: Int = 5,
    val bottomGesturePaddingDp: Int = 6,
    val longPressSettingsTarget: LongPressSettingsTarget = LongPressSettingsTarget.OFF,
    val longPressSettingsDelayMs: Int = 550,
    val keyboardMode: KeyboardMode = KeyboardMode.STANDARD,
    val activeFontStyle: FontStyleId = FontStyleId.NORMAL,
    val incognitoMode: Boolean = false,
    val flowTone: FlowTone = FlowTone.NATURAL,
    val voiceSmartCleanup: Boolean = true,
    val voiceAutoPunctuate: Boolean = true,
    val voiceWhisperMode: Boolean = false,
    val voiceLanguage: String = "auto",
    val floatingBubbleEnabled: Boolean = false,
    val showToolbarMicIcon: Boolean = true,
    val onlineSuggestionsEnabled: Boolean = true,
    val onlineVoiceEnabled: Boolean = true,
)

data class KeyHitRect(
    val key: KeyDef,
    val left: Float,
    val top: Float,
    val right: Float,
    val bottom: Float,
) {
    val cx: Float get() = (left + right) / 2f
    val cy: Float get() = (top + bottom) / 2f
    val width: Float get() = right - left
    val height: Float get() = bottom - top
    fun contains(x: Float, y: Float): Boolean = x in left..right && y in top..bottom
}
