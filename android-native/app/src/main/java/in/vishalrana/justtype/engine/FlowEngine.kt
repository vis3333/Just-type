package `in`.vishalrana.justtype.engine

import `in`.vishalrana.justtype.data.FlowTone

data class FlowCleanupResult(
    val cleaned: String,
    val fillersRemoved: Int,
    val correctionsApplied: Int,
    val wordsSaved: Int,
)

object FlowEngine {
    private val langToBcp47 = mapOf(
        "en" to "en-IN",
        "hinglish" to "en-IN",
        "hi" to "hi-IN",
        "pa" to "pa-IN",
        "mr" to "mr-IN",
        "ta" to "ta-IN",
        "te" to "te-IN",
        "bn" to "bn-IN",
        "gu" to "gu-IN",
        "es" to "es-ES",
        "fr" to "fr-FR",
        "de" to "de-DE",
        "ar" to "ar-SA",
    )

    val voiceLanguages = listOf(
        "auto" to "Auto (active language)",
        "en-IN" to "English (India)",
        "en-US" to "English (US)",
        "hi-IN" to "हिन्दी (Hindi)",
        "pa-IN" to "ਪੰਜਾਬੀ (Punjabi)",
        "mr-IN" to "मराठी (Marathi)",
        "ta-IN" to "தமிழ் (Tamil)",
        "te-IN" to "తెలుగు (Telugu)",
        "bn-IN" to "বাংলা (Bengali)",
        "gu-IN" to "ગુજરાતી (Gujarati)",
        "es-ES" to "Español (Spanish)",
        "fr-FR" to "Français (French)",
        "de-DE" to "Deutsch (German)",
        "ar-SA" to "العربية (Arabic)",
    )

    fun resolveVoiceLocale(voiceLanguage: String, activeLanguage: String): String {
        if (voiceLanguage.isNotBlank() && voiceLanguage != "auto") return voiceLanguage
        return langToBcp47[activeLanguage] ?: "en-IN"
    }

    private fun countWords(text: String): Int {
        val trimmed = text.trim()
        if (trimmed.isEmpty()) return 0
        return trimmed.split(Regex("\\s+")).size
    }

    private val spokenPunctuation = listOf(
        Regex("\\b(?:new paragraph|next paragraph)\\b", RegexOption.IGNORE_CASE) to "\n\n",
        Regex("\\b(?:new line|next line|line break)\\b", RegexOption.IGNORE_CASE) to "\n",
        Regex("\\bquestion mark\\b", RegexOption.IGNORE_CASE) to "?",
        Regex("\\b(?:exclamation mark|exclamation point)\\b", RegexOption.IGNORE_CASE) to "!",
        Regex("\\b(?:full stop|period)\\b", RegexOption.IGNORE_CASE) to ".",
        Regex("\\bcomma\\b", RegexOption.IGNORE_CASE) to ",",
        Regex("\\b(?:semicolon|semi colon)\\b", RegexOption.IGNORE_CASE) to ";",
        Regex("\\bcolon\\b", RegexOption.IGNORE_CASE) to ":",
    )

    private val multiWordFillers = listOf(
        Regex("\\b(?:you know what i mean|you know)\\b", RegexOption.IGNORE_CASE),
        Regex("\\b(?:sort of|kind of)\\s+(?=(?:like|um|uh|a|the)\\b)", RegexOption.IGNORE_CASE),
        Regex("\\b(?:so like|and like)\\b", RegexOption.IGNORE_CASE),
    )

    private val singleFillerRegex = Regex("(^|[\\s,;:.!?])(?:um+|uh+|umm+|uhh+|erm+|hmm+|ah+)(?=$|[\\s,;:.!?])", RegexOption.IGNORE_CASE)
    private val hesitantLikeRegex = Regex("(^|[\\s,])like,\\s+", RegexOption.IGNORE_CASE)
    private val basicallyRegex = Regex("(^|[.!?]\\s+)(?:basically|literally|actually)\\s*,\\s*", RegexOption.IGNORE_CASE)
    private val stutterRegex = Regex("\\b([a-zA-Z]+)(?:\\s+\\1\\b)+", RegexOption.IGNORE_CASE)

    private val scratchThatRegex = Regex("[^.!?\\n]*\\b(?:scratch that|forget that)\\b\\s*,?\\s*", RegexOption.IGNORE_CASE)
    private val selfCorrectionPatterns = listOf(
        Regex("(\\b\\S+)\\s*,?\\s*\\b(?:actually no|wait no|sorry no|no wait|oh wait|never mind|nevermind)\\b\\s*,?\\s*", RegexOption.IGNORE_CASE),
        Regex("(\\b[A-Za-z0-9:]+)\\s*,\\s*\\b(?:wait|actually|sorry|i mean|rather)\\b\\s*,\\s*", RegexOption.IGNORE_CASE),
    )

