import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Clipboard,
  CornerDownLeft,
  Delete,
  EyeOff,
  Globe,
  Hand,
  Mic,
  MicOff,
  MoveHorizontal,
  Palette,
  RotateCcw,
  Smile,
  Sparkles,
  Type,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { EMOJI_CATEGORIES, FONT_STYLES, stylizeText } from '../data/fancyFonts';
import { getLanguagePack, LANGUAGE_PACKS, SYMBOL_ROWS_1, SYMBOL_ROWS_2 } from '../data/languages';
import {
  ClipboardItem,
  CustomLayout,
  DebugEvent,
  FlowTone,
  FontStyleId,
  GesturePoint,
  KeyDef,
  KeyboardSettings,
  KeyboardTheme,
  KeyRect,
  LanguageId,
  SnippetItem,
} from '../types/keyboard';
import { VoiceDictationState } from '../hooks/useVoiceDictation';
import { playKeySound, triggerHaptic } from '../utils/audioHaptics';
import { cleanupTranscript, FLOW_TONES } from '../utils/flowEngine';
import { decodeGesturePath } from '../utils/predictionEngine';

type DrawerPanel = 'none' | 'emoji' | 'clipboard' | 'fonts' | 'cursor' | 'snippets' | 'languages' | 'voice';

interface JustTypeKeyboardProps {
  theme: KeyboardTheme;
  layout: CustomLayout;
  settings: KeyboardSettings;
  predictions: string[];
  clipboard: ClipboardItem[];
  snippets: SnippetItem[];
  userWords: Record<string, number>;
  shiftState: 'off' | 'once' | 'caps';
  onShiftChange: (next: 'off' | 'once' | 'caps') => void;
  onInsertText: (text: string, source?: DebugEvent['kind']) => void;
  onBackspace: (wholeWord?: boolean) => void;
  onEnter: () => void;
  onClear: () => void;
  onMoveCursor: (delta: 'left' | 'right' | 'up' | 'down' | 'home' | 'end') => void;
  onSelectPrediction: (word: string) => void;
  onPasteClipboard: (text: string) => void;
  onInsertSnippet: (snippet: SnippetItem) => void;
  onUpdateSetting: <K extends keyof KeyboardSettings>(key: K, value: KeyboardSettings[K]) => void;
  onSwitchThemeQuick: () => void;
  onOpenSettings?: () => void;
  onLogEvent?: (kind: DebugEvent['kind'], detail: string, latencyMs: number) => void;
  personalVocab?: string[];
  voiceState?: VoiceDictationState;
  onToggleVoice?: () => void;
  onApplyToneToEditor?: (tone: FlowTone) => void;
  onInsertCleanedTranscript?: (raw: string, tone: FlowTone) => void;
  previewOnly?: boolean;
}

