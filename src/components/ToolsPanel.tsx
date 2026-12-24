import React, { useState } from 'react';
import { Check, Copy, Mic, Pin, Plus, Sparkles, Trash2 } from 'lucide-react';
import { FONT_STYLES, stylizeText } from '../data/fancyFonts';
import { LANGUAGE_PACKS } from '../data/languages';
import { ClipboardItem, DictationEntry, FlowTone, FontStyleId, KeyboardSettings, LanguageId, SnippetItem } from '../types/keyboard';
import { cleanupTranscript, FLOW_TONES } from '../utils/flowEngine';

interface ToolsPanelProps {
  clipboard: ClipboardItem[];
  snippets: SnippetItem[];
  personalVocab: string[];
  dictationHistory: DictationEntry[];
  settings: KeyboardSettings;
  onAddClipboard: (text: string) => void;
  onTogglePinClipboard: (id: string) => void;
  onDeleteClipboard: (id: string) => void;
  onClearUnpinnedClipboard: () => void;
  onInsertIntoEditor: (text: string) => void;
  onAddSnippet: (trigger: string, expansion: string) => void;
  onDeleteSnippet: (id: string) => void;
  onAddVocab: (term: string) => void;
  onDeleteVocab: (term: string) => void;
  onClearDictationHistory: () => void;
  onUpdateSetting: <K extends keyof KeyboardSettings>(key: K, value: KeyboardSettings[K]) => void;
}

