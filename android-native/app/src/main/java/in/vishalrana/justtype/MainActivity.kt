package `in`.vishalrana.justtype

import android.content.Context
import android.content.Intent
import android.graphics.Color as AndroidColor
import android.os.Bundle
import android.provider.Settings
import android.view.inputmethod.InputMethodManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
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
import `in`.vishalrana.justtype.storage.JustTypeStore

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
    var testText by remember { mutableStateOf("") }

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
                )
                StudioTab.SETTINGS -> SettingsTab(
                    settings = settings,
                    feedback = feedback,
                    learnedCount = store.loadUserWords().size,
                    onUpdate = { updateSettings(it) },
                    onClearWords = { store.clearUserWords() },
                )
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
            Text(
                "Native Android Keyboard",
                fontSize = 24.sp,
                fontWeight = FontWeight.Bold,
                color = Color(0xFF0F172A),
            )
            Spacer(Modifier.height(4.dp))
            Text(
                "Zero ads · No internet permission · 100% offline privacy. Works system-wide in WhatsApp, Chrome, Messages, and every app.",
                fontSize = 13.sp,
                color = Color(0xFF475569),
            )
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

@Composable
private fun ThemesTab(
    settings: KeyboardSettings,
    customThemes: List<KeyboardTheme>,
    onSelectTheme: (String) -> Unit,
    onCreateTheme: (KeyboardTheme) -> Unit,
    onDeleteTheme: (String) -> Unit,
) {
    var showCreator by remember { mutableStateOf(false) }
    var newName by remember { mutableStateOf("My Custom Theme") }
    var newBgHex by remember { mutableStateOf("#111827") }
    var newKeyHex by remember { mutableStateOf("#1F2937") }
    var newAccentHex by remember { mutableStateOf("#2563EB") }
    var newRadius by remember { mutableFloatStateOf(10f) }

    val allThemes = customThemes + BuiltInThemes.all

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
                Column {
                    Text("Themes", fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    Text("${allThemes.size} themes unlocked free", fontSize = 12.sp, color = Color(0xFF64748B))
                }
                Button(onClick = { showCreator = !showCreator }) {
                    Text(if (showCreator) "Close" else "New Theme")
                }
            }
        }

        if (showCreator) {
            item {
                Card(shape = RoundedCornerShape(16.dp), colors = CardDefaults.cardColors(containerColor = Color.White)) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text("Create Custom Theme", fontWeight = FontWeight.SemiBold)
                        OutlinedTextField(value = newName, onValueChange = { newName = it }, label = { Text("Theme name") }, modifier = Modifier.fillMaxWidth())
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            OutlinedTextField(value = newBgHex, onValueChange = { newBgHex = it }, label = { Text("BG Hex") }, modifier = Modifier.weight(1f))
                            OutlinedTextField(value = newKeyHex, onValueChange = { newKeyHex = it }, label = { Text("Key Hex") }, modifier = Modifier.weight(1f))
                            OutlinedTextField(value = newAccentHex, onValueChange = { newAccentHex = it }, label = { Text("Accent") }, modifier = Modifier.weight(1f))
                        }
                        Text("Key radius: ${newRadius.toInt()} dp", fontSize = 12.sp)
                        Slider(value = newRadius, onValueChange = { newRadius = it }, valueRange = 2f..18f)
                        Button(
                            onClick = {
                                val bg = runCatching { AndroidColor.parseColor(newBgHex.trim()) }.getOrDefault(AndroidColor.parseColor("#111827"))
                                val key = runCatching { AndroidColor.parseColor(newKeyHex.trim()) }.getOrDefault(AndroidColor.parseColor("#1F2937"))
                                val acc = runCatching { AndroidColor.parseColor(newAccentHex.trim()) }.getOrDefault(AndroidColor.parseColor("#2563EB"))
                                val isDark = (AndroidColor.red(key) * 0.299 + AndroidColor.green(key) * 0.587 + AndroidColor.blue(key) * 0.114) < 140
                                val txt = if (isDark) AndroidColor.WHITE else AndroidColor.parseColor("#0F172A")
                                val theme = KeyboardTheme(
                                    id = "custom-${System.currentTimeMillis()}",
                                    name = newName.trim().ifEmpty { "Custom Theme" },
                                    family = "Custom",
                                    isDark = isDark,
                                    isBuiltIn = false,
                                    background = bg,
                                    toolbarBg = bg,
                                    keyBg = key,
                                    keyPressedBg = acc,
                                    keyText = txt,
                                    keySecondaryText = if (isDark) AndroidColor.LTGRAY else AndroidColor.GRAY,
                                    specialKeyBg = bg,
                                    specialKeyText = txt,
                                    accentBg = acc,
                                    accentText = AndroidColor.WHITE,
                                    borderColor = if (isDark) AndroidColor.argb(40, 255, 255, 255) else AndroidColor.argb(30, 0, 0, 0),
                                    borderWidthDp = 1f,
                                    keyRadiusDp = newRadius,
                                    keyGapDp = 4.5f,
                                    keyElevationDp = 1f,
                                    gestureColor = acc,
                                )
                                onCreateTheme(theme)
                                showCreator = false
                            },
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text("Save & Apply Theme")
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
    onUpdateSettings: (KeyboardSettings) -> Unit,
    onAddSnippet: (String, String) -> Unit,
    onDeleteSnippet: (String) -> Unit,
    onAddClip: (String) -> Unit,
    onDeleteClip: (String) -> Unit,
) {
    var trigger by remember { mutableStateOf("") }
    var expansion by remember { mutableStateOf("") }
    var clipInput by remember { mutableStateOf("") }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp),
    ) {
        item {
            Text("Languages & Pro Tools", fontSize = 22.sp, fontWeight = FontWeight.Bold)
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
                Column(Modifier.padding(14.dp)) {
                    ToggleRow("Glide gesture typing", settings.gestureTyping) { onUpdate(settings.copy(gestureTyping = it)) }
                    ToggleRow("Spacebar cursor swipe", settings.spacebarCursorSwipe) { onUpdate(settings.copy(spacebarCursorSwipe = it)) }
                    ToggleRow("Swipe backspace delete word", settings.backspaceWordSwipe) { onUpdate(settings.copy(backspaceWordSwipe = it)) }
                    ToggleRow("Auto-capitalize", settings.autoCapitalize) { onUpdate(settings.copy(autoCapitalize = it)) }
                    ToggleRow("Double-space period", settings.doubleSpacePeriod) { onUpdate(settings.copy(doubleSpacePeriod = it)) }
                    ToggleRow("Smart autocorrect", settings.autoCorrect) { onUpdate(settings.copy(autoCorrect = it)) }
                    ToggleRow("Key popup preview", settings.keyPopupPreview) { onUpdate(settings.copy(keyPopupPreview = it)) }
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
                    Text("No internet permission · Zero ads · All features free", fontSize = 12.sp, color = Color(0xFF64748B))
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
