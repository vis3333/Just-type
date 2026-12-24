export type AppTab = 'keyboard' | 'themes' | 'layouts' | 'tools' | 'settings';

export type SoundProfile =
  | 'silent'
  | 'crisp'
  | 'mechanical'
  | 'soft'
  | 'thocky'
  | 'water'
  | 'typewriter';

export type KeyboardMode = 'standard' | 'oneHandLeft' | 'oneHandRight' | 'split' | 'floating';

export type KeyAction =
  | 'char'
  | 'shift'
  | 'backspace'
  | 'enter'
  | 'space'
  | 'symbols'
  | 'alpha'
  | 'symbols2'
  | 'globe'
  | 'emoji'
  | 'tab'
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'home'
  | 'end'
  | 'clear'
  | 'paste'
  | 'snippet';

export interface KeyDef {
  id: string;
  label: string;
  value?: string;
  secondary?: string;
  width?: number; // flex weight, default 1
  action: KeyAction;
  kind?: 'normal' | 'special' | 'accent';
}

export type KeyRow = KeyDef[];

export interface CustomLayout {
  id: string;
  name: string;
  base: 'samsung' | 'gboard' | 'kyng' | 'custom';
  description: string;
  isBuiltIn?: boolean;
  rows: KeyRow[];
}

export interface KeyboardTheme {
  id: string;
  name: string;
  family: 'samsung' | 'gboard' | 'kyng' | 'heritage' | 'minimal' | 'custom';
  isDark: boolean;
  isBuiltIn?: boolean;
  background: string; // CSS color or gradient
  toolbarBg: string;
  keyBg: string;
  keyPressedBg: string;
  keyText: string;
  keySecondaryText: string;
  specialKeyBg: string;
  specialKeyText: string;
  accentBg: string;
  accentText: string;
  borderColor: string;
  borderWidth: number; // px
  keyRadius: number; // px
  keyGap: number; // px
  keyElevation: number; // 0 to 4
  gestureColor: string;
  fontFamily: 'display' | 'sans' | 'mono';
  keyOpacity: number; // 0.6 to 1
}

export type LanguageId =
  | 'en'
  | 'hinglish'
  | 'hi'
  | 'pa'
  | 'mr'
  | 'ta'
  | 'te'
  | 'bn'
  | 'gu'
  | 'es'
  | 'fr'
  | 'de'
  | 'ar';

export interface LanguagePack {
  id: LanguageId;
  name: string;
  nativeName: string;
  shortCode: string;
  rtl?: boolean;
  rows: string[][];
  shiftRows?: string[][];
  secondaryHints?: Record<string, string>;
  spaceLabel: string;
  dictionary: string[];
  bigrams: Record<string, string[]>;
}

export interface ClipboardItem {
  id: string;
  text: string;
  pinned: boolean;
  createdAt: number;
}

export interface SnippetItem {
  id: string;
  trigger: string;
  expansion: string;
}

export type FontStyleId =
  | 'normal'
  | 'bold'
  | 'italic'
  | 'boldItalic'
  | 'script'
  | 'doubleStruck'
  | 'mono'
  | 'smallCaps'
  | 'sansBold';

export type LongPressSettingsTarget = 'off' | 'any' | 'spacebar' | 'enter';

export type FlowTone = 'natural' | 'casual' | 'professional' | 'structured' | 'concise';

export interface DictationEntry {
  id: string;
  raw: string;
  cleaned: string;
  tone: FlowTone;
  whisper: boolean;
  fillersRemoved: number;
  correctionsApplied: number;
  createdAt: number;
}

export interface KeyboardSettings {
  themeId: string;
  layoutId: string;
  activeLanguage: LanguageId;
  enabledLanguages: LanguageId[];
  showNumberRow: boolean;
  showSecondaryHints: boolean;
  showToolbar: boolean;
  showToolbarThemeIcon: boolean;
  showToolbarEmojiIcon: boolean;
  showPredictions: boolean;
  showCursorRow: boolean;
  gestureTyping: boolean;
  gestureTrailWidth: number;
  spacebarCursorSwipe: boolean;
  backspaceWordSwipe: boolean;
  autoCapitalize: boolean;
  doubleSpacePeriod: boolean;
  autoCorrect: boolean;
  soundProfile: SoundProfile;
  soundVolume: number; // 0 to 1
  hapticsEnabled: boolean;
  hapticMs: number;
  keyPopupPreview: boolean;
  keyHeight: number; // px, 42 to 64
  horizontalPadding: number; // px, 2 to 20
  bottomGesturePadding: number; // px, 0 to 40
  longPressSettingsTarget: LongPressSettingsTarget;
  longPressSettingsDelayMs: number; // ms, 350 to 900
  labelScale: number; // 0.85 to 1.25
  keyboardMode: KeyboardMode;
  activeFontStyle: FontStyleId;
  showDiagnostics: boolean;
  appColorMode: 'light' | 'dark';
  incognitoMode: boolean;
  toolbarOrder: ('clipboard' | 'emoji' | 'fonts' | 'cursor' | 'snippets' | 'languages' | 'themes' | 'oneHand' | 'incognito')[];
  flowTone: FlowTone;
  voiceSmartCleanup: boolean;
  voiceAutoPunctuate: boolean;
  voiceWhisperMode: boolean;
  voiceLanguage: string;
  floatingBubbleEnabled: boolean;
  showToolbarMicIcon: boolean;
}

export interface DebugEvent {
  id: number;
  time: string;
  kind: 'tap' | 'gesture' | 'swipe' | 'command' | 'autocorrect';
  detail: string;
  latencyMs: number;
}

export interface GesturePoint {
  x: number;
  y: number;
  t: number;
}

export interface KeyRect {
  label: string;
  value: string;
  cx: number;
  cy: number;
  w: number;
  h: number;
}

export interface GestureMatchResult {
  word: string;
  score: number;
  matchedPath: string;
}
