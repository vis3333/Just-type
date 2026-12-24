package `in`.vishalrana.justtype

import android.Manifest
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color as AndroidColor
import android.os.Bundle
import android.provider.Settings
import android.speech.RecognitionListener
import android.speech.RecognizerIntent
import android.speech.SpeechRecognizer
import android.view.inputmethod.InputMethodManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import `in`.vishalrana.justtype.data.*
import `in`.vishalrana.justtype.engine.FeedbackEngine
import `in`.vishalrana.justtype.engine.FlowEngine
import `in`.vishalrana.justtype.storage.JustTypeStore
import java.util.Locale
import kotlin.random.Random

class MainActivity : ComponentActivity() {
    private val pendingTab = mutableStateOf<StudioTab?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        handleIntentTab(intent)
        val store = JustTypeStore(this)
        val feedback = FeedbackEngine(this)
        setContent {
            MaterialTheme(
                colorScheme = lightColorScheme(
                    primary = Color(0xFF2563EB),
                    background = Color(0xFFF8FAFC),
                    surface = Color(0xFFFFFFFF),
                )
            ) {
                JustTypeStudioApp(
                    store = store,
                    feedback = feedback,
                    pendingTab = pendingTab.value,
                    onConsumePendingTab = { pendingTab.value = null },
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        handleIntentTab(intent)
    }

    private fun handleIntentTab(intent: Intent?) {
        if (intent?.getStringExtra("open_tab") == "settings") {
            pendingTab.value = StudioTab.SETTINGS
        }
    }
}

private enum class StudioTab(val label: String) {
    SETUP("Setup"),
    THEMES("Themes"),
    LAYOUTS("Layouts"),
    TOOLS("Tools"),
    SETTINGS("Settings"),
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
private fun JustTypeStudioApp(
    store: JustTypeStore,
    feedback: FeedbackEngine,
    pendingTab: StudioTab?,
    onConsumePendingTab: () -> Unit,
) {
    val context = LocalContext.current
    var tab by remember { mutableStateOf(pendingTab ?: StudioTab.SETUP) }
    var settings by remember { mutableStateOf(store.loadSettings()) }
    var customThemes by remember { mutableStateOf(store.loadCustomThemes()) }
    var snippets by remember { mutableStateOf(store.loadSnippets()) }
    var clips by remember { mutableStateOf(store.loadClips()) }
    var personalVocab by remember { mutableStateOf(store.loadPersonalVocab()) }
    var dictationHistory by remember { mutableStateOf(store.loadDictationHistory()) }
    var testText by remember { mutableStateOf("") }
    var micGranted by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED
        )
    }
    var bubbleListening by remember { mutableStateOf(false) }
    var bubbleStatus by remember { mutableStateOf("") }
    val micPermLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        micGranted = granted
        bubbleStatus = if (granted) "Mic ready for offline dictation" else "Mic permission denied"
    }
    val inAppRecognizer = remember {
        if (SpeechRecognizer.isRecognitionAvailable(context)) SpeechRecognizer.createSpeechRecognizer(context) else null
    }
    DisposableEffect(inAppRecognizer) {
        onDispose { inAppRecognizer?.destroy() }
    }

