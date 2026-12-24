import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Keyboard,
  LayoutGrid,
  Palette,
  Redo2,
  RotateCcw,
  Settings,
  Undo2,
  Wrench,
} from 'lucide-react';
import { FloatingDictationBubble } from './components/FloatingDictationBubble';
import { InstallModal } from './components/InstallModal';
import { JustTypeKeyboard } from './components/JustTypeKeyboard';
import { LayoutCreator } from './components/LayoutCreator';
import { SettingsPanel } from './components/SettingsPanel';
import { ThemeStudio } from './components/ThemeStudio';
import { ToolsPanel } from './components/ToolsPanel';
import { getLanguagePack, LANGUAGE_PACKS } from './data/languages';
import { BUILT_IN_LAYOUTS } from './data/layouts';
import { BUILT_IN_THEMES } from './data/themes';
import { usePersistentState } from './hooks/usePersistentState';
import { usePWAInstall } from './hooks/usePWAInstall';
import { useVoiceDictation } from './hooks/useVoiceDictation';
import {
  AppTab,
  ClipboardItem,
  CustomLayout,
  DebugEvent,
  DictationEntry,
  FlowTone,
  KeyboardSettings,
  KeyboardTheme,
  SnippetItem,
} from './types/keyboard';
import { cleanupTranscript, isProtectedVocabWord, resolveVoiceLocale } from './utils/flowEngine';
import { getCurrentWordToken, getPredictions } from './utils/predictionEngine';

const DEFAULT_SETTINGS: KeyboardSettings = {
  themeId: 'one-ui-slate',
  layoutId: 'samsung-one-ui',
  activeLanguage: 'en',
  enabledLanguages: ['en', 'hinglish', 'hi', 'pa'],
  showNumberRow: true,
  showSecondaryHints: true,
  showToolbar: true,
  showToolbarThemeIcon: true,
  showToolbarEmojiIcon: true,
  showPredictions: true,
  showCursorRow: false,
  gestureTyping: true,
  gestureTrailWidth: 6,
  spacebarCursorSwipe: true,
  backspaceWordSwipe: true,
  autoCapitalize: true,
  doubleSpacePeriod: true,
  autoCorrect: false,
  soundProfile: 'crisp',
  soundVolume: 0.45,
  hapticsEnabled: true,
  hapticMs: 12,
  keyPopupPreview: true,
  keyHeight: 50,
  horizontalPadding: 6,
  bottomGesturePadding: 6,
  longPressSettingsTarget: 'off',
  longPressSettingsDelayMs: 550,
  labelScale: 1,
  keyboardMode: 'standard',
  activeFontStyle: 'normal',
  showDiagnostics: false,
  appColorMode: 'light',
  incognitoMode: false,
  toolbarOrder: [
    'emoji',
    'clipboard',
    'fonts',
    'snippets',
    'cursor',
    'languages',
    'themes',
    'oneHand',
    'incognito',
  ],
  flowTone: 'natural',
  voiceSmartCleanup: true,
  voiceAutoPunctuate: true,
  voiceWhisperMode: false,
  voiceLanguage: 'auto',
  floatingBubbleEnabled: false,
  showToolbarMicIcon: true,
};

const DEFAULT_PERSONAL_VOCAB: string[] = [
  'Just Type',
  'Vishal Rana',
  'Hinglish',
  'iOS',
  'AMOLED',
];

const DEFAULT_SNIPPETS: SnippetItem[] = [
  { id: 'sn-1', trigger: 'omw', expansion: 'On my way! Reaching in 10 minutes.' },
  { id: 'sn-2', trigger: 'sig', expansion: 'Sent with Just Type — Made in India' },
  { id: 'sn-3', trigger: 'gm', expansion: 'Good morning! Have a great day ahead.' },
  { id: 'sn-4', trigger: 'namaste', expansion: 'Namaste! Kaise hain aap?' },
];

const DEFAULT_CLIPS: ClipboardItem[] = [
  {
    id: 'cl-1',
    text: 'Just Type — Offline keyboard by Vishal Rana, Made in India.',
    pinned: true,
    createdAt: Date.now(),
  },
];

