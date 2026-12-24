package `in`.vishalrana.justtype.data

object BuiltInLayouts {
    private val defaultHints = mapOf(
        "q" to "1", "w" to "2", "e" to "3", "r" to "4", "t" to "5",
        "y" to "6", "u" to "7", "i" to "8", "o" to "9", "p" to "0",
        "a" to "@", "s" to "#", "d" to "₹", "f" to "_", "g" to "&",
        "h" to "-", "j" to "+", "k" to "(", "l" to ")",
        "z" to "*", "x" to "\"", "c" to "'", "v" to ":", "b" to ";",
        "n" to "!", "m" to "?",
    )

    private fun charRow(prefix: String, chars: List<String>): List<KeyDef> =
        chars.mapIndexed { idx, ch ->
            KeyDef(id = "$prefix-$idx", label = ch, value = ch, secondary = defaultHints[ch])
        }

    val all: List<CustomLayout> = listOf(
        CustomLayout(
            id = "samsung-one-ui",
            name = "Samsung One UI",
            base = "Samsung",
            description = "Balanced spacing with emoji, comma, period, and tall keycaps.",
            isBuiltIn = true,
            rows = listOf(
                charRow("s1", listOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p")),
                charRow("s2", listOf("a", "s", "d", "f", "g", "h", "j", "k", "l")),
                listOf(KeyDef("s-sh", "⇧", width = 1.5f, action = KeyAction.SHIFT, kind = KeyKind.SPECIAL)) +
                    charRow("s3", listOf("z", "x", "c", "v", "b", "n", "m")) +
                    listOf(KeyDef("s-bs", "⌫", width = 1.5f, action = KeyAction.BACKSPACE, kind = KeyKind.SPECIAL)),
                listOf(
                    KeyDef("s-sym", "!#1", width = 1.35f, action = KeyAction.SYMBOLS, kind = KeyKind.SPECIAL),
                    KeyDef("s-em", "☺", width = 1f, action = KeyAction.EMOJI, kind = KeyKind.SPECIAL),
                    KeyDef("s-cm", ",", ",", secondary = "₹", width = 0.9f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("s-sp", "Space", " ", width = 4.1f, action = KeyAction.SPACE, kind = KeyKind.NORMAL),
                    KeyDef("s-dt", ".", ".", secondary = "!", width = 0.9f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("s-en", "↵", width = 1.75f, action = KeyAction.ENTER, kind = KeyKind.ACCENT),
                ),
            ),
        ),
        CustomLayout(
            id = "gboard-classic",
            name = "Gboard Classic",
            base = "Gboard",
            description = "Fast thumb-reach QWERTY with quick language globe key.",
            isBuiltIn = true,
            rows = listOf(
                charRow("g1", listOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p")),
                charRow("g2", listOf("a", "s", "d", "f", "g", "h", "j", "k", "l")),
                listOf(KeyDef("g-sh", "⇧", width = 1.5f, action = KeyAction.SHIFT, kind = KeyKind.SPECIAL)) +
                    charRow("g3", listOf("z", "x", "c", "v", "b", "n", "m")) +
                    listOf(KeyDef("g-bs", "⌫", width = 1.5f, action = KeyAction.BACKSPACE, kind = KeyKind.SPECIAL)),
                listOf(
                    KeyDef("g-sym", "?123", width = 1.45f, action = KeyAction.SYMBOLS, kind = KeyKind.SPECIAL),
                    KeyDef("g-cm", ",", ",", width = 0.9f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("g-gl", "🌐", width = 1f, action = KeyAction.GLOBE, kind = KeyKind.SPECIAL),
                    KeyDef("g-sp", "Space", " ", width = 4.15f, action = KeyAction.SPACE, kind = KeyKind.NORMAL),
                    KeyDef("g-dt", ".", ".", secondary = ",", width = 0.9f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("g-en", "↵", width = 1.6f, action = KeyAction.ENTER, kind = KeyKind.ACCENT),
                ),
            ),
        ),
        CustomLayout(
            id = "kyng-pro-india",
            name = "KYNG Pro India",
            base = "KYNG",
            description = "Dedicated ₹ rupee, @, and .com shortcut keys for Indian users.",
            isBuiltIn = true,
            rows = listOf(
                charRow("k1", listOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p")),
                charRow("k2", listOf("a", "s", "d", "f", "g", "h", "j", "k", "l")),
                listOf(KeyDef("k-sh", "⇧", width = 1.45f, action = KeyAction.SHIFT, kind = KeyKind.SPECIAL)) +
                    charRow("k3", listOf("z", "x", "c", "v", "b", "n", "m")) +
                    listOf(KeyDef("k-bs", "⌫", width = 1.55f, action = KeyAction.BACKSPACE, kind = KeyKind.SPECIAL)),
                listOf(
                    KeyDef("k-sym", "?123", width = 1.2f, action = KeyAction.SYMBOLS, kind = KeyKind.SPECIAL),
                    KeyDef("k-rs", "₹", "₹", secondary = "$", width = 0.85f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("k-at", "@", "@", secondary = "#", width = 0.85f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("k-sp", "Space", " ", width = 3.7f, action = KeyAction.SPACE, kind = KeyKind.NORMAL),
                    KeyDef("k-dt", ".", ".", secondary = "?", width = 0.8f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("k-com", ".com", ".com", secondary = ".in", width = 1.15f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("k-en", "↵", width = 1.45f, action = KeyAction.ENTER, kind = KeyKind.ACCENT),
                ),
            ),
        ),
        CustomLayout(
            id = "kyng-developer",
            name = "Developer Compact",
            base = "KYNG",
            description = "Brackets, Tab, arrows, and fast punctuation for coding.",
            isBuiltIn = true,
            rows = listOf(
                listOf(
                    KeyDef("d-tb", "Tab", "  ", width = 1.1f, action = KeyAction.TAB, kind = KeyKind.SPECIAL),
                    KeyDef("d-ob", "{", "{", secondary = "["),
                    KeyDef("d-cb", "}", "}", secondary = "]"),
                    KeyDef("d-op", "(", "(", secondary = "<"),
                    KeyDef("d-cp", ")", ")", secondary = ">"),
                    KeyDef("d-eq", "=", "=", secondary = "==="),
                    KeyDef("d-us", "_", "_", secondary = "-"),
                    KeyDef("d-sl", "/", "/", secondary = "\\"),
                    KeyDef("d-sm", ";", ";", secondary = ":"),
                    KeyDef("d-cl", "Clr", width = 1.1f, action = KeyAction.CLEAR, kind = KeyKind.SPECIAL),
                ),
                charRow("d1", listOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p")),
                charRow("d2", listOf("a", "s", "d", "f", "g", "h", "j", "k", "l")),
                listOf(KeyDef("d-sh", "⇧", width = 1.45f, action = KeyAction.SHIFT, kind = KeyKind.SPECIAL)) +
                    charRow("d3", listOf("z", "x", "c", "v", "b", "n", "m")) +
                    listOf(KeyDef("d-bs", "⌫", width = 1.55f, action = KeyAction.BACKSPACE, kind = KeyKind.SPECIAL)),
                listOf(
                    KeyDef("d-sym", "?123", width = 1.25f, action = KeyAction.SYMBOLS, kind = KeyKind.SPECIAL),
                    KeyDef("d-lt", "←", width = 0.9f, action = KeyAction.LEFT, kind = KeyKind.SPECIAL),
                    KeyDef("d-sp", "Space", " ", width = 4.3f, action = KeyAction.SPACE, kind = KeyKind.NORMAL),
                    KeyDef("d-rt", "→", width = 0.9f, action = KeyAction.RIGHT, kind = KeyKind.SPECIAL),
                    KeyDef("d-dt", ".", ".", width = 0.9f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("d-en", "↵", width = 1.75f, action = KeyAction.ENTER, kind = KeyKind.ACCENT),
                ),
            ),
        ),
        CustomLayout(
            id = "colemak",
            name = "Colemak Ergonomic",
            base = "Custom",
            description = "Minimizes finger travel with optimized home row.",
            isBuiltIn = true,
            rows = listOf(
                charRow("c1", listOf("q", "w", "f", "p", "g", "j", "l", "u", "y", ";")),
                charRow("c2", listOf("a", "r", "s", "t", "d", "h", "n", "e", "i", "o")),
                listOf(KeyDef("c-sh", "⇧", width = 1.5f, action = KeyAction.SHIFT, kind = KeyKind.SPECIAL)) +
                    charRow("c3", listOf("z", "x", "c", "v", "b", "k", "m")) +
                    listOf(KeyDef("c-bs", "⌫", width = 1.5f, action = KeyAction.BACKSPACE, kind = KeyKind.SPECIAL)),
                listOf(
                    KeyDef("c-sym", "?123", width = 1.4f, action = KeyAction.SYMBOLS, kind = KeyKind.SPECIAL),
                    KeyDef("c-cm", ",", ",", width = 0.9f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("c-sp", "Space", " ", width = 4.9f, action = KeyAction.SPACE, kind = KeyKind.NORMAL),
                    KeyDef("c-dt", ".", ".", width = 0.9f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("c-en", "↵", width = 1.9f, action = KeyAction.ENTER, kind = KeyKind.ACCENT),
                ),
            ),
        ),
        CustomLayout(
            id = "dvorak",
            name = "Dvorak Classic",
            base = "Custom",
            description = "Alternating-hand layout with left-side vowel cluster.",
            isBuiltIn = true,
            rows = listOf(
                charRow("v1", listOf("'", ",", ".", "p", "y", "f", "g", "c", "r", "l")),
                charRow("v2", listOf("a", "o", "e", "u", "i", "d", "h", "t", "n", "s")),
                listOf(KeyDef("v-sh", "⇧", width = 1.35f, action = KeyAction.SHIFT, kind = KeyKind.SPECIAL)) +
                    charRow("v3", listOf(";", "q", "j", "k", "x", "b", "m", "w")) +
                    listOf(KeyDef("v-bs", "⌫", width = 1.35f, action = KeyAction.BACKSPACE, kind = KeyKind.SPECIAL)),
                listOf(
                    KeyDef("v-sym", "?123", width = 1.35f, action = KeyAction.SYMBOLS, kind = KeyKind.SPECIAL),
                    KeyDef("v-v", "v", "v"),
                    KeyDef("v-z", "z", "z"),
                    KeyDef("v-sp", "Space", " ", width = 4.3f, action = KeyAction.SPACE, kind = KeyKind.NORMAL),
                    KeyDef("v-dt", ".", ".", width = 0.9f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("v-en", "↵", width = 1.65f, action = KeyAction.ENTER, kind = KeyKind.ACCENT),
                ),
            ),
        ),
        CustomLayout(
            id = "azerty",
            name = "AZERTY European",
            base = "Custom",
            description = "Classic French & Belgian AZERTY layout with quick accents.",
            isBuiltIn = true,
            rows = listOf(
                charRow("az1", listOf("a", "z", "e", "r", "t", "y", "u", "i", "o", "p")),
                charRow("az2", listOf("q", "s", "d", "f", "g", "h", "j", "k", "l", "m")),
                listOf(KeyDef("az-sh", "⇧", width = 1.4f, action = KeyAction.SHIFT, kind = KeyKind.SPECIAL)) +
                    charRow("az3", listOf("w", "x", "c", "v", "b", "n", "é")) +
                    listOf(KeyDef("az-bs", "⌫", width = 1.5f, action = KeyAction.BACKSPACE, kind = KeyKind.SPECIAL)),
                listOf(
                    KeyDef("az-sym", "?123", width = 1.4f, action = KeyAction.SYMBOLS, kind = KeyKind.SPECIAL),
                    KeyDef("az-cm", ",", ",", width = 0.9f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("az-gl", "🌐", width = 1f, action = KeyAction.GLOBE, kind = KeyKind.SPECIAL),
                    KeyDef("az-sp", "Space", " ", width = 4.1f, action = KeyAction.SPACE, kind = KeyKind.NORMAL),
                    KeyDef("az-dt", ".", ".", width = 0.9f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("az-en", "↵", width = 1.7f, action = KeyAction.ENTER, kind = KeyKind.ACCENT),
                ),
            ),
        ),
        CustomLayout(
            id = "qwertz",
            name = "QWERTZ Central EU",
            base = "Custom",
            description = "German & Central European QWERTZ layout with Y/Z swapped.",
            isBuiltIn = true,
            rows = listOf(
                charRow("qz1", listOf("q", "w", "e", "r", "t", "z", "u", "i", "o", "p")),
                charRow("qz2", listOf("a", "s", "d", "f", "g", "h", "j", "k", "l", "ö")),
                listOf(KeyDef("qz-sh", "⇧", width = 1.45f, action = KeyAction.SHIFT, kind = KeyKind.SPECIAL)) +
                    charRow("qz3", listOf("y", "x", "c", "v", "b", "n", "m")) +
                    listOf(KeyDef("qz-bs", "⌫", width = 1.55f, action = KeyAction.BACKSPACE, kind = KeyKind.SPECIAL)),
                listOf(
                    KeyDef("qz-sym", "?123", width = 1.4f, action = KeyAction.SYMBOLS, kind = KeyKind.SPECIAL),
                    KeyDef("qz-cm", ",", ",", width = 0.9f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("qz-gl", "🌐", width = 1f, action = KeyAction.GLOBE, kind = KeyKind.SPECIAL),
                    KeyDef("qz-sp", "Space", " ", width = 4.1f, action = KeyAction.SPACE, kind = KeyKind.NORMAL),
                    KeyDef("qz-dt", ".", ".", width = 0.9f, action = KeyAction.CHAR, kind = KeyKind.SPECIAL),
                    KeyDef("qz-en", "↵", width = 1.7f, action = KeyAction.ENTER, kind = KeyKind.ACCENT),
                ),
            ),
        ),
    )

    fun byId(id: String, custom: List<CustomLayout> = emptyList()): CustomLayout =
        (custom + all).firstOrNull { it.id == id } ?: all.first()
}