    private val professionalReplacements = listOf(
        Regex("\\bgonna\\b", RegexOption.IGNORE_CASE) to "going to",
        Regex("\\bwanna\\b", RegexOption.IGNORE_CASE) to "want to",
        Regex("\\bgotta\\b", RegexOption.IGNORE_CASE) to "need to",
        Regex("\\bcan't\\b", RegexOption.IGNORE_CASE) to "cannot",
        Regex("\\bdon't\\b", RegexOption.IGNORE_CASE) to "do not",
        Regex("\\bwon't\\b", RegexOption.IGNORE_CASE) to "will not",
        Regex("\\bi'm\\b", RegexOption.IGNORE_CASE) to "I am",
        Regex("\\bi'll\\b", RegexOption.IGNORE_CASE) to "I will",
        Regex("\\bi've\\b", RegexOption.IGNORE_CASE) to "I have",
        Regex("\\bthx\\b", RegexOption.IGNORE_CASE) to "thank you very much",
        Regex("\\bhey\\b", RegexOption.IGNORE_CASE) to "Hello",
        Regex("\\byeah\\b|\\byep\\b", RegexOption.IGNORE_CASE) to "yes",
        Regex("\\basap\\b", RegexOption.IGNORE_CASE) to "as soon as possible",
        Regex("\\bpls\\b|\\bplz\\b", RegexOption.IGNORE_CASE) to "please",
    )

    private val casualReplacements = listOf(
        Regex("\\bdo not\\b", RegexOption.IGNORE_CASE) to "don't",
        Regex("\\bcannot\\b", RegexOption.IGNORE_CASE) to "can't",
        Regex("\\bwill not\\b", RegexOption.IGNORE_CASE) to "won't",
        Regex("\\bI am\\b") to "I'm",
        Regex("\\bI will\\b") to "I'll",
        Regex("\\bI have\\b") to "I've",
        Regex("\\bHello,\\s*", RegexOption.IGNORE_CASE) to "Hey, ",
    )

    private val conciseReplacements = listOf(
        Regex("\\bin order to\\b", RegexOption.IGNORE_CASE) to "to",
        Regex("\\bat this point in time\\b", RegexOption.IGNORE_CASE) to "now",
        Regex("\\bdue to the fact that\\b", RegexOption.IGNORE_CASE) to "because",
        Regex("\\bin the event that\\b", RegexOption.IGNORE_CASE) to "if",
        Regex("\\bfor the purpose of\\b", RegexOption.IGNORE_CASE) to "for",
        Regex("\\bwith regard to\\b", RegexOption.IGNORE_CASE) to "about",
        Regex("\\bi just wanted to say that\\b", RegexOption.IGNORE_CASE) to "",
        Regex("\\bmake sure to\\b", RegexOption.IGNORE_CASE) to "",
        Regex("\\bvery very\\b", RegexOption.IGNORE_CASE) to "very",
        Regex("\\breally really\\b", RegexOption.IGNORE_CASE) to "really",
    )

    private fun normalizeSpacing(text: String): String {
        var out = text
            .replace("\r\n", "\n")
            .replace(Regex("[ \\t]+"), " ")
            .replace(Regex(" *\\n *"), "\n")
            .replace(Regex("\\n{3,}"), "\n\n")
            .replace(Regex("\\s+([,.;:!?])"), "$1")
            .replace(Regex("([,.;:!?])([A-Za-z])"), "$1 $2")
            .replace(Regex(",{2,}"), ",")
            .replace(Regex(",\\s*\\."), ".")
            .replace(Regex("^\\s*[,;:]+\\s*"), "")
            .trim()
        out = out.replace(Regex("(^|[\\s(\\[{\"'])(i)(?=$|[\\s.,!?;:)\\]}'\"])")) { m ->
            m.groupValues[1] + "I"
        }
        return out
    }

    private fun smartCapitalize(text: String): String {
        if (text.isEmpty()) return ""
        return text.replace(Regex("(^|[.!?]\\s+|\\n+|- )([a-z])")) { m ->
            m.groupValues[1] + m.groupValues[2].uppercase()
        }
    }

    private fun maybeAutoPunctuate(text: String): String {
        if (text.isEmpty()) return ""
        return text.split("\n").joinToString("\n") { line ->
            val trimmed = line.trim()
            if (trimmed.isEmpty() || trimmed.startsWith("- ")) trimmed
            else if (Regex("[.!?:\"')\\]]$").containsMatchIn(trimmed)) trimmed
            else {
                val isQuestion = Regex(
                    "^(who|what|where|when|why|how|is|are|was|were|do|does|did|can|could|would|should|will|have|has|kya|kaise)\\b",
                    RegexOption.IGNORE_CASE
                ).containsMatchIn(trimmed)
                trimmed + if (isQuestion) "?" else "."
            }
        }.trim()
    }

