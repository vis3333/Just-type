import React, { useMemo, useRef, useState } from 'react';
import {
  Copy,
  Download,
  Eye,
  EyeOff,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Shuffle,
  Trash2,
  Unlock,
  Upload,
} from 'lucide-react';
import { createBlankCustomTheme } from '../data/themes';
import { CustomLayout, KeyboardSettings, KeyboardTheme } from '../types/keyboard';
import {
  COLOR_SWATCH_GRID,
  extractPickerHex,
  generateRemixTheme,
  getContrastRatio,
  GRADIENT_PRESETS,
  hexToRgba,
  isDarkHex,
  KEY_STYLE_PRESETS,
  KeyStyleId,
  pickReadableText,
  REMIX_MOODS,
  RemixMood,
} from '../utils/themeGenerator';
import { JustTypeKeyboard } from './JustTypeKeyboard';

interface ThemeStudioProps {
  builtInThemes: KeyboardTheme[];
  customThemes: KeyboardTheme[];
  activeTheme: KeyboardTheme;
  activeLayout: CustomLayout;
  settings: KeyboardSettings;
  onSelectTheme: (id: string) => void;
  onSaveCustomTheme: (theme: KeyboardTheme) => void;
  onDeleteCustomTheme: (id: string) => void;
  onUpdateSetting: <K extends keyof KeyboardSettings>(key: K, value: KeyboardSettings[K]) => void;
}

type StudioTab = 'style' | 'colors' | 'geometry';
type ColorSlot =
  | 'background'
  | 'toolbarBg'
  | 'keyBg'
  | 'keyPressedBg'
  | 'keyText'
  | 'specialKeyBg'
  | 'specialKeyText'
  | 'accentBg'
  | 'borderColor'
  | 'gestureColor';

const FAMILIES: { id: string; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'samsung', label: 'Samsung' },
  { id: 'gboard', label: 'Gboard' },
  { id: 'kyng', label: 'KYNG' },
  { id: 'heritage', label: 'Bharat' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'custom', label: 'Custom' },
];

const COLOR_SLOTS: { id: ColorSlot; label: string }[] = [
  { id: 'background', label: 'Backdrop' },
  { id: 'keyBg', label: 'Keys' },
  { id: 'keyText', label: 'Key text' },
  { id: 'specialKeyBg', label: 'Special' },
  { id: 'specialKeyText', label: 'Special text' },
  { id: 'accentBg', label: 'Accent' },
  { id: 'toolbarBg', label: 'Toolbar' },
  { id: 'keyPressedBg', label: 'Pressed' },
  { id: 'borderColor', label: 'Border' },
  { id: 'gestureColor', label: 'Trail' },
];

const KEY_SHADOW = (level: number) => {
  if (level <= 0) return 'none';
  if (level === 1) return '0 1px 0 rgba(0,0,0,0.18)';
  if (level === 2) return '0 2px 0 rgba(0,0,0,0.24)';
  return '0 3px 0 rgba(0,0,0,0.32)';
};