    fun startBubbleDictation() {
        if (!micGranted) {
            micPermLauncher.launch(Manifest.permission.RECORD_AUDIO)
            return
        }
        val sr = inAppRecognizer
        if (sr == null) {
            bubbleStatus = "Speech recognizer unavailable"
            return
        }
        sr.setRecognitionListener(object : RecognitionListener {
            override fun onReadyForSpeech(params: Bundle?) {
                bubbleListening = true
                bubbleStatus = if (settings.voiceWhisperMode) "Whisper listening…" else "Listening…"
            }
            override fun onBeginningOfSpeech() {}
            override fun onRmsChanged(rmsdB: Float) {}
            override fun onBufferReceived(buffer: ByteArray?) {}
            override fun onEndOfSpeech() { bubbleListening = false }
            override fun onError(error: Int) {
                bubbleListening = false
                bubbleStatus = "Voice paused ($error)"
            }
            override fun onResults(results: Bundle?) {
                bubbleListening = false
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
                        testText = if (testText.isBlank()) res.cleaned else "$testText ${res.cleaned}"
                        bubbleStatus = "${res.fillersRemoved} fillers cut"
                        if (!settings.incognitoMode) {
                            val entry = DictationEntry(
                                id = "dict-${System.currentTimeMillis()}",
                                raw = raw,
                                cleaned = res.cleaned,
                                tone = settings.flowTone,
                                whisper = settings.voiceWhisperMode,
                                fillersRemoved = res.fillersRemoved,
                                correctionsApplied = res.correctionsApplied,
                            )
                            val next = (listOf(entry) + dictationHistory).take(40)
                            dictationHistory = next
                            store.saveDictationHistory(next)
                        }
                    }
                }
            }
            override fun onPartialResults(partialResults: Bundle?) {
                val p = partialResults?.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION)?.firstOrNull().orEmpty()
                if (p.isNotBlank()) bubbleStatus = p.take(36)
            }
            override fun onEvent(eventType: Int, params: Bundle?) {}
        })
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
        runCatching { sr.startListening(intent) }.onFailure {
            bubbleListening = false
            bubbleStatus = "Could not start mic"
        }
    }

    LaunchedEffect(pendingTab) {
        if (pendingTab != null) {
            tab = pendingTab
            onConsumePendingTab()
        }
    }

    fun updateSettings(next: KeyboardSettings) {
        settings = next
        store.saveSettings(next)
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = {
                    Text("Just Type", fontWeight = FontWeight.Bold)
                },
                colors = TopAppBarDefaults.topAppBarColors(
                    containerColor = Color.White,
                    titleContentColor = Color(0xFF0F172A),
                ),
            )
        },
        bottomBar = {
            NavigationBar(containerColor = Color.White) {
                StudioTab.entries.forEach { t ->
                    val icon = when (t) {
                        StudioTab.SETUP -> Icons.Default.Keyboard
                        StudioTab.THEMES -> Icons.Default.Palette
                        StudioTab.LAYOUTS -> Icons.Default.GridView
                        StudioTab.TOOLS -> Icons.Default.Build
                        StudioTab.SETTINGS -> Icons.Default.Settings
                    }
                    NavigationBarItem(
                        selected = tab == t,
                        onClick = { tab = t },
                        icon = { Icon(icon, contentDescription = t.label) },
                        label = { Text(t.label, fontSize = 11.sp, maxLines = 1) },
                    )
                }
            }
        },
    ) { padding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Color(0xFFF8FAFC))
                .padding(padding)
        ) {
            when (tab) {
                StudioTab.SETUP -> SetupTab(
                    context = context,
                    settings = settings,
                    customThemes = customThemes,
                    testText = testText,
                    onTestTextChange = { testText = it },
                )
                StudioTab.THEMES -> ThemesTab(
                    settings = settings,
                    customThemes = customThemes,
                    onSelectTheme = { id -> updateSettings(settings.copy(themeId = id)) },
                    onUpdateSettings = { updateSettings(it) },
                    onCreateTheme = { t ->
                        val next = listOf(t) + customThemes
                        customThemes = next
                        store.saveCustomThemes(next)
                        updateSettings(settings.copy(themeId = t.id))
                    },
                    onDeleteTheme = { id ->
                        val next = customThemes.filterNot { it.id == id }
                        customThemes = next
                        store.saveCustomThemes(next)
                        if (settings.themeId == id) updateSettings(settings.copy(themeId = BuiltInThemes.all.first().id))
                    },
                )
                StudioTab.LAYOUTS -> LayoutsTab(
                    settings = settings,
                    onUpdate = { updateSettings(it) },
                )
                StudioTab.TOOLS -> ToolsTab(
                    settings = settings,
                    snippets = snippets,
                    clips = clips,
                    personalVocab = personalVocab,
                    dictationHistory = dictationHistory,
                    onUpdateSettings = { updateSettings(it) },
                    onAddSnippet = { tr, ex ->
                        val next = listOf(SnippetItem("sn-${System.currentTimeMillis()}", tr, ex)) + snippets.filterNot { it.trigger == tr }
                        snippets = next
                        store.saveSnippets(next)
                    },
                    onDeleteSnippet = { id ->
                        val next = snippets.filterNot { it.id == id }
                        snippets = next
                        store.saveSnippets(next)
                    },
                    onAddClip = { text ->
                        val next = listOf(ClipboardItem("cl-${System.currentTimeMillis()}", text)) + clips
                        clips = next
                        store.saveClips(next)
                    },
                    onDeleteClip = { id ->
                        val next = clips.filterNot { it.id == id }
                        clips = next
                        store.saveClips(next)
                    },
                    onAddVocab = { term ->
                        val clean = term.trim()
                        if (clean.isNotEmpty() && personalVocab.none { it.equals(clean, ignoreCase = true) }) {
                            val next = listOf(clean) + personalVocab
                            personalVocab = next
                            store.savePersonalVocab(next)
                        }
                    },
                    onDeleteVocab = { term ->
                        val next = personalVocab.filterNot { it == term }
                        personalVocab = next
                        store.savePersonalVocab(next)
                    },
                    onClearHistory = {
                        dictationHistory = emptyList()
                        store.saveDictationHistory(emptyList())
                    },
                    onInsertToTest = { txt ->
                        testText = if (testText.isBlank()) txt else "$testText $txt"
                        tab = StudioTab.SETUP
                    },
                )
                StudioTab.SETTINGS -> SettingsTab(
                    settings = settings,
                    feedback = feedback,
                    learnedCount = store.loadUserWords().size,
                    micGranted = micGranted,
                    onRequestMic = { micPermLauncher.launch(Manifest.permission.RECORD_AUDIO) },
                    onUpdate = { updateSettings(it) },
                    onClearWords = { store.clearUserWords() },
                )
            }

            if (settings.floatingBubbleEnabled) {
                FloatingActionButton(
                    onClick = {
                        if (bubbleListening) {
                            runCatching { inAppRecognizer?.stopListening() }
                            bubbleListening = false
                        } else {
                            startBubbleDictation()
                        }
                    },
                    containerColor = if (bubbleListening) Color(0xFFE11D48) else if (settings.voiceWhisperMode) Color(0xFF4F46E5) else Color(0xFF2563EB),
                    contentColor = Color.White,
                    modifier = Modifier.align(Alignment.BottomEnd).padding(16.dp),
                ) {
                    Icon(
                        imageVector = if (bubbleListening) Icons.Default.MicOff else Icons.Default.Mic,
                        contentDescription = "Floating Dictation Bubble",
                    )
                }
                if (bubbleStatus.isNotBlank()) {
                    Card(
                        shape = RoundedCornerShape(12.dp),
                        colors = CardDefaults.cardColors(containerColor = Color(0xFF0F172A)),
                        modifier = Modifier.align(Alignment.BottomEnd).padding(end = 82.dp, bottom = 22.dp),
                    ) {
                        Text(
                            bubbleStatus,
                            color = Color.White,
                            fontSize = 11.sp,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun SetupTab(
    context: Context,
    settings: KeyboardSettings,
    customThemes: List<KeyboardTheme>,
    testText: String,
    onTestTextChange: (String) -> Unit,
) {
    val activeLang = Languages.byId(settings.activeLanguage)
    val activeLayout = BuiltInLayouts.byId(settings.layoutId)
    val activeTheme = BuiltInThemes.byId(settings.themeId, customThemes)

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Column {
                Text(
                    "Native Android Keyboard",
                    fontSize = 24.sp,
                    fontWeight = FontWeight.Bold,
                    color = Color(0xFF0F172A),
                )
                Spacer(Modifier.height(4.dp))
                Text(
                    "Zero ads · Native Android keyboard with optional online smart suggestions and offline fallback. Never sends passwords or Incognito text.",
                    fontSize = 13.sp,
                    color = Color(0xFF475569),
                )
            }
        }

        item {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Activate in 2 steps", fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                    Button(
                        onClick = {
                            context.startActivity(Intent(Settings.ACTION_INPUT_METHOD_SETTINGS))
                        },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp),
                    ) {
                        Text("1. Enable Just Type in Settings")
                    }
                    OutlinedButton(
                        onClick = {
                            val imm = context.getSystemService(Context.INPUT_METHOD_SERVICE) as? InputMethodManager
                            imm?.showInputMethodPicker()
                        },
                        modifier = Modifier.fillMaxWidth(),
                        shape = RoundedCornerShape(10.dp),
                    ) {
                        Text("2. Select Just Type Keyboard")
                    }
                }
            }
        }

        item {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Test your keyboard here", fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                    OutlinedTextField(
                        value = testText,
                        onValueChange = onTestTextChange,
                        placeholder = { Text("Tap here and glide-type or switch languages…") },
                        modifier = Modifier.fillMaxWidth().heightIn(min = 110.dp),
                    )
                    Text(
                        "Active: ${activeLayout.name} · ${activeTheme.name} · ${activeLang.nativeName}",
                        fontSize = 12.sp,
                        color = Color(0xFF64748B),
                    )
                }
            }
        }

        item {
            Card(
                shape = RoundedCornerShape(16.dp),
                colors = CardDefaults.cardColors(containerColor = Color(0xFFEFF6FF)),
                modifier = Modifier.fillMaxWidth(),
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("Just Type", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = Color(0xFF0F172A))
                    Text("Developed by Vishal Rana · Made in India", fontSize = 13.sp, color = Color(0xFF334155))
                    Text("All pro features free forever. Zero tracking.", fontSize = 12.sp, color = Color(0xFF475569))
                }
            }
        }
    }
}

