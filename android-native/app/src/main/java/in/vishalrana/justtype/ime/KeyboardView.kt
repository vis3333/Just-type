package `in`.vishalrana.justtype.ime

import android.content.Context
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.RectF
import android.graphics.Typeface
import android.os.Handler
import android.os.Looper
import android.util.TypedValue
import android.view.MotionEvent
import android.view.View
import `in`.vishalrana.justtype.data.*
import `in`.vishalrana.justtype.engine.GesturePoint
import `in`.vishalrana.justtype.engine.PredictionEngine
import kotlin.math.abs
import kotlin.math.hypot
import kotlin.math.max
import kotlin.math.min

class KeyboardView(context: Context) : View(context) {

    interface Listener {
        fun onInsertText(text: String, fromGesture: Boolean = false)
        fun onBackspace(wholeWord: Boolean)
        fun onEnter()
        fun onClear()
        fun onMoveCursor(direction: KeyAction)
        fun onSelectPrediction(word: String)
        fun onSwitchLanguage(langId: String)
        fun onCycleTheme()
        fun onToggleOneHand()
        fun onToggleIncognito()
        fun onSetFontStyle(style: FontStyleId)
        fun onOpenSettings()
        fun onFeedback(isSpecial: Boolean)
        fun onToggleVoice()
        fun onToggleWhisper()
        fun onToggleSmartCleanup()
        fun onSetFlowTone(tone: FlowTone)
        fun onRewriteBeforeCursor(tone: FlowTone)
        fun onToggleToolbar()
        fun onEmojiUsed(emoji: String)
    }

    enum class Layer { ALPHA, SYM1, SYM2 }
    enum class Drawer { NONE, EMOJI, VOICE, CLIPBOARD, FONTS, SNIPPETS, LANGUAGES }

    var listener: Listener? = null

    private var theme: KeyboardTheme = BuiltInThemes.all.first()
    private var layout: CustomLayout = BuiltInLayouts.all.first()
    private var settings: KeyboardSettings = KeyboardSettings()
    private var langPack: LanguagePack = Languages.byId("en")
    private var predictions: List<String> = emptyList()
    private var clips: List<ClipboardItem> = emptyList()
    private var snippets: List<SnippetItem> = emptyList()
    private var userWords: Map<String, Int> = emptyMap()
    private var personalVocab: List<String> = emptyList()
    private var recentEmojis: List<String> = EmojiCatalog.defaultRecent
    private var activeEmojiCategory: String = "smileys"
    private var emojiScrollY: Float = 0f
    private var emojiMaxScrollY: Float = 0f
    private val emojiGridRect = RectF()
    private var emojiTouchDownY: Float = 0f
    private var emojiLastY: Float = 0f
    private var emojiDragging: Boolean = false
    private var emojiDownValue: String? = null
    private var voiceListening: Boolean = false
    private var voiceStatusText: String = ""
    private var shiftState: Int = 0 // 0=off, 1=once, 2=caps
    private var layer: Layer = Layer.ALPHA
    private var drawer: Drawer = Drawer.NONE