export const ToolsPanel: React.FC<ToolsPanelProps> = ({
  clipboard,
  snippets,
  personalVocab,
  dictationHistory,
  settings,
  onAddClipboard,
  onTogglePinClipboard,
  onDeleteClipboard,
  onClearUnpinnedClipboard,
  onInsertIntoEditor,
  onAddSnippet,
  onDeleteSnippet,
  onAddVocab,
  onDeleteVocab,
  onClearDictationHistory,
  onUpdateSetting,
}) => {
  const [newClip, setNewClip] = useState('');
  const [trigger, setTrigger] = useState('');
  const [expansion, setExpansion] = useState('');
  const [vocabInput, setVocabInput] = useState('');
  const [flowDraft, setFlowDraft] = useState('um hey gonna send just type update at 3, actually no, 4 pm comma first test voice cleanup second check whisper mode');
  const [flowPreviewTone, setFlowPreviewTone] = useState<FlowTone>(settings.flowTone);
  const [styleInput, setStyleInput] = useState('Just Type by Vishal Rana');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const flowPreview = cleanupTranscript(flowDraft, {
    removeFillers: settings.voiceSmartCleanup,
    autoPunctuate: settings.voiceAutoPunctuate,
    fixSelfCorrections: settings.voiceSmartCleanup,
    tone: flowPreviewTone,
    personalVocab,
  });
  const totalFillersStripped = dictationHistory.reduce((sum, item) => sum + item.fillersRemoved, 0);

  const copyText = (id: string, text: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1500);
  };

  const toggleLanguage = (id: LanguageId) => {
    const exists = settings.enabledLanguages.includes(id);
    if (exists && settings.enabledLanguages.length === 1) return;
    const next = exists
      ? settings.enabledLanguages.filter((l) => l !== id)
      : [...settings.enabledLanguages, id];
    onUpdateSetting('enabledLanguages', next);
    if (!next.includes(settings.activeLanguage)) {
      onUpdateSetting('activeLanguage', next[0]);
    }
  };

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
          Pro Tools & Flow Studio
        </h1>
        <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
          Offline voice cleanup, tone rewriting, personal vocabulary, clipboard, snippets, fancy fonts, and 13 multilingual packs.
        </p>
        <p className="text-xs text-slate-500 mt-2 tabular-nums">
          {dictationHistory.length} dictations · {totalFillersStripped} fillers removed · {personalVocab.length} protected vocab terms
        </p>
      </div>

      {/* Quill Flow Voice Cleanup + Personal Vocabulary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-blue-600" />
                Voice Cleanup & Tone Studio
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                100% offline deterministic engine removes fillers, fixes self-corrections, and applies tone formatting.
              </p>
            </div>
          </div>

          <textarea
            value={flowDraft}
            onChange={(e) => setFlowDraft(e.target.value)}
            rows={3}
            placeholder="Paste rough speech or test spoken punctuation like comma, period, question mark..."
            className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
          />

          <div className="flex flex-wrap gap-1.5">
            {FLOW_TONES.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setFlowPreviewTone(t.id)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md border whitespace-nowrap shrink-0 ${
                  flowPreviewTone === t.id
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px] text-slate-500 tabular-nums">
              <span>Cleaned output</span>
              <span>
                {flowPreview.fillersRemoved} fillers · {flowPreview.correctionsApplied} fixes · {flowPreview.wordsSaved} words saved
              </span>
            </div>
            <p className="text-sm text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
              {flowPreview.cleaned || 'Type or paste rough text above to preview cleanup.'}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={() => copyText('flow-preview', flowPreview.cleaned)}
                className="px-2.5 py-1 text-xs rounded-md bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200"
              >
                {copiedId === 'flow-preview' ? 'Copied' : 'Copy'}
              </button>
              <button
                type="button"
                onClick={() => flowPreview.cleaned && onInsertIntoEditor(flowPreview.cleaned + ' ')}
                className="px-2.5 py-1 text-xs font-medium rounded-md bg-blue-600 text-white"
              >
                Insert into Editor
              </button>
              <button
                type="button"
                onClick={() => onUpdateSetting('flowTone', flowPreviewTone)}
                className="text-xs text-slate-500 hover:text-slate-900 dark:hover:text-white ml-auto"
              >
                Set default tone
              </button>
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Personal Vocabulary
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Custom brand names, slang, and acronyms protected from autocorrect, boosted in predictions, and exact-cased after voice dictation.
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!vocabInput.trim()) return;
              onAddVocab(vocabInput.trim());
              setVocabInput('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={vocabInput}
              onChange={(e) => setVocabInput(e.target.value)}
              placeholder="Add word or phrase (e.g. Just Type, AMOLED, iOS)..."
              className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shrink-0 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[150px] overflow-y-auto">
            {personalVocab.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">No custom vocabulary terms yet.</p>
            ) : (
              personalVocab.map((term) => (
                <div key={term} className="py-2 flex items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">{term}</span>
                  <button
                    type="button"
                    onClick={() => onDeleteVocab(term)}
                    aria-label={`Remove ${term}`}
                    className="p-1 text-slate-400 hover:text-rose-600 shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 space-y-2">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Mic className="w-3.5 h-3.5 text-blue-600" />
                Recent Dictations
              </h3>
              {dictationHistory.length > 0 && (
                <button
                  type="button"
                  onClick={onClearDictationHistory}
                  className="text-[11px] text-rose-600 hover:underline"
                >
                  Clear history
                </button>
              )}
            </div>
            <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[140px] overflow-y-auto">
              {dictationHistory.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  Voice dictations appear here locally (paused when Incognito is on).
                </p>
              ) : (
                dictationHistory.slice(0, 12).map((d) => (
                  <div key={d.id} className="py-2 flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-slate-900 dark:text-slate-100 break-words">{d.cleaned}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                        {d.tone}{d.whisper ? ' · Whisper' : ''} · {d.fillersRemoved} fillers cut
                      </p>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => copyText(d.id, d.cleaned)}
                        className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                        aria-label="Copy dictation"
                      >
                        {copiedId === d.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => onInsertIntoEditor(d.cleaned + ' ')}
                        className="text-[11px] text-blue-600 dark:text-blue-400 px-1.5"
                      >
                        Insert
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </section>
      </div>

      {/* Languages Matrix */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Multilingual Keyboard Packs
          </h2>
          <span className="text-xs text-slate-500 tabular-nums">
            {settings.enabledLanguages.length} enabled
          </span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {LANGUAGE_PACKS.map((lang) => {
            const enabled = settings.enabledLanguages.includes(lang.id);
            const active = settings.activeLanguage === lang.id;
            return (
              <div
                key={lang.id}
                className={`rounded-xl border p-3.5 bg-white dark:bg-slate-900 flex flex-col justify-between gap-3 ${
                  active
                    ? 'border-blue-600 ring-1 ring-blue-600/30'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-base font-semibold text-slate-900 dark:text-slate-100">
                      {lang.nativeName}
                    </span>
                    <span className="text-[11px] font-mono text-slate-500">{lang.shortCode}</span>
                  </div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {lang.name}{lang.rtl ? ' · RTL' : ''}
                  </div>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onUpdateSetting('activeLanguage', lang.id)}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md ${
                      active
                        ? 'bg-blue-600 text-white'
                        : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {active ? 'Active' : 'Use'}
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleLanguage(lang.id)}
                    className="text-[11px] text-slate-500 hover:text-slate-900 dark:hover:text-white"
                  >
                    {enabled ? 'In Globe' : '+ Globe'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Clipboard + Snippets Split */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Clipboard Manager */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Clipboard Manager
            </h2>
            <button
              type="button"
              onClick={onClearUnpinnedClipboard}
              className="text-xs text-slate-500 hover:text-rose-600"
            >
              Clear unpinned
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newClip.trim()) return;
              onAddClipboard(newClip.trim());
              setNewClip('');
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={newClip}
              onChange={(e) => setNewClip(e.target.value)}
              placeholder="Save a note or frequent clip offline..."
              className="flex-1 min-w-0 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 shrink-0 flex items-center gap-1"
            >
              <Plus className="w-3.5 h-3.5" />
              Save
            </button>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[300px] overflow-y-auto">
            {clipboard.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">No clipboard entries saved yet.</p>
            ) : (
              clipboard.map((item) => (
                <div key={item.id} className="py-2.5 flex items-start justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => onInsertIntoEditor(item.text)}
                    className="text-left min-w-0 flex-1 text-sm text-slate-800 dark:text-slate-200 hover:text-blue-600 dark:hover:text-blue-400 break-words"
                    title="Insert into editor"
                  >
                    {item.text}
                  </button>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onTogglePinClipboard(item.id)}
                      aria-label={item.pinned ? 'Unpin clip' : 'Pin clip'}
                      className={`p-1.5 rounded-md ${
                        item.pinned ? 'text-blue-600 bg-blue-50 dark:bg-blue-950/50' : 'text-slate-400 hover:text-slate-700'
                      }`}
                    >
                      <Pin className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => copyText(item.id, item.text)}
                      aria-label="Copy clip"
                      className="p-1.5 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    >
                      {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteClipboard(item.id)}
                      aria-label="Delete clip"
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>

        {/* Text Shortcuts / Snippets */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Text Shortcuts (Snippets)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Type a trigger word followed by Space in the editor (for example, <code className="font-mono">omw</code> or <code className="font-mono">addr</code>).
            </p>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!trigger.trim() || !expansion.trim()) return;
              onAddSnippet(trigger.trim().toLowerCase().replace(/\s+/g, ''), expansion.trim());
              setTrigger('');
              setExpansion('');
            }}
            className="grid grid-cols-1 sm:grid-cols-12 gap-2"
          >
            <input
              type="text"
              value={trigger}
              onChange={(e) => setTrigger(e.target.value)}
              placeholder="Trigger"
              className="sm:col-span-4 px-3 py-2 text-sm font-mono rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
            <input
              type="text"
              value={expansion}
              onChange={(e) => setExpansion(e.target.value)}
              placeholder="Expanded text..."
              className="sm:col-span-6 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
            />
            <button
              type="submit"
              className="sm:col-span-2 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900"
            >
              Add
            </button>
          </form>

          <div className="divide-y divide-slate-100 dark:divide-slate-800 max-h-[300px] overflow-y-auto">
            {snippets.map((sn) => (
              <div key={sn.id} className="py-2.5 flex items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => onInsertIntoEditor(sn.expansion)}
                  className="text-left min-w-0 flex-1"
                >
                  <span className="font-mono text-xs font-semibold text-blue-600 dark:text-blue-400">
                    /{sn.trigger}
                  </span>
                  <div className="text-sm text-slate-800 dark:text-slate-200 truncate">
                    {sn.expansion}
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteSnippet(sn.id)}
                  aria-label={`Delete snippet ${sn.trigger}`}
                  className="p-1.5 text-slate-400 hover:text-rose-600 shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Fancy Unicode Font Studio */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Fancy Font Stylizer
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Set an active typing style for the keyboard or copy styled text for bios and messages.
            </p>
          </div>
          <input
            type="text"
            value={styleInput}
            onChange={(e) => setStyleInput(e.target.value)}
            aria-label="Preview text for fancy fonts"
            className="w-full sm:w-72 px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {FONT_STYLES.map((f) => {
            const transformed = stylizeText(styleInput || f.sample, f.id as FontStyleId);
            const active = settings.activeFontStyle === f.id;
            return (
              <div
                key={f.id}
                className={`rounded-xl border p-3.5 flex flex-col justify-between gap-2.5 ${
                  active
                    ? 'border-blue-600 bg-blue-50/40 dark:bg-blue-950/20'
                    : 'border-slate-200 dark:border-slate-800'
                }`}
              >
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span>{f.name}</span>
                  <button
                    type="button"
                    onClick={() => onUpdateSetting('activeFontStyle', f.id as FontStyleId)}
                    className={`font-medium ${active ? 'text-blue-600 dark:text-blue-400' : 'hover:text-slate-900 dark:hover:text-white'}`}
                  >
                    {active ? 'Active on Keys' : 'Set Active'}
                  </button>
                </div>
                <div className="text-base text-slate-900 dark:text-slate-100 truncate">
                  {transformed}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(`font-${f.id}`, transformed)}
                    className="px-2.5 py-1 text-xs rounded-md bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700"
                  >
                    {copiedId === `font-${f.id}` ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onInsertIntoEditor(transformed)}
                    className="px-2.5 py-1 text-xs rounded-md text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/40"
                  >
                    Insert
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