const NAV_ITEMS: { id: AppTab; label: string; icon: typeof Keyboard }[] = [
  { id: 'keyboard', label: 'Keyboard', icon: Keyboard },
  { id: 'themes', label: 'Themes', icon: Palette },
  { id: 'layouts', label: 'Layouts', icon: LayoutGrid },
  { id: 'tools', label: 'Tools', icon: Wrench },
  { id: 'settings', label: 'Settings', icon: Settings },
];

const INITIAL_TEXT =
  'Welcome to Just Type! Try glide typing or tap the globe icon to switch languages.';

export default function App() {
  const [tab, setTab] = useState<AppTab>('keyboard');
  const [rawSettings, setSettings] = usePersistentState<KeyboardSettings>('jt-settings-v1', DEFAULT_SETTINGS);
  const settings = useMemo<KeyboardSettings>(
    () => ({ ...DEFAULT_SETTINGS, ...rawSettings }),
    [rawSettings]
  );
  const [customThemes, setCustomThemes] = usePersistentState<KeyboardTheme[]>('jt-custom-themes-v1', []);
  const [customLayouts, setCustomLayouts] = usePersistentState<CustomLayout[]>('jt-custom-layouts-v1', []);
  const [clipboard, setClipboard] = usePersistentState<ClipboardItem[]>('jt-clipboard-v1', DEFAULT_CLIPS);
  const [snippets, setSnippets] = usePersistentState<SnippetItem[]>('jt-snippets-v1', DEFAULT_SNIPPETS);
  const [userWords, setUserWords] = usePersistentState<Record<string, number>>('jt-user-words-v1', {});
  const [personalVocab, setPersonalVocab] = usePersistentState<string[]>('jt-personal-vocab-v1', DEFAULT_PERSONAL_VOCAB);
  const [dictationHistory, setDictationHistory] = usePersistentState<DictationEntry[]>('jt-dictation-history-v1', []);

  // Typing editor state
  const [text, setText] = useState(INITIAL_TEXT);
  const [caret, setCaret] = useState<number>(INITIAL_TEXT.length);
  const [shiftState, setShiftState] = useState<'off' | 'once' | 'caps'>('off');
  const [history, setHistory] = useState<string[]>([]);
  const [future, setFuture] = useState<string[]>([]);
  const [copiedBanner, setCopiedBanner] = useState(false);
  const [installOpen, setInstallOpen] = useState(false);
  const [debugEvents, setDebugEvents] = useState<DebugEvent[]>([]);

  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const lastSpaceAtRef = useRef<number>(0);
  const debugIdRef = useRef<number>(1);
  const pwa = usePWAInstall();

  // Apply Tailwind .dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (settings.appColorMode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [settings.appColorMode]);

  // Sync textarea selection caret cleanly
  useEffect(() => {
    const el = textareaRef.current;
    if (!el || tab !== 'keyboard') return;
    if (document.activeElement !== el) return;
    try {
      el.setSelectionRange(caret, caret);
    } catch {
      // ignore range errors on unmount
    }
  }, [caret, text, tab]);

  const allThemes = useMemo(() => [...customThemes, ...BUILT_IN_THEMES], [customThemes]);
  const allLayouts = useMemo(() => [...customLayouts, ...BUILT_IN_LAYOUTS], [customLayouts]);

  const activeTheme = useMemo(
    () => allThemes.find((t) => t.id === settings.themeId) ?? BUILT_IN_THEMES[0],
    [allThemes, settings.themeId]
  );

  const activeLayout = useMemo(
    () => allLayouts.find((l) => l.id === settings.layoutId) ?? BUILT_IN_LAYOUTS[0],
    [allLayouts, settings.layoutId]
  );

  const langPack = useMemo(() => getLanguagePack(settings.activeLanguage), [settings.activeLanguage]);

  const token = useMemo(() => getCurrentWordToken(text, caret), [text, caret]);
  const predictions = useMemo(
    () => getPredictions(langPack, token.word, token.prevWord, userWords, 4, personalVocab),
    [langPack, token.word, token.prevWord, userWords, personalVocab]
  );

  const logEvent = useCallback((kind: DebugEvent['kind'], detail: string, latencyMs: number) => {
    if (!settings.showDiagnostics) return;
    const now = new Date();
    const time = now.toTimeString().slice(0, 8);
    const id = debugIdRef.current++;
    setDebugEvents((prev) => [{ id, time, kind, detail, latencyMs }, ...prev].slice(0, 40));
  }, [settings.showDiagnostics]);

  const updateSetting = useCallback(
    <K extends keyof KeyboardSettings>(key: K, value: KeyboardSettings[K]) => {
      setSettings((prev) => ({ ...prev, [key]: value }));
    },
    [setSettings]
  );

  const pushHistory = useCallback((prevText: string) => {
    setHistory((h) => [...h.slice(-29), prevText]);
    setFuture([]);
  }, []);

  const learnWord = useCallback(
    (word: string) => {
      if (settings.incognitoMode) return;
      const clean = word.trim();
      if (clean.length < 2 || /\d/.test(clean)) return;
      setUserWords((prev) => ({
        ...prev,
        [clean]: (prev[clean] ?? 0) + 1,
      }));
    },
    [settings.incognitoMode, setUserWords]
  );

  const insertText = useCallback(
    (raw: string, source: DebugEvent['kind'] = 'tap') => {
      setText((prev) => {
        pushHistory(prev);
        const pos = Math.max(0, Math.min(prev.length, caret));
        let nextStr = prev;
        let nextCaret = pos;

        // Spacebar: check double-space period, snippets, and word learning
        if (raw === ' ' && source === 'tap') {
          const now = Date.now();
          const curToken = getCurrentWordToken(prev, pos);

          // Snippet expansion
          if (curToken.word) {
            const matched = snippets.find((s) => s.trigger === curToken.word.toLowerCase());
            if (matched) {
              nextStr = prev.slice(0, curToken.start) + matched.expansion + ' ' + prev.slice(pos);
              nextCaret = curToken.start + matched.expansion.length + 1;
              lastSpaceAtRef.current = 0;
              setCaret(nextCaret);
              logEvent('command', `Snippet /${matched.trigger}`, 0.3);
              return nextStr;
            }
          }

          // Double space period
          if (
            settings.doubleSpacePeriod &&
            now - lastSpaceAtRef.current < 380 &&
            pos >= 1 &&
            prev[pos - 1] === ' ' &&
            !/[.!?\n\s]/.test(prev[pos - 2] ?? ' ')
          ) {
            nextStr = prev.slice(0, pos - 1) + '. ' + prev.slice(pos);
            nextCaret = pos + 1;
            lastSpaceAtRef.current = 0;
            if (settings.autoCapitalize && shiftState === 'off') setShiftState('once');
            setCaret(nextCaret);
            return nextStr;
          }

          // Optional autocorrect (respects Personal Vocabulary protection)
          if (settings.autoCorrect && curToken.word.length >= 2 && !isProtectedVocabWord(curToken.word, personalVocab)) {
            const suggestions = getPredictions(langPack, curToken.word, curToken.prevWord, userWords, 1, personalVocab);
            if (
              suggestions[0] &&
              suggestions[0].toLowerCase() !== curToken.word.toLowerCase() &&
              !langPack.dictionary.includes(curToken.word.toLowerCase())
            ) {
              const replacement = suggestions[0];
              nextStr = prev.slice(0, curToken.start) + replacement + ' ' + prev.slice(pos);
              nextCaret = curToken.start + replacement.length + 1;
              learnWord(replacement);
              logEvent('autocorrect', `"${curToken.word}" → "${replacement}"`, 0.6);
              lastSpaceAtRef.current = now;
              setCaret(nextCaret);
              return nextStr;
            }
          }

          if (curToken.word) learnWord(curToken.word);
          lastSpaceAtRef.current = now;
        }

        nextStr = prev.slice(0, pos) + raw + prev.slice(pos);
        nextCaret = pos + raw.length;
        setCaret(nextCaret);

        if (settings.autoCapitalize && /[.!?]\s$/.test(nextStr.slice(0, nextCaret)) && shiftState === 'off') {
          setShiftState('once');
        }
        return nextStr;
      });
    },
    [
      caret,
      pushHistory,
      snippets,
      settings.doubleSpacePeriod,
      settings.autoCapitalize,
      settings.autoCorrect,
      shiftState,
      langPack,
      userWords,
      personalVocab,
      learnWord,
      logEvent,
    ]
  );

  const handleCleanedTranscriptInsert = useCallback(
    (rawTranscript: string, tone: FlowTone) => {
      const result = cleanupTranscript(rawTranscript, {
        removeFillers: settings.voiceSmartCleanup,
        autoPunctuate: settings.voiceAutoPunctuate,
        fixSelfCorrections: settings.voiceSmartCleanup,
        tone,
        personalVocab,
      });
      if (!result.cleaned) return;
      insertText(`${result.cleaned} `, 'command');
      if (!settings.incognitoMode) {
        const entry: DictationEntry = {
          id: `dict-${Date.now()}`,
          raw: rawTranscript.trim(),
          cleaned: result.cleaned,
          tone,
          whisper: settings.voiceWhisperMode,
          fillersRemoved: result.fillersRemoved,
          correctionsApplied: result.correctionsApplied,
          createdAt: Date.now(),
        };
        setDictationHistory((prev) => [entry, ...prev].slice(0, 40));
      }
      logEvent('command', `Voice (${tone}): ${result.fillersRemoved} fillers removed`, 0.8);
    },
    [
      settings.voiceSmartCleanup,
      settings.voiceAutoPunctuate,
      settings.voiceWhisperMode,
      settings.incognitoMode,
      personalVocab,
      insertText,
      setDictationHistory,
      logEvent,
    ]
  );

  const handleApplyToneToEditor = useCallback(
    (tone: FlowTone) => {
      if (!text.trim()) return;
      const result = cleanupTranscript(text, {
        removeFillers: settings.voiceSmartCleanup,
        autoPunctuate: settings.voiceAutoPunctuate,
        fixSelfCorrections: settings.voiceSmartCleanup,
        tone,
        personalVocab,
      });
      if (!result.cleaned || result.cleaned === text) return;
      pushHistory(text);
      setText(result.cleaned);
      setCaret(result.cleaned.length);
      logEvent('command', `Rewrite tone → ${tone}`, 0.5);
    },
    [text, settings.voiceSmartCleanup, settings.voiceAutoPunctuate, personalVocab, pushHistory, logEvent]
  );

  const voice = useVoiceDictation({
    lang: resolveVoiceLocale(settings.voiceLanguage, settings.activeLanguage),
    whisperMode: settings.voiceWhisperMode,
    onFinalTranscript: (transcript) => handleCleanedTranscriptInsert(transcript, settings.flowTone),
  });

  const handleBackspace = useCallback(
    (wholeWord = false) => {
      setText((prev) => {
        if (caret <= 0 || prev.length === 0) return prev;
        pushHistory(prev);
        const pos = Math.min(caret, prev.length);
        if (wholeWord) {
          let cut = pos;
          while (cut > 0 && prev[cut - 1] === ' ') cut--;
          while (cut > 0 && !/[\s\n]/.test(prev[cut - 1])) cut--;
          setCaret(cut);
          return prev.slice(0, cut) + prev.slice(pos);
        }
        // Safe codepoint deletion for emojis & astral unicode fonts
        const before = Array.from(prev.slice(0, pos));
        before.pop();
        const nextBefore = before.join('');
        setCaret(nextBefore.length);
        return nextBefore + prev.slice(pos);
      });
    },
    [caret, pushHistory]
  );

  const handleEnter = useCallback(() => {
    insertText('\n', 'command');
    if (settings.autoCapitalize && shiftState === 'off') setShiftState('once');
  }, [insertText, settings.autoCapitalize, shiftState]);

  const handleClear = useCallback(() => {
    setText((prev) => {
      if (prev.length === 0) return prev;
      pushHistory(prev);
      setCaret(0);
      return '';
    });
  }, [pushHistory]);

  const handleMoveCursor = useCallback(
    (dir: 'left' | 'right' | 'up' | 'down' | 'home' | 'end') => {
      setCaret((pos) => {
        if (dir === 'left') return Math.max(0, pos - 1);
        if (dir === 'right') return Math.min(text.length, pos + 1);
        if (dir === 'home') {
          const prevNl = text.lastIndexOf('\n', Math.max(0, pos - 1));
          return prevNl === -1 ? 0 : prevNl + 1;
        }
        if (dir === 'end') {
          const nextNl = text.indexOf('\n', pos);
          return nextNl === -1 ? text.length : nextNl;
        }
        if (dir === 'up') {
          const curStart = text.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
          const col = pos - curStart;
          if (curStart === 0) return 0;
          const prevEnd = curStart - 1;
          const prevStart = text.lastIndexOf('\n', Math.max(0, prevEnd - 1)) + 1;
          return Math.min(prevEnd, prevStart + col);
        }
        // down
        const curStart = text.lastIndexOf('\n', Math.max(0, pos - 1)) + 1;
        const col = pos - curStart;
        const nextNl = text.indexOf('\n', pos);
        if (nextNl === -1) return text.length;
        const nextEnd = text.indexOf('\n', nextNl + 1);
        const lineEnd = nextEnd === -1 ? text.length : nextEnd;
        return Math.min(lineEnd, nextNl + 1 + col);
      });
    },
    [text]
  );

  const handleSelectPrediction = useCallback(
    (word: string) => {
      setText((prev) => {
        pushHistory(prev);
        const cur = getCurrentWordToken(prev, caret);
        const replacement = cur.word
          ? prev.slice(0, cur.start) + word + ' ' + prev.slice(caret)
          : prev.slice(0, caret) + word + ' ' + prev.slice(caret);
        const nextPos = (cur.word ? cur.start : caret) + word.length + 1;
        setCaret(nextPos);
        learnWord(word);
        return replacement;
      });
    },
    [caret, pushHistory, learnWord]
  );

  const handleUndo = () => {
    setHistory((h) => {
      if (h.length === 0) return h;
      const last = h[h.length - 1];
      setFuture((f) => [text, ...f.slice(0, 29)]);
      setText(last);
      setCaret(last.length);
      return h.slice(0, -1);
    });
  };

  const handleRedo = () => {
    setFuture((f) => {
      if (f.length === 0) return f;
      const next = f[0];
      setHistory((h) => [...h.slice(-29), text]);
      setText(next);
      setCaret(next.length);
      return f.slice(1);
    });
  };

  const addClipboardItem = useCallback(
    (clipText: string) => {
      if (!clipText.trim() || settings.incognitoMode) return;
      setClipboard((prev) => {
        const filtered = prev.filter((i) => i.text !== clipText);
        return [
          { id: `cl-${Date.now()}`, text: clipText, pinned: false, createdAt: Date.now() },
          ...filtered,
        ].slice(0, 30);
      });
    },
    [settings.incognitoMode, setClipboard]
  );

  const handleCopyEditor = () => {
    if (!text) return;
    navigator.clipboard?.writeText(text).catch(() => {});
    addClipboardItem(text);
    setCopiedBanner(true);
    window.setTimeout(() => setCopiedBanner(false), 1600);
  };

  const transformCase = (mode: 'upper' | 'lower' | 'title') => {
    if (!text) return;
    pushHistory(text);
    const next =
      mode === 'upper'
        ? text.toUpperCase()
        : mode === 'lower'
        ? text.toLowerCase()
        : text.replace(/\b\w/g, (m) => m.toUpperCase());
    setText(next);
  };

  const cycleThemeQuick = () => {
    const idx = allThemes.findIndex((t) => t.id === activeTheme.id);
    const next = allThemes[(idx + 1) % allThemes.length];
    updateSetting('themeId', next.id);
  };

  const handleSaveCustomTheme = (t: KeyboardTheme) => {
    setCustomThemes((prev) => {
      const idx = prev.findIndex((x) => x.id === t.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = t;
        return copy;
      }
      return [t, ...prev];
    });
  };

  const handleDeleteCustomTheme = (id: string) => {
    setCustomThemes((prev) => prev.filter((t) => t.id !== id));
    if (settings.themeId === id) {
      updateSetting('themeId', BUILT_IN_THEMES[0].id);
    }
  };

  const handleSaveCustomLayout = (l: CustomLayout) => {
    setCustomLayouts((prev) => {
      const idx = prev.findIndex((x) => x.id === l.id);
      if (idx >= 0) {
        const copy = [...prev];
        copy[idx] = l;
        return copy;
      }
      return [l, ...prev];
    });
  };

  const handleDeleteCustomLayout = (id: string) => {
    setCustomLayouts((prev) => prev.filter((l) => l.id !== id));
    if (settings.layoutId === id) {
      updateSetting('layoutId', BUILT_IN_LAYOUTS[0].id);
    }
  };

  const handleExportBackup = () => {
    const payload = {
      app: 'Just Type',
      version: 1,
      settings,
      customThemes,
      customLayouts,
      clipboard,
      snippets,
      userWords,
      personalVocab,
      dictationHistory,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'just-type-backup.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (raw: string): boolean => {
    try {
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return false;
      if (parsed.settings) setSettings({ ...DEFAULT_SETTINGS, ...parsed.settings });
      if (Array.isArray(parsed.customThemes)) setCustomThemes(parsed.customThemes);
      if (Array.isArray(parsed.customLayouts)) setCustomLayouts(parsed.customLayouts);
      if (Array.isArray(parsed.clipboard)) setClipboard(parsed.clipboard);
      if (Array.isArray(parsed.snippets)) setSnippets(parsed.snippets);
      if (parsed.userWords && typeof parsed.userWords === 'object') setUserWords(parsed.userWords);
      if (Array.isArray(parsed.personalVocab)) setPersonalVocab(parsed.personalVocab);
      if (Array.isArray(parsed.dictationHistory)) setDictationHistory(parsed.dictationHistory);
      return true;
    } catch {
      return false;
    }
  };

  const wordCount = useMemo(() => (text.trim() ? text.trim().split(/\s+/).length : 0), [text]);

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 h-14 border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-950/90 backdrop-blur-md">
        <div className="max-w-7xl mx-auto h-full px-4 sm:px-6 flex items-center justify-between gap-8">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              setTab('keyboard');
            }}
            className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-slate-50 whitespace-nowrap shrink-0"
          >
            Just Type
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {NAV_ITEMS.map((item) => {
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`py-1 whitespace-nowrap shrink-0 transition-colors border-b-2 ${
                    active
                      ? 'text-slate-900 dark:text-slate-50 border-blue-600'
                      : 'text-slate-600 dark:text-slate-400 border-transparent hover:text-slate-900 dark:hover:text-slate-100'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={() => setInstallOpen(true)}
            className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 transition-colors whitespace-nowrap shrink-0"
          >
            Install App
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main id="top" className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-10">
        {tab === 'keyboard' && (
          <div className="space-y-5">
            {/* Concise Studio Header */}
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
                  Type your way
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
                  Offline multilingual keyboard combining Samsung One UI, Gboard, and KYNG flexibility — completely free and ad-free.
                </p>
              </div>

              <div className="flex items-center gap-2 text-xs">
                <select
                  aria-label="Active language"
                  value={settings.activeLanguage}
                  onChange={(e) => updateSetting('activeLanguage', e.target.value as KeyboardSettings['activeLanguage'])}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
                >
                  {LANGUAGE_PACKS.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.nativeName} ({l.name})
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Active theme"
                  value={activeTheme.id}
                  onChange={(e) => updateSetting('themeId', e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-200"
                >
                  {allThemes.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Composer Card */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleUndo}
                    disabled={history.length === 0}
                    title="Undo"
                    aria-label="Undo"
                    className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                  >
                    <Undo2 className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={handleRedo}
                    disabled={future.length === 0}
                    title="Redo"
                    aria-label="Redo"
                    className="p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35"
                  >
                    <Redo2 className="w-4 h-4" />
                  </button>
                  <span className="h-4 w-px bg-slate-200 dark:bg-slate-800 mx-1" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => transformCase('upper')}
                    className="px-2 py-1 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    AA
                  </button>
                  <button
                    type="button"
                    onClick={() => transformCase('lower')}
                    className="px-2 py-1 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    aa
                  </button>
                  <button
                    type="button"
                    onClick={() => transformCase('title')}
                    className="px-2 py-1 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 font-medium"
                  >
                    Aa
                  </button>
                </div>

                <div className="flex items-center gap-3 text-slate-500 dark:text-slate-400">
                  <span className="font-mono tabular-nums">
                    {wordCount}w · {text.length}c
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyEditor}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700 font-medium"
                  >
                    {copiedBanner ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    {copiedBanner ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={handleClear}
                    title="Clear text"
                    aria-label="Clear text"
                    className="p-1.5 rounded-md hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <textarea
                ref={textareaRef}
                dir={langPack.rtl ? 'rtl' : 'ltr'}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setCaret(e.target.selectionStart ?? e.target.value.length);
                }}
                onClick={(e) => setCaret(e.currentTarget.selectionStart ?? text.length)}
                onKeyUp={(e) => setCaret(e.currentTarget.selectionStart ?? text.length)}
                placeholder="Start typing with the keys below, or glide across letters to gesture-type..."
                rows={4}
                className="w-full p-4 sm:p-5 text-base sm:text-lg leading-relaxed bg-transparent text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none resize-y min-h-[128px]"
              />
            </section>

            {/* Full Interactive Keyboard Surface */}
            <section className="rounded-2xl border border-slate-200 dark:border-slate-800 p-2 sm:p-3 bg-slate-200/50 dark:bg-slate-900/60">
              <JustTypeKeyboard
                theme={activeTheme}
                layout={activeLayout}
                settings={settings}
                predictions={predictions}
                clipboard={clipboard}
                snippets={snippets}
                userWords={userWords}
                shiftState={shiftState}
                onShiftChange={setShiftState}
                onInsertText={insertText}
                onBackspace={handleBackspace}
                onEnter={handleEnter}
                onClear={handleClear}
                onMoveCursor={handleMoveCursor}
                onSelectPrediction={handleSelectPrediction}
                onPasteClipboard={(clip) => insertText(clip, 'command')}
                onInsertSnippet={(sn) => insertText(sn.expansion, 'command')}
                onUpdateSetting={updateSetting}
                onSwitchThemeQuick={cycleThemeQuick}
                onOpenSettings={() => setTab('settings')}
                onLogEvent={logEvent}
                personalVocab={personalVocab}
                voiceState={voice.state}
                onToggleVoice={voice.toggle}
                onApplyToneToEditor={handleApplyToneToEditor}
                onInsertCleanedTranscript={handleCleanedTranscriptInsert}
              />
            </section>

            {/* Quiet Feature Reference Row */}
            <div className="flex flex-wrap items-center justify-between gap-4 pt-1 text-xs text-slate-500 dark:text-slate-400">
              <span>
                Active: {activeLayout.name} · {activeTheme.name} · {langPack.nativeName}
              </span>
              <div className="flex items-center gap-4">
                <button
                  type="button"
                  onClick={() => setTab('themes')}
                  className="hover:text-slate-900 dark:hover:text-white underline underline-offset-4"
                >
                  Customize theme
                </button>
                <button
                  type="button"
                  onClick={() => setTab('layouts')}
                  className="hover:text-slate-900 dark:hover:text-white underline underline-offset-4"
                >
                  Edit layout
                </button>
              </div>
            </div>
          </div>
        )}

        {tab === 'themes' && (
          <ThemeStudio
            builtInThemes={BUILT_IN_THEMES}
            customThemes={customThemes}
            activeTheme={activeTheme}
            activeLayout={activeLayout}
            settings={settings}
            onSelectTheme={(id) => updateSetting('themeId', id)}
            onSaveCustomTheme={handleSaveCustomTheme}
            onDeleteCustomTheme={handleDeleteCustomTheme}
            onUpdateSetting={updateSetting}
          />
        )}

        {tab === 'layouts' && (
          <LayoutCreator
            builtInLayouts={BUILT_IN_LAYOUTS}
            customLayouts={customLayouts}
            activeLayout={activeLayout}
            activeTheme={activeTheme}
            settings={settings}
            onSelectLayout={(id) => updateSetting('layoutId', id)}
            onSaveCustomLayout={handleSaveCustomLayout}
            onDeleteCustomLayout={handleDeleteCustomLayout}
            onUpdateSetting={updateSetting}
          />
        )}

        {tab === 'tools' && (
          <ToolsPanel
            clipboard={clipboard}
            snippets={snippets}
            personalVocab={personalVocab}
            dictationHistory={dictationHistory}
            settings={settings}
            onAddClipboard={addClipboardItem}
            onTogglePinClipboard={(id) =>
              setClipboard((prev) =>
                prev
                  .map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c))
                  .sort((a, b) => Number(b.pinned) - Number(a.pinned) || b.createdAt - a.createdAt)
              )
            }
            onDeleteClipboard={(id) => setClipboard((prev) => prev.filter((c) => c.id !== id))}
            onClearUnpinnedClipboard={() => setClipboard((prev) => prev.filter((c) => c.pinned))}
            onInsertIntoEditor={(content) => {
              insertText(content, 'command');
              setTab('keyboard');
            }}
            onAddSnippet={(trigger, exp) =>
              setSnippets((prev) => [
                { id: `sn-${Date.now()}`, trigger, expansion: exp },
                ...prev.filter((s) => s.trigger !== trigger),
              ])
            }
            onDeleteSnippet={(id) => setSnippets((prev) => prev.filter((s) => s.id !== id))}
            onAddVocab={(term) =>
              setPersonalVocab((prev) =>
                prev.some((w) => w.toLowerCase() === term.toLowerCase()) ? prev : [term, ...prev]
              )
            }
            onDeleteVocab={(term) =>
              setPersonalVocab((prev) => prev.filter((w) => w !== term))
            }
            onClearDictationHistory={() => setDictationHistory([])}
            onUpdateSetting={updateSetting}
          />
        )}

        {tab === 'settings' && (
          <SettingsPanel
            settings={settings}
            userWordsCount={Object.keys(userWords).length}
            debugEvents={debugEvents}
            onUpdateSetting={updateSetting}
            onResetDictionary={() => setUserWords({})}
            onExportBackup={handleExportBackup}
            onImportBackup={handleImportBackup}
            onResetAll={() => {
              setSettings(DEFAULT_SETTINGS);
              setCustomThemes([]);
              setCustomLayouts([]);
            }}
            onOpenInstallGuide={() => setInstallOpen(true)}
          />
        )}
      </main>

      {/* Quiet Desktop Footer */}
      <footer className="hidden md:block border-t border-slate-200 dark:border-slate-800 py-4 px-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
          <span>Just Type · Developed by Vishal Rana · Made in India</span>
          <span>100% offline privacy · All features free · Zero ads</span>
        </div>
      </footer>

      {/* Mobile Bottom Navigation Bar */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-14 pb-safe bg-white/95 dark:bg-slate-950/95 backdrop-blur-md border-t border-slate-200 dark:border-slate-800 grid grid-cols-5 items-center">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`flex flex-col items-center justify-center min-h-[44px] ${
                active ? 'text-blue-600 dark:text-blue-400' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-[20px] h-[20px]" strokeWidth={active ? 2.2 : 1.75} />
              <span className="text-[10px] font-medium mt-0.5 leading-none">{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Offline Banner */}
      {!pwa.isOnline && (
        <div className="fixed bottom-16 md:bottom-4 left-4 z-40 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 px-3 py-1.5 text-xs font-medium shadow-lg">
          Offline mode · Everything works locally
        </div>
      )}

      {/* Floating Dictation Bubble */}
      {settings.floatingBubbleEnabled && (
        <FloatingDictationBubble
          voiceState={voice.state}
          flowTone={settings.flowTone}
          isDark={settings.appColorMode === 'dark'}
          onToggleVoice={voice.toggle}
          onToggleWhisper={() => updateSetting('voiceWhisperMode', !settings.voiceWhisperMode)}
          onSelectTone={(t) => updateSetting('flowTone', t)}
          onClose={() => updateSetting('floatingBubbleEnabled', false)}
        />
      )}

      {/* PWA Install Modal */}
      <InstallModal
        open={installOpen}
        isInstallable={pwa.isInstallable}
        isInstalled={pwa.isInstalled}
        isIOS={pwa.isIOS}
        onInstall={pwa.install}
        onClose={() => setInstallOpen(false)}
      />
    </div>
  );
}
