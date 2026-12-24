import React, { useState } from 'react';
import { Copy, Download, Plus, Trash2 } from 'lucide-react';
import { cloneLayoutForEditing } from '../data/layouts';
import { CustomLayout, KeyAction, KeyDef, KeyboardSettings, KeyboardTheme } from '../types/keyboard';
import { JustTypeKeyboard } from './JustTypeKeyboard';

interface LayoutCreatorProps {
  builtInLayouts: CustomLayout[];
  customLayouts: CustomLayout[];
  activeLayout: CustomLayout;
  activeTheme: KeyboardTheme;
  settings: KeyboardSettings;
  onSelectLayout: (id: string) => void;
  onSaveCustomLayout: (layout: CustomLayout) => void;
  onDeleteCustomLayout: (id: string) => void;
  onUpdateSetting: <K extends keyof KeyboardSettings>(key: K, value: KeyboardSettings[K]) => void;
}

const KEY_ACTIONS: { value: KeyAction; label: string }[] = [
  { value: 'char', label: 'Character / Text' },
  { value: 'space', label: 'Spacebar' },
  { value: 'backspace', label: 'Backspace' },
  { value: 'enter', label: 'Enter' },
  { value: 'shift', label: 'Shift' },
  { value: 'symbols', label: 'Symbols (?123)' },
  { value: 'globe', label: 'Language Globe' },
  { value: 'emoji', label: 'Emoji Panel' },
  { value: 'tab', label: 'Tab' },
  { value: 'left', label: 'Cursor Left' },
  { value: 'right', label: 'Cursor Right' },
  { value: 'clear', label: 'Clear Field' },
];

