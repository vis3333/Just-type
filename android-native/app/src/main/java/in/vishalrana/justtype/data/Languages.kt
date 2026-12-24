package `in`.vishalrana.justtype.data

object Languages {
    private val enHints = mapOf(
        "q" to "1", "w" to "2", "e" to "3", "r" to "4", "t" to "5",
        "y" to "6", "u" to "7", "i" to "8", "o" to "9", "p" to "0",
        "a" to "@", "s" to "#", "d" to "₹", "f" to "_", "g" to "&",
        "h" to "-", "j" to "+", "k" to "(", "l" to ")",
        "z" to "*", "x" to "\"", "c" to "'", "v" to ":", "b" to ";",
        "n" to "!", "m" to "?",
    )

    private val enDict = listOf(
        "the", "be", "to", "of", "and", "a", "in", "that", "have", "it", "for", "not", "on", "with",
        "as", "you", "do", "at", "this", "but", "his", "by", "from", "they", "we", "say", "her", "she",
        "or", "an", "will", "my", "one", "all", "would", "there", "their", "what", "so", "up", "out",
        "if", "about", "who", "get", "which", "go", "me", "when", "make", "can", "like", "time", "no",
        "just", "type", "know", "take", "people", "into", "year", "your", "good", "some", "could",
        "see", "other", "than", "then", "now", "look", "only", "come", "its", "over", "think", "also",
        "back", "after", "use", "two", "how", "our", "work", "first", "well", "way", "even", "new",
        "want", "because", "any", "these", "give", "day", "most", "us", "hello", "hey", "hi", "thanks",
        "thank", "please", "sorry", "great", "awesome", "amazing", "keyboard", "typing", "fast",
        "smooth", "offline", "privacy", "private", "secure", "custom", "theme", "themes", "layout",
        "layouts", "gesture", "swipe", "glide", "india", "indian", "vishal", "rana", "made", "app",
        "phone", "mobile", "android", "message", "send", "today", "tomorrow", "morning", "evening",
        "night", "happy", "love", "friend", "friends", "family", "home", "office", "meeting", "call",
        "later", "soon", "ready", "right", "left", "smart", "quick", "speed", "zero", "lag", "clean",
        "modern", "simple", "best", "free", "open", "save", "copy", "paste", "delete", "search", "share",
        "build", "create", "design", "style", "font", "emoji", "language", "hindi", "english",
        "world", "beautiful", "perfect", "really", "always", "never", "maybe", "where", "while",
        "project", "update", "review", "check", "done", "wait", "coming", "reaching", "minutes",
        "chai", "coffee", "water", "music", "video", "photo", "travel", "food", "code", "developer",
    )

    val hinglishToDevanagari = mapOf(
        "namaste" to "नमस्ते", "bhai" to "भाई", "yaar" to "यार", "dost" to "दोस्त",
        "kaise" to "कैसे", "kya" to "क्या", "hai" to "है", "hain" to "हैं", "hoon" to "हूँ",
        "aap" to "आप", "tum" to "तुम", "main" to "मैं", "hum" to "हम", "mera" to "मेरा",
        "meri" to "मेरी", "kar" to "कर", "karo" to "करो", "chalo" to "चलो", "accha" to "अच्छा",
        "achha" to "अच्छा", "theek" to "ठीक", "bahut" to "बहुत", "badhiya" to "बढ़िया",
        "mast" to "मस्त", "dhanyawad" to "धन्यवाद", "shukriya" to "शुक्रिया", "aaj" to "आज",
        "kal" to "कल", "abhi" to "अभी", "subah" to "सुबह", "shaam" to "शाम", "raat" to "रात",
        "ghar" to "घर", "kaam" to "काम", "khana" to "खाना", "chai" to "चाय", "paani" to "पानी",
        "pyaar" to "प्यार", "dil" to "दिल", "bharat" to "भारत", "india" to "इंडिया",
        "nahi" to "नहीं", "haan" to "हाँ", "ji" to "जी", "sab" to "सब", "kuch" to "कुछ",
        "milte" to "मिलते", "aur" to "और", "bhi" to "भी", "saath" to "साथ", "apna" to "अपना",
        "bilkul" to "बिल्कुल", "zaroor" to "ज़रूर", "baat" to "बात", "madad" to "मदद",
        "vishal" to "विशाल", "rana" to "राणा",
    )