export const ThemeStudio: React.FC<ThemeStudioProps> = ({
  builtInThemes,
  customThemes,
  activeTheme,
  activeLayout,
  settings,
  onSelectTheme,
  onSaveCustomTheme,
  onDeleteCustomTheme,
  onUpdateSetting,
}) => {
  const [familyFilter, setFamilyFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [workbenchTab, setWorkbenchTab] = useState<StudioTab>('style');
  const [colorSlot, setColorSlot] = useState<ColorSlot>('accentBg');
  const [remixMood, setRemixMood] = useState<RemixMood>('surprise');
  const [lockGeometryOnRemix, setLockGeometryOnRemix] = useState(false);

  const [draft, setDraft] = useState<KeyboardTheme>(() => createBlankCustomTheme(activeTheme));
  const [editing, setEditing] = useState(false);
  const [undoStack, setUndoStack] = useState<KeyboardTheme[]>([]);
  const [statusMsg, setStatusMsg] = useState('');
  const importRef = useRef<HTMLInputElement | null>(null);

  const allThemes = useMemo(
    () => [...customThemes, ...builtInThemes],
    [customThemes, builtInThemes]
  );

  const filteredThemes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return allThemes.filter((t) => {
      if (familyFilter !== 'all' && t.family !== familyFilter) return false;
      if (!q) return true;
      return (
        t.name.toLowerCase().includes(q) ||
        t.family.toLowerCase().includes(q) ||
        (t.isDark ? 'dark' : 'light').includes(q)
      );
    });
  }, [allThemes, familyFilter, searchQuery]);

  const previewTheme = editing ? draft : activeTheme;

  const flash = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(''), 2600);
  };

  const ensureEditingDraft = (): KeyboardTheme => {
    if (editing) return draft;
    const base = activeTheme.isBuiltIn ? createBlankCustomTheme(activeTheme) : { ...activeTheme };
    setDraft(base);
    setEditing(true);
    return base;
  };

  const updateDraft = (updater: (prev: KeyboardTheme) => KeyboardTheme) => {
    const current = ensureEditingDraft();
    setUndoStack((s) => [...s.slice(-14), current]);
    setDraft(updater(current));
  };

  const updateDraftField = <K extends keyof KeyboardTheme>(field: K, value: KeyboardTheme[K]) => {
    updateDraft((prev) => {
      const next: KeyboardTheme = { ...prev, [field]: value };
      if (field === 'background' && typeof value === 'string' && value.startsWith('#')) {
        next.isDark = isDarkHex(value);
      }
      if (field === 'accentBg' && typeof value === 'string' && value.startsWith('#')) {
        next.accentText = pickReadableText(value);
      }
      return next;
    });
  };

  const handleApplyStylePreset = (presetId: KeyStyleId) => {
    const preset = KEY_STYLE_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    updateDraft((prev) => ({ ...prev, ...preset.apply(prev) }));
    flash(`Applied ${preset.label} style`);
  };

  const handleRemix = (moodOverride?: RemixMood) => {
    const current = ensureEditingDraft();
    const targetMood = moodOverride ?? remixMood;
    const remixed = generateRemixTheme(current, targetMood, {
      keepGeometry: lockGeometryOnRemix,
    });
    setUndoStack((s) => [...s.slice(-14), current]);
    setDraft(remixed);
    setEditing(true);
    flash(`Remixed "${remixed.name}"`);
  };

  const handleUndoRemix = () => {
    setUndoStack((stack) => {
      if (stack.length === 0) return stack;
      const previous = stack[stack.length - 1];
      setDraft(previous);
      setEditing(true);
      return stack.slice(0, -1);
    });
  };

  const handleAutoContrastText = () => {
    updateDraft((prev) => ({
      ...prev,
      keyText: pickReadableText(extractPickerHex(prev.keyBg, prev.isDark ? '#1E293B' : '#FFFFFF')),
      specialKeyText: pickReadableText(
        extractPickerHex(prev.specialKeyBg, prev.isDark ? '#1E293B' : '#E2E8F0')
      ),
      accentText: pickReadableText(extractPickerHex(prev.accentBg, '#2563EB')),
      keySecondaryText: prev.isDark ? '#94A3B8' : '#64748B',
    }));
    flash('Auto-balanced text contrast');
  };

  const openEditorFrom = (source: KeyboardTheme, createNew: boolean) => {
    setUndoStack([]);
    setDraft(createNew ? createBlankCustomTheme(source) : { ...source });
    setEditing(true);
  };

  const handleSaveDraft = () => {
    const clean: KeyboardTheme = {
      ...draft,
      name: draft.name.trim() || 'Untitled Theme',
      family: 'custom',
      isBuiltIn: false,
    };
    onSaveCustomTheme(clean);
    onSelectTheme(clean.id);
    setEditing(false);
    setUndoStack([]);
    flash(`Saved and applied "${clean.name}"`);
  };

  const handleSaveAndKeepEditing = () => {
    const clean: KeyboardTheme = {
      ...draft,
      name: draft.name.trim() || 'Untitled Theme',
      family: 'custom',
      isBuiltIn: false,
    };
    onSaveCustomTheme(clean);
    onSelectTheme(clean.id);
    setDraft(clean);
    flash(`Saved "${clean.name}"`);
  };

  const handleResetEditor = () => {
    setEditing(false);
    setUndoStack([]);
    setDraft(createBlankCustomTheme(activeTheme));
  };

  const handleExportTheme = (t: KeyboardTheme) => {
    const blob = new Blob([JSON.stringify(t, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${t.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.justtype-theme.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash('Exported theme JSON');
  };

  const handleImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as KeyboardTheme;
        if (parsed && parsed.name && parsed.keyBg && parsed.background) {
          const imported: KeyboardTheme = {
            ...parsed,
            id: `theme-${Date.now()}`,
            family: 'custom',
            isBuiltIn: false,
          };
          onSaveCustomTheme(imported);
          onSelectTheme(imported.id);
          flash(`Imported "${imported.name}"`);
        } else {
          flash('Invalid theme file format');
        }
      } catch {
        flash('Could not read theme JSON');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const activeSlotValue = String(previewTheme[colorSlot]);
  const keyContrast = getContrastRatio(
    extractPickerHex(previewTheme.keyBg, previewTheme.isDark ? '#1E293B' : '#FFFFFF'),
    extractPickerHex(previewTheme.keyText, previewTheme.isDark ? '#F8FAFC' : '#0F172A')
  );
  const contrastLabel =
    keyContrast >= 7 ? 'AAA' : keyContrast >= 4.5 ? 'AA' : keyContrast >= 3 ? 'Fair' : 'Low';

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Theme Studio
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {allThemes.length} skins ready · Craft custom colors, keycap shapes, spacing, and instant remixes offline.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input ref={importRef} type="file" accept=".json" onChange={handleImport} className="hidden" />
          <button
            type="button"
            onClick={() => handleRemix()}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Shuffle className="w-3.5 h-3.5" />
            Remix Skin
          </button>
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Upload className="w-3.5 h-3.5" />
            Import
          </button>
          <button
            type="button"
            onClick={() => openEditorFrom(activeTheme, true)}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            New Theme
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="text-xs font-medium text-blue-700 dark:text-blue-300">{statusMsg}</div>
      )}

      {/* Split Live Studio */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Live Interactive Preview Stage */}
        <div className="lg:col-span-7 lg:sticky lg:top-20 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 min-w-0">
              <span className="font-semibold text-slate-900 dark:text-slate-100 truncate">
                {previewTheme.name}
              </span>
              <span aria-hidden="true">·</span>
              <span className="whitespace-nowrap">
                {previewTheme.isDark ? 'Dark' : 'Light'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums whitespace-nowrap">
                {keyContrast}:1 {contrastLabel}
              </span>
              {editing && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-blue-600 dark:text-blue-400 font-medium whitespace-nowrap">
                    Unsaved draft
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onUpdateSetting('showToolbar', !settings.showToolbar)}
                className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
              >
                {settings.showToolbar ? (
                  <Eye className="w-3.5 h-3.5" />
                ) : (
                  <EyeOff className="w-3.5 h-3.5" />
                )}
                {settings.showToolbar ? 'Toolbar on' : 'Toolbar off'}
              </button>
              <button
                type="button"
                onClick={() => handleExportTheme(previewTheme)}
                className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </button>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-200/50 dark:bg-slate-900/60 p-3 sm:p-4">
            <JustTypeKeyboard
              theme={previewTheme}
              layout={activeLayout}
              settings={settings}
              predictions={['Just', 'Type', 'Pro', 'Theme']}
              clipboard={[]}
              snippets={[]}
              userWords={{}}
              shiftState="off"
              onShiftChange={() => {}}
              onInsertText={() => {}}
              onBackspace={() => {}}
              onEnter={() => {}}
              onClear={() => {}}
              onMoveCursor={() => {}}
              onSelectPrediction={() => {}}
              onPasteClipboard={() => {}}
              onInsertSnippet={() => {}}
              onUpdateSetting={onUpdateSetting}
              onSwitchThemeQuick={() => handleRemix()}
              previewOnly
            />
          </div>

          {/* Interactive Palette Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-1.5">
              {(
                [
                  ['background', 'Backdrop'],
                  ['keyBg', 'Keys'],
                  ['keyText', 'Text'],
                  ['specialKeyBg', 'Special'],
                  ['accentBg', 'Accent'],
                  ['gestureColor', 'Trail'],
                ] as [ColorSlot, string][]
              ).map(([slot, label]) => (
                <button
                  key={slot}
                  type="button"
                  title={`Edit ${label} color`}
                  aria-label={`Edit ${label} color`}
                  onClick={() => {
                    setColorSlot(slot);
                    setWorkbenchTab('colors');
                  }}
                  className={`flex items-center gap-1.5 px-2 py-1 rounded-lg text-[11px] font-medium transition-colors whitespace-nowrap ${
                    workbenchTab === 'colors' && colorSlot === slot
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-sm border border-black/15 dark:border-white/20 shrink-0"
                    style={{ background: String(previewTheme[slot]) }}
                  />
                  <span className="hidden sm:inline">{label}</span>
                </button>
              ))}
            </div>

            {!editing ? (
              <button
                type="button"
                onClick={() => openEditorFrom(activeTheme, Boolean(activeTheme.isBuiltIn))}
                className="text-xs text-blue-600 dark:text-blue-400 font-medium hover:underline flex items-center gap-1 whitespace-nowrap"
              >
                <Copy className="w-3.5 h-3.5" />
                {activeTheme.isBuiltIn ? 'Duplicate & Edit' : 'Edit Skin'}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleSaveAndKeepEditing}
                className="text-xs text-blue-600 dark:text-blue-400 font-medium hover:underline whitespace-nowrap"
              >
                Quick save
              </button>
            )}
          </div>
        </div>

        {/* Right: Advanced Theme Generator Workbench */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {/* Workbench Tabs */}
          <div className="p-2 border-b border-slate-100 dark:border-slate-800 grid grid-cols-3 gap-1">
            {(
              [
                { id: 'style', label: 'Style & Remix' },
                { id: 'colors', label: 'Colors' },
                { id: 'geometry', label: 'Geometry' },
              ] as { id: StudioTab; label: string }[]
            ).map((t) => {
              const active = workbenchTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setWorkbenchTab(t.id)}
                  className={`py-2 px-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          <div className="p-5 space-y-5">
            {/* Theme Name Input */}
            <div className="flex items-end gap-2">
              <label className="flex-1 min-w-0 block">
                <span className="text-xs text-slate-500 dark:text-slate-400">Skin name</span>
                <input
                  type="text"
                  value={previewTheme.name}
                  onChange={(e) => updateDraftField('name', e.target.value)}
                  placeholder="My custom skin"
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm focus:outline-none focus:ring-2 focus:ring-blue-600/30"
                />
              </label>
              <button
                type="button"
                onClick={handleUndoRemix}
                disabled={undoStack.length === 0}
                title="Undo last change"
                aria-label="Undo last change"
                className="h-[38px] px-3 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-35 shrink-0 flex items-center justify-center"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {/* Tab 1: Style & Remix */}
            {workbenchTab === 'style' && (
              <div className="space-y-5">
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                      Auto Remix Generator
                    </span>
                    <button
                      type="button"
                      onClick={() => setLockGeometryOnRemix((v) => !v)}
                      className="text-[11px] font-medium text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white flex items-center gap-1 whitespace-nowrap"
                    >
                      {lockGeometryOnRemix ? (
                        <Lock className="w-3 h-3" />
                      ) : (
                        <Unlock className="w-3 h-3" />
                      )}
                      {lockGeometryOnRemix ? 'Colors only' : 'Remix all'}
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {REMIX_MOODS.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setRemixMood(m.id);
                          handleRemix(m.id);
                        }}
                        className={`py-2 px-1.5 text-[11px] font-medium rounded-lg border transition-colors whitespace-nowrap truncate ${
                          remixMood === m.id
                            ? 'bg-blue-600 text-white border-blue-600'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleRemix()}
                    className="w-full py-2.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90 flex items-center justify-center gap-2 transition-opacity"
                  >
                    <Shuffle className="w-3.5 h-3.5" />
                    Generate New Skin ({REMIX_MOODS.find((m) => m.id === remixMood)?.label})
                  </button>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 block">
                    Keycap Shape & Finish
                  </span>
                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-2">
                    {KEY_STYLE_PRESETS.map((preset) => {
                      const sample = { ...previewTheme, ...preset.apply(previewTheme) };
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => handleApplyStylePreset(preset.id)}
                          className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:border-blue-500 dark:hover:border-blue-500 text-left transition-colors group"
                        >
                          <div
                            className="h-8 px-1.5 rounded-lg flex items-center justify-center gap-1 mb-2"
                            style={{ background: previewTheme.background }}
                          >
                            {['A', 'B', 'C'].map((ch) => (
                              <span
                                key={ch}
                                className="flex-1 h-5 flex items-center justify-center text-[9px] font-semibold"
                                style={{
                                  background: sample.keyBg,
                                  color: sample.keyText,
                                  borderRadius: `${Math.min(10, sample.keyRadius)}px`,
                                  border: `${sample.borderWidth}px solid ${sample.borderColor}`,
                                  boxShadow: KEY_SHADOW(sample.keyElevation),
                                  opacity: sample.keyOpacity,
                                }}
                              >
                                {ch}
                              </span>
                            ))}
                          </div>
                          <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                            {preset.label}
                          </div>
                          <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {preset.description}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                  <span className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    Keycap Font
                  </span>
                  <div className="flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-800">
                    {(['display', 'sans', 'mono'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => updateDraftField('fontFamily', f)}
                        className={`px-3 py-1 text-xs font-medium rounded-md capitalize transition-colors ${
                          previewTheme.fontFamily === f
                            ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                            : 'text-slate-600 dark:text-slate-400'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* Tab 2: Colors & Swatch Grids */}
            {workbenchTab === 'colors' && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-5 lg:grid-cols-2 gap-1.5">
                  {COLOR_SLOTS.map((slot) => {
                    const active = colorSlot === slot.id;
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        onClick={() => setColorSlot(slot.id)}
                        className={`px-2.5 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 transition-colors whitespace-nowrap ${
                          active
                            ? 'border-blue-600 bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                        }`}
                      >
                        <span
                          className="w-4 h-4 rounded-sm border border-black/15 dark:border-white/20 shrink-0"
                          style={{ background: String(previewTheme[slot.id]) }}
                        />
                        <span className="truncate">{slot.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Color Swatch Grid */}
                <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-slate-900 dark:text-slate-100">
                      Color Grid · {COLOR_SLOTS.find((s) => s.id === colorSlot)?.label}
                    </span>
                    <button
                      type="button"
                      onClick={handleAutoContrastText}
                      className="text-blue-600 dark:text-blue-400 font-medium hover:underline whitespace-nowrap"
                    >
                      Auto-fix text contrast
                    </button>
                  </div>

                  <div className="grid grid-cols-8 gap-1.5">
                    {COLOR_SWATCH_GRID.map((hex) => {
                      const isSelected = activeSlotValue.toLowerCase() === hex.toLowerCase();
                      return (
                        <button
                          key={hex}
                          type="button"
                          title={hex}
                          aria-label={`Select ${hex}`}
                          onClick={() =>
                            updateDraftField(
                              colorSlot,
                              colorSlot === 'borderColor' ? hexToRgba(hex, 0.35) : hex
                            )
                          }
                          className={`aspect-square rounded-lg border transition-transform active:scale-90 ${
                            isSelected
                              ? 'border-blue-600 ring-2 ring-blue-600/35 scale-105'
                              : 'border-black/15 dark:border-white/20 hover:scale-105'
                          }`}
                          style={{ backgroundColor: hex }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Custom Hex / Picker */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="color"
                    aria-label="Pick custom color"
                    value={extractPickerHex(activeSlotValue, '#2563EB')}
                    onChange={(e) =>
                      updateDraftField(
                        colorSlot,
                        colorSlot === 'borderColor' ? hexToRgba(e.target.value, 0.35) : e.target.value
                      )
                    }
                    className="w-10 h-9 rounded-lg border border-slate-200 dark:border-slate-700 cursor-pointer bg-transparent shrink-0"
                  />
                  <input
                    type="text"
                    value={activeSlotValue}
                    onChange={(e) => updateDraftField(colorSlot, e.target.value)}
                    placeholder="#2563EB or CSS gradient"
                    className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono text-xs"
                  />
                </div>

                {/* Backdrop Gradients Grid */}
                {colorSlot === 'background' && (
                  <div className="space-y-2 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <span className="text-xs font-semibold text-slate-900 dark:text-slate-100 block">
                      Gradient Backdrops
                    </span>
                    <div className="grid grid-cols-4 gap-1.5">
                      {GRADIENT_PRESETS.map((g) => (
                        <button
                          key={g.id}
                          type="button"
                          onClick={() =>
                            updateDraft((prev) => ({
                              ...prev,
                              background: g.value,
                              isDark: g.isDark,
                            }))
                          }
                          className="group text-left"
                        >
                          <div
                            className={`h-9 rounded-lg border ${
                              previewTheme.background === g.value
                                ? 'border-blue-600 ring-2 ring-blue-600/30'
                                : 'border-black/15 dark:border-white/15'
                            }`}
                            style={{ background: g.value }}
                          />
                          <div className="text-[10px] text-slate-600 dark:text-slate-400 mt-1 truncate">
                            {g.label}
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Tab 3: Geometry & Toolbar */}
            {workbenchTab === 'geometry' && (
              <div className="space-y-4 text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3.5">
                  <label className="block">
                    <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-300">
                      <span>Corner rounding</span>
                      <span className="font-mono tabular-nums">{previewTheme.keyRadius}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={22}
                      value={previewTheme.keyRadius}
                      onChange={(e) => updateDraftField('keyRadius', Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </label>

                  <label className="block">
                    <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-300">
                      <span>Key spacing (gap)</span>
                      <span className="font-mono tabular-nums">{previewTheme.keyGap}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={12}
                      step={0.5}
                      value={previewTheme.keyGap}
                      onChange={(e) => updateDraftField('keyGap', Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </label>

                  <label className="block">
                    <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-300">
                      <span>Side padding</span>
                      <span className="font-mono tabular-nums">{settings.horizontalPadding}px</span>
                    </div>
                    <input
                      type="range"
                      min={2}
                      max={24}
                      value={settings.horizontalPadding}
                      onChange={(e) => onUpdateSetting('horizontalPadding', Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </label>

                  <label className="block">
                    <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-300">
                      <span>Bottom gesture-bar padding</span>
                      <span className="font-mono tabular-nums">{settings.bottomGesturePadding ?? 6}px</span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={40}
                      value={settings.bottomGesturePadding ?? 6}
                      onChange={(e) => onUpdateSetting('bottomGesturePadding', Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </label>

                  <label className="block">
                    <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-300">
                      <span>Key height</span>
                      <span className="font-mono tabular-nums">{settings.keyHeight}px</span>
                    </div>
                    <input
                      type="range"
                      min={40}
                      max={64}
                      value={settings.keyHeight}
                      onChange={(e) => onUpdateSetting('keyHeight', Number(e.target.value))}
                      className="w-full accent-blue-600"
                    />
                  </label>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-300">
                        <span>Shadow depth</span>
                        <span className="font-mono tabular-nums">{previewTheme.keyElevation}</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={4}
                        value={previewTheme.keyElevation}
                        onChange={(e) => updateDraftField('keyElevation', Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>

                    <label className="block">
                      <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-300">
                        <span>Border width</span>
                        <span className="font-mono tabular-nums">{previewTheme.borderWidth}px</span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={3}
                        step={0.5}
                        value={previewTheme.borderWidth}
                        onChange={(e) => updateDraftField('borderWidth', Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <label className="block">
                      <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-300">
                        <span>Key opacity</span>
                        <span className="font-mono tabular-nums">
                          {Math.round(previewTheme.keyOpacity * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.5}
                        max={1}
                        step={0.02}
                        value={previewTheme.keyOpacity}
                        onChange={(e) => updateDraftField('keyOpacity', Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>

                    <label className="block">
                      <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-300">
                        <span>Label scale</span>
                        <span className="font-mono tabular-nums">
                          {Math.round(settings.labelScale * 100)}%
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0.85}
                        max={1.25}
                        step={0.05}
                        value={settings.labelScale}
                        onChange={(e) => onUpdateSetting('labelScale', Number(e.target.value))}
                        className="w-full accent-blue-600"
                      />
                    </label>
                  </div>
                </div>

                {/* Live Toolbar & Row Toggles */}
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                  {(
                    [
                      ['showToolbar', 'Show top toolbar'],
                      ['showToolbarThemeIcon', 'Show Theme icon on toolbar'],
                      ['showToolbarEmojiIcon', 'Show Emoji icon on toolbar'],
                      ['showPredictions', 'Show suggestion bar'],
                      ['showNumberRow', 'Show number row'],
                    ] as [keyof KeyboardSettings, string][]
                  ).map(([key, label]) => (
                    <label
                      key={key}
                      className="flex items-center justify-between gap-3 py-2.5 cursor-pointer"
                    >
                      <span className="text-slate-800 dark:text-slate-200 font-medium">{label}</span>
                      <input
                        type="checkbox"
                        checked={Boolean(settings[key])}
                        onChange={(e) => onUpdateSetting(key, e.target.checked as never)}
                        className="w-4 h-4 accent-blue-600 shrink-0"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* Save Action Footer */}
            {editing && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleResetEditor}
                  className="px-3.5 py-2.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={handleSaveDraft}
                  className="flex-1 py-2.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 whitespace-nowrap"
                >
                  Save & Apply Skin
                </button>
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Gallery Filter & Search */}
      <div className="pt-2 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-1">
            {FAMILIES.map((fam) => {
              const active = familyFilter === fam.id;
              return (
                <button
                  key={fam.id}
                  type="button"
                  onClick={() => setFamilyFilter(fam.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap shrink-0 transition-colors ${
                    active
                      ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                      : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700'
                  }`}
                >
                  {fam.label}
                </button>
              );
            })}
          </div>

          <div className="relative w-full sm:w-56">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search themes..."
              className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600/30"
            />
          </div>
        </div>

        {/* Theme Swatch Gallery */}
        {filteredThemes.length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500 dark:text-slate-400">
            No themes match "{searchQuery}".
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {filteredThemes.map((t) => {
              const selected = !editing && t.id === activeTheme.id;
              return (
                <div
                  key={t.id}
                  className={`rounded-2xl border overflow-hidden transition-colors bg-white dark:bg-slate-900 ${
                    selected
                      ? 'border-blue-600 ring-2 ring-blue-600/20'
                      : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setEditing(false);
                      setUndoStack([]);
                      onSelectTheme(t.id);
                    }}
                    className="w-full text-left"
                  >
                    <div
                      className="p-3 h-24 flex flex-col justify-between"
                      style={{
                        background: t.background,
                        gap: `${Math.max(2, Math.min(7, t.keyGap))}px`,
                      }}
                    >
                      <div className="flex" style={{ gap: `${Math.max(2, Math.min(6, t.keyGap))}px` }}>
                        {Array.from({ length: 8 }).map((_, i) => (
                          <div
                            key={i}
                            className="flex-1 h-4"
                            style={{
                              background: t.keyBg,
                              borderRadius: `${Math.min(8, t.keyRadius)}px`,
                              border: `${t.borderWidth}px solid ${t.borderColor}`,
                              boxShadow: KEY_SHADOW(t.keyElevation),
                              opacity: t.keyOpacity,
                            }}
                          />
                        ))}
                      </div>
                      <div
                        className="flex px-2"
                        style={{ gap: `${Math.max(2, Math.min(6, t.keyGap))}px` }}
                      >
                        {Array.from({ length: 7 }).map((_, i) => (
                          <div
                            key={i}
                            className="flex-1 h-4"
                            style={{
                              background: t.keyBg,
                              borderRadius: `${Math.min(8, t.keyRadius)}px`,
                              border: `${t.borderWidth}px solid ${t.borderColor}`,
                              boxShadow: KEY_SHADOW(t.keyElevation),
                              opacity: t.keyOpacity,
                            }}
                          />
                        ))}
                      </div>
                      <div className="flex" style={{ gap: `${Math.max(2, Math.min(6, t.keyGap))}px` }}>
                        <div
                          className="w-8 h-4"
                          style={{
                            background: t.specialKeyBg,
                            borderRadius: `${Math.min(8, t.keyRadius)}px`,
                          }}
                        />
                        <div
                          className="flex-1 h-4"
                          style={{
                            background: t.keyBg,
                            borderRadius: `${Math.min(8, t.keyRadius)}px`,
                          }}
                        />
                        <div
                          className="w-10 h-4"
                          style={{
                            background: t.accentBg,
                            borderRadius: `${Math.min(8, t.keyRadius)}px`,
                          }}
                        />
                      </div>
                    </div>
                  </button>

                  <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setEditing(false);
                        setUndoStack([]);
                        onSelectTheme(t.id);
                      }}
                      className="text-left min-w-0 flex-1"
                    >
                      <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {t.name}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                        {t.family} · {t.isDark ? 'Dark' : 'Light'}
                      </div>
                    </button>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          openEditorFrom(t, Boolean(t.isBuiltIn));
                          setWorkbenchTab('style');
                        }}
                        title={t.isBuiltIn ? `Customize copy of ${t.name}` : `Edit ${t.name}`}
                        aria-label={`Customize ${t.name}`}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                      >
                        <Copy className="w-3.5 h-3.5" />
                      </button>
                      {!t.isBuiltIn && (
                        <button
                          type="button"
                          onClick={() => onDeleteCustomTheme(t.id)}
                          aria-label={`Delete ${t.name}`}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