private val STUDIO_SWATCHES = listOf(
    "#000000", "#0F172A", "#1E293B", "#334155", "#64748B", "#CBD5E1", "#E2E8F0", "#FFFFFF",
    "#1D4ED8", "#2563EB", "#0F766E", "#10B981", "#A3E635", "#EA580C", "#E11D48", "#7C3AED",
)

private val REMIX_ADJECTIVES = listOf("Velvet", "Arctic", "Ember", "Lunar", "Solar", "Nordic", "Saffron", "Alpine")
private val REMIX_NOUNS = listOf("Slate", "Mint", "Indigo", "Quartz", "Carbon", "Sage", "Dusk", "Jade")

private fun readableTextFor(bgColor: Int): Int {
    val lum = AndroidColor.red(bgColor) * 0.299 + AndroidColor.green(bgColor) * 0.587 + AndroidColor.blue(bgColor) * 0.114
    return if (lum < 145.0) AndroidColor.parseColor("#F8FAFC") else AndroidColor.parseColor("#0F172A")
}

private fun toHex(color: Int): String = String.format(Locale.US, "#%06X", 0xFFFFFF and color)

private fun remixThemePalette(mood: String): Triple<String, Map<String, String>, Boolean> {
    val resolved = if (mood == "Surprise") listOf("Dark", "Light", "AMOLED", "Pastel").random() else mood
    val baseHue = Random.nextFloat() * 360f
    val accentHue = (baseHue + listOf(0f, 30f, 150f, 210f).random()) % 360f
    val isDark = resolved == "Dark" || resolved == "AMOLED"
    val name = "${REMIX_ADJECTIVES.random()} ${REMIX_NOUNS.random()}"

    val bg: Int
    val toolbar: Int
    val key: Int
    val special: Int
    val accent: Int
    when (resolved) {
        "AMOLED" -> {
            bg = AndroidColor.BLACK
            toolbar = AndroidColor.HSVToColor(floatArrayOf(baseHue, 0.2f, 0.04f))
            key = AndroidColor.HSVToColor(floatArrayOf(baseHue, 0.22f, 0.10f))
            special = AndroidColor.HSVToColor(floatArrayOf(baseHue, 0.22f, 0.06f))
            accent = AndroidColor.HSVToColor(floatArrayOf(accentHue, 0.80f, 0.88f))
        }
        "Light" -> {
            bg = AndroidColor.HSVToColor(floatArrayOf(baseHue, 0.10f, 0.90f))
            toolbar = AndroidColor.HSVToColor(floatArrayOf(baseHue, 0.08f, 0.94f))
            key = AndroidColor.WHITE
            special = AndroidColor.HSVToColor(floatArrayOf(baseHue, 0.14f, 0.81f))
            accent = AndroidColor.HSVToColor(floatArrayOf(accentHue, 0.78f, 0.76f))
        }
        "Pastel" -> {
            bg = AndroidColor.HSVToColor(floatArrayOf(baseHue, 0.18f, 0.95f))
            toolbar = AndroidColor.HSVToColor(floatArrayOf(baseHue, 0.14f, 0.98f))
            key = AndroidColor.WHITE
            special = AndroidColor.HSVToColor(floatArrayOf(baseHue, 0.22f, 0.87f))
            accent = AndroidColor.HSVToColor(floatArrayOf(accentHue, 0.56f, 0.84f))
        }
        else -> {
            bg = AndroidColor.HSVToColor(floatArrayOf(baseHue, 0.28f, 0.12f))
            toolbar = AndroidColor.HSVToColor(floatArrayOf(baseHue, 0.26f, 0.10f))
            key = AndroidColor.HSVToColor(floatArrayOf(baseHue, 0.24f, 0.21f))
            special = AndroidColor.HSVToColor(floatArrayOf(baseHue, 0.24f, 0.15f))
            accent = AndroidColor.HSVToColor(floatArrayOf(accentHue, 0.74f, 0.88f))
        }
    }
    return Triple(
        name,
        mapOf(
            "BG" to toHex(bg),
            "Toolbar" to toHex(toolbar),
            "Key" to toHex(key),
            "Special" to toHex(special),
            "Accent" to toHex(accent),
        ),
        isDark,
    )
}

