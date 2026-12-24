package `in`.vishalrana.justtype.data

object FancyFonts {
    private val smallCaps = mapOf(
        'a' to "ᴀ", 'b' to "ʙ", 'c' to "ᴄ", 'd' to "ᴅ", 'e' to "ᴇ", 'f' to "ғ", 'g' to "ɢ",
        'h' to "ʜ", 'i' to "ɪ", 'j' to "ᴊ", 'k' to "ᴋ", 'l' to "ʟ", 'm' to "ᴍ", 'n' to "ɴ",
        'o' to "ᴏ", 'p' to "ᴘ", 'q' to "ǫ", 'r' to "ʀ", 's' to "s", 't' to "ᴛ", 'u' to "ᴜ",
        'v' to "ᴠ", 'w' to "ᴡ", 'x' to "x", 'y' to "ʏ", 'z' to "ᴢ",
    )

    fun stylize(input: String, style: FontStyleId): String {
        if (style == FontStyleId.NORMAL) return input
        val sb = StringBuilder(input.length * 2)
        for (ch in input) {
            val code = ch.code
            val isUpper = code in 65..90
            val isLower = code in 97..122
            val isDigit = code in 48..57
            when (style) {
                FontStyleId.SMALL_CAPS -> sb.append(smallCaps[ch.lowercaseChar()] ?: ch.toString())
                FontStyleId.BOLD -> sb.appendCodePoint(
                    when {
                        isUpper -> 0x1D400 + (code - 65)
                        isLower -> 0x1D41A + (code - 97)
                        isDigit -> 0x1D7CE + (code - 48)
                        else -> code
                    }
                )
                FontStyleId.ITALIC -> {
                    if (ch == 'h') sb.append('ℎ')
                    else sb.appendCodePoint(
                        when {
                            isUpper -> 0x1D434 + (code - 65)
                            isLower -> 0x1D44E + (code - 97)
                            else -> code
                        }
                    )
                }
                FontStyleId.SANS_BOLD -> sb.appendCodePoint(
                    when {
                        isUpper -> 0x1D5D4 + (code - 65)
                        isLower -> 0x1D5EE + (code - 97)
                        isDigit -> 0x1D7EC + (code - 48)
                        else -> code
                    }
                )
                FontStyleId.SCRIPT -> sb.appendCodePoint(
                    when (code) {
                        66 -> 0x212C; 69 -> 0x2130; 70 -> 0x2131; 72 -> 0x210B; 73 -> 0x2110
                        76 -> 0x2112; 77 -> 0x2133; 82 -> 0x211B; 101 -> 0x212F; 103 -> 0x210A; 111 -> 0x2134
                        else -> when {
                            isUpper -> 0x1D49C + (code - 65)
                            isLower -> 0x1D4B6 + (code - 97)
                            else -> code
                        }
                    }
                )
                FontStyleId.DOUBLE_STRUCK -> sb.appendCodePoint(
                    when (code) {
                        67 -> 0x2102; 72 -> 0x210D; 78 -> 0x2115; 80 -> 0x2119; 81 -> 0x211A; 82 -> 0x211D; 90 -> 0x2124
                        else -> when {
                            isUpper -> 0x1D538 + (code - 65)
                            isLower -> 0x1D552 + (code - 97)
                            isDigit -> 0x1D7D8 + (code - 48)
                            else -> code
                        }
                    }
                )
                FontStyleId.MONO -> sb.appendCodePoint(
                    when {
                        isUpper -> 0x1D670 + (code - 65)
                        isLower -> 0x1D68A + (code - 97)
                        isDigit -> 0x1D7F6 + (code - 48)
                        else -> code
                    }
                )
                FontStyleId.NORMAL -> sb.append(ch)
            }
        }
        return sb.toString()
    }

    val quickEmojis = listOf(
        "😀", "😂", "🥰", "😍", "😎", "🤩", "🙏", "🔥", "❤️", "👍",
        "🇮🇳", "🪔", "🎉", "☕", "🤝", "✨", "🚀", "₹", "✓", "★",
        "→", "←", "😊", "🫡", "✌️", "🫶", "💯", "🏏", "🌺", "🎶",
    )
}