export const LayoutCreator: React.FC<LayoutCreatorProps> = ({
  builtInLayouts,
  customLayouts,
  activeLayout,
  activeTheme,
  settings,
  onSelectLayout,
  onSaveCustomLayout,
  onDeleteCustomLayout,
  onUpdateSetting,
}) => {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<CustomLayout>(() => cloneLayoutForEditing(activeLayout));
  const [selectedPos, setSelectedPos] = useState<{ row: number; col: number } | null>(null);
  const [notice, setNotice] = useState('');

  const allLayouts = [...customLayouts, ...builtInLayouts];
  const currentSelectedKey: KeyDef | null =
    selectedPos && draft.rows[selectedPos.row]?.[selectedPos.col]
      ? draft.rows[selectedPos.row][selectedPos.col]
      : null;

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 2500);
  };

  const startEditing = (source: CustomLayout, createNew: boolean) => {
    const next = createNew ? cloneLayoutForEditing(source) : JSON.parse(JSON.stringify(source)) as CustomLayout;
    setDraft(next);
    setSelectedPos({ row: 0, col: 0 });
    setEditing(true);
  };

  const updateSelectedKey = (patch: Partial<KeyDef>) => {
    if (!selectedPos) return;
    setDraft((prev) => ({
      ...prev,
      rows: prev.rows.map((row, rIdx) =>
        rIdx !== selectedPos.row
          ? row
          : row.map((k, cIdx) => (cIdx !== selectedPos.col ? k : { ...k, ...patch }))
      ),
    }));
  };

  const addKeyToRow = (rIdx: number) => {
    const newKey: KeyDef = {
      id: `ck-${Date.now()}`,
      label: '₹',
      value: '₹',
      secondary: '$',
      width: 1,
      action: 'char',
      kind: 'special',
    };
    setDraft((prev) => ({
      ...prev,
      rows: prev.rows.map((row, idx) => (idx === rIdx ? [...row, newKey] : row)),
    }));
    setSelectedPos({ row: rIdx, col: draft.rows[rIdx].length });
  };

  const deleteSelectedKey = () => {
    if (!selectedPos) return;
    const row = draft.rows[selectedPos.row];
    if (!row || row.length <= 1) return;
    setDraft((prev) => ({
      ...prev,
      rows: prev.rows.map((r, rIdx) =>
        rIdx === selectedPos.row ? r.filter((_, cIdx) => cIdx !== selectedPos.col) : r
      ),
    }));
    setSelectedPos(null);
  };

  const addRow = () => {
    if (draft.rows.length >= 6) return;
    const ts = Date.now();
    setDraft((prev) => ({
      ...prev,
      rows: [
        [
          { id: `nr-${ts}-1`, label: 'Tab', value: '  ', width: 1.2, action: 'tab', kind: 'special' },
          { id: `nr-${ts}-2`, label: '←', width: 1, action: 'left', kind: 'special' },
          { id: `nr-${ts}-3`, label: '→', width: 1, action: 'right', kind: 'special' },
          { id: `nr-${ts}-4`, label: '₹', value: '₹', width: 1, action: 'char', kind: 'normal' },
          { id: `nr-${ts}-5`, label: '.in', value: '.in', width: 1.1, action: 'char', kind: 'special' },
        ],
        ...prev.rows,
      ],
    }));
    setSelectedPos({ row: 0, col: 0 });
  };

  const saveLayout = () => {
    const clean: CustomLayout = {
      ...draft,
      name: draft.name.trim() || 'Custom Layout',
      isBuiltIn: false,
      base: 'custom',
    };
    onSaveCustomLayout(clean);
    onSelectLayout(clean.id);
    setEditing(false);
    flash(`Saved "${clean.name}"`);
  };

  const exportLayout = (l: CustomLayout) => {
    const blob = new Blob([JSON.stringify(l, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${l.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.justtype-layout.json`;
    a.click();
    URL.revokeObjectURL(url);
    flash('Exported layout JSON');
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Layouts & Creator
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Built on Samsung One UI, Gboard, and KYNG ergonomics. Create custom rows, key widths, and secondary symbols.
          </p>
        </div>

        <button
          type="button"
          onClick={() => startEditing(activeLayout, true)}
          className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700 flex items-center gap-1.5 whitespace-nowrap"
        >
          <Plus className="w-3.5 h-3.5" />
          New Custom Layout
        </button>
      </div>

      {notice && <div className="text-xs font-medium text-blue-600 dark:text-blue-400">{notice}</div>}

      {/* Visual Editor or Live Preview */}
      {editing ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-8 space-y-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 sm:p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <input
                type="text"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                aria-label="Layout name"
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-slate-100"
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={addRow}
                  className="px-2.5 py-1.5 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  Add top row
                </button>
                <button
                  type="button"
                  onClick={() => setEditing(false)}
                  className="px-2.5 py-1.5 text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveLayout}
                  className="px-3.5 py-1.5 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
                >
                  Save Layout
                </button>
              </div>
            </div>

            <p className="text-xs text-slate-500 dark:text-slate-400">
              Click any keycap below to edit its label, value, long-press symbol, action, or width.
            </p>

            <div className="space-y-2 overflow-x-auto pb-2">
              {draft.rows.map((row, rIdx) => (
                <div key={`erow-${rIdx}`} className="flex items-center gap-1.5 min-w-[480px]">
                  <div className="flex-1 flex gap-1">
                    {row.map((k, cIdx) => {
                      const isSel = selectedPos?.row === rIdx && selectedPos?.col === cIdx;
                      return (
                        <button
                          key={k.id}
                          type="button"
                          onClick={() => setSelectedPos({ row: rIdx, col: cIdx })}
                          className={`relative h-12 rounded-lg text-xs font-medium flex flex-col items-center justify-center transition-colors border ${
                            isSel
                              ? 'bg-blue-600 text-white border-blue-700'
                              : k.kind === 'accent'
                              ? 'bg-slate-900 text-white border-slate-900 dark:bg-slate-100 dark:text-slate-900'
                              : k.kind === 'special'
                              ? 'bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700'
                              : 'bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 border-slate-200 dark:border-slate-800'
                          }`}
                          style={{ flexGrow: k.width ?? 1, flexBasis: 0 }}
                        >
                          {k.secondary && (
                            <span className="text-[9px] opacity-65 absolute top-0.5 right-1">
                              {k.secondary}
                            </span>
                          )}
                          <span className="truncate px-1">{k.label}</span>
                        </button>
                      );
                    })}
                  </div>
                  <button
                    type="button"
                    onClick={() => addKeyToRow(rIdx)}
                    title="Add key to row"
                    className="w-8 h-12 rounded-lg border border-dashed border-slate-300 dark:border-slate-700 text-slate-500 hover:text-blue-600 hover:border-blue-500 flex items-center justify-center shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          {/* Key Inspector */}
          <div className="lg:col-span-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Selected Key Inspector
            </h2>
            {currentSelectedKey ? (
              <div className="space-y-3 text-xs">
                <label className="block">
                  <span className="text-slate-500 dark:text-slate-400">Display label</span>
                  <input
                    type="text"
                    value={currentSelectedKey.label}
                    onChange={(e) => updateSelectedKey({ label: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="block">
                  <span className="text-slate-500 dark:text-slate-400">Output text (for character/snippet)</span>
                  <input
                    type="text"
                    value={currentSelectedKey.value ?? ''}
                    onChange={(e) => updateSelectedKey({ value: e.target.value })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="block">
                  <span className="text-slate-500 dark:text-slate-400">Long-press hint symbol</span>
                  <input
                    type="text"
                    value={currentSelectedKey.secondary ?? ''}
                    onChange={(e) => updateSelectedKey({ secondary: e.target.value || undefined })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  />
                </label>

                <label className="block">
                  <span className="text-slate-500 dark:text-slate-400">Key action</span>
                  <select
                    value={currentSelectedKey.action}
                    onChange={(e) => updateSelectedKey({ action: e.target.value as KeyAction })}
                    className="mt-1 w-full px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
                  >
                    {KEY_ACTIONS.map((a) => (
                      <option key={a.value} value={a.value}>
                        {a.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="block">
                  <div className="flex justify-between mb-1">
                    <span className="text-slate-500 dark:text-slate-400">Relative width</span>
                    <span className="font-mono tabular-nums">{(currentSelectedKey.width ?? 1).toFixed(2)}x</span>
                  </div>
                  <input
                    type="range"
                    min={0.6}
                    max={5}
                    step={0.05}
                    value={currentSelectedKey.width ?? 1}
                    onChange={(e) => updateSelectedKey({ width: Number(e.target.value) })}
                    className="w-full accent-blue-600"
                  />
                </label>

                <div className="flex gap-1.5">
                  {(['normal', 'special', 'accent'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => updateSelectedKey({ kind: k })}
                      className={`flex-1 py-1.5 rounded-lg capitalize ${
                        (currentSelectedKey.kind ?? 'normal') === k
                          ? 'bg-blue-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {k}
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={deleteSelectedKey}
                  className="w-full py-2 text-xs font-medium rounded-lg border border-rose-200 dark:border-rose-900 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                >
                  Remove Key
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-500">Tap any key in the editor grid to customize it.</p>
            )}
          </div>
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900/60 p-3 sm:p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 mb-3">
            <span>Active layout · {activeLayout.name}</span>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => exportLayout(activeLayout)}
                className="hover:text-slate-900 dark:hover:text-white flex items-center gap-1"
              >
                <Download className="w-3.5 h-3.5" />
                Export JSON
              </button>
              <button
                type="button"
                onClick={() => startEditing(activeLayout, Boolean(activeLayout.isBuiltIn))}
                className="text-blue-600 dark:text-blue-400 font-medium hover:underline flex items-center gap-1"
              >
                <Copy className="w-3.5 h-3.5" />
                {activeLayout.isBuiltIn ? 'Duplicate & Edit' : 'Edit'}
              </button>
            </div>
          </div>
          <JustTypeKeyboard
            theme={activeTheme}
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
      )}

      {/* Keyboard Modes & Toggles */}
      <div className="flex flex-wrap items-center justify-between gap-4 py-3 border-y border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: 'standard', label: 'Standard' },
              { id: 'oneHandLeft', label: 'One-Hand Left' },
              { id: 'oneHandRight', label: 'One-Hand Right' },
              { id: 'split', label: 'Split Ergo' },
              { id: 'floating', label: 'Floating' },
            ] as const
          ).map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => onUpdateSetting('keyboardMode', m.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg whitespace-nowrap ${
                settings.keyboardMode === m.id
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-4 text-xs text-slate-700 dark:text-slate-300">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showNumberRow}
              onChange={(e) => onUpdateSetting('showNumberRow', e.target.checked)}
              className="accent-blue-600"
            />
            Number row
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showCursorRow}
              onChange={(e) => onUpdateSetting('showCursorRow', e.target.checked)}
              className="accent-blue-600"
            />
            Cursor row
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={settings.showSecondaryHints}
              onChange={(e) => onUpdateSetting('showSecondaryHints', e.target.checked)}
              className="accent-blue-600"
            />
            Symbol hints
          </label>
        </div>
      </div>

      {/* Layout Library */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {allLayouts.map((l) => {
          const active = l.id === activeLayout.id;
          return (
            <div
              key={l.id}
              className={`rounded-2xl border p-4 bg-white dark:bg-slate-900 flex flex-col justify-between gap-3 ${
                active
                  ? 'border-blue-600 ring-2 ring-blue-600/20'
                  : 'border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700'
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{l.name}</h3>
                  <span className="text-[11px] text-slate-500 capitalize">{l.base}</span>
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{l.description}</p>
              </div>
              <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => onSelectLayout(l.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg ${
                    active
                      ? 'bg-blue-600 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:bg-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {active ? 'Active' : 'Use Layout'}
                </button>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => startEditing(l, Boolean(l.isBuiltIn))}
                    className="px-2.5 py-1.5 text-xs text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white"
                  >
                    {l.isBuiltIn ? 'Customize' : 'Edit'}
                  </button>
                  {!l.isBuiltIn && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomLayout(l.id)}
                      aria-label={`Delete ${l.name}`}
                      className="p-1.5 text-slate-400 hover:text-rose-600"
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
    </div>
  );
};
