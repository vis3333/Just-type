import React, { useRef, useState } from 'react';
import { Copy, Download, Plus, Trash2, Upload } from 'lucide-react';
import { createBlankCustomTheme } from '../data/themes';
import { CustomLayout, KeyboardSettings, KeyboardTheme } from '../types/keyboard';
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

const FAMILIES: { id: string; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'samsung', label: 'Samsung' },
  { id: 'gboard', label: 'Gboard' },
  { id: 'kyng', label: 'KYNG' },
  { id: 'heritage', label: 'Bharat' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'custom', label: 'Custom' },
];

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
  const [draft, setDraft] = useState<KeyboardTheme>(() => createBlankCustomTheme(activeTheme));
  const [editing, setEditing] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');
  const importRef = useRef<HTMLInputElement | null>(null);

  const allThemes = [...customThemes, ...builtInThemes];
  const filteredThemes =
    familyFilter === 'all' ? allThemes : allThemes.filter((t) => t.family === familyFilter);

  const flash = (msg: string) => {
    setStatusMsg(msg);
    window.setTimeout(() => setStatusMsg(''), 2500);
  };

  const openEditorFrom = (source: KeyboardTheme, createNew: boolean) => {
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
    flash(`Saved "${clean.name}"`);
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

  const previewTheme = editing ? draft : activeTheme;

  return (
    <div className="space-y-6">
      {/* Header row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Themes & Creator
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            {allThemes.length} themes unlocked free — no ads, no paywalls. Customize colors, geometry, and gesture trails.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <input ref={importRef} type="file" accept=".json" onChange={handleImport} className="hidden" />
          <button
            type="button"
            onClick={() => importRef.current?.click()}
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            Import JSON
          </button>
          <button
            type="button"
            onClick={() => openEditorFrom(activeTheme, true)}
            className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            New Theme
          </button>
        </div>
      </div>

      {statusMsg && (
        <div className="text-xs font-medium text-blue-700 dark:text-blue-300">{statusMsg}</div>
      )}

      {/* Live Preview + Editor Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
            <span>Live preview · {previewTheme.name}</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => handleExportTheme(previewTheme)}
                className="hover:text-slate-900 dark:hover:text-white flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                Export
              </button>
              {!editing && (
                <button
                  type="button"
                  onClick={() => openEditorFrom(activeTheme, Boolean(activeTheme.isBuiltIn))}
                  className="text-blue-600 dark:text-blue-400 font-medium hover:underline flex items-center gap-1"
                >
                  <Copy className="w-3.5 h-3.5" />
                  {activeTheme.isBuiltIn ? 'Duplicate & Edit' : 'Edit Theme'}
                </button>
              )}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/60 p-3 sm:p-4">
            <JustTypeKeyboard
              theme={previewTheme}
              layout={activeLayout}
              settings={{ ...settings, showToolbar: false, showPredictions: false }}
              predictions={[]}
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
              onSwitchThemeQuick={() => {}}
              previewOnly
            />
          </div>
        </div>

        {/* Customizer Controls Panel */}
        <div className="lg:col-span-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {editing ? 'Customize Theme' : 'Quick Geometry'}
            </h2>
            {editing && (
              <button
                type="button"
                onClick={() => setEditing(false)}
                className="text-xs text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                Cancel
              </button>
            )}
          </div>

          {!editing ? (
            <div className="space-y-4">
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Select any preset below, or duplicate it to customize every keycap color, gradient backdrop, corner radius, elevation, and gesture ink trail.
              </p>
              <div className="space-y-3 text-xs">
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
                <label className="block">
                  <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-300">
                    <span>Horizontal padding</span>
                    <span className="font-mono tabular-nums">{settings.horizontalPadding}px</span>
                  </div>
                  <input
                    type="range"
                    min={2}
                    max={22}
                    value={settings.horizontalPadding}
                    onChange={(e) => onUpdateSetting('horizontalPadding', Number(e.target.value))}
                    className="w-full accent-blue-600"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-300">
                    <span>Label scale</span>
                    <span className="font-mono tabular-nums">{Math.round(settings.labelScale * 100)}%</span>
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
              <button
                type="button"
                onClick={() => openEditorFrom(activeTheme, true)}
                className="w-full py-2.5 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:opacity-90"
              >
                Open Full Theme Creator
              </button>
            </div>
          ) : (
            <div className="space-y-3.5 text-xs max-h-[420px] overflow-y-auto pr-1">
              <label className="block">
                <span className="text-slate-600 dark:text-slate-400">Theme name</span>
                <input
                  type="text"
                  value={draft.name}
                  onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 text-sm"
                />
              </label>

              <label className="block">
                <span className="text-slate-600 dark:text-slate-400">Background (hex or CSS gradient)</span>
                <input
                  type="text"
                  value={draft.background}
                  onChange={(e) => setDraft({ ...draft, background: e.target.value })}
                  className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100 font-mono text-xs"
                />
              </label>

              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    ['toolbarBg', 'Toolbar'],
                    ['keyBg', 'Key surface'],
                    ['keyPressedBg', 'Key pressed'],
                    ['keyText', 'Key text'],
                    ['specialKeyBg', 'Special key'],
                    ['specialKeyText', 'Special text'],
                    ['accentBg', 'Accent / Enter'],
                    ['gestureColor', 'Gesture trail'],
                  ] as [keyof KeyboardTheme, string][]
                ).map(([field, label]) => (
                  <label key={field} className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700">
                    <span className="text-slate-700 dark:text-slate-300 truncate">{label}</span>
                    <input
                      type="color"
                      value={String(draft[field]).startsWith('#') ? String(draft[field]) : '#2563eb'}
                      onChange={(e) => setDraft({ ...draft, [field]: e.target.value })}
                      className="w-7 h-6 rounded border-0 cursor-pointer bg-transparent"
                    />
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="block">
                  <div className="flex justify-between mb-1">
                    <span>Corner radius</span>
                    <span className="font-mono tabular-nums">{draft.keyRadius}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={20}
                    value={draft.keyRadius}
                    onChange={(e) => setDraft({ ...draft, keyRadius: Number(e.target.value) })}
                    className="w-full accent-blue-600"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between mb-1">
                    <span>Key gap</span>
                    <span className="font-mono tabular-nums">{draft.keyGap}px</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={10}
                    value={draft.keyGap}
                    onChange={(e) => setDraft({ ...draft, keyGap: Number(e.target.value) })}
                    className="w-full accent-blue-600"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between mb-1">
                    <span>Elevation</span>
                    <span className="font-mono tabular-nums">{draft.keyElevation}</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={4}
                    value={draft.keyElevation}
                    onChange={(e) => setDraft({ ...draft, keyElevation: Number(e.target.value) })}
                    className="w-full accent-blue-600"
                  />
                </label>
                <label className="block">
                  <div className="flex justify-between mb-1">
                    <span>Border width</span>
                    <span className="font-mono tabular-nums">{draft.borderWidth}px</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={3}
                    value={draft.borderWidth}
                    onChange={(e) => setDraft({ ...draft, borderWidth: Number(e.target.value) })}
                    className="w-full accent-blue-600"
                  />
                </label>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-slate-600 dark:text-slate-400">Keycap font</span>
                <div className="flex gap-1">
                  {(['display', 'sans', 'mono'] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setDraft({ ...draft, fontFamily: f })}
                      className={`px-2.5 py-1 rounded-md capitalize ${
                        draft.fontFamily === f
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={handleSaveDraft}
                className="w-full py-2.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
              >
                Save & Apply Theme
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Filter Bar */}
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

      {/* Theme Swatch Gallery */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {filteredThemes.map((t) => {
          const selected = t.id === activeTheme.id;
          return (
            <div
              key={t.id}
              className={`group rounded-2xl border overflow-hidden transition-colors bg-white dark:bg-slate-900 ${
                selected
                  ? 'border-blue-600 ring-2 ring-blue-600/20'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectTheme(t.id)}
                className="w-full text-left"
              >
                {/* Mini keyboard swatch */}
                <div
                  className="p-3 h-24 flex flex-col justify-between gap-1.5"
                  style={{ background: t.background }}
                >
                  <div className="flex gap-1">
                    {Array.from({ length: 8 }).map((_, i) => (
                      <div
                        key={i}
                        className="flex-1 h-4"
                        style={{
                          background: t.keyBg,
                          borderRadius: `${Math.min(6, t.keyRadius)}px`,
                          border: `${t.borderWidth}px solid ${t.borderColor}`,
                        }}
                      />
                    ))}
                  </div>
                  <div className="flex gap-1 px-2">
                    {Array.from({ length: 7 }).map((_, i) => (
                      <div
                        key={i}
                        className="flex-1 h-4"
                        style={{
                          background: t.keyBg,
                          borderRadius: `${Math.min(6, t.keyRadius)}px`,
                          border: `${t.borderWidth}px solid ${t.borderColor}`,
                        }}
                      />
                    ))}
                  </div>
                  <div className="flex gap-1">
                    <div
                      className="w-8 h-4"
                      style={{ background: t.specialKeyBg, borderRadius: `${Math.min(6, t.keyRadius)}px` }}
                    />
                    <div
                      className="flex-1 h-4"
                      style={{ background: t.keyBg, borderRadius: `${Math.min(6, t.keyRadius)}px` }}
                    />
                    <div
                      className="w-10 h-4"
                      style={{ background: t.accentBg, borderRadius: `${Math.min(6, t.keyRadius)}px` }}
                    />
                  </div>
                </div>
              </button>

              <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onSelectTheme(t.id)}
                  className="text-left min-w-0 flex-1"
                >
                  <div className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                    {t.name}
                  </div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 capitalize">
                    {t.family} · {t.isDark ? 'Dark' : 'Light'}
                  </div>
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
          );
        })}
      </div>
    </div>
  );
};