    // Pre-allocated paints & geometry for zero-GC 60/120fps rendering
    private val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val keyPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val borderPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE }
    private val shadowPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { textAlign = Paint.Align.CENTER }
    private val hintPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { textAlign = Paint.Align.RIGHT }
    private val toolbarTextPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { textAlign = Paint.Align.CENTER }
    private val trailPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val popupPaint = Paint(Paint.ANTI_ALIAS_FLAG)
    private val rectF = RectF()
    private val shadowRectF = RectF()
    private val trailPath = Path()
    private val normalTypeface = Typeface.create(Typeface.SANS_SERIF, Typeface.NORMAL)

    private val hitRects = mutableListOf<KeyHitRect>()
    private val toolbarRects = mutableListOf<Pair<String, RectF>>()
    private val predRects = mutableListOf<Pair<String, RectF>>()
    private val drawerRects = mutableListOf<Pair<Pair<String, String>, RectF>>()

    private var activePointerId = MotionEvent.INVALID_POINTER_ID
    private var pressedKey: KeyDef? = null
    private var pressedRect: RectF? = null
    private val gesturePoints = mutableListOf<GesturePoint>()
    private var isGesturing = false
    private var spaceStartX = 0f
    private var spaceDragged = false
    private var bsStartX = 0f
    private var bsDragged = false
    private var lastShiftTapMs = 0L
    private var longPressTriggered = false
    private var lastMeasureKey = 0

    private val mainHandler = Handler(Looper.getMainLooper())
    private var longPressRunnable: Runnable? = null
    private var settingsLongPressRunnable: Runnable? = null
    private var backspaceRepeatRunnable: Runnable? = null

    private fun dp(v: Float): Float =
        TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v, resources.displayMetrics)

    fun updateState(
        theme: KeyboardTheme,
        layout: CustomLayout,
        settings: KeyboardSettings,
        predictions: List<String>,
        clips: List<ClipboardItem>,
        snippets: List<SnippetItem>,
        userWords: Map<String, Int>,
        shiftState: Int,
        personalVocab: List<String> = emptyList(),
        voiceListening: Boolean = false,
        voiceStatusText: String = "",
        recentEmojis: List<String> = EmojiCatalog.defaultRecent,
    ) {
        this.theme = theme
        this.layout = layout
        this.settings = settings
        this.langPack = Languages.byId(settings.activeLanguage)
        this.predictions = predictions
        this.clips = clips
        this.snippets = snippets
        this.userWords = userWords
        this.personalVocab = personalVocab
        this.voiceListening = voiceListening
        this.voiceStatusText = voiceStatusText
        this.recentEmojis = recentEmojis
        this.shiftState = shiftState
        val measureKey = computeMeasureKey()
        if (measureKey != lastMeasureKey) {
            lastMeasureKey = measureKey
            requestLayout()
        }
        invalidate()
    }

    private fun computeMeasureKey(): Int {
        var h = settings.showToolbar.hashCode()
        h = 31 * h + settings.showPredictions.hashCode()
        h = 31 * h + settings.showNumberRow.hashCode()
        h = 31 * h + settings.showCursorRow.hashCode()
        h = 31 * h + settings.keyHeightDp.toBits()
        h = 31 * h + settings.bottomGesturePaddingDp
        h = 31 * h + theme.keyGapDp.toBits()
        h = 31 * h + drawer.ordinal
        h = 31 * h + layer.ordinal
        h = 31 * h + layout.rows.size
        return h
    }

    fun setShiftState(state: Int) {
        shiftState = state
        invalidate()
    }

    private fun activeRows(): List<List<KeyDef>> {
        if (layer == Layer.SYM1) {
            return listOf(
                Languages.symbolRows1[0].mapIndexed { i, c -> KeyDef("s1-0-$i", c, c) },
                Languages.symbolRows1[1].mapIndexed { i, c -> KeyDef("s1-1-$i", c, c) },
                listOf(KeyDef("s1-m", "=\\<", width = 1.5f, action = KeyAction.SYMBOLS2, kind = KeyKind.SPECIAL)) +
                    Languages.symbolRows1[2].mapIndexed { i, c -> KeyDef("s1-2-$i", c, c) } +
                    listOf(KeyDef("s1-bs", "⌫", width = 1.5f, action = KeyAction.BACKSPACE, kind = KeyKind.SPECIAL)),
                listOf(
                    KeyDef("s1-ab", "ABC", width = 1.45f, action = KeyAction.ALPHA, kind = KeyKind.SPECIAL),
                    KeyDef("s1-cm", ",", ",", width = 0.9f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("s1-sp", langPack.spaceLabel, " ", width = 4.5f, action = KeyAction.SPACE, kind = KeyKind.NORMAL),
                    KeyDef("s1-dt", ".", ".", width = 0.9f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("s1-en", "↵", width = 1.6f, action = KeyAction.ENTER, kind = KeyKind.ACCENT),
                ),
            )
        }
        if (layer == Layer.SYM2) {
            return listOf(
                Languages.symbolRows2[0].mapIndexed { i, c -> KeyDef("s2-0-$i", c, c) },
                Languages.symbolRows2[1].mapIndexed { i, c -> KeyDef("s2-1-$i", c, c) },
                listOf(KeyDef("s2-b", "?123", width = 1.5f, action = KeyAction.SYMBOLS, kind = KeyKind.SPECIAL)) +
                    Languages.symbolRows2[2].mapIndexed { i, c -> KeyDef("s2-2-$i", c, c) } +
                    listOf(KeyDef("s2-bs", "⌫", width = 1.5f, action = KeyAction.BACKSPACE, kind = KeyKind.SPECIAL)),
                listOf(
                    KeyDef("s2-ab", "ABC", width = 1.45f, action = KeyAction.ALPHA, kind = KeyKind.SPECIAL),
                    KeyDef("s2-lt", "<", "<", width = 0.9f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("s2-sp", langPack.spaceLabel, " ", width = 4.5f, action = KeyAction.SPACE, kind = KeyKind.NORMAL),
                    KeyDef("s2-gt", ">", ">", width = 0.9f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("s2-en", "↵", width = 1.6f, action = KeyAction.ENTER, kind = KeyKind.ACCENT),
                ),
            )
        }

        if (settings.activeLanguage == "en" || settings.activeLanguage == "hinglish") {
            return layout.rows
        }

        val shiftRows = langPack.shiftRows
        val scriptRows = if (shiftState != 0 && shiftRows != null) shiftRows else langPack.rows
        val bottomRow = layout.rows.last()
        return listOf(
            scriptRows[0].mapIndexed { i, c -> KeyDef("lg-0-$i", c, c, langPack.secondaryHints[c]) },
            scriptRows[1].mapIndexed { i, c -> KeyDef("lg-1-$i", c, c, langPack.secondaryHints[c]) },
            listOf(KeyDef("lg-sh", "⇧", width = 1.4f, action = KeyAction.SHIFT, kind = KeyKind.SPECIAL)) +
                scriptRows[2].mapIndexed { i, c -> KeyDef("lg-2-$i", c, c, langPack.secondaryHints[c]) } +
                listOf(KeyDef("lg-bs", "⌫", width = 1.4f, action = KeyAction.BACKSPACE, kind = KeyKind.SPECIAL)),
            bottomRow,
        )
    }

    override fun onMeasure(widthMeasureSpec: Int, heightMeasureSpec: Int) {
        val w = MeasureSpec.getSize(widthMeasureSpec)
        val rows = activeRows()
        val gap = dp(theme.keyGapDp)
        val keyH = dp(settings.keyHeightDp)
        val toolbarH = if (settings.showToolbar) dp(40f) else 0f
        val predH = if (settings.showPredictions && drawer == Drawer.NONE) dp(36f) else 0f
        val drawerH = if (drawer != Drawer.NONE && drawer != Drawer.EMOJI) dp(132f) else 0f
        val numH = if (settings.showNumberRow && layer == Layer.ALPHA) dp(settings.keyHeightDp * 0.78f) + gap else 0f
        val curH = if (settings.showCursorRow) dp(34f) + gap else 0f
        val rowsH = rows.size * keyH + max(0, rows.size - 1) * gap
        val bottomPad = dp(12f + settings.bottomGesturePaddingDp.coerceIn(0, 40).toFloat())
        val emojiTopH = if (drawer == Drawer.EMOJI) dp(36f) else 0f
        val totalH = (toolbarH + predH + drawerH + emojiTopH + numH + curH + rowsH + bottomPad).toInt()
        setMeasuredDimension(w, totalH)
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        val gap = dp(theme.keyGapDp)
        val radius = dp(theme.keyRadiusDp)
        val keyH = dp(settings.keyHeightDp)
        val padX = dp(settings.horizontalPaddingDp.coerceIn(0, 24).toFloat())

        hitRects.clear()
        toolbarRects.clear()
        predRects.clear()
        drawerRects.clear()

        bgPaint.color = theme.background
        canvas.drawRect(0f, 0f, w, h, bgPaint)

        val typeface = if (theme.useMonoFont) Typeface.MONOSPACE else normalTypeface
        textPaint.typeface = typeface
        toolbarTextPaint.typeface = typeface
        hintPaint.typeface = typeface

        var y = 0f

        // 1. Toolbar strip
        if (settings.showToolbar) {
            val tbH = dp(40f)
            bgPaint.color = theme.toolbarBg
            canvas.drawRect(0f, y, w, y + tbH, bgPaint)

            val tools = buildList {
                if (settings.showToolbarEmojiIcon) add("EMOJI" to "☺")
                if (settings.showToolbarMicIcon) add("VOICE" to if (voiceListening) "⏹" else "🎙")
                add("CLIP" to "📋")
                add("FONT" to "Aa")
                add("SNIP" to "⚡")
                add("LANG" to langPack.shortCode)
                if (settings.showToolbarThemeIcon) add("THEME" to "🎨")
                add("HAND" to if (settings.keyboardMode == KeyboardMode.STANDARD) "✋" else "↔")
                add("PRIV" to if (settings.incognitoMode) "🔒" else "👁")
            }
            if (tools.isNotEmpty()) {
                val tw = w / tools.size
                toolbarTextPaint.textSize = dp(14f)
                tools.forEachIndexed { idx, (id, label) ->
                    val r = RectF(idx * tw, y, (idx + 1) * tw, y + tbH)
                    toolbarRects.add(id to r)
                    val active = (id == "EMOJI" && drawer == Drawer.EMOJI) ||
                        (id == "VOICE" && (drawer == Drawer.VOICE || voiceListening)) ||
                        (id == "CLIP" && drawer == Drawer.CLIPBOARD) ||
                        (id == "FONT" && drawer == Drawer.FONTS) ||
                        (id == "SNIP" && drawer == Drawer.SNIPPETS) ||
                        (id == "LANG" && drawer == Drawer.LANGUAGES) ||
                        (id == "PRIV" && settings.incognitoMode)
                    if (active) {
                        keyPaint.color = theme.accentBg
                        rectF.set(r.left + dp(4f), r.top + dp(5f), r.right - dp(4f), r.bottom - dp(5f))
                        canvas.drawRoundRect(rectF, dp(8f), dp(8f), keyPaint)
                        toolbarTextPaint.color = theme.accentText
                    } else {
                        toolbarTextPaint.color = theme.specialKeyText
                    }
                    val ty = r.centerY() - (toolbarTextPaint.descent() + toolbarTextPaint.ascent()) / 2f
                    canvas.drawText(label, r.centerX(), ty, toolbarTextPaint)
                }
            }
            y += tbH
        }

        // 2. Prediction strip (with compact toolbar toggle button right next to suggestions)
        if (settings.showPredictions && drawer == Drawer.NONE) {
            val pH = dp(36f)
            bgPaint.color = theme.toolbarBg
            canvas.drawRect(0f, y, w, y + pH, bgPaint)

            val toggleW = dp(38f)
            val toggleRect = RectF(0f, y, toggleW, y + pH)
            toolbarRects.add("TOGGLE_TB" to toggleRect)
            toolbarTextPaint.textSize = dp(15f)
            toolbarTextPaint.isFakeBoldText = true
            toolbarTextPaint.color = if (settings.showToolbar) theme.accentBg else theme.specialKeyText
            val toggleLabel = if (settings.showToolbar) "⌃" else "⌄"
            val tty = toggleRect.centerY() - (toolbarTextPaint.descent() + toolbarTextPaint.ascent()) / 2f
            canvas.drawText(toggleLabel, toggleRect.centerX(), tty, toolbarTextPaint)
            toolbarTextPaint.isFakeBoldText = false

            // Subtle divider between toolbar toggle and suggestion words
            bgPaint.color = if (theme.isDark) Color.argb(40, 255, 255, 255) else Color.argb(30, 15, 23, 42)
            canvas.drawRect(toggleW - dp(0.75f), y + dp(8f), toggleW + dp(0.75f), y + pH - dp(8f), bgPaint)

            val items = if (predictions.isNotEmpty()) predictions.take(4) else listOf(langPack.nativeName)
            val availPredW = w - toggleW
            val pw = availPredW / items.size
            toolbarTextPaint.textSize = dp(13.5f)
            items.forEachIndexed { idx, word ->
                val r = RectF(toggleW + idx * pw, y, toggleW + (idx + 1) * pw, y + pH)
                predRects.add(word to r)
                toolbarTextPaint.color = if (idx == 0) theme.keyText else theme.keySecondaryText
                toolbarTextPaint.isFakeBoldText = idx == 0
                val ty = r.centerY() - (toolbarTextPaint.descent() + toolbarTextPaint.ascent()) / 2f
                canvas.drawText(word.take(14), r.centerX(), ty, toolbarTextPaint)
            }
            toolbarTextPaint.isFakeBoldText = false
            y += pH
        }

        // 3. Full-Area Emoji Picker (replaces the keyboard alphabet area like Gboard / Samsung)
        if (drawer == Drawer.EMOJI) {
            val bottomPad = dp(12f + settings.bottomGesturePaddingDp.coerceIn(0, 40).toFloat())
            val panelH = max(dp(180f), h - y - bottomPad)
            drawFullEmojiPicker(canvas, y, w, panelH, radius)
            return
        }

        // 4. Inline Drawer (Voice / Clipboard / Fonts / Snippets / Languages)
        if (drawer != Drawer.NONE) {
            val dH = dp(132f)
            bgPaint.color = theme.toolbarBg
            canvas.drawRect(0f, y, w, y + dH, bgPaint)
            drawDrawerContent(canvas, y, w, dH, radius)
            y += dH
        }

        y += dp(7f)

        // Compute horizontal bounds for One-Handed mode
        val kLeft = when (settings.keyboardMode) {
            KeyboardMode.ONE_HAND_RIGHT -> w * 0.16f + padX
            else -> padX
        }
        val kRight = when (settings.keyboardMode) {
            KeyboardMode.ONE_HAND_LEFT -> w * 0.84f - padX
            else -> w - padX
        }
        val areaW = kRight - kLeft

        // 4. Optional Number Row
        if (settings.showNumberRow && layer == Layer.ALPHA) {
            val numH = dp(settings.keyHeightDp * 0.78f)
            val nums = (1..9).map { it.toString() } + "0"
            val nw = (areaW - gap * (nums.size - 1)) / nums.size
            nums.forEachIndexed { idx, n ->
                val l = kLeft + idx * (nw + gap)
                val key = KeyDef("num-$n", n, n)
                drawKey(canvas, key, l, y, l + nw, y + numH, radius, true)
            }
            y += numH + gap
        }

        // 5. Optional Cursor Row
        if (settings.showCursorRow) {
            val curH = dp(34f)
            val cKeys = listOf(
                KeyDef("c-hm", "Home", action = KeyAction.HOME, kind = KeyKind.SPECIAL),
                KeyDef("c-lt", "←", action = KeyAction.LEFT, kind = KeyKind.SPECIAL),
                KeyDef("c-up", "↑", action = KeyAction.UP, kind = KeyKind.SPECIAL),
                KeyDef("c-dn", "↓", action = KeyAction.DOWN, kind = KeyKind.SPECIAL),
                KeyDef("c-rt", "→", action = KeyAction.RIGHT, kind = KeyKind.SPECIAL),
                KeyDef("c-en", "End", action = KeyAction.END, kind = KeyKind.SPECIAL),
            )
            val cw = (areaW - gap * (cKeys.size - 1)) / cKeys.size
            cKeys.forEachIndexed { idx, ck ->
                val l = kLeft + idx * (cw + gap)
                drawKey(canvas, ck, l, y, l + cw, y + curH, radius, true)
            }
            y += curH + gap
        }

        // 6. Main Key Rows
        val rows = activeRows()
        rows.forEachIndexed { rIdx, row ->
            val middleInset = if (layer == Layer.ALPHA && rIdx == 1 && row.size == 9 && settings.keyboardMode != KeyboardMode.SPLIT) areaW * 0.045f else 0f
            val rowLeft = kLeft + middleInset
            val rowW = areaW - middleInset * 2f
            val splitGap = if (settings.keyboardMode == KeyboardMode.SPLIT && rIdx < rows.lastIndex) areaW * 0.12f else 0f
            val splitAfter = row.size / 2 - 1
            val totalWeight = row.sumOf { it.width.toDouble() }.toFloat()
            val availW = rowW - gap * (row.size - 1) - splitGap

            var x = rowLeft
            row.forEachIndexed { kIdx, key ->
                val kw = availW * (key.width / totalWeight)
                drawKey(canvas, key, x, y, x + kw, y + keyH, radius, false)
                x += kw + gap
                if (splitGap > 0f && kIdx == splitAfter) x += splitGap
            }
            y += keyH + gap
        }

        // 7. Gesture Glide Ink Trail
        if (isGesturing && gesturePoints.size >= 2) {
            trailPath.reset()
            trailPath.moveTo(gesturePoints[0].x, gesturePoints[0].y)
            for (i in 1 until gesturePoints.size - 1) {
                val mx = (gesturePoints[i].x + gesturePoints[i + 1].x) / 2f
                val my = (gesturePoints[i].y + gesturePoints[i + 1].y) / 2f
                trailPath.quadTo(gesturePoints[i].x, gesturePoints[i].y, mx, my)
            }
            val last = gesturePoints.last()
            trailPath.lineTo(last.x, last.y)
            trailPaint.color = theme.gestureColor
            trailPaint.alpha = 215
            trailPaint.strokeWidth = dp(settings.gestureTrailWidthDp)
            canvas.drawPath(trailPath, trailPaint)
        }

        // 8. Key Popup Preview Bubble
        val pRect = pressedRect
        val pKey = pressedKey
        if (settings.keyPopupPreview && !isGesturing && pRect != null && pKey != null && pKey.action == KeyAction.CHAR) {
            val pw = max(pRect.width(), dp(44f))
            val ph = dp(52f)
            val pl = (pRect.centerX() - pw / 2f).coerceIn(dp(4f), w - pw - dp(4f))
            val pt = max(dp(2f), pRect.top - ph - dp(4f))
            rectF.set(pl, pt, pl + pw, pt + ph)
            shadowPaint.color = Color.argb(65, 0, 0, 0)
            shadowRectF.set(pl, pt + dp(2f), pl + pw, pt + ph + dp(2f))
            canvas.drawRoundRect(shadowRectF, dp(10f), dp(10f), shadowPaint)
            popupPaint.color = theme.keyBg
            canvas.drawRoundRect(rectF, dp(10f), dp(10f), popupPaint)
            textPaint.color = theme.keyText
            textPaint.textSize = dp(24f)
            val label = formatKeyLabel(pKey)
            val ty = rectF.centerY() - (textPaint.descent() + textPaint.ascent()) / 2f
            canvas.drawText(label, rectF.centerX(), ty, textPaint)
        }
    }

    private fun drawFullEmojiPicker(canvas: Canvas, yStart: Float, w: Float, h: Float, radius: Float) {
        val catH = dp(38f)
        val bottomBarH = dp(42f)
        val gridTop = yStart + catH
        val gridBottom = max(gridTop + dp(40f), yStart + h - bottomBarH)
        val gridH = gridBottom - gridTop
        emojiGridRect.set(0f, gridTop, w, gridBottom)

        // Category icon strip
        bgPaint.color = theme.toolbarBg
        canvas.drawRect(0f, yStart, w, gridTop, bgPaint)
        val cats = EmojiCatalog.categories
        val cw = w / cats.size
        toolbarTextPaint.textSize = dp(17f)
        cats.forEachIndexed { idx, cat ->
            val r = RectF(idx * cw, yStart, (idx + 1) * cw, gridTop)
            drawerRects.add(("EMOJI_CAT" to cat.id) to r)
            val active = activeEmojiCategory == cat.id
            if (active) {
                keyPaint.color = theme.accentBg
                rectF.set(r.left + dp(8f), r.bottom - dp(3f), r.right - dp(8f), r.bottom)
                canvas.drawRoundRect(rectF, dp(2f), dp(2f), keyPaint)
            }
            toolbarTextPaint.alpha = if (active) 255 else 155
            val ty = r.centerY() - (toolbarTextPaint.descent() + toolbarTextPaint.ascent()) / 2f
            canvas.drawText(cat.icon, r.centerX(), ty, toolbarTextPaint)
        }
        toolbarTextPaint.alpha = 255

        // Scrollable emoji grid inside alphabet area
        val emojis = EmojiCatalog.emojisFor(activeEmojiCategory, recentEmojis)
        val pad = dp(6f)
        val cols = 8
        val cellW = (w - pad * 2) / cols
        val cellH = dp(42f)
        val totalRows = (emojis.size + cols - 1) / cols
        val contentH = totalRows * cellH + pad * 2
        emojiMaxScrollY = max(0f, contentH - gridH)
        emojiScrollY = emojiScrollY.coerceIn(0f, emojiMaxScrollY)

        canvas.save()
        canvas.clipRect(0f, gridTop, w, gridBottom)
        textPaint.textSize = dp(24f)
        emojis.forEachIndexed { idx, emo ->
            val rIdx = idx / cols
            val cIdx = idx % cols
            val top = gridTop + pad + rIdx * cellH - emojiScrollY
            val bottom = top + cellH
            if (bottom < gridTop || top > gridBottom) return@forEachIndexed
            val left = pad + cIdx * cellW
            val right = left + cellW
            val rect = RectF(left, max(gridTop, top), right, min(gridBottom, bottom))
            drawerRects.add(("EMOJI_PICK" to emo) to rect)
            val cy = (top + bottom) / 2f
            val ty = cy - (textPaint.descent() + textPaint.ascent()) / 2f
            canvas.drawText(emo, (left + right) / 2f, ty, textPaint)
        }

        // Scrollbar indicator thumb when list overflows
        if (emojiMaxScrollY > 4f) {
            val thumbH = max(dp(24f), gridH * (gridH / contentH))
            val thumbTop = gridTop + (gridH - thumbH) * (emojiScrollY / emojiMaxScrollY)
            keyPaint.color = if (theme.isDark) Color.argb(95, 255, 255, 255) else Color.argb(75, 15, 23, 42)
            rectF.set(w - dp(4f), thumbTop + dp(2f), w - dp(1.5f), thumbTop + thumbH - dp(2f))
            canvas.drawRoundRect(rectF, dp(2f), dp(2f), keyPaint)
        }
        canvas.restore()

        // Bottom bar: ABC | Category Label | Backspace
        bgPaint.color = theme.toolbarBg
        canvas.drawRect(0f, gridBottom, w, gridBottom + bottomBarH, bgPaint)

        val abcRect = RectF(dp(6f), gridBottom + dp(5f), dp(74f), gridBottom + bottomBarH - dp(5f))
        drawerRects.add(("EMOJI_ABC" to "") to abcRect)
        keyPaint.color = theme.specialKeyBg
        canvas.drawRoundRect(abcRect, radius, radius, keyPaint)
        textPaint.color = theme.specialKeyText
        textPaint.textSize = dp(13.5f)
        val abcTy = abcRect.centerY() - (textPaint.descent() + textPaint.ascent()) / 2f
        canvas.drawText("ABC", abcRect.centerX(), abcTy, textPaint)

        val activeCat = EmojiCatalog.categories.firstOrNull { it.id == activeEmojiCategory }
        textPaint.color = theme.keySecondaryText
        textPaint.textSize = dp(12f)
        val infoTy = (gridBottom + bottomBarH / 2f) - (textPaint.descent() + textPaint.ascent()) / 2f
        canvas.drawText("${activeCat?.label ?: "Emoji"} · ${emojis.size}", w / 2f, infoTy, textPaint)

        val bsRect = RectF(w - dp(70f), gridBottom + dp(5f), w - dp(6f), gridBottom + bottomBarH - dp(5f))
        drawerRects.add(("EMOJI_BS" to "") to bsRect)
        keyPaint.color = theme.specialKeyBg
        canvas.drawRoundRect(bsRect, radius, radius, keyPaint)
        textPaint.color = theme.specialKeyText
        textPaint.textSize = dp(18f)
        val bsTy = bsRect.centerY() - (textPaint.descent() + textPaint.ascent()) / 2f
        canvas.drawText("⌫", bsRect.centerX(), bsTy, textPaint)
    }

    private fun drawDrawerContent(canvas: Canvas, yStart: Float, w: Float, h: Float, radius: Float) {
        val pad = dp(6f)
        when (drawer) {
            Drawer.EMOJI -> Unit
            Drawer.VOICE -> {
                val gap = dp(4f)
                val topH = dp(38f)
                val topButtons = listOf(
                    Triple("VOICE_TOGGLE", if (voiceListening) "Stop Mic" else "Dictate", voiceListening),
                    Triple("WHISPER", if (settings.voiceWhisperMode) "Whisper On" else "Whisper", settings.voiceWhisperMode),
                    Triple("CLEANUP", if (settings.voiceSmartCleanup) "Clean On" else "Clean Off", settings.voiceSmartCleanup),
                    Triple("REWRITE", "Rewrite", false),
                )
                val bw = (w - pad * 2 - gap * (topButtons.size - 1)) / topButtons.size
                textPaint.textSize = dp(11.5f)
                topButtons.forEachIndexed { idx, (action, label, active) ->
                    val left = pad + idx * (bw + gap)
                    val rect = RectF(left, yStart + pad, left + bw, yStart + pad + topH)
                    drawerRects.add((action to "") to rect)
                    keyPaint.color = if (active) theme.accentBg else theme.keyBg
                    canvas.drawRoundRect(rect, dp(8f), dp(8f), keyPaint)
                    textPaint.color = if (active) theme.accentText else theme.keyText
                    val ty = rect.centerY() - (textPaint.descent() + textPaint.ascent()) / 2f
                    canvas.drawText(label, rect.centerX(), ty, textPaint)
                }

                val toneTop = yStart + pad + topH + dp(6f)
                val toneH = dp(32f)
                val tones = FlowTone.entries
                val tw = (w - pad * 2 - gap * (tones.size - 1)) / tones.size
                textPaint.textSize = dp(10.5f)
                tones.forEachIndexed { idx, tone ->
                    val left = pad + idx * (tw + gap)
                    val rect = RectF(left, toneTop, left + tw, toneTop + toneH)
                    drawerRects.add(("TONE" to tone.name) to rect)
                    val active = settings.flowTone == tone
                    keyPaint.color = if (active) theme.accentBg else theme.specialKeyBg
                    canvas.drawRoundRect(rect, dp(7f), dp(7f), keyPaint)
                    textPaint.color = if (active) theme.accentText else theme.specialKeyText
                    val ty = rect.centerY() - (textPaint.descent() + textPaint.ascent()) / 2f
                    canvas.drawText(tone.label, rect.centerX(), ty, textPaint)
                }

                val statusY = toneTop + toneH + dp(20f)
                textPaint.textSize = dp(11f)
                textPaint.color = theme.keySecondaryText
                val msg = when {
                    voiceStatusText.isNotBlank() -> voiceStatusText.take(44)
                    voiceListening && settings.voiceWhisperMode -> "Whisper Mode listening quietly…"
                    voiceListening -> "Listening offline… speak naturally"
                    else -> "Flow ready · removes fillers & fixes corrections"
                }
                canvas.drawText(msg, w / 2f, statusY, textPaint)
            }
            Drawer.FONTS -> {
                val items = FontStyleId.entries
                val cols = 4
                val rows = 2
                val cellW = (w - pad * 2) / cols
                val cellH = (h - pad * 2) / rows
                textPaint.textSize = dp(12f)
                items.forEachIndexed { idx, style ->
                    val r = idx / cols
                    val c = idx % cols
                    val rect = RectF(pad + c * cellW, yStart + pad + r * cellH, pad + (c + 1) * cellW - dp(4f), yStart + pad + (r + 1) * cellH - dp(4f))
                    drawerRects.add(("FONT" to style.name) to rect)
                    val active = settings.activeFontStyle == style
                    keyPaint.color = if (active) theme.accentBg else theme.keyBg
                    canvas.drawRoundRect(rect, dp(8f), dp(8f), keyPaint)
                    textPaint.color = if (active) theme.accentText else theme.keyText
                    val ty = rect.centerY() - (textPaint.descent() + textPaint.ascent()) / 2f
                    canvas.drawText(style.label, rect.centerX(), ty, textPaint)
                }
            }
            Drawer.LANGUAGES -> {
                val items = Languages.all.take(12)
                val cols = 4
                val rows = 3
                val cellW = (w - pad * 2) / cols
                val cellH = (h - pad * 2) / rows
                textPaint.textSize = dp(12.5f)
                items.forEachIndexed { idx, lp ->
                    val r = idx / cols
                    val c = idx % cols
                    val rect = RectF(pad + c * cellW, yStart + pad + r * cellH, pad + (c + 1) * cellW - dp(4f), yStart + pad + (r + 1) * cellH - dp(4f))
                    drawerRects.add(("LANG" to lp.id) to rect)
                    val active = settings.activeLanguage == lp.id
                    keyPaint.color = if (active) theme.accentBg else theme.keyBg
                    canvas.drawRoundRect(rect, dp(8f), dp(8f), keyPaint)
                    textPaint.color = if (active) theme.accentText else theme.keyText
                    val ty = rect.centerY() - (textPaint.descent() + textPaint.ascent()) / 2f
                    canvas.drawText(lp.nativeName, rect.centerX(), ty, textPaint)
                }
            }
            Drawer.CLIPBOARD -> {
                val list = clips.take(4)
                val rowH = (h - pad * 2) / max(1, min(4, list.size.coerceAtLeast(1)))
                textPaint.textSize = dp(12.5f)
                list.forEachIndexed { idx, item ->
                    val rect = RectF(pad, yStart + pad + idx * rowH, w - pad, yStart + pad + (idx + 1) * rowH - dp(4f))
                    drawerRects.add(("INSERT" to item.text) to rect)
                    keyPaint.color = theme.keyBg
                    canvas.drawRoundRect(rect, radius, radius, keyPaint)
                    textPaint.color = theme.keyText
                    val label = if (item.text.length > 38) item.text.take(38) + "…" else item.text
                    val ty = rect.centerY() - (textPaint.descent() + textPaint.ascent()) / 2f
                    canvas.drawText(label, rect.centerX(), ty, textPaint)
                }
            }
            Drawer.SNIPPETS -> {
                val list = snippets.take(4)
                val rowH = (h - pad * 2) / max(1, list.size.coerceAtLeast(1))
                textPaint.textSize = dp(12.5f)
                list.forEachIndexed { idx, sn ->
                    val rect = RectF(pad, yStart + pad + idx * rowH, w - pad, yStart + pad + (idx + 1) * rowH - dp(4f))
                    drawerRects.add(("INSERT" to sn.expansion) to rect)
                    keyPaint.color = theme.keyBg
                    canvas.drawRoundRect(rect, radius, radius, keyPaint)
                    textPaint.color = theme.keyText
                    val label = "/${sn.trigger}  →  ${sn.expansion.take(30)}"
                    val ty = rect.centerY() - (textPaint.descent() + textPaint.ascent()) / 2f
                    canvas.drawText(label, rect.centerX(), ty, textPaint)
                }
            }
            Drawer.NONE -> {}
        }
    }

    private fun drawKey(
        canvas: Canvas,
        key: KeyDef,
        left: Float,
        top: Float,
        right: Float,
        bottom: Float,
        radius: Float,
        compact: Boolean,
    ) {
        hitRects.add(KeyHitRect(key, left, top, right, bottom))
        val isPressed = pressedKey?.id == key.id
        val isShiftOn = key.action == KeyAction.SHIFT && shiftState != 0

        if (!isPressed && theme.keyElevationDp > 0f) {
            shadowPaint.color = Color.argb(42, 0, 0, 0)
            val off = dp(theme.keyElevationDp)
            rectF.set(left, top + off, right, bottom + off)
            canvas.drawRoundRect(rectF, radius, radius, shadowPaint)
        }

        val yOff = if (isPressed) dp(1f) else 0f
        rectF.set(left, top + yOff, right, bottom + yOff)

        keyPaint.color = when {
            isPressed -> theme.keyPressedBg
            isShiftOn || key.kind == KeyKind.ACCENT -> theme.accentBg
            key.kind == KeyKind.SPECIAL -> theme.specialKeyBg
            else -> theme.keyBg
        }
        canvas.drawRoundRect(rectF, radius, radius, keyPaint)

        if (theme.borderWidthDp > 0f && theme.borderColor != Color.TRANSPARENT) {
            borderPaint.color = theme.borderColor
            borderPaint.strokeWidth = dp(theme.borderWidthDp)
            canvas.drawRoundRect(rectF, radius, radius, borderPaint)
        }

        val secondaryHint = key.secondary
        if (settings.showSecondaryHints && secondaryHint != null && !compact) {
            hintPaint.color = theme.keySecondaryText
            hintPaint.textSize = dp(9.5f)
            canvas.drawText(secondaryHint, right - dp(4.5f), top + dp(11.5f) + yOff, hintPaint)
        }

        textPaint.color = when {
            isShiftOn || key.kind == KeyKind.ACCENT -> theme.accentText
            key.kind == KeyKind.SPECIAL -> theme.specialKeyText
            else -> theme.keyText
        }
        val label = formatKeyLabel(key)
        textPaint.textSize = when {
            key.action == KeyAction.SPACE -> dp(12.5f)
            compact || label.length > 2 -> dp(12.5f)
            else -> dp(18.5f)
        }
        val ty = rectF.centerY() - (textPaint.descent() + textPaint.ascent()) / 2f
        canvas.drawText(label, rectF.centerX(), ty, textPaint)
    }

    private fun formatKeyLabel(key: KeyDef): String {
        if (key.action == KeyAction.SPACE) return langPack.spaceLabel
        if (key.action == KeyAction.SHIFT) return if (shiftState == 2) "⇪" else "⇧"
        var label = key.label
        if (key.action == KeyAction.CHAR && label.length == 1 && shiftState != 0) {
            label = label.uppercase()
        }
        if (key.action == KeyAction.CHAR && settings.activeFontStyle != FontStyleId.NORMAL && label.length == 1 && label[0].isLetterOrDigit()) {
            label = FancyFonts.stylize(label, settings.activeFontStyle)
        }
        return label
    }

    private fun handlePointerDownAt(x: Float, y: Float, pointerId: Int) {
        // Multi-touch rollover: commit the previous non-gesturing key immediately so fast typing never drops letters
        val prevKey = pressedKey
        if (prevKey != null && !isGesturing && !spaceDragged && !bsDragged && !longPressTriggered) {
            cancelPendingLongPress()
            pressedKey = null
            pressedRect = null
            gesturePoints.clear()
            executeKey(prevKey)
        } else if (prevKey != null) {
            cancelPendingLongPress()
            pressedKey = null
            pressedRect = null
            isGesturing = false
            gesturePoints.clear()
        }

        activePointerId = pointerId
        longPressTriggered = false
        isGesturing = false
        spaceDragged = false
        bsDragged = false
        gesturePoints.clear()

        // Toolbar hit
        toolbarRects.firstOrNull { it.second.contains(x, y) }?.let { (id, _) ->
            listener?.onFeedback(true)
            handleToolbarAction(id)
            activePointerId = MotionEvent.INVALID_POINTER_ID
            return
        }

        // Predictions hit
        predRects.firstOrNull { it.second.contains(x, y) }?.let { (word, _) ->
            listener?.onFeedback(false)
            listener?.onSelectPrediction(word)
            activePointerId = MotionEvent.INVALID_POINTER_ID
            return
        }

        // Emoji grid touch-down: allow vertical scrolling OR tap-to-insert on lift
        if (drawer == Drawer.EMOJI && emojiGridRect.contains(x, y)) {
            emojiTouchDownY = y
            emojiLastY = y
            emojiDragging = false
            emojiDownValue = drawerRects.firstOrNull { it.first.first == "EMOJI_PICK" && it.second.contains(x, y) }?.first?.second
            return
        }

        // Drawer hit
        drawerRects.firstOrNull { it.second.contains(x, y) }?.let { (pair, _) ->
            listener?.onFeedback(false)
            when (pair.first) {
                "INSERT" -> listener?.onInsertText(pair.second, false)
                "EMOJI_CAT" -> {
                    activeEmojiCategory = pair.second
                    emojiScrollY = 0f
                }
                "EMOJI_ABC" -> {
                    drawer = Drawer.NONE
                    emojiScrollY = 0f
                }
                "EMOJI_BS" -> {
                    listener?.onBackspace(false)
                }
                "FONT" -> {
                    listener?.onSetFontStyle(FontStyleId.valueOf(pair.second))
                    drawer = Drawer.NONE
                }
                "LANG" -> {
                    listener?.onSwitchLanguage(pair.second)
                    drawer = Drawer.NONE
                }
                "VOICE_TOGGLE" -> listener?.onToggleVoice()
                "WHISPER" -> listener?.onToggleWhisper()
                "CLEANUP" -> listener?.onToggleSmartCleanup()
                "REWRITE" -> listener?.onRewriteBeforeCursor(settings.flowTone)
                "TONE" -> listener?.onSetFlowTone(FlowTone.valueOf(pair.second))
            }
            lastMeasureKey = computeMeasureKey()
            requestLayout()
            invalidate()
            activePointerId = MotionEvent.INVALID_POINTER_ID
            return
        }

        // Key hit
        val hit = hitRects.firstOrNull { it.contains(x, y) }
        if (hit != null) {
            pressedKey = hit.key
            pressedRect = RectF(hit.left, hit.top, hit.right, hit.bottom)
            if (hit.key.action == KeyAction.SPACE && settings.spacebarCursorSwipe) {
                spaceStartX = x
            } else if (hit.key.action == KeyAction.BACKSPACE) {
                if (settings.backspaceWordSwipe) bsStartX = x
                val br = object : Runnable {
                    override fun run() {
                        if (!bsDragged && pressedKey?.action == KeyAction.BACKSPACE) {
                            longPressTriggered = true
                            listener?.onFeedback(true)
                            listener?.onBackspace(false)
                            mainHandler.postDelayed(this, 55L)
                        }
                    }
                }
                backspaceRepeatRunnable = br
                mainHandler.postDelayed(br, 380L)
            } else if (hit.key.action == KeyAction.CHAR && layer == Layer.ALPHA && settings.gestureTyping) {
                gesturePoints.add(GesturePoint(x, y))
            }

            val hitKeyId = hit.key.id
            val matchesSettingsLongPress = when (settings.longPressSettingsTarget) {
                LongPressSettingsTarget.OFF -> false
                LongPressSettingsTarget.ANY -> true
                LongPressSettingsTarget.COMMA -> hit.key.value == "," || hit.key.label == ","
                LongPressSettingsTarget.SPACEBAR -> hit.key.action == KeyAction.SPACE
                LongPressSettingsTarget.ENTER -> hit.key.action == KeyAction.ENTER
            }
            if (matchesSettingsLongPress) {
                val sr = Runnable {
                    if (!isGesturing && !spaceDragged && !bsDragged && pressedKey?.id == hitKeyId) {
                        longPressTriggered = true
                        gesturePoints.clear()
                        pressedKey = null
                        pressedRect = null
                        listener?.onFeedback(true)
                        listener?.onOpenSettings()
                        invalidate()
                    }
                }
                settingsLongPressRunnable = sr
                mainHandler.postDelayed(sr, settings.longPressSettingsDelayMs.coerceIn(350, 900).toLong())
            }

            val sec = hit.key.secondary
            if (
                hit.key.action == KeyAction.CHAR &&
                sec != null &&
                settings.showSecondaryHints &&
                settings.longPressSettingsTarget != LongPressSettingsTarget.ANY &&
                !(settings.longPressSettingsTarget == LongPressSettingsTarget.COMMA && (hit.key.value == "," || hit.key.label == ","))
            ) {
                val r = Runnable {
                    if (!isGesturing && pressedKey?.id == hitKeyId) {
                        longPressTriggered = true
                        listener?.onFeedback(true)
                        listener?.onInsertText(sec, false)
                        pressedKey = null
                        pressedRect = null
                        invalidate()
                    }
                }
                longPressRunnable = r
                mainHandler.postDelayed(r, 380L)
            }
            invalidate()
        }
    }

    override fun onTouchEvent(event: MotionEvent): Boolean {
        when (event.actionMasked) {
            MotionEvent.ACTION_DOWN -> {
                handlePointerDownAt(event.getX(0), event.getY(0), event.getPointerId(0))
                return true
            }

            MotionEvent.ACTION_POINTER_DOWN -> {
                val idx = event.actionIndex
                handlePointerDownAt(event.getX(idx), event.getY(idx), event.getPointerId(idx))
                return true
            }

            MotionEvent.ACTION_MOVE -> {
                val idx = event.findPointerIndex(activePointerId)
                if (idx < 0) return true
                val x = event.getX(idx)
                val y = event.getY(idx)
                if (drawer == Drawer.EMOJI && (emojiDownValue != null || emojiDragging)) {
                    val dy = emojiLastY - y
                    emojiLastY = y
                    if (abs(y - emojiTouchDownY) > dp(8f)) emojiDragging = true
                    if (emojiDragging && emojiMaxScrollY > 0f) {
                        emojiScrollY = (emojiScrollY + dy).coerceIn(0f, emojiMaxScrollY)
                        invalidate()
                    }
                    return true
                }
                val k = pressedKey ?: return true
                if (k.action == KeyAction.SPACE && settings.spacebarCursorSwipe) {
                    val dx = x - spaceStartX
                    if (abs(dx) >= dp(14f)) {
                        cancelPendingLongPress()
                        spaceDragged = true
                        listener?.onMoveCursor(if (dx > 0) KeyAction.RIGHT else KeyAction.LEFT)
                        spaceStartX = x
                    }
                    return true
                }
                if (k.action == KeyAction.BACKSPACE && settings.backspaceWordSwipe) {
                    val dx = x - bsStartX
                    if (dx <= -dp(32f)) {
                        cancelPendingLongPress()
                        bsDragged = true
                        listener?.onFeedback(true)
                        listener?.onBackspace(true)
                        bsStartX = x
                    }
                    return true
                }
                if (k.action == KeyAction.CHAR && layer == Layer.ALPHA && settings.gestureTyping) {
                    val last = gesturePoints.lastOrNull()
                    if (last == null || hypot(x - last.x, y - last.y) >= dp(5f)) {
                        gesturePoints.add(GesturePoint(x, y))
                        var total = 0f
                        for (i in 1 until gesturePoints.size) {
                            val a = gesturePoints[i - 1]
                            val b = gesturePoints[i]
                            total += hypot(b.x - a.x, b.y - a.y)
                        }
                        if (total >= dp(24f)) {
                            isGesturing = true
                            cancelPendingLongPress()
                        }
                        invalidate()
                    }
                }
                return true
            }

            MotionEvent.ACTION_POINTER_UP -> {
                val upId = event.getPointerId(event.actionIndex)
                if (upId == activePointerId) {
                    finishActivePointer()
                }
                return true
            }

            MotionEvent.ACTION_UP, MotionEvent.ACTION_CANCEL -> {
                finishActivePointer()
                return true
            }
        }
        return super.onTouchEvent(event)
    }

    private fun finishActivePointer() {
        cancelPendingLongPress()
        activePointerId = MotionEvent.INVALID_POINTER_ID
        if (drawer == Drawer.EMOJI && (emojiDownValue != null || emojiDragging)) {
            val pick = emojiDownValue
            val wasDrag = emojiDragging
            emojiDownValue = null
            emojiDragging = false
            if (!wasDrag && pick != null) {
                listener?.onFeedback(false)
                listener?.onInsertText(pick, false)
                listener?.onEmojiUsed(pick)
            }
            return
        }
        val k = pressedKey
        pressedKey = null
        pressedRect = null

        if (isGesturing) {
            isGesturing = false
            val charRects = hitRects.filter { it.key.action == KeyAction.CHAR }
            val matches = PredictionEngine.decodeGesturePath(gesturePoints, charRects, langPack, userWords, personalVocab)
            gesturePoints.clear()
            if (matches.isNotEmpty()) {
                listener?.onFeedback(false)
                var word = matches.first()
                if (shiftState != 0) word = word.replaceFirstChar { it.uppercase() }
                if (settings.activeFontStyle != FontStyleId.NORMAL) word = FancyFonts.stylize(word, settings.activeFontStyle)
                listener?.onInsertText("$word ", true)
            }
            invalidate()
            return
        }

        gesturePoints.clear()
        if (k != null && !longPressTriggered && !spaceDragged && !bsDragged) {
            executeKey(k)
        }
        invalidate()
    }

    override fun onDetachedFromWindow() {
        cancelPendingLongPress()
        super.onDetachedFromWindow()
    }

    private fun cancelPendingLongPress() {
        longPressRunnable?.let { mainHandler.removeCallbacks(it) }
        longPressRunnable = null
        settingsLongPressRunnable?.let { mainHandler.removeCallbacks(it) }
        settingsLongPressRunnable = null
        backspaceRepeatRunnable?.let { mainHandler.removeCallbacks(it) }
        backspaceRepeatRunnable = null
    }

    private fun handleToolbarAction(id: String) {
        when (id) {
            "TOGGLE_TB" -> listener?.onToggleToolbar()
            "EMOJI" -> {
                drawer = if (drawer == Drawer.EMOJI) Drawer.NONE else Drawer.EMOJI
                emojiScrollY = 0f
            }
            "VOICE" -> drawer = if (drawer == Drawer.VOICE) Drawer.NONE else Drawer.VOICE
            "CLIP" -> drawer = if (drawer == Drawer.CLIPBOARD) Drawer.NONE else Drawer.CLIPBOARD
            "FONT" -> drawer = if (drawer == Drawer.FONTS) Drawer.NONE else Drawer.FONTS
            "SNIP" -> drawer = if (drawer == Drawer.SNIPPETS) Drawer.NONE else Drawer.SNIPPETS
            "LANG" -> drawer = if (drawer == Drawer.LANGUAGES) Drawer.NONE else Drawer.LANGUAGES
            "THEME" -> listener?.onCycleTheme()
            "HAND" -> listener?.onToggleOneHand()
            "PRIV" -> listener?.onToggleIncognito()
        }
        lastMeasureKey = computeMeasureKey()
        requestLayout()
        invalidate()
    }

    private fun executeKey(key: KeyDef) {
        listener?.onFeedback(key.kind != KeyKind.NORMAL || key.action != KeyAction.CHAR)
        when (key.action) {
            KeyAction.CHAR -> {
                var out = key.value
                if (shiftState != 0 && out.length == 1) out = out.uppercase()
                if (settings.activeFontStyle != FontStyleId.NORMAL && out.length == 1 && out[0].isLetterOrDigit()) {
                    out = FancyFonts.stylize(out, settings.activeFontStyle)
                }
                listener?.onInsertText(out, false)
            }
            KeyAction.SPACE -> listener?.onInsertText(" ", false)
            KeyAction.BACKSPACE -> listener?.onBackspace(false)
            KeyAction.ENTER -> listener?.onEnter()
            KeyAction.CLEAR -> listener?.onClear()
            KeyAction.TAB -> listener?.onInsertText(key.value, false)
            KeyAction.SHIFT -> {
                val now = System.currentTimeMillis()
                shiftState = if (now - lastShiftTapMs < 320L) {
                    if (shiftState == 2) 0 else 2
                } else {
                    if (shiftState == 0) 1 else 0
                }
                lastShiftTapMs = now
            }
            KeyAction.SYMBOLS -> { layer = Layer.SYM1; requestLayout() }
            KeyAction.SYMBOLS2 -> { layer = Layer.SYM2; requestLayout() }
            KeyAction.ALPHA -> { layer = Layer.ALPHA; requestLayout() }
            KeyAction.EMOJI -> { drawer = if (drawer == Drawer.EMOJI) Drawer.NONE else Drawer.EMOJI; requestLayout() }
            KeyAction.GLOBE -> {
                val list = settings.enabledLanguages.ifEmpty { listOf("en") }
                val idx = list.indexOf(settings.activeLanguage)
                listener?.onSwitchLanguage(list[(idx + 1) % list.size])
            }
            KeyAction.LEFT, KeyAction.RIGHT, KeyAction.UP, KeyAction.DOWN, KeyAction.HOME, KeyAction.END ->
                listener?.onMoveCursor(key.action)
        }
    }
}