    val symbolRows1 = listOf(
        listOf("1", "2", "3", "4", "5", "6", "7", "8", "9", "0"),
        listOf("@", "#", "₹", "_", "&", "-", "+", "(", ")", "/"),
        listOf("*", "\"", "'", ":", ";", "!", "?"),
    )

    val symbolRows2 = listOf(
        listOf("~", "`", "|", "•", "√", "π", "÷", "×", "¶", "Δ"),
        listOf("£", "¢", "€", "¥", "^", "°", "=", "{", "}", "\\"),
        listOf("%", "©", "®", "™", "✓", "[", "]"),
    )

    val all: List<LanguagePack> = listOf(
        LanguagePack(
            id = "en", name = "English", nativeName = "English", shortCode = "EN", spaceLabel = "English",
            rows = listOf(
                listOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p"),
                listOf("a", "s", "d", "f", "g", "h", "j", "k", "l"),
                listOf("z", "x", "c", "v", "b", "n", "m"),
            ),
            secondaryHints = enHints,
            dictionary = enDict,
            bigrams = mapOf(
                "just" to listOf("type", "now", "checking"),
                "good" to listOf("morning", "night", "evening"),
                "thank" to listOf("you", "so", "everyone"),
                "made" to listOf("in", "with", "by"),
                "in" to listOf("india", "the", "time"),
                "vishal" to listOf("rana"),
            ),
        ),
        LanguagePack(
            id = "hinglish", name = "Hinglish", nativeName = "Hinglish", shortCode = "HL", spaceLabel = "Hinglish",
            rows = listOf(
                listOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p"),
                listOf("a", "s", "d", "f", "g", "h", "j", "k", "l"),
                listOf("z", "x", "c", "v", "b", "n", "m"),
            ),
            secondaryHints = enHints,
            dictionary = hinglishToDevanagari.keys.toList() + listOf("dost", "yaar", "hai", "kya", "ho", "karna", "thik", "bohot", "badiya"),
            bigrams = mapOf(
                "namaste" to listOf("bhai", "ji", "dost"),
                "kaise" to listOf("ho", "hain", "hai"),
                "kya" to listOf("haal", "baat", "hai"),
                "bahut" to listOf("badhiya", "accha", "shukriya"),
            ),
        ),
        LanguagePack(
            id = "hi", name = "Hindi", nativeName = "हिन्दी", shortCode = "हि", spaceLabel = "हिन्दी",
            rows = listOf(
                listOf("क", "ख", "ग", "घ", "च", "छ", "ज", "झ", "ट", "ठ"),
                listOf("ड", "ढ", "त", "थ", "द", "ध", "न", "प", "फ", "ब"),
                listOf("भ", "म", "य", "र", "ल", "व", "श", "स", "ह"),
            ),
            shiftRows = listOf(
                listOf("अ", "आ", "इ", "ई", "उ", "ऊ", "ए", "ऐ", "ओ", "औ"),
                listOf("ा", "ि", "ी", "ु", "ू", "े", "ै", "ो", "ौ", "्"),
                listOf("ं", "ँ", "ः", "ृ", "ष", "ण", "ळ", "क्ष", "त्र"),
            ),
            dictionary = listOf("नमस्ते", "भारत", "धन्यवाद", "आप", "कैसे", "हैं", "मैं", "ठीक", "हूँ", "बहुत", "अच्छा", "भाई", "दोस्त", "घर", "काम", "चाय", "पानी", "आज", "कल", "विशाल", "राणा"),
        ),
        LanguagePack(
            id = "pa", name = "Punjabi", nativeName = "ਪੰਜਾਬੀ", shortCode = "ਪੰ", spaceLabel = "ਪੰਜਾਬੀ",
            rows = listOf(
                listOf("ਕ", "ਖ", "ਗ", "ਘ", "ਚ", "ਛ", "ਜ", "ਝ", "ਟ", "ਠ"),
                listOf("ਡ", "ਢ", "ਤ", "ਥ", "ਦ", "ਧ", "ਨ", "ਪ", "ਫ", "ਬ"),
                listOf("ਭ", "ਮ", "ਯ", "ਰ", "ਲ", "ਵ", "ਸ", "ਹ", "ਾ"),
            ),
            shiftRows = listOf(
                listOf("ਅ", "ਆ", "ਇ", "ਈ", "ਉ", "ਊ", "ਏ", "ਐ", "ਓ", "ਔ"),
                listOf("ਿ", "ੀ", "ੁ", "ੂ", "ੇ", "ੈ", "ੋ", "ੌ", "ੰ", "ੱ"),
                listOf("ੜ", "ਸ਼", "ਖ਼", "ਗ਼", "ਜ਼", "ਫ਼", "ਣ", "੍", "।"),
            ),
            dictionary = listOf("ਸਤ", "ਸ੍ਰੀ", "ਅਕਾਲ", "ਨਮਸਤੇ", "ਪੰਜਾਬ", "ਭਾਰਤ", "ਧੰਨਵਾਦ", "ਵੀਰ", "ਯਾਰ", "ਵਧੀਆ"),
        ),
        LanguagePack(
            id = "mr", name = "Marathi", nativeName = "मराठी", shortCode = "म", spaceLabel = "मराठी",
            rows = listOf(
                listOf("क", "ख", "ग", "घ", "च", "छ", "ज", "झ", "ट", "ठ"),
                listOf("ड", "ढ", "त", "थ", "द", "ध", "न", "प", "फ", "ब"),
                listOf("भ", "म", "य", "र", "ल", "व", "श", "स", "ळ"),
            ),
            shiftRows = listOf(
                listOf("अ", "आ", "इ", "ई", "उ", "ऊ", "ए", "ऐ", "ओ", "औ"),
                listOf("ा", "ि", "ी", "ु", "ू", "े", "ै", "ो", "ौ", "्"),
                listOf("ं", "ः", "ृ", "ह", "ष", "ण", "क्ष", "ज्ञ", "।"),
            ),
            dictionary = listOf("नमस्कार", "महाराष्ट्र", "भारत", "धन्यवाद", "तुम्ही", "कसे", "आहात", "छान", "मस्त"),
        ),
        LanguagePack(
            id = "ta", name = "Tamil", nativeName = "தமிழ்", shortCode = "த", spaceLabel = "தமிழ்",
            rows = listOf(
                listOf("அ", "ஆ", "இ", "ஈ", "உ", "ஊ", "எ", "ஏ", "ஐ", "ஒ"),
                listOf("க", "ச", "ட", "த", "ப", "ற", "ங", "ஞ", "ண", "ந"),
                listOf("ம", "ன", "ய", "ர", "ல", "வ", "ழ", "ள", "்"),
            ),
            shiftRows = listOf(
                listOf("ஓ", "ஔ", "ா", "ி", "ீ", "ு", "ூ", "ெ", "ே", "ை"),
                listOf("ொ", "ோ", "ௌ", "ஸ", "ஷ", "ஜ", "ஹ", "க்ஷ", "ஶ்ரீ", "ஃ"),
                listOf("0", "1", "2", "3", "4", "5", "6", "7", "8"),
            ),
            dictionary = listOf("வணக்கம்", "நன்றி", "தமிழ்", "இந்தியா", "நண்பா", "வீடு", "காலை", "மாலை"),
        ),
        LanguagePack(
            id = "te", name = "Telugu", nativeName = "తెలుగు", shortCode = "తె", spaceLabel = "తెలుగు",
            rows = listOf(
                listOf("అ", "ఆ", "ఇ", "ఈ", "ఉ", "ఊ", "ఎ", "ఏ", "ఐ", "ఒ"),
                listOf("క", "గ", "చ", "జ", "ట", "డ", "త", "ద", "న", "ప"),
                listOf("బ", "మ", "య", "ర", "ల", "వ", "శ", "స", "హ"),
            ),
            shiftRows = listOf(
                listOf("ఓ", "ఔ", "ా", "ి", "ీ", "ు", "ూ", "ె", "ే", "ై"),
                listOf("ొ", "ో", "ౌ", "్", "ం", "ః", "ఖ", "ఘ", "ఛ", "ఝ"),
                listOf("ఠ", "ఢ", "ణ", "థ", "ధ", "ఫ", "భ", "ష", "ళ"),
            ),
            dictionary = listOf("నమస్కారం", "ధన్యవాదాలు", "తెలుగు", "భారత్", "స్నేహితుడు", "ఇల్లు"),
        ),
        LanguagePack(
            id = "bn", name = "Bengali", nativeName = "বাংলা", shortCode = "বা", spaceLabel = "বাংলা",
            rows = listOf(
                listOf("অ", "আ", "ই", "ঈ", "উ", "ঊ", "এ", "ঐ", "ও", "ঔ"),
                listOf("ক", "খ", "গ", "ঘ", "চ", "ছ", "জ", "ঝ", "ট", "ঠ"),
                listOf("ত", "থ", "দ", "ধ", "ন", "প", "ফ", "ব", "ভ"),
            ),
            shiftRows = listOf(
                listOf("া", "ি", "ী", "ু", "ূ", "ে", "ৈ", "ো", "ৌ", "্"),
                listOf("ম", "য", "র", "ল", "শ", "ষ", "স", "হ", "ড়", "ঢ়"),
                listOf("ং", "ঁ", "ঃ", "ড", "ঢ", "ণ", "য়", "ৎ", "।"),
            ),
            dictionary = listOf("নমস্কার", "ধন্যবাদ", "বাংলা", "ভারত", "বন্ধু", "ভালো", "বাড়ি"),
        ),
        LanguagePack(
            id = "gu", name = "Gujarati", nativeName = "ગુજરાતી", shortCode = "ગુ", spaceLabel = "ગુજરાતી",
            rows = listOf(
                listOf("ક", "ખ", "ગ", "ઘ", "ચ", "છ", "જ", "ઝ", "ટ", "ઠ"),
                listOf("ડ", "ઢ", "ત", "થ", "દ", "ધ", "ન", "પ", "ફ", "બ"),
                listOf("ભ", "મ", "ય", "ર", "લ", "વ", "શ", "સ", "હ"),
            ),
            shiftRows = listOf(
                listOf("અ", "આ", "ઇ", "ઈ", "ઉ", "ઊ", "એ", "ઐ", "ઓ", "ઔ"),
                listOf("ા", "િ", "ી", "ુ", "ૂ", "ે", "ૈ", "ો", "ૌ", "્"),
                listOf("ં", "ઃ", "ૃ", "ષ", "ણ", "ળ", "ક્ષ", "જ્ઞ", "।"),
            ),
            dictionary = listOf("નમસ્તે", "આભાર", "ગુજરાત", "ભારત", "કેમ", "છો", "મજામાં"),
        ),
        LanguagePack(
            id = "es", name = "Spanish", nativeName = "Español", shortCode = "ES", spaceLabel = "Español",
            rows = listOf(
                listOf("q", "w", "e", "r", "t", "y", "u", "i", "o", "p"),
                listOf("a", "s", "d", "f", "g", "h", "j", "k", "l", "ñ"),
                listOf("z", "x", "c", "v", "b", "n", "m"),
            ),
            secondaryHints = enHints,
            dictionary = listOf("hola", "gracias", "buenos", "días", "amigo", "muy", "bien", "casa", "favor"),
        ),
        LanguagePack(
            id = "fr", name = "French", nativeName = "Français", shortCode = "FR", spaceLabel = "Français",
            rows = listOf(
                listOf("a", "z", "e", "r", "t", "y", "u", "i", "o", "p"),
                listOf("q", "s", "d", "f", "g", "h", "j", "k", "l", "m"),
                listOf("w", "x", "c", "v", "b", "n", "é"),
            ),
            secondaryHints = enHints,
            dictionary = listOf("bonjour", "merci", "salut", "ami", "très", "bien", "oui", "non", "maison"),
        ),
        LanguagePack(
            id = "de", name = "German", nativeName = "Deutsch", shortCode = "DE", spaceLabel = "Deutsch",
            rows = listOf(
                listOf("q", "w", "e", "r", "t", "z", "u", "i", "o", "p"),
                listOf("a", "s", "d", "f", "g", "h", "j", "k", "l", "ö"),
                listOf("y", "x", "c", "v", "b", "n", "m"),
            ),
            secondaryHints = enHints,
            dictionary = listOf("hallo", "danke", "guten", "morgen", "tag", "freund", "gut", "bitte"),
        ),
        LanguagePack(
            id = "ar", name = "Arabic", nativeName = "العربية", shortCode = "ع", rtl = true, spaceLabel = "العربية",
            rows = listOf(
                listOf("ض", "ص", "ث", "ق", "ف", "غ", "ع", "ه", "خ", "ح"),
                listOf("ش", "س", "ي", "ب", "ل", "ا", "ت", "ن", "م", "ك"),
                listOf("ئ", "ء", "ؤ", "ر", "لا", "ى", "ة", "و", "ز"),
            ),
            dictionary = listOf("مرحبا", "شكرا", "السلام", "عليكم", "كيف", "حالك", "بخير", "الهند"),
        ),
    )

    fun byId(id: String): LanguagePack = all.firstOrNull { it.id == id } ?: all.first()
}