    private fun applyPersonalVocabCase(text: String, vocab: List<String>): String {
        if (vocab.isEmpty()) return text
        var out = text
        val sorted = vocab.map { it.trim() }.filter { it.length >= 2 }.sortedByDescending { it.length }
        for (term in sorted) {
            val re = Regex("(?<![A-Za-z0-9])${Regex.escape(term)}(?![A-Za-z0-9])", RegexOption.IGNORE_CASE)
            out = out.replace(re) { term }
        }
        return out
    }

    fun applyTone(text: String, tone: FlowTone, autoPunctuate: Boolean = true): String {
        var out = text.trim()
        if (out.isEmpty()) return ""
        when (tone) {
            FlowTone.PROFESSIONAL -> {
                for ((re, rep) in professionalReplacements) out = out.replace(re, rep)
            }
            FlowTone.CASUAL -> {
                for ((re, rep) in casualReplacements) out = out.replace(re, rep)
            }
            FlowTone.CONCISE -> {
                for ((re, rep) in conciseReplacements) out = out.replace(re, rep)
            }
            FlowTone.STRUCTURED -> {
                val split = out
                    .replace(Regex("\\b(?:first|firstly|one)\\s*[,:]?\\s+", RegexOption.IGNORE_CASE), "\n- ")
                    .replace(Regex("\\b(?:second|secondly|two|third|thirdly|three|fourth|fourthly|four|then|next|also|additionally|finally|lastly)\\s*[,:]?\\s+", RegexOption.IGNORE_CASE), "\n- ")
                if (split.contains("\n- ")) {
                    val parts = split.split("\n").map { it.trim() }.filter { it.isNotEmpty() }
                    out = parts.mapIndexed { idx, p ->
                        if (p.startsWith("- ") || (idx == 0 && parts.size > 1)) p else "- $p"
                    }.joinToString("\n")
                } else {
                    val items = out.split(Regex("\\s*,\\s*(?:and\\s+)?|\\s+and\\s+", RegexOption.IGNORE_CASE))
                        .map { it.trim() }
                        .filter { it.length > 2 }
                    if (items.size >= 3) {
                        out = items.joinToString("\n") { "- ${it.removeSuffix(".")}" }
                    }
                }
            }
            FlowTone.NATURAL -> Unit
        }
        out = normalizeSpacing(out)
        out = smartCapitalize(out)
        if (autoPunctuate && tone != FlowTone.CASUAL) {
            out = maybeAutoPunctuate(out)
        }
        return out
    }

    fun cleanupTranscript(
        raw: String,
        removeFillers: Boolean = true,
        autoPunctuate: Boolean = true,
        fixSelfCorrections: Boolean = true,
        tone: FlowTone = FlowTone.NATURAL,
        personalVocab: List<String> = emptyList(),
    ): FlowCleanupResult {
        val originalWords = countWords(raw)
        var out = raw.trim()
        if (out.isEmpty()) return FlowCleanupResult("", 0, 0, 0)

        var fillersRemoved = 0
        var correctionsApplied = 0

        for ((re, sym) in spokenPunctuation) {
            out = out.replace(re, sym)
        }

        if (fixSelfCorrections) {
            if (scratchThatRegex.containsMatchIn(out)) {
                out = out.replace(scratchThatRegex, "")
                correctionsApplied++
            }
            for (re in selfCorrectionPatterns) {
                out = out.replace(re) {
                    correctionsApplied++
                    ""
                }
            }
        }

        if (removeFillers) {
            for (re in multiWordFillers) {
                out = out.replace(re) {
                    fillersRemoved++
                    " "
                }
            }
            out = out.replace(singleFillerRegex) { m ->
                fillersRemoved++
                m.groupValues[1]
            }
            out = out.replace(hesitantLikeRegex) { m ->
                fillersRemoved++
                m.groupValues[1]
            }
            out = out.replace(basicallyRegex) { m ->
                fillersRemoved++
                m.groupValues[1]
            }
            out = out.replace(stutterRegex) { m ->
                fillersRemoved++
                m.groupValues[1]
            }
        }

        out = normalizeSpacing(out)
        out = applyTone(out, tone, autoPunctuate)
        out = applyPersonalVocabCase(out, personalVocab)
        out = smartCapitalize(out)
        out = applyPersonalVocabCase(out, personalVocab)

        val saved = (originalWords - countWords(out)).coerceAtLeast(0)
        return FlowCleanupResult(out, fillersRemoved, correctionsApplied, saved)
    }

    fun isProtectedVocabWord(word: String, personalVocab: List<String>): Boolean {
        val lower = word.trim().lowercase()
        if (lower.isEmpty()) return false
        return personalVocab.any { it.trim().lowercase() == lower }
    }
}