export const JustTypeKeyboard: React.FC<JustTypeKeyboardProps> = ({
  theme,
  layout,
  settings,
  predictions,
  clipboard,
  snippets,
  userWords,
  shiftState,
  onShiftChange,
  onInsertText,
  onBackspace,
  onEnter,
  onClear,
  onMoveCursor,
  onSelectPrediction,
  onPasteClipboard,
  onInsertSnippet,
  onUpdateSetting,
  onSwitchThemeQuick,
  onOpenSettings,
  onLogEvent,
  personalVocab = [],
  voiceState,
  onToggleVoice,
  onApplyToneToEditor,
  onInsertCleanedTranscript,
  previewOnly = false,
}) => {
  const [layer, setLayer] = useState<'alpha' | 'sym1' | 'sym2'>('alpha');
  const [drawer, setDrawer] = useState<DrawerPanel>('none');
  const [emojiCat, setEmojiCat] = useState('smileys');
  const [roughSpeech, setRoughSpeech] = useState('');
  const [pressedKeyId, setPressedKeyId] = useState<string | null>(null);
  const [popupKey, setPopupKey] = useState<{ label: string; x: number; y: number } | null>(null);
  const [gestureResults, setGestureResults] = useState<string[]>([]);

  const langPack = useMemo(() => getLanguagePack(settings.activeLanguage), [settings.activeLanguage]);
  const lastShiftTapRef = useRef<number>(0);
  const longPressTimerRef = useRef<number | null>(null);
  const settingsLongPressTimerRef = useRef<number | null>(null);
  const longPressTriggeredRef = useRef<boolean>(false);
  const pressedKeyRef = useRef<KeyDef | null>(null);

  // Gesture canvas refs
  const keysAreaRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gesturePointsRef = useRef<GesturePoint[]>([]);
  const gestureActiveRef = useRef<boolean>(false);
  const keyRectsRef = useRef<Map<string, HTMLButtonElement>>(new Map());
  const spaceDragStartRef = useRef<number | null>(null);
  const spaceDraggedRef = useRef<boolean>(false);
  const bsDragStartRef = useRef<number | null>(null);
  const bsDraggedRef = useRef<boolean>(false);

  // Keep canvas crisp at device pixel ratio
  useEffect(() => {
    const canvas = canvasRef.current;
    const area = keysAreaRef.current;
    if (!canvas || !area) return;

    const resize = () => {
      const rect = area.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.floor(rect.width * dpr));
      canvas.height = Math.max(1, Math.floor(rect.height * dpr));
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const obs = new ResizeObserver(resize);
    obs.observe(area);
    return () => obs.disconnect();
  }, [layout, settings.keyboardMode, settings.showNumberRow, settings.showCursorRow, layer]);

  const drawTrail = useCallback(
    (points: GesturePoint[]) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const dpr = window.devicePixelRatio || 1;
      ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
      if (points.length < 2) return;

      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = theme.gestureColor;
      ctx.globalAlpha = 0.85;
      ctx.lineWidth = Math.max(3, settings.gestureTrailWidth);
      ctx.shadowColor = theme.gestureColor;
      ctx.shadowBlur = 10;

      ctx.beginPath();
      ctx.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length - 1; i++) {
        const mx = (points[i].x + points[i + 1].x) / 2;
        const my = (points[i].y + points[i + 1].y) / 2;
        ctx.quadraticCurveTo(points[i].x, points[i].y, mx, my);
      }
      const last = points[points.length - 1];
      ctx.lineTo(last.x, last.y);
      ctx.stroke();

      // Subtle anchor dot at start
      ctx.beginPath();
      ctx.fillStyle = theme.gestureColor;
      ctx.arc(points[0].x, points[0].y, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    },
    [theme.gestureColor, settings.gestureTrailWidth]
  );

  const clearTrail = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const dpr = window.devicePixelRatio || 1;
    ctx.clearRect(0, 0, canvas.width / dpr, canvas.height / dpr);
  }, []);

  const feedback = useCallback(
    (isSpecial = false) => {
      if (previewOnly) return;
      playKeySound(settings.soundProfile, settings.soundVolume, isSpecial);
      triggerHaptic(settings.hapticsEnabled, settings.hapticMs);
    },
    [previewOnly, settings.soundProfile, settings.soundVolume, settings.hapticsEnabled, settings.hapticMs]
  );

  const cancelLongPressTimers = useCallback(() => {
    if (longPressTimerRef.current) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    if (settingsLongPressTimerRef.current) {
      window.clearTimeout(settingsLongPressTimerRef.current);
      settingsLongPressTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => cancelLongPressTimers();
  }, [cancelLongPressTimers]);

  const shouldOpenSettingsOnLongPress = useCallback(
    (key: KeyDef) => {
      const target = settings.longPressSettingsTarget ?? 'off';
      if (target === 'off' || previewOnly || !onOpenSettings) return false;
      if (target === 'any') return true;
      if (target === 'spacebar') return key.action === 'space';
      if (target === 'enter') return key.action === 'enter';
      return false;
    },
    [settings.longPressSettingsTarget, previewOnly, onOpenSettings]
  );

  const scheduleSettingsLongPress = useCallback(
    (key: KeyDef) => {
      if (!shouldOpenSettingsOnLongPress(key)) return;
      const delay = Math.max(350, Math.min(900, settings.longPressSettingsDelayMs ?? 550));
      settingsLongPressTimerRef.current = window.setTimeout(() => {
        settingsLongPressTimerRef.current = null;
        if (longPressTimerRef.current) {
          window.clearTimeout(longPressTimerRef.current);
          longPressTimerRef.current = null;
        }
        longPressTriggeredRef.current = true;
        gestureActiveRef.current = false;
        gesturePointsRef.current = [];
        spaceDragStartRef.current = null;
        spaceDraggedRef.current = false;
        bsDragStartRef.current = null;
        bsDraggedRef.current = false;
        pressedKeyRef.current = null;
        setPressedKeyId(null);
        setPopupKey(null);
        clearTrail();
        feedback(true);
        onLogEvent?.('command', `Long-press "${key.label}" → Settings`, delay);
        onOpenSettings?.();
      }, delay);
    },
    [shouldOpenSettingsOnLongPress, settings.longPressSettingsDelayMs, clearTrail, feedback, onLogEvent, onOpenSettings]
  );

  // Build active rows combining custom layout + selected language script + symbol layers
  const activeRows = useMemo<KeyDef[][]>(() => {
    if (layer === 'sym1') {
      return [
        SYMBOL_ROWS_1[0].map((c, i) => ({ id: `sym1-0-${i}`, label: c, value: c, action: 'char', kind: 'normal', width: 1 })),
        SYMBOL_ROWS_1[1].map((c, i) => ({ id: `sym1-1-${i}`, label: c, value: c, action: 'char', kind: 'normal', width: 1 })),
        [
          { id: 'sym1-more', label: '=\\<', action: 'symbols2', kind: 'special', width: 1.5 },
          ...SYMBOL_ROWS_1[2].map((c, i) => ({ id: `sym1-2-${i}`, label: c, value: c, action: 'char' as const, kind: 'normal' as const, width: 1 })),
          { id: 'sym1-bs', label: '⌫', action: 'backspace', kind: 'special', width: 1.5 },
        ],
        [
          { id: 'sym1-abc', label: 'ABC', action: 'alpha', kind: 'special', width: 1.45 },
          { id: 'sym1-comma', label: ',', value: ',', action: 'char', kind: 'special', width: 0.9 },
          { id: 'sym1-space', label: langPack.spaceLabel, value: ' ', action: 'space', kind: 'normal', width: 4.5 },
          { id: 'sym1-dot', label: '.', value: '.', action: 'char', kind: 'special', width: 0.9 },
          { id: 'sym1-enter', label: '↵', action: 'enter', kind: 'accent', width: 1.6 },
        ],
      ];
    }

    if (layer === 'sym2') {
      return [
        SYMBOL_ROWS_2[0].map((c, i) => ({ id: `sym2-0-${i}`, label: c, value: c, action: 'char', kind: 'normal', width: 1 })),
        SYMBOL_ROWS_2[1].map((c, i) => ({ id: `sym2-1-${i}`, label: c, value: c, action: 'char', kind: 'normal', width: 1 })),
        [
          { id: 'sym2-back', label: '?123', action: 'symbols', kind: 'special', width: 1.5 },
          ...SYMBOL_ROWS_2[2].map((c, i) => ({ id: `sym2-2-${i}`, label: c, value: c, action: 'char' as const, kind: 'normal' as const, width: 1 })),
          { id: 'sym2-bs', label: '⌫', action: 'backspace', kind: 'special', width: 1.5 },
        ],
        [
          { id: 'sym2-abc', label: 'ABC', action: 'alpha', kind: 'special', width: 1.45 },
          { id: 'sym2-less', label: '<', value: '<', action: 'char', kind: 'special', width: 0.9 },
          { id: 'sym2-space', label: langPack.spaceLabel, value: ' ', action: 'space', kind: 'normal', width: 4.5 },
          { id: 'sym2-greater', label: '>', value: '>', action: 'char', kind: 'special', width: 0.9 },
          { id: 'sym2-enter', label: '↵', action: 'enter', kind: 'accent', width: 1.6 },
        ],
      ];
    }

    // For English or Hinglish, preserve the user's exact custom layout
    if (settings.activeLanguage === 'en' || settings.activeLanguage === 'hinglish') {
      return layout.rows;
    }

    // For other multilingual scripts, merge language rows with the active layout's bottom row
    const scriptRows = shiftState !== 'off' && langPack.shiftRows ? langPack.shiftRows : langPack.rows;
    const bottomRow = layout.rows[layout.rows.length - 1] ?? [];
    return [
      scriptRows[0].map((c, i) => ({
        id: `lng-${langPack.id}-0-${i}`,
        label: c,
        value: c,
        secondary: langPack.secondaryHints?.[c.toLowerCase()],
        action: 'char',
        kind: 'normal',
        width: 1,
      })),
      scriptRows[1].map((c, i) => ({
        id: `lng-${langPack.id}-1-${i}`,
        label: c,
        value: c,
        secondary: langPack.secondaryHints?.[c.toLowerCase()],
        action: 'char',
        kind: 'normal',
        width: 1,
      })),
      [
        { id: `lng-${langPack.id}-shift`, label: '⇧', action: 'shift', kind: 'special', width: 1.4 },
        ...scriptRows[2].map((c, i) => ({
          id: `lng-${langPack.id}-2-${i}`,
          label: c,
          value: c,
          secondary: langPack.secondaryHints?.[c.toLowerCase()],
          action: 'char' as const,
          kind: 'normal' as const,
          width: 1,
        })),
        { id: `lng-${langPack.id}-bs`, label: '⌫', action: 'backspace', kind: 'special', width: 1.4 },
      ],
      bottomRow,
    ];
  }, [layer, layout.rows, langPack, settings.activeLanguage, shiftState]);

  const cycleLanguage = useCallback(() => {
    const enabled = settings.enabledLanguages.length > 0 ? settings.enabledLanguages : (['en'] as LanguageId[]);
    const idx = enabled.indexOf(settings.activeLanguage);
    const next = enabled[(idx + 1) % enabled.length];
    onUpdateSetting('activeLanguage', next);
    onLogEvent?.('command', `Language switched to ${next.toUpperCase()}`, 0.4);
  }, [settings.enabledLanguages, settings.activeLanguage, onUpdateSetting, onLogEvent]);

  const executeKey = useCallback(
    (key: KeyDef, useSecondary = false) => {
      const start = performance.now();
      const isSpecial = key.kind !== 'normal' || key.action !== 'char';
      feedback(isSpecial);

      if (key.action === 'char') {
        let out = useSecondary && key.secondary ? key.secondary : (key.value ?? key.label);
        if (!useSecondary && shiftState !== 'off' && out.length === 1) {
          out = out.toUpperCase();
        }
        if (!useSecondary && settings.activeFontStyle !== 'normal' && /^[a-zA-Z0-9]$/.test(out)) {
          out = stylizeText(out, settings.activeFontStyle);
        }
        onInsertText(out, 'tap');
        if (shiftState === 'once') {
          onShiftChange('off');
        }
        onLogEvent?.('tap', useSecondary ? `Long-press "${out}"` : `Key "${out}"`, Math.round((performance.now() - start) * 100) / 100);
        return;
      }

      switch (key.action) {
        case 'shift': {
          const now = Date.now();
          if (now - lastShiftTapRef.current < 320) {
            onShiftChange(shiftState === 'caps' ? 'off' : 'caps');
          } else {
            onShiftChange(shiftState === 'off' ? 'once' : 'off');
          }
          lastShiftTapRef.current = now;
          onLogEvent?.('command', 'Shift toggled', Math.round((performance.now() - start) * 100) / 100);
          break;
        }
        case 'backspace':
          onBackspace(false);
          onLogEvent?.('command', 'Backspace', Math.round((performance.now() - start) * 100) / 100);
          break;
        case 'enter':
          onEnter();
          onLogEvent?.('command', 'Enter', Math.round((performance.now() - start) * 100) / 100);
          break;
        case 'space':
          onInsertText(' ', 'tap');
          onLogEvent?.('tap', 'Space', Math.round((performance.now() - start) * 100) / 100);
          break;
        case 'tab':
          onInsertText(key.value ?? '  ', 'command');
          break;
        case 'clear':
          onClear();
          break;
        case 'symbols':
          setLayer('sym1');
          break;
        case 'symbols2':
          setLayer('sym2');
          break;
        case 'alpha':
          setLayer('alpha');
          break;
        case 'globe':
          cycleLanguage();
          break;
        case 'emoji':
          setDrawer((d) => (d === 'emoji' ? 'none' : 'emoji'));
          break;
        case 'left':
        case 'right':
        case 'up':
        case 'down':
        case 'home':
        case 'end':
          onMoveCursor(key.action);
          break;
        case 'paste':
          if (clipboard[0]) onPasteClipboard(clipboard[0].text);
          break;
        default:
          break;
      }
    },
    [
      feedback,
      shiftState,
      settings.activeFontStyle,
      onInsertText,
      onShiftChange,
      onBackspace,
      onEnter,
      onClear,
      onMoveCursor,
      cycleLanguage,
      clipboard,
      onPasteClipboard,
      onLogEvent,
    ]
  );

  const handleKeyPointerDown = (e: React.PointerEvent<HTMLButtonElement>, key: KeyDef) => {
    if (previewOnly) return;
    e.stopPropagation();
    cancelLongPressTimers();
    const areaRect = keysAreaRef.current?.getBoundingClientRect();
    const btnRect = e.currentTarget.getBoundingClientRect();

    setPressedKeyId(key.id);
    pressedKeyRef.current = key;
    longPressTriggeredRef.current = false;

    if (settings.keyPopupPreview && areaRect && key.action === 'char') {
      const display =
        shiftState !== 'off' && key.label.length === 1 ? key.label.toUpperCase() : key.label;
      setPopupKey({
        label: display,
        x: btnRect.left - areaRect.left + btnRect.width / 2,
        y: btnRect.top - areaRect.top,
      });
    }

    scheduleSettingsLongPress(key);

    if (key.action === 'space' && settings.spacebarCursorSwipe) {
      spaceDragStartRef.current = e.clientX;
      spaceDraggedRef.current = false;
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (key.action === 'backspace' && settings.backspaceWordSwipe) {
      bsDragStartRef.current = e.clientX;
      bsDraggedRef.current = false;
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    // Start gesture path if pressing a letter key in alpha layer
    if (settings.gestureTyping && layer === 'alpha' && key.action === 'char' && areaRect) {
      gestureActiveRef.current = true;
      gesturePointsRef.current = [
        { x: e.clientX - areaRect.left, y: e.clientY - areaRect.top, t: performance.now() },
      ];
      keysAreaRef.current?.setPointerCapture?.(e.pointerId);
    }

    if (
      key.action === 'char' &&
      key.secondary &&
      settings.showSecondaryHints &&
      settings.longPressSettingsTarget !== 'any'
    ) {
      longPressTimerRef.current = window.setTimeout(() => {
        if (!gestureActiveRef.current || gesturePointsRef.current.length <= 2) {
          longPressTriggeredRef.current = true;
          gestureActiveRef.current = false;
          gesturePointsRef.current = [];
          clearTrail();
          executeKey(key, true);
          setPopupKey(null);
        }
      }, 360);
    }
  };

  const handleKeyPointerMove = (e: React.PointerEvent<HTMLButtonElement>, key: KeyDef) => {
    if (key.action === 'space' && spaceDragStartRef.current !== null) {
      const dx = e.clientX - spaceDragStartRef.current;
      if (Math.abs(dx) >= 16) {
        cancelLongPressTimers();
        spaceDraggedRef.current = true;
        onMoveCursor(dx > 0 ? 'right' : 'left');
        onLogEvent?.('swipe', `Spacebar cursor ${dx > 0 ? 'right' : 'left'}`, 0.3);
        spaceDragStartRef.current = e.clientX;
      }
      return;
    }

    if (key.action === 'backspace' && bsDragStartRef.current !== null) {
      const dx = e.clientX - bsDragStartRef.current;
      if (dx <= -32) {
        cancelLongPressTimers();
        bsDraggedRef.current = true;
        onBackspace(true);
        feedback(true);
        onLogEvent?.('swipe', 'Swipe delete word', 0.4);
        bsDragStartRef.current = e.clientX;
      }
    }
  };

  const handleKeyPointerCancel = () => {
    cancelLongPressTimers();
    spaceDragStartRef.current = null;
    spaceDraggedRef.current = false;
    bsDragStartRef.current = null;
    bsDraggedRef.current = false;
    pressedKeyRef.current = null;
    setPressedKeyId(null);
    setPopupKey(null);
  };

  const handleKeyPointerUp = (e: React.PointerEvent<HTMLButtonElement>, key: KeyDef) => {
    cancelLongPressTimers();

    if (key.action === 'space' && spaceDragStartRef.current !== null) {
      const wasDragged = spaceDraggedRef.current;
      spaceDragStartRef.current = null;
      spaceDraggedRef.current = false;
      setPressedKeyId(null);
      if (!wasDragged && !longPressTriggeredRef.current) executeKey(key);
      return;
    }

    if (key.action === 'backspace' && bsDragStartRef.current !== null) {
      const wasDragged = bsDraggedRef.current;
      bsDragStartRef.current = null;
      bsDraggedRef.current = false;
      setPressedKeyId(null);
      if (!wasDragged && !longPressTriggeredRef.current) executeKey(key);
      return;
    }

    setPressedKeyId(null);
    setPopupKey(null);
    const keyToRun = pressedKeyRef.current ?? key;
    pressedKeyRef.current = null;
    if (!longPressTriggeredRef.current && !gestureActiveRef.current) {
      executeKey(keyToRun);
    }
    void e;
  };

  const handleAreaPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!gestureActiveRef.current || !keysAreaRef.current) return;
    const rect = keysAreaRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    const pts = gesturePointsRef.current;
    const prev = pts[pts.length - 1];
    if (!prev || Math.hypot(x - prev.x, y - prev.y) >= 4) {
      pts.push({ x, y, t: performance.now() });
      if (pts.length > 3) {
        cancelLongPressTimers();
        setPopupKey(null);
        drawTrail(pts);
      }
    }
  };

  const finishGesture = useCallback(() => {
    if (!gestureActiveRef.current) return;
    gestureActiveRef.current = false;
    cancelLongPressTimers();

    const pts = gesturePointsRef.current;
    gesturePointsRef.current = [];
    clearTrail();

    // Calculate total travel distance
    let dist = 0;
    for (let i = 1; i < pts.length; i++) {
      dist += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y);
    }

    // If short tap, execute the pressed key cleanly
    if (dist < 24) {
      const targetKey = pressedKeyRef.current;
      pressedKeyRef.current = null;
      if (targetKey && !longPressTriggeredRef.current) {
        executeKey(targetKey);
      } else if (pressedKeyId && !longPressTriggeredRef.current) {
        for (const row of activeRows) {
          const found = row.find((k) => k.id === pressedKeyId);
          if (found) {
            executeKey(found);
            break;
          }
        }
      }
      setPressedKeyId(null);
      setPopupKey(null);
      return;
    }

    pressedKeyRef.current = null;
    setPressedKeyId(null);
    setPopupKey(null);

    const start = performance.now();
    const areaRect = keysAreaRef.current?.getBoundingClientRect();
    if (!areaRect) return;

    const rects: KeyRect[] = [];
    for (const row of activeRows) {
      for (const k of row) {
        if (k.action !== 'char') continue;
        const el = keyRectsRef.current.get(k.id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        rects.push({
          label: k.label,
          value: k.value ?? k.label,
          cx: r.left - areaRect.left + r.width / 2,
          cy: r.top - areaRect.top + r.height / 2,
          w: r.width,
          h: r.height,
        });
      }
    }

    const matches = decodeGesturePath(pts, rects, langPack, userWords, personalVocab);
    const latency = Math.round((performance.now() - start) * 100) / 100;
    if (matches.length > 0) {
      const topWord = matches[0].word;
      const styled =
        settings.activeFontStyle !== 'normal'
          ? stylizeText(topWord, settings.activeFontStyle)
          : topWord;
      const out = shiftState !== 'off' ? styled.charAt(0).toUpperCase() + styled.slice(1) : styled;
      onInsertText(out + ' ', 'gesture');
      if (shiftState === 'once') onShiftChange('off');
      setGestureResults(matches.slice(1, 4).map((m) => m.word));
      feedback(false);
      onLogEvent?.('gesture', `Glide → "${topWord}" (score ${matches[0].score})`, latency);
    } else {
      onLogEvent?.('gesture', 'Glide path unmatched', latency);
    }
  }, [
    cancelLongPressTimers,
    clearTrail,
    pressedKeyId,
    activeRows,
    executeKey,
    langPack,
    userWords,
    settings.activeFontStyle,
    shiftState,
    onInsertText,
    onShiftChange,
    feedback,
    onLogEvent,
  ]);

  const displayedFontClass =
    theme.fontFamily === 'mono'
      ? 'font-mono'
      : theme.fontFamily === 'display'
      ? 'font-display'
      : 'font-sans';

  const elevationShadow =
    theme.keyElevation === 0
      ? 'none'
      : theme.keyElevation === 1
      ? '0 1px 0 rgba(0,0,0,0.16)'
      : theme.keyElevation === 2
      ? '0 2px 0 rgba(0,0,0,0.22)'
      : theme.keyElevation === 3
      ? '0 3px 0 rgba(0,0,0,0.28), 0 4px 10px rgba(0,0,0,0.08)'
      : '0 4px 0 rgba(0,0,0,0.34), 0 6px 14px rgba(0,0,0,0.12)';

  const containerModeClass =
    settings.keyboardMode === 'oneHandLeft'
      ? 'mr-auto w-[84%] max-w-[440px]'
      : settings.keyboardMode === 'oneHandRight'
      ? 'ml-auto w-[84%] max-w-[440px]'
      : settings.keyboardMode === 'floating'
      ? 'mx-auto w-[92%] max-w-[540px] rounded-2xl shadow-2xl border border-black/15 dark:border-white/15'
      : 'w-full rounded-2xl';

  const displayPredictions = gestureResults.length > 0 ? gestureResults : predictions;

  const renderKeyContent = (key: KeyDef) => {
    if (key.action === 'backspace') return <Delete className="w-[18px] h-[18px]" strokeWidth={1.8} />;
    if (key.action === 'enter') return <CornerDownLeft className="w-[18px] h-[18px]" strokeWidth={2} />;
    if (key.action === 'globe') return <Globe className="w-[17px] h-[17px]" strokeWidth={1.8} />;
    if (key.action === 'emoji') return <Smile className="w-[18px] h-[18px]" strokeWidth={1.8} />;
    if (key.action === 'shift') {
      return (
        <span className="text-[15px] leading-none font-semibold">
          {shiftState === 'caps' ? '⇪' : '⇧'}
        </span>
      );
    }
    if (key.action === 'space') {
      return (
        <span className="flex items-center gap-1.5 text-[12px] opacity-80 whitespace-nowrap truncate">
          <MoveHorizontal className="w-3 h-3 opacity-50 shrink-0" />
          <span>{langPack.spaceLabel}</span>
        </span>
      );
    }
    let text = key.label;
    if (key.action === 'char' && text.length === 1 && shiftState !== 'off') {
      text = text.toUpperCase();
    }
    if (key.action === 'char' && settings.activeFontStyle !== 'normal' && /^[a-zA-Z0-9]$/.test(text)) {
      text = stylizeText(text, settings.activeFontStyle);
    }
    return text;
  };

  const toggleOneHand = () => {
    const next =
      settings.keyboardMode === 'standard'
        ? 'oneHandRight'
        : settings.keyboardMode === 'oneHandRight'
        ? 'oneHandLeft'
        : settings.keyboardMode === 'oneHandLeft'
        ? 'split'
        : 'standard';
    onUpdateSetting('keyboardMode', next);
  };

  return (
    <div
      className={`overflow-hidden transition-[max-width,width] duration-200 ${containerModeClass} ${displayedFontClass}`}
      style={{
        background: theme.background,
        color: theme.keyText,
        paddingBottom: `${Math.max(0, Math.min(40, settings.bottomGesturePadding ?? 6))}px`,
      }}
    >
      {/* Top Toolbar */}
      {settings.showToolbar && (
        <div
          className="flex items-center justify-between gap-1 px-2 py-1.5 overflow-x-auto no-scrollbar border-b"
          style={{
            background: theme.toolbarBg,
            borderColor: theme.isDark ? 'rgba(255,255,255,0.06)' : 'rgba(15,23,42,0.06)',
          }}
        >
          <div className="flex items-center gap-0.5 shrink-0">
            {[
              ...(settings.showToolbarEmojiIcon !== false
                ? [{ id: 'emoji' as const, icon: Smile, title: 'Emoji & symbols' }]
                : []),
              ...(settings.showToolbarMicIcon !== false
                ? [{ id: 'voice' as const, icon: voiceState?.listening ? MicOff : Mic, title: 'Voice & Flow studio' }]
                : []),
              { id: 'clipboard' as const, icon: Clipboard, title: 'Clipboard manager' },
              { id: 'fonts' as const, icon: Type, title: 'Fancy fonts' },
              { id: 'snippets' as const, icon: Zap, title: 'Quick snippets' },
              { id: 'cursor' as const, icon: MoveHorizontal, title: 'Text cursor pad' },
              { id: 'languages' as const, icon: Globe, title: 'Languages' },
            ].map((item) => {
              const Icon = item.icon;
              const active = drawer === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.title}
                  aria-label={item.title}
                  onClick={() => {
                    feedback(true);
                    setDrawer((d) => (d === item.id ? 'none' : item.id));
                  }}
                  className="min-w-[38px] min-h-[34px] rounded-lg flex items-center justify-center transition-colors"
                  style={{
                    backgroundColor: active ? theme.accentBg : 'transparent',
                    color: active ? theme.accentText : theme.specialKeyText,
                  }}
                >
                  <Icon className="w-[17px] h-[17px]" strokeWidth={1.8} />
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            {settings.showToolbarThemeIcon !== false && (
              <button
                type="button"
                title="Cycle theme"
                aria-label="Cycle theme"
                onClick={() => {
                  feedback(true);
                  onSwitchThemeQuick();
                }}
                className="min-w-[36px] min-h-[34px] rounded-lg flex items-center justify-center"
                style={{ color: theme.specialKeyText }}
              >
                <Palette className="w-[16px] h-[16px]" strokeWidth={1.8} />
              </button>
            )}
            <button
              type="button"
              title={`Mode: ${settings.keyboardMode}`}
              aria-label="Switch keyboard layout mode"
              onClick={() => {
                feedback(true);
                toggleOneHand();
              }}
              className="min-w-[36px] min-h-[34px] rounded-lg flex items-center justify-center"
              style={{
                color:
                  settings.keyboardMode !== 'standard' ? theme.accentBg : theme.specialKeyText,
              }}
            >
              <Hand className="w-[16px] h-[16px]" strokeWidth={1.8} />
            </button>
            <button
              type="button"
              title={settings.incognitoMode ? 'Incognito on (no word learning)' : 'Incognito off'}
              aria-label="Toggle incognito mode"
              onClick={() => {
                feedback(true);
                onUpdateSetting('incognitoMode', !settings.incognitoMode);
              }}
              className="min-w-[36px] min-h-[34px] rounded-lg flex items-center justify-center"
              style={{
                backgroundColor: settings.incognitoMode ? theme.accentBg : 'transparent',
                color: settings.incognitoMode ? theme.accentText : theme.specialKeyText,
              }}
            >
              <EyeOff className="w-[16px] h-[16px]" strokeWidth={1.8} />
            </button>
          </div>
        </div>
      )}

      {/* Prediction & Suggestion Strip */}
      {settings.showPredictions && drawer === 'none' && (
        <div
          className="flex items-center justify-between gap-1 px-2 min-h-[38px] overflow-x-auto no-scrollbar"
          style={{ background: theme.toolbarBg }}
        >
          <div className="flex items-center divide-x flex-1 min-w-0" style={{ borderColor: theme.borderColor }}>
            {displayPredictions.length > 0 ? (
              displayPredictions.map((word, idx) => (
                <button
                  key={`${word}-${idx}`}
                  type="button"
                  onClick={() => {
                    feedback(false);
                    setGestureResults([]);
                    onSelectPrediction(word);
                  }}
                  className="flex-1 min-w-[70px] px-2.5 py-1.5 text-[13px] whitespace-nowrap truncate transition-opacity hover:opacity-80"
                  style={{
                    color: idx === 0 ? theme.keyText : theme.keySecondaryText,
                    fontWeight: idx === 0 ? 600 : 500,
                    borderColor: theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
                  }}
                >
                  {word}
                </button>
              ))
            ) : (
              <div
                className="px-2 text-[12px] whitespace-nowrap"
                style={{ color: theme.keySecondaryText }}
              >
                {settings.incognitoMode ? 'Private mode active' : `${langPack.nativeName} ready`}
              </div>
            )}
          </div>
          {settings.activeFontStyle !== 'normal' && (
            <button
              type="button"
              onClick={() => onUpdateSetting('activeFontStyle', 'normal')}
              className="px-2 py-1 text-[11px] font-medium rounded shrink-0"
              style={{ background: theme.accentBg, color: theme.accentText }}
              title="Reset fancy font"
            >
              Aa
            </button>
          )}
        </div>
      )}

      {/* Expandable Inline Tool Drawers */}
      {drawer !== 'none' && (
        <div
          className="px-2.5 py-2 border-b max-h-[210px] overflow-y-auto"
          style={{
            background: theme.toolbarBg,
            borderColor: theme.isDark ? 'rgba(255,255,255,0.08)' : 'rgba(15,23,42,0.08)',
          }}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-[12px] font-semibold" style={{ color: theme.keyText }}>
              {drawer === 'emoji' && 'Emoji, Bharat & Symbols'}
              {drawer === 'voice' && 'Voice Dictation & Flow Cleanup'}
              {drawer === 'clipboard' && 'Offline Clipboard'}
              {drawer === 'fonts' && 'Fancy Unicode Fonts'}
              {drawer === 'cursor' && 'Text Navigation Pad'}
              {drawer === 'snippets' && 'Quick Snippets'}
              {drawer === 'languages' && 'Languages'}
            </span>
            <button
              type="button"
              onClick={() => setDrawer('none')}
              className="p-1 rounded-md opacity-70 hover:opacity-100"
              aria-label="Close panel"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {drawer === 'emoji' && (
            <div>
              <div className="flex items-center gap-1 mb-2 overflow-x-auto no-scrollbar">
                {EMOJI_CATEGORIES.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => setEmojiCat(cat.id)}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-md whitespace-nowrap shrink-0"
                    style={{
                      background: emojiCat === cat.id ? theme.accentBg : theme.specialKeyBg,
                      color: emojiCat === cat.id ? theme.accentText : theme.specialKeyText,
                    }}
                  >
                    {cat.label}
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-8 sm:grid-cols-10 gap-1">
                {(EMOJI_CATEGORIES.find((c) => c.id === emojiCat)?.items ?? []).map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => {
                      feedback(false);
                      onInsertText(item, 'tap');
                    }}
                    className={`min-h-[36px] rounded-md flex items-center justify-center transition-transform active:scale-90 ${
                      emojiCat === 'kaomoji' ? 'col-span-2 text-[11px] px-1' : 'text-[19px]'
                    }`}
                    style={{ background: theme.keyBg, color: theme.keyText }}
                  >
                    {item}
                  </button>
                ))}
              </div>
            </div>
          )}

          {drawer === 'clipboard' && (
            <div className="space-y-1.5">
              {clipboard.length === 0 ? (
                <p className="text-[12px] py-4 text-center" style={{ color: theme.keySecondaryText }}>
                  Nothing copied yet. Copy text from the editor above.
                </p>
              ) : (
                clipboard.slice(0, 8).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      feedback(false);
                      onPasteClipboard(item.text);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-[12px] truncate block"
                    style={{ background: theme.keyBg, color: theme.keyText }}
                  >
                    {item.pinned ? 'Pinned · ' : ''}
                    {item.text}
                  </button>
                ))
              )}
            </div>
          )}

          {drawer === 'fonts' && (
            <div className="grid grid-cols-3 gap-1.5">
              {FONT_STYLES.map((f) => {
                const active = settings.activeFontStyle === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => {
                      feedback(true);
                      onUpdateSetting('activeFontStyle', f.id as FontStyleId);
                    }}
                    className="px-2 py-2 rounded-lg text-center"
                    style={{
                      background: active ? theme.accentBg : theme.keyBg,
                      color: active ? theme.accentText : theme.keyText,
                    }}
                  >
                    <div className="text-[12px] truncate">{f.sample}</div>
                    <div className="text-[10px] opacity-70 mt-0.5">{f.name}</div>
                  </button>
                );
              })}
            </div>
          )}

          {drawer === 'cursor' && (
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: 'Home', icon: null, action: 'home' as const },
                { label: '↑', icon: null, action: 'up' as const },
                { label: 'End', icon: null, action: 'end' as const },
                { label: 'Clear', icon: RotateCcw, action: 'clear' as const },
                { label: '←', icon: ArrowLeft, action: 'left' as const },
                { label: '↓', icon: null, action: 'down' as const },
                { label: '→', icon: ArrowRight, action: 'right' as const },
                { label: 'Del', icon: Delete, action: 'bs' as const },
              ].map((btn) => (
                <button
                  key={btn.label}
                  type="button"
                  onClick={() => {
                    feedback(true);
                    if (btn.action === 'clear') onClear();
                    else if (btn.action === 'bs') onBackspace(false);
                    else onMoveCursor(btn.action);
                  }}
                  className="min-h-[42px] rounded-lg flex items-center justify-center gap-1 text-[13px] font-medium"
                  style={{ background: theme.keyBg, color: theme.keyText }}
                >
                  {btn.icon && <btn.icon className="w-3.5 h-3.5" />}
                  <span>{btn.label}</span>
                </button>
              ))}
            </div>
          )}

          {drawer === 'snippets' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {snippets.map((sn) => (
                <button
                  key={sn.id}
                  type="button"
                  onClick={() => {
                    feedback(false);
                    onInsertSnippet(sn);
                  }}
                  className="text-left px-2.5 py-2 rounded-lg"
                  style={{ background: theme.keyBg, color: theme.keyText }}
                >
                  <div className="text-[11px] font-mono font-semibold" style={{ color: theme.accentBg }}>
                    /{sn.trigger}
                  </div>
                  <div className="text-[12px] truncate opacity-85">{sn.expansion}</div>
                </button>
              ))}
            </div>
          )}

          {drawer === 'languages' && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
              {LANGUAGE_PACKS.map((lp) => {
                const active = settings.activeLanguage === lp.id;
                return (
                  <button
                    key={lp.id}
                    type="button"
                    onClick={() => {
                      feedback(true);
                      onUpdateSetting('activeLanguage', lp.id);
                      if (!settings.enabledLanguages.includes(lp.id)) {
                        onUpdateSetting('enabledLanguages', [...settings.enabledLanguages, lp.id]);
                      }
                      setDrawer('none');
                    }}
                    className="px-2.5 py-2 rounded-lg text-left"
                    style={{
                      background: active ? theme.accentBg : theme.keyBg,
                      color: active ? theme.accentText : theme.keyText,
                    }}
                  >
                    <div className="text-[13px] font-semibold truncate">{lp.nativeName}</div>
                    <div className="text-[10px] opacity-75">{lp.name}</div>
                  </button>
                );
              })}
            </div>
          )}

          {drawer === 'voice' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    feedback(true);
                    onToggleVoice?.();
                  }}
                  className="px-3 py-1.5 rounded-lg text-[12px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
                  style={{
                    background: voiceState?.listening ? '#e11d48' : theme.accentBg,
                    color: voiceState?.listening ? '#ffffff' : theme.accentText,
                  }}
                >
                  {voiceState?.listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                  {voiceState?.listening ? 'Stop Listening' : 'Start Dictation'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    feedback(true);
                    onUpdateSetting('voiceWhisperMode', !settings.voiceWhisperMode);
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0"
                  style={{
                    background: settings.voiceWhisperMode ? '#4f46e5' : theme.keyBg,
                    color: settings.voiceWhisperMode ? '#ffffff' : theme.keyText,
                  }}
                >
                  <VolumeX className="w-3 h-3" />
                  Whisper
                </button>
                <button
                  type="button"
                  onClick={() => {
                    feedback(true);
                    onUpdateSetting('voiceSmartCleanup', !settings.voiceSmartCleanup);
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium whitespace-nowrap shrink-0"
                  style={{
                    background: settings.voiceSmartCleanup ? theme.accentBg : theme.keyBg,
                    color: settings.voiceSmartCleanup ? theme.accentText : theme.keyText,
                  }}
                >
                  Cleanup {settings.voiceSmartCleanup ? 'On' : 'Off'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    feedback(true);
                    onApplyToneToEditor?.(settings.flowTone);
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium flex items-center gap-1 whitespace-nowrap shrink-0 ml-auto"
                  style={{ background: theme.specialKeyBg, color: theme.specialKeyText }}
                >
                  <Sparkles className="w-3 h-3" />
                  Rewrite Editor
                </button>
              </div>

              {(voiceState?.interim || voiceState?.error) && (
                <div
                  className="px-2.5 py-1.5 rounded-lg text-[11px]"
                  style={{ background: theme.keyBg, color: voiceState?.error ? '#f43f5e' : theme.keyText }}
                >
                  {voiceState?.error || voiceState?.interim}
                </div>
              )}

              <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
                {FLOW_TONES.map((t) => {
                  const active = settings.flowTone === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => {
                        feedback(true);
                        onUpdateSetting('flowTone', t.id);
                      }}
                      className="px-2.5 py-1 rounded-md text-[11px] font-medium whitespace-nowrap shrink-0"
                      style={{
                        background: active ? theme.accentBg : theme.keyBg,
                        color: active ? theme.accentText : theme.keyText,
                      }}
                    >
                      {t.label}
                    </button>
                  );
                })}
              </div>

              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={roughSpeech}
                  onChange={(e) => setRoughSpeech(e.target.value)}
                  placeholder='Paste rough speech: "um meet at 3, actually no, 4 pm comma okay"'
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg text-[12px] border focus:outline-none"
                  style={{
                    background: theme.keyBg,
                    color: theme.keyText,
                    borderColor: theme.borderColor,
                  }}
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!roughSpeech.trim()) return;
                    feedback(false);
                    if (onInsertCleanedTranscript) {
                      onInsertCleanedTranscript(roughSpeech, settings.flowTone);
                    } else {
                      const res = cleanupTranscript(roughSpeech, {
                        removeFillers: settings.voiceSmartCleanup,
                        autoPunctuate: settings.voiceAutoPunctuate,
                        fixSelfCorrections: settings.voiceSmartCleanup,
                        tone: settings.flowTone,
                        personalVocab,
                      });
                      if (res.cleaned) onInsertText(`${res.cleaned} `, 'command');
                    }
                    setRoughSpeech('');
                  }}
                  className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0"
                  style={{ background: theme.accentBg, color: theme.accentText }}
                >
                  Clean & Insert
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main Key Surface + Gesture Canvas */}
      <div
        ref={keysAreaRef}
        onPointerMove={handleAreaPointerMove}
        onPointerUp={finishGesture}
        onPointerCancel={finishGesture}
        className="relative pt-2 select-none"
        style={{
          paddingLeft: `${settings.horizontalPadding}px`,
          paddingRight: `${settings.horizontalPadding}px`,
          touchAction: 'none',
        }}
      >
        {/* Gesture Glide Canvas */}
        <canvas
          ref={canvasRef}
          className="pointer-events-none absolute inset-0 z-20"
          style={{ width: '100%', height: '100%' }}
        />

        {/* Key Popup Preview */}
        {popupKey && settings.keyPopupPreview && (
          <div
            className="pointer-events-none absolute z-30 flex items-center justify-center rounded-xl shadow-xl font-semibold text-2xl"
            style={{
              left: `${popupKey.x}px`,
              top: `${Math.max(-44, popupKey.y - 52)}px`,
              width: '48px',
              height: '52px',
              transform: 'translateX(-50%)',
              background: theme.keyBg,
              color: theme.keyText,
              border: `1px solid ${theme.borderColor}`,
            }}
          >
            {popupKey.label}
          </div>
        )}

        <div
          className="flex flex-col relative z-10"
          style={{ gap: `${theme.keyGap}px` }}
        >
          {/* Optional Number Row */}
          {settings.showNumberRow && layer === 'alpha' && (
            <div className="flex w-full" style={{ gap: `${theme.keyGap}px` }}>
              {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((num) => {
                const nk: KeyDef = { id: `num-${num}`, label: num, value: num, action: 'char', kind: 'normal', width: 1 };
                return (
                  <button
                    key={nk.id}
                    type="button"
                    onPointerDown={() => {
                      longPressTriggeredRef.current = false;
                      cancelLongPressTimers();
                      scheduleSettingsLongPress(nk);
                    }}
                    onPointerUp={() => cancelLongPressTimers()}
                    onPointerCancel={() => cancelLongPressTimers()}
                    onPointerLeave={() => cancelLongPressTimers()}
                    onContextMenu={(e) => e.preventDefault()}
                    onClick={() => {
                      if (longPressTriggeredRef.current) {
                        longPressTriggeredRef.current = false;
                        return;
                      }
                      executeKey(nk);
                    }}
                    className="jt-key flex-1 flex items-center justify-center font-medium tabular-nums"
                    style={{
                      height: `${Math.max(34, Math.round(settings.keyHeight * 0.78))}px`,
                      background: theme.keyBg,
                      color: theme.keyText,
                      borderRadius: `${theme.keyRadius}px`,
                      border: `${theme.borderWidth}px solid ${theme.borderColor}`,
                      boxShadow: elevationShadow,
                      fontSize: `${Math.round(14 * settings.labelScale)}px`,
                      opacity: theme.keyOpacity,
                    }}
                  >
                    {num}
                  </button>
                );
              })}
            </div>
          )}

          {/* Optional Cursor Arrow Row */}
          {settings.showCursorRow && (
            <div className="flex w-full" style={{ gap: `${theme.keyGap}px` }}>
              {(
                [
                  { id: 'cr-home', label: 'Home', action: 'home' },
                  { id: 'cr-left', label: '←', action: 'left' },
                  { id: 'cr-up', label: '↑', action: 'up' },
                  { id: 'cr-down', label: '↓', action: 'down' },
                  { id: 'cr-right', label: '→', action: 'right' },
                  { id: 'cr-end', label: 'End', action: 'end' },
                ] as { id: string; label: string; action: KeyDef['action'] }[]
              ).map((c) => {
                const ck: KeyDef = { id: c.id, label: c.label, action: c.action, kind: 'special' };
                return (
                  <button
                    key={c.id}
                    type="button"
                    onPointerDown={() => {
                      longPressTriggeredRef.current = false;
                      cancelLongPressTimers();
                      scheduleSettingsLongPress(ck);
                    }}
                    onPointerUp={() => cancelLongPressTimers()}
                    onPointerCancel={() => cancelLongPressTimers()}
                    onPointerLeave={() => cancelLongPressTimers()}
                    onContextMenu={(e) => e.preventDefault()}
                    onClick={() => {
                      if (longPressTriggeredRef.current) {
                        longPressTriggeredRef.current = false;
                        return;
                      }
                      executeKey(ck);
                    }}
                    className="jt-key flex-1 flex items-center justify-center text-[12px] font-medium"
                    style={{
                      height: '32px',
                      background: theme.specialKeyBg,
                      color: theme.specialKeyText,
                      borderRadius: `${theme.keyRadius}px`,
                      border: `${theme.borderWidth}px solid ${theme.borderColor}`,
                    }}
                  >
                    {c.label}
                  </button>
                );
              })}
            </div>
          )}

          {/* Key Rows */}
          {activeRows.map((row, rIdx) => {
            const isMiddleRow = layer === 'alpha' && rIdx === 1 && row.length === 9;
            const splitPoint = Math.ceil(row.length / 2);

            return (
              <div
                key={`row-${rIdx}`}
                dir={langPack.rtl && rIdx < 3 ? 'rtl' : 'ltr'}
                className={`flex w-full ${isMiddleRow && settings.keyboardMode !== 'split' ? 'px-[4%]' : ''}`}
                style={{ gap: `${theme.keyGap}px` }}
              >
                {row.map((key, kIdx) => {
                  const isPressed = pressedKeyId === key.id;
                  const isShiftActive = key.action === 'shift' && shiftState !== 'off';
                  const bg = isPressed
                    ? theme.keyPressedBg
                    : isShiftActive || key.kind === 'accent'
                    ? theme.accentBg
                    : key.kind === 'special'
                    ? theme.specialKeyBg
                    : theme.keyBg;
                  const fg =
                    isShiftActive || key.kind === 'accent'
                      ? theme.accentText
                      : key.kind === 'special'
                      ? theme.specialKeyText
                      : theme.keyText;

                  return (
                    <React.Fragment key={key.id}>
                      {settings.keyboardMode === 'split' && kIdx === splitPoint && rIdx < activeRows.length - 1 && (
                        <div className="shrink-0 w-[12%] min-w-[28px]" aria-hidden="true" />
                      )}
                      <button
                        ref={(el) => {
                          if (el) keyRectsRef.current.set(key.id, el);
                          else keyRectsRef.current.delete(key.id);
                        }}
                        type="button"
                        data-pressed={isPressed ? 'true' : 'false'}
                        onPointerDown={(e) => handleKeyPointerDown(e, key)}
                        onPointerMove={(e) => handleKeyPointerMove(e, key)}
                        onPointerUp={(e) => handleKeyPointerUp(e, key)}
                        onPointerCancel={handleKeyPointerCancel}
                        onContextMenu={(e) => e.preventDefault()}
                        className="jt-key relative flex items-center justify-center font-medium min-w-0 overflow-hidden"
                        style={{
                          flexGrow: key.width ?? 1,
                          flexBasis: 0,
                          height: `${settings.keyHeight}px`,
                          backgroundColor: bg,
                          color: fg,
                          borderRadius: `${theme.keyRadius}px`,
                          border: `${theme.borderWidth}px solid ${theme.borderColor}`,
                          boxShadow: isPressed ? 'none' : elevationShadow,
                          opacity: theme.keyOpacity,
                          backdropFilter: theme.keyOpacity < 0.99 ? 'blur(10px)' : undefined,
                          WebkitBackdropFilter: theme.keyOpacity < 0.99 ? 'blur(10px)' : undefined,
                          fontSize:
                            key.label.length > 2 && key.action !== 'space'
                              ? `${Math.round(12 * settings.labelScale)}px`
                              : `${Math.round(17 * settings.labelScale)}px`,
                        }}
                      >
                        {settings.showSecondaryHints && key.secondary && (
                          <span
                            className="absolute top-[3px] right-[5px] text-[9px] leading-none font-normal opacity-75 pointer-events-none"
                            style={{ color: theme.keySecondaryText }}
                          >
                            {key.secondary}
                          </span>
                        )}
                        {renderKeyContent(key)}
                      </button>
                    </React.Fragment>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>

      {/* Gesture hint micro line only on standard full keyboard */}
      {!previewOnly && settings.gestureTyping && layer === 'alpha' && (
        <div
          className="px-3 pt-1.5 flex items-center justify-between text-[10px] opacity-65"
          style={{ color: theme.keySecondaryText }}
        >
          <span className="flex items-center gap-1">
            <Sparkles className="w-3 h-3" />
            Glide across keys to gesture-type · Swipe spacebar to move cursor
          </span>
          <span>Swipe ⌫ to delete word</span>
        </div>
      )}
    </div>
  );
};