@Composable
private fun ThemesTab(
    settings: KeyboardSettings,
    customThemes: List<KeyboardTheme>,
    onSelectTheme: (String) -> Unit,
    onUpdateSettings: (KeyboardSettings) -> Unit,
    onCreateTheme: (KeyboardTheme) -> Unit,
    onDeleteTheme: (String) -> Unit,
) {
    var showCreator by remember { mutableStateOf(false) }
    var newName by remember { mutableStateOf("My Custom Skin") }
    var newBgHex by remember { mutableStateOf("#1A1B26") }
    var newToolbarHex by remember { mutableStateOf("#16161E") }
    var newKeyHex by remember { mutableStateOf("#24283B") }
    var newSpecialHex by remember { mutableStateOf("#1F2335") }
    var newAccentHex by remember { mutableStateOf("#7AA2F7") }
    var activeSlot by remember { mutableStateOf("Accent") }
    var remixMood by remember { mutableStateOf("Surprise") }

    var newRadius by remember { mutableFloatStateOf(9f) }
    var newGap by remember { mutableFloatStateOf(4.5f) }
    var newElevation by remember { mutableFloatStateOf(1f) }
    var newBorder by remember { mutableFloatStateOf(1f) }
    var useMono by remember { mutableStateOf(false) }

    val allThemes = customThemes + BuiltInThemes.all

    val previewBg = runCatching { AndroidColor.parseColor(newBgHex.trim()) }.getOrDefault(AndroidColor.parseColor("#1A1B26"))
    val previewToolbar = runCatching { AndroidColor.parseColor(newToolbarHex.trim()) }.getOrDefault(previewBg)
    val previewKey = runCatching { AndroidColor.parseColor(newKeyHex.trim()) }.getOrDefault(AndroidColor.parseColor("#24283B"))
    val previewSpecial = runCatching { AndroidColor.parseColor(newSpecialHex.trim()) }.getOrDefault(previewBg)
    val previewAccent = runCatching { AndroidColor.parseColor(newAccentHex.trim()) }.getOrDefault(AndroidColor.parseColor("#7AA2F7"))
    val previewKeyText = readableTextFor(previewKey)
    val previewIsDark = (AndroidColor.red(previewBg) * 0.299 + AndroidColor.green(previewBg) * 0.587 + AndroidColor.blue(previewBg) * 0.114) < 140.0

    fun setSlotHex(hex: String) {
        when (activeSlot) {
            "BG" -> newBgHex = hex
            "Toolbar" -> newToolbarHex = hex
            "Key" -> newKeyHex = hex
            "Special" -> newSpecialHex = hex
            "Accent" -> newAccentHex = hex
        }
    }

    fun getSlotHex(): String = when (activeSlot) {
        "BG" -> newBgHex
        "Toolbar" -> newToolbarHex
        "Key" -> newKeyHex
        "Special" -> newSpecialHex
        else -> newAccentHex
    }

    fun applyRemix(mood: String) {
        val (name, colors, _) = remixThemePalette(mood)
        newName = name
        newBgHex = colors["BG"] ?: newBgHex
        newToolbarHex = colors["Toolbar"] ?: newToolbarHex
        newKeyHex = colors["Key"] ?: newKeyHex
        newSpecialHex = colors["Special"] ?: newSpecialHex
        newAccentHex = colors["Accent"] ?: newAccentHex
        showCreator = true
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Row(
                Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Column(Modifier.weight(1f)) {
                    Text("Theme Studio", fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    Text("${allThemes.size} skins unlocked free", fontSize = 12.sp, color = Color(0xFF64748B))
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = { applyRemix(remixMood) }) {
                        Text("Remix")
                    }
                    Button(onClick = { showCreator = !showCreator }) {
                        Text(if (showCreator) "Close" else "New Skin")
                    }
                }
            }
        }

        if (showCreator) {
            item {
                Card(shape = RoundedCornerShape(16.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("Advanced Theme Generator", fontWeight = FontWeight.SemiBold, fontSize = 15.sp)

                        // Live mini keyboard preview
                        Column(
                            Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(12.dp))
                                .background(Color(previewBg))
                                .padding(
                                    start = settings.horizontalPaddingDp.coerceIn(0, 20).dp,
                                    end = settings.horizontalPaddingDp.coerceIn(0, 20).dp,
                                    top = 6.dp,
                                    bottom = (6 + settings.bottomGesturePaddingDp.coerceIn(0, 24) / 2).dp,
                                ),
                            verticalArrangement = Arrangement.spacedBy(newGap.dp),
                        ) {
                            if (settings.showToolbar) {
                                Row(
                                    Modifier
                                        .fillMaxWidth()
                                        .height(22.dp)
                                        .clip(RoundedCornerShape(6.dp))
                                        .background(Color(previewToolbar))
                                        .padding(horizontal = 8.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically,
                                ) {
                                    Text("Toolbar", fontSize = 10.sp, color = Color(previewKeyText))
                                    Text(if (settings.showToolbarThemeIcon) "Theme" else "Clean", fontSize = 10.sp, color = Color(previewAccent))
                                }
                            }
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(newGap.dp)) {
                                listOf("Q", "W", "E", "R", "T", "Y").forEach { ch ->
                                    Box(
                                        Modifier
                                            .weight(1f)
                                            .height(26.dp)
                                            .clip(RoundedCornerShape(newRadius.dp))
                                            .background(Color(previewKey))
                                            .border(
                                                width = newBorder.dp,
                                                color = if (previewIsDark) Color(0x28FFFFFF) else Color(0x220F172A),
                                                shape = RoundedCornerShape(newRadius.dp),
                                            ),
                                        contentAlignment = Alignment.Center,
                                    ) {
                                        Text(ch, fontSize = 11.sp, color = Color(previewKeyText))
                                    }
                                }
                            }
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(newGap.dp)) {
                                Box(
                                    Modifier.weight(1.2f).height(26.dp).clip(RoundedCornerShape(newRadius.dp)).background(Color(previewSpecial)),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text("?123", fontSize = 9.sp, color = Color(readableTextFor(previewSpecial)))
                                }
                                Box(
                                    Modifier.weight(3f).height(26.dp).clip(RoundedCornerShape(newRadius.dp)).background(Color(previewKey)),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text("Just Type", fontSize = 10.sp, color = Color(previewKeyText))
                                }
                                Box(
                                    Modifier.weight(1.3f).height(26.dp).clip(RoundedCornerShape(newRadius.dp)).background(Color(previewAccent)),
                                    contentAlignment = Alignment.Center,
                                ) {
                                    Text("↵", fontSize = 11.sp, color = Color(readableTextFor(previewAccent)))
                                }
                            }
                        }

                        OutlinedTextField(
                            value = newName,
                            onValueChange = { newName = it },
                            label = { Text("Skin name") },
                            modifier = Modifier.fillMaxWidth(),
                        )

                        // Auto Remix Moods
                        Text("Remix mood", fontSize = 12.sp, fontWeight = FontWeight.Medium, color = Color(0xFF475569))
                        Row(
                            Modifier.horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            listOf("Surprise", "Dark", "Light", "AMOLED", "Pastel").forEach { mood ->
                                FilterChip(
                                    selected = remixMood == mood,
                                    onClick = {
                                        remixMood = mood
                                        applyRemix(mood)
                                    },
                                    label = { Text(mood, maxLines = 1) },
                                )
                            }
                        }

                        // Key Shape Presets
                        Text("Key shape preset", fontSize = 12.sp, fontWeight = FontWeight.Medium, color = Color(0xFF475569))
                        Row(
                            Modifier.horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            listOf("Rounded", "Flat", "Pill", "Outlined", "3D", "Sharp", "Seamless").forEach { style ->
                                FilterChip(
                                    selected = false,
                                    onClick = {
                                        when (style) {
                                            "Rounded" -> { newRadius = 10f; newGap = 4.5f; newElevation = 1f; newBorder = 1f }
                                            "Flat" -> { newRadius = 8f; newGap = 4.5f; newElevation = 0f; newBorder = 0f }
                                            "Pill" -> { newRadius = 18f; newGap = 5f; newElevation = 1f; newBorder = 0f }
                                            "Outlined" -> { newRadius = 9f; newGap = 4.5f; newElevation = 0f; newBorder = 2f }
                                            "3D" -> { newRadius = 7f; newGap = 5.5f; newElevation = 3f; newBorder = 1f }
                                            "Sharp" -> { newRadius = 2f; newGap = 4f; newElevation = 0f; newBorder = 1f }
                                            "Seamless" -> { newRadius = 4f; newGap = 1.5f; newElevation = 0f; newBorder = 0f }
                                        }
                                    },
                                    label = { Text(style, maxLines = 1) },
                                )
                            }
                        }

                        // Color Slot Selector + Swatch Grid
                        Text("Color grid · $activeSlot", fontSize = 12.sp, fontWeight = FontWeight.Medium, color = Color(0xFF475569))
                        Row(
                            Modifier.horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            listOf("BG", "Toolbar", "Key", "Special", "Accent").forEach { slot ->
                                FilterChip(
                                    selected = activeSlot == slot,
                                    onClick = { activeSlot = slot },
                                    label = { Text(slot, maxLines = 1) },
                                )
                            }
                        }
                        STUDIO_SWATCHES.chunked(8).forEach { row ->
                            Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                row.forEach { hex ->
                                    val cInt = AndroidColor.parseColor(hex)
                                    val isSel = getSlotHex().equals(hex, ignoreCase = true)
                                    Box(
                                        Modifier
                                            .weight(1f)
                                            .height(28.dp)
                                            .clip(RoundedCornerShape(7.dp))
                                            .background(Color(cInt))
                                            .border(
                                                width = if (isSel) 2.dp else 1.dp,
                                                color = if (isSel) Color(0xFF2563EB) else Color(0x33000000),
                                                shape = RoundedCornerShape(7.dp),
                                            )
                                            .clickable { setSlotHex(hex) }
                                    )
                                }
                            }
                        }
                        OutlinedTextField(
                            value = getSlotHex(),
                            onValueChange = { setSlotHex(it) },
                            label = { Text("$activeSlot Hex") },
                            modifier = Modifier.fillMaxWidth(),
                        )

                        // Geometry & Padding Sliders
                        Text("Corner rounding: ${newRadius.toInt()} dp", fontSize = 12.sp, color = Color(0xFF475569))
                        Slider(value = newRadius, onValueChange = { newRadius = it }, valueRange = 0f..20f)
                        Text("Key spacing (gap): ${String.format(Locale.US, "%.1f", newGap)} dp", fontSize = 12.sp, color = Color(0xFF475569))
                        Slider(value = newGap, onValueChange = { newGap = it }, valueRange = 1f..10f)
                        Text("Shadow elevation: ${newElevation.toInt()} dp", fontSize = 12.sp, color = Color(0xFF475569))
                        Slider(value = newElevation, onValueChange = { newElevation = it }, valueRange = 0f..4f)
                        Text("Border width: ${String.format(Locale.US, "%.1f", newBorder)} dp", fontSize = 12.sp, color = Color(0xFF475569))
                        Slider(value = newBorder, onValueChange = { newBorder = it }, valueRange = 0f..3f)
                        Text("Side padding: ${settings.horizontalPaddingDp} dp", fontSize = 12.sp, color = Color(0xFF475569))
                        Slider(
                            value = settings.horizontalPaddingDp.toFloat(),
                            onValueChange = { onUpdateSettings(settings.copy(horizontalPaddingDp = it.toInt().coerceIn(0, 24))) },
                            valueRange = 0f..24f,
                        )
                        Text("Bottom gesture-bar padding: ${settings.bottomGesturePaddingDp} dp", fontSize = 12.sp, color = Color(0xFF475569))
                        Slider(
                            value = settings.bottomGesturePaddingDp.toFloat(),
                            onValueChange = { onUpdateSettings(settings.copy(bottomGesturePaddingDp = it.toInt().coerceIn(0, 40))) },
                            valueRange = 0f..40f,
                        )

                        ToggleRow("Show top toolbar", settings.showToolbar) { onUpdateSettings(settings.copy(showToolbar = it)) }
                        ToggleRow("Use monospace key font", useMono) { useMono = it }

                        Button(
                            onClick = {
                                val theme = KeyboardTheme(
                                    id = "custom-${System.currentTimeMillis()}",
                                    name = newName.trim().ifEmpty { "Custom Skin" },
                                    family = "Custom",
                                    isDark = previewIsDark,
                                    isBuiltIn = false,
                                    background = previewBg,
                                    toolbarBg = previewToolbar,
                                    keyBg = previewKey,
                                    keyPressedBg = previewAccent,
                                    keyText = previewKeyText,
                                    keySecondaryText = if (previewIsDark) AndroidColor.LTGRAY else AndroidColor.GRAY,
                                    specialKeyBg = previewSpecial,
                                    specialKeyText = readableTextFor(previewSpecial),
                                    accentBg = previewAccent,
                                    accentText = readableTextFor(previewAccent),
                                    borderColor = if (previewIsDark) AndroidColor.argb(48, 255, 255, 255) else AndroidColor.argb(38, 15, 23, 42),
                                    borderWidthDp = newBorder,
                                    keyRadiusDp = newRadius,
                                    keyGapDp = newGap,
                                    keyElevationDp = newElevation,
                                    gestureColor = previewAccent,
                                    useMonoFont = useMono,
                                )
                                onCreateTheme(theme)
                                showCreator = false
                            },
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text("Save & Apply Skin")
                        }
                    }
                }
            }
        }

        items(allThemes, key = { it.id }) { t ->
            val selected = t.id == settings.themeId
            Card(
                shape = RoundedCornerShape(14.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
                modifier = Modifier
                    .fillMaxWidth()
                    .border(
                        width = if (selected) 2.dp else 1.dp,
                        color = if (selected) Color(0xFF2563EB) else Color(0xFFE2E8F0),
                        shape = RoundedCornerShape(14.dp),
                    )
                    .clickable { onSelectTheme(t.id) },
            ) {
                Row(
                    Modifier.padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Box(
                        Modifier
                            .size(58.dp, 40.dp)
                            .clip(RoundedCornerShape(8.dp))
                            .background(Color(t.background))
                            .padding(5.dp)
                    ) {
                        Row(Modifier.fillMaxSize(), horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                            Box(Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(4.dp)).background(Color(t.keyBg)))
                            Box(Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(4.dp)).background(Color(t.specialKeyBg)))
                            Box(Modifier.weight(1f).fillMaxHeight().clip(RoundedCornerShape(4.dp)).background(Color(t.accentBg)))
                        }
                    }
                    Column(Modifier.weight(1f)) {
                        Text(t.name, fontWeight = FontWeight.SemiBold, fontSize = 14.sp)
                        Text("${t.family} · ${if (t.isDark) "Dark" else "Light"}", fontSize = 12.sp, color = Color(0xFF64748B))
                    }
                    if (selected) {
                        Text("Active", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = Color(0xFF2563EB))
                    } else if (!t.isBuiltIn) {
                        IconButton(onClick = { onDeleteTheme(t.id) }) {
                            Icon(Icons.Default.Delete, contentDescription = "Delete", tint = Color(0xFFDC2626))
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun LayoutsTab(settings: KeyboardSettings, onUpdate: (KeyboardSettings) -> Unit) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item {
            Column {
                Text("Layouts & Mode", fontSize = 22.sp, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(6.dp))
                Row(
                    Modifier.horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    KeyboardMode.entries.forEach { mode ->
                        FilterChip(
                            selected = settings.keyboardMode == mode,
                            onClick = { onUpdate(settings.copy(keyboardMode = mode)) },
                            label = { Text(mode.label, maxLines = 1) },
                        )
                    }
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(14.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    ToggleRow("Number row", settings.showNumberRow) { onUpdate(settings.copy(showNumberRow = it)) }
                    ToggleRow("Cursor arrow row", settings.showCursorRow) { onUpdate(settings.copy(showCursorRow = it)) }
                    ToggleRow("Secondary symbol hints", settings.showSecondaryHints) { onUpdate(settings.copy(showSecondaryHints = it)) }
                    Text("Key height: ${settings.keyHeightDp.toInt()} dp", fontSize = 12.sp, color = Color(0xFF475569))
                    Slider(
                        value = settings.keyHeightDp,
                        onValueChange = { onUpdate(settings.copy(keyHeightDp = it)) },
                        valueRange = 42f..62f,
                    )
                }
            }
        }

        items(BuiltInLayouts.all, key = { it.id }) { l ->
            val selected = l.id == settings.layoutId
            Card(
                shape = RoundedCornerShape(14.dp),
                colors = CardDefaults.cardColors(containerColor = Color.White),
                modifier = Modifier
                    .fillMaxWidth()
                    .border(
                        width = if (selected) 2.dp else 1.dp,
                        color = if (selected) Color(0xFF2563EB) else Color(0xFFE2E8F0),
                        shape = RoundedCornerShape(14.dp),
                    )
                    .clickable { onUpdate(settings.copy(layoutId = l.id)) },
            ) {
                Row(Modifier.padding(14.dp), verticalAlignment = Alignment.CenterVertically) {
                    Column(Modifier.weight(1f)) {
                        Text(l.name, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
                        Text(l.description, fontSize = 12.sp, color = Color(0xFF64748B))
                    }
                    if (selected) {
                        Text("Active", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = Color(0xFF2563EB))
                    }
                }
            }
        }
    }
}

@Composable
private fun ToolsTab(
    settings: KeyboardSettings,
    snippets: List<SnippetItem>,
    clips: List<ClipboardItem>,
    personalVocab: List<String>,
    dictationHistory: List<DictationEntry>,
    onUpdateSettings: (KeyboardSettings) -> Unit,
    onAddSnippet: (String, String) -> Unit,
    onDeleteSnippet: (String) -> Unit,
    onAddClip: (String) -> Unit,
    onDeleteClip: (String) -> Unit,
    onAddVocab: (String) -> Unit,
    onDeleteVocab: (String) -> Unit,
    onClearHistory: () -> Unit,
    onInsertToTest: (String) -> Unit,
) {
    var trigger by remember { mutableStateOf("") }
    var expansion by remember { mutableStateOf("") }
    var clipInput by remember { mutableStateOf("") }
    var vocabInput by remember { mutableStateOf("") }
    var flowInput by remember { mutableStateOf("um meet at 3, actually no, 4 pm comma first test flow second check whisper") }
    var previewTone by remember { mutableStateOf(settings.flowTone) }
    val flowResult = FlowEngine.cleanupTranscript(
        raw = flowInput,
        removeFillers = settings.voiceSmartCleanup,
        autoPunctuate = settings.voiceAutoPunctuate,
        fixSelfCorrections = settings.voiceSmartCleanup,
        tone = previewTone,
        personalVocab = personalVocab,
    )
    val totalFillers = dictationHistory.sumOf { it.fillersRemoved }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Column {
                Text("Languages & Flow Studio", fontSize = 22.sp, fontWeight = FontWeight.Bold)
                Text(
                    "${dictationHistory.size} dictations · $totalFillers fillers cut · ${personalVocab.size} vocab terms",
                    fontSize = 12.sp,
                    color = Color(0xFF64748B),
                )
            }
        }

        item {
            Card(shape = RoundedCornerShape(14.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Voice Cleanup & Tone Studio", fontWeight = FontWeight.SemiBold)
                    OutlinedTextField(
                        value = flowInput,
                        onValueChange = { flowInput = it },
                        label = { Text("Rough speech or draft") },
                        modifier = Modifier.fillMaxWidth(),
                    )
                    Row(
                        Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        FlowTone.entries.forEach { t ->
                            FilterChip(
                                selected = previewTone == t,
                                onClick = { previewTone = t },
                                label = { Text(t.label, maxLines = 1) },
                            )
                        }
                    }
                    Text(
                        flowResult.cleaned.ifBlank { "Type rough text above to preview." },
                        fontSize = 13.sp,
                        color = Color(0xFF0F172A),
                    )
                    Text(
                        "${flowResult.fillersRemoved} fillers · ${flowResult.correctionsApplied} fixes · ${flowResult.wordsSaved} words saved",
                        fontSize = 11.sp,
                        color = Color(0xFF64748B),
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = { if (flowResult.cleaned.isNotBlank()) onInsertToTest(flowResult.cleaned) }) {
                            Text("Insert in Test Box")
                        }
                        OutlinedButton(onClick = { onUpdateSettings(settings.copy(flowTone = previewTone)) }) {
                            Text("Set Default")
                        }
                    }
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(14.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Personal Vocabulary", fontWeight = FontWeight.SemiBold)
                    Text("Protected from autocorrect and exact-cased in voice cleanup.", fontSize = 12.sp, color = Color(0xFF64748B))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(value = vocabInput, onValueChange = { vocabInput = it }, label = { Text("Add term") }, modifier = Modifier.weight(1f))
                        Button(onClick = {
                            if (vocabInput.isNotBlank()) {
                                onAddVocab(vocabInput.trim())
                                vocabInput = ""
                            }
                        }) { Text("Add") }
                    }
                    personalVocab.forEach { term ->
                        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                            Text(term, modifier = Modifier.weight(1f), fontSize = 13.sp, fontWeight = FontWeight.Medium)
                            IconButton(onClick = { onDeleteVocab(term) }) {
                                Icon(Icons.Default.Delete, contentDescription = "Delete", tint = Color(0xFF94A3B8))
                            }
                        }
                    }
                }
            }
        }

        if (dictationHistory.isNotEmpty()) {
            item {
                Card(shape = RoundedCornerShape(14.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                    Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween, verticalAlignment = Alignment.CenterVertically) {
                            Text("Recent Dictations", fontWeight = FontWeight.SemiBold)
                            TextButton(onClick = onClearHistory) { Text("Clear", color = Color(0xFFDC2626)) }
                        }
                        dictationHistory.take(10).forEach { entry ->
                            Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                                Column(Modifier.weight(1f)) {
                                    Text(entry.cleaned, fontSize = 13.sp, maxLines = 2)
                                    Text("${entry.tone.label} · ${entry.fillersRemoved} fillers cut", fontSize = 11.sp, color = Color(0xFF64748B))
                                }
                                TextButton(onClick = { onInsertToTest(entry.cleaned) }) { Text("Insert") }
                            }
                        }
                    }
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(14.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Active Language", fontWeight = FontWeight.SemiBold)
                    Row(
                        Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        Languages.all.forEach { lp ->
                            FilterChip(
                                selected = settings.activeLanguage == lp.id,
                                onClick = {
                                    val enabled = if (settings.enabledLanguages.contains(lp.id)) settings.enabledLanguages else settings.enabledLanguages + lp.id
                                    onUpdateSettings(settings.copy(activeLanguage = lp.id, enabledLanguages = enabled))
                                },
                                label = { Text(lp.nativeName, maxLines = 1) },
                            )
                        }
                    }
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(14.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Fancy Font Style", fontWeight = FontWeight.SemiBold)
                    Row(
                        Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        FontStyleId.entries.forEach { f ->
                            FilterChip(
                                selected = settings.activeFontStyle == f,
                                onClick = { onUpdateSettings(settings.copy(activeFontStyle = f)) },
                                label = { Text(f.label, maxLines = 1) },
                            )
                        }
                    }
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(14.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Text Snippets", fontWeight = FontWeight.SemiBold)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(value = trigger, onValueChange = { trigger = it }, label = { Text("Trigger") }, modifier = Modifier.weight(0.4f))
                        OutlinedTextField(value = expansion, onValueChange = { expansion = it }, label = { Text("Text") }, modifier = Modifier.weight(0.6f))
                    }
                    Button(
                        onClick = {
                            if (trigger.isNotBlank() && expansion.isNotBlank()) {
                                onAddSnippet(trigger.trim().lowercase(), expansion.trim())
                                trigger = ""
                                expansion = ""
                            }
                        },
                        modifier = Modifier.fillMaxWidth(),
                    ) { Text("Add Snippet") }
                    snippets.forEach { sn ->
                        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                            Column(Modifier.weight(1f)) {
                                Text("/${sn.trigger}", fontWeight = FontWeight.SemiBold, color = Color(0xFF2563EB), fontSize = 12.sp)
                                Text(sn.expansion, fontSize = 13.sp, maxLines = 1)
                            }
                            IconButton(onClick = { onDeleteSnippet(sn.id) }) {
                                Icon(Icons.Default.Delete, contentDescription = "Delete", tint = Color(0xFF94A3B8))
                            }
                        }
                    }
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(14.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Offline Clipboard", fontWeight = FontWeight.SemiBold)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.CenterVertically) {
                        OutlinedTextField(value = clipInput, onValueChange = { clipInput = it }, label = { Text("Save clip") }, modifier = Modifier.weight(1f))
                        Button(onClick = {
                            if (clipInput.isNotBlank()) {
                                onAddClip(clipInput.trim())
                                clipInput = ""
                            }
                        }) { Text("Save") }
                    }
                    clips.forEach { c ->
                        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
                            Text(c.text, modifier = Modifier.weight(1f), fontSize = 13.sp, maxLines = 2)
                            IconButton(onClick = { onDeleteClip(c.id) }) {
                                Icon(Icons.Default.Delete, contentDescription = "Delete", tint = Color(0xFF94A3B8))
                            }
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SettingsTab(
    settings: KeyboardSettings,
    feedback: FeedbackEngine,
    learnedCount: Int,
    micGranted: Boolean,
    onRequestMic: () -> Unit,
    onUpdate: (KeyboardSettings) -> Unit,
    onClearWords: () -> Unit,
) {
    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item { Text("Settings & Privacy", fontSize = 22.sp, fontWeight = FontWeight.Bold) }

        item {
            Card(shape = RoundedCornerShape(14.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("Voice Dictation & Quill Flow", fontWeight = FontWeight.SemiBold)
                    ToggleRow("Show Mic icon on toolbar", settings.showToolbarMicIcon) { onUpdate(settings.copy(showToolbarMicIcon = it)) }
                    ToggleRow("Smart filler & correction cleanup", settings.voiceSmartCleanup) { onUpdate(settings.copy(voiceSmartCleanup = it)) }
                    ToggleRow("Auto-punctuate & capitalize", settings.voiceAutoPunctuate) { onUpdate(settings.copy(voiceAutoPunctuate = it)) }
                    ToggleRow("Whisper Mode (quiet pause)", settings.voiceWhisperMode) { onUpdate(settings.copy(voiceWhisperMode = it)) }
                    ToggleRow("In-app floating dictation bubble", settings.floatingBubbleEnabled) { onUpdate(settings.copy(floatingBubbleEnabled = it)) }
                    Text("Default tone", fontSize = 12.sp, color = Color(0xFF475569))
                    Row(
                        Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        FlowTone.entries.forEach { t ->
                            FilterChip(
                                selected = settings.flowTone == t,
                                onClick = { onUpdate(settings.copy(flowTone = t)) },
                                label = { Text(t.label, maxLines = 1) },
                            )
                        }
                    }
                    Text("Voice language", fontSize = 12.sp, color = Color(0xFF475569))
                    Row(
                        Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                    ) {
                        FlowEngine.voiceLanguages.forEach { (code, label) ->
                            FilterChip(
                                selected = settings.voiceLanguage == code,
                                onClick = { onUpdate(settings.copy(voiceLanguage = code)) },
                                label = { Text(label, maxLines = 1) },
                            )
                        }
                    }
                    OutlinedButton(onClick = onRequestMic, modifier = Modifier.fillMaxWidth()) {
                        Text(if (micGranted) "Microphone Permission Granted" else "Grant Microphone Permission")
                    }
                    Text(
                        "Uses online speech recognition when enabled for higher accuracy, or falls back to on-device voice packs when offline.",
                        fontSize = 11.sp,
                        color = Color(0xFF64748B),
                    )
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(14.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("Connected Smart Typing", fontWeight = FontWeight.SemiBold)
                    ToggleRow("Online smart suggestions", settings.onlineSuggestionsEnabled) { onUpdate(settings.copy(onlineSuggestionsEnabled = it)) }
                    ToggleRow("Online voice accuracy", settings.onlineVoiceEnabled) { onUpdate(settings.copy(onlineVoiceEnabled = it)) }
                    Text(
                        "Combines an open-source English frequency dictionary & bigrams (instant offline) with Datamuse (WordNet/Google Ngrams) and Google Suggest HTTPS autocomplete when connected. Paused in Incognito and password fields.",
                        fontSize = 11.sp,
                        color = Color(0xFF64748B),
                    )
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(14.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(Modifier.padding(14.dp)) {
                    ToggleRow("Glide gesture typing", settings.gestureTyping) { onUpdate(settings.copy(gestureTyping = it)) }
                    ToggleRow("Spacebar cursor swipe", settings.spacebarCursorSwipe) { onUpdate(settings.copy(spacebarCursorSwipe = it)) }
                    ToggleRow("Swipe backspace delete word", settings.backspaceWordSwipe) { onUpdate(settings.copy(backspaceWordSwipe = it)) }
                    ToggleRow("Auto-capitalize", settings.autoCapitalize) { onUpdate(settings.copy(autoCapitalize = it)) }
                    ToggleRow("Double-space period", settings.doubleSpacePeriod) { onUpdate(settings.copy(doubleSpacePeriod = it)) }
                    ToggleRow("Smart autocorrect", settings.autoCorrect) { onUpdate(settings.copy(autoCorrect = it)) }
                    ToggleRow("Key popup preview", settings.keyPopupPreview) { onUpdate(settings.copy(keyPopupPreview = it)) }
                    ToggleRow("Show top toolbar above keyboard", settings.showToolbar) { onUpdate(settings.copy(showToolbar = it)) }
                    ToggleRow("Show Theme icon on toolbar", settings.showToolbarThemeIcon) { onUpdate(settings.copy(showToolbarThemeIcon = it)) }
                    ToggleRow("Show Emoji icon on toolbar", settings.showToolbarEmojiIcon) { onUpdate(settings.copy(showToolbarEmojiIcon = it)) }
                    ToggleRow("Incognito (no learning)", settings.incognitoMode) { onUpdate(settings.copy(incognitoMode = it)) }
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(14.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Long-press key to open Settings", fontWeight = FontWeight.SemiBold)
                    Text(
                        "Open Settings even when toolbar icons are hidden. Any key overrides letter hints.",
                        fontSize = 12.sp,
                        color = Color(0xFF64748B),
                    )
                    Row(
                        Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        LongPressSettingsTarget.entries.forEach { target ->
                            FilterChip(
                                selected = settings.longPressSettingsTarget == target,
                                onClick = { onUpdate(settings.copy(longPressSettingsTarget = target)) },
                                label = { Text(target.label, maxLines = 1) },
                            )
                        }
                    }
                    Text("Long-press delay: ${settings.longPressSettingsDelayMs} ms", fontSize = 12.sp, color = Color(0xFF475569))
                    Slider(
                        value = settings.longPressSettingsDelayMs.toFloat(),
                        onValueChange = { onUpdate(settings.copy(longPressSettingsDelayMs = it.toInt().coerceIn(350, 900))) },
                        valueRange = 350f..900f,
                    )
                    Text("Bottom gesture-bar padding: ${settings.bottomGesturePaddingDp} dp", fontSize = 12.sp, color = Color(0xFF475569))
                    Slider(
                        value = settings.bottomGesturePaddingDp.toFloat(),
                        onValueChange = { onUpdate(settings.copy(bottomGesturePaddingDp = it.toInt().coerceIn(0, 40))) },
                        valueRange = 0f..40f,
                    )
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(14.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Column(Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Sound & Haptics", fontWeight = FontWeight.SemiBold)
                    Row(
                        Modifier.horizontalScroll(rememberScrollState()),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                    ) {
                        SoundProfile.entries.forEach { sp ->
                            FilterChip(
                                selected = settings.soundProfile == sp,
                                onClick = {
                                    onUpdate(settings.copy(soundProfile = sp))
                                    feedback.playKeyFeedback(sp, settings.soundVolume, settings.hapticsEnabled, settings.hapticMs, false)
                                },
                                label = { Text(sp.label, maxLines = 1) },
                            )
                        }
                    }
                    Text("Volume: ${(settings.soundVolume * 100).toInt()}%", fontSize = 12.sp)
                    Slider(value = settings.soundVolume, onValueChange = { onUpdate(settings.copy(soundVolume = it)) }, valueRange = 0f..1f)
                    ToggleRow("Vibration haptics", settings.hapticsEnabled) { onUpdate(settings.copy(hapticsEnabled = it)) }
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(14.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                Row(
                    Modifier.padding(14.dp).fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column {
                        Text("Learned words: $learnedCount", fontWeight = FontWeight.Medium)
                        Text("Stored only on this device", fontSize = 12.sp, color = Color(0xFF64748B))
                    }
                    TextButton(onClick = onClearWords) { Text("Clear", color = Color(0xFFDC2626)) }
                }
            }
        }

        item {
            Card(shape = RoundedCornerShape(14.dp), colors = CardDefaults.cardColors(containerColor = Color(0xFFF1F5F9))) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Text("Just Type — Native Android", fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Text("Developer: Vishal Rana · Made in India", fontSize = 13.sp, color = Color(0xFF334155))
                    Text("Online smart typing + offline fallback · Zero ads", fontSize = 12.sp, color = Color(0xFF64748B))
                }
            }
        }
    }
}

@Composable
private fun ToggleRow(title: String, checked: Boolean, onChange: (Boolean) -> Unit) {
    Row(
        Modifier.fillMaxWidth().padding(vertical = 2.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(title, fontSize = 14.sp, color = Color(0xFF0F172A))
        Switch(checked = checked, onCheckedChange = onChange)
    }
}
