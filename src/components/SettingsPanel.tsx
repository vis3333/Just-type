import React, { useRef, useState } from 'react';
import { Download, Mic, RotateCcw, Shield, Smartphone, Upload, Volume2 } from 'lucide-react';
import { DebugEvent, KeyboardSettings, LongPressSettingsTarget, SoundProfile } from '../types/keyboard';
import { playKeySound, triggerHaptic } from '../utils/audioHaptics';
import { FLOW_TONES, VOICE_LANGUAGES } from '../utils/flowEngine';

interface SettingsPanelProps {
  settings: KeyboardSettings;
  userWordsCount: number;
  debugEvents: DebugEvent[];
  onUpdateSetting: <K extends keyof KeyboardSettings>(key: K, value: KeyboardSettings[K]) => void;
  onResetDictionary: () => void;
  onExportBackup: () => void;
  onImportBackup: (json: string) => boolean;
  onResetAll: () => void;
  onOpenInstallGuide: () => void;
}

const SOUND_PROFILES: { id: SoundProfile; label: string }[] = [
  { id: 'silent', label: 'Silent' },
  { id: 'crisp', label: 'Crisp Click' },
  { id: 'mechanical', label: 'Mechanical' },
  { id: 'thocky', label: 'Thocky' },
  { id: 'soft', label: 'Soft Tap' },
  { id: 'water', label: 'Water Drop' },
  { id: 'typewriter', label: 'Typewriter' },
];

const LONG_PRESS_TARGETS: { id: LongPressSettingsTarget; label: string }[] = [
  { id: 'off', label: 'Off' },
  { id: 'any', label: 'Any key' },
  { id: 'spacebar', label: 'Spacebar' },
  { id: 'enter', label: 'Enter' },
];

export const SettingsPanel: React.FC<SettingsPanelProps> = ({
  settings,
  userWordsCount,
  debugEvents,
  onUpdateSetting,
  onResetDictionary,
  onExportBackup,
  onImportBackup,
  onResetAll,
  onOpenInstallGuide,
}) => {
  const [notice, setNotice] = useState('');
  const fileRef = useRef<HTMLInputElement | null>(null);

  const flash = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => setNotice(''), 2600);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportBackup(String(reader.result));
      flash(ok ? 'Backup restored successfully' : 'Invalid backup file');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const downloadCapacitorConfig = () => {
    const config = {
      appId: 'in.vishalrana.justtype',
      appName: 'Just Type',
      webDir: 'dist',
      android: {
        allowMixedContent: false,
        backgroundColor: '#0f172a',
      },
    };
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'capacitor.config.json';
    a.click();
    URL.revokeObjectURL(url);
    flash('Downloaded capacitor.config.json');
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Settings & About
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Tune typing feel, audio feedback, gesture engine, offline privacy, and mobile packaging.
          </p>
        </div>
        {notice && <span className="text-xs font-medium text-blue-600 dark:text-blue-400">{notice}</span>}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Typing & Gestures */}
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Typing & Gesture Engine
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {(
              [
                ['gestureTyping', 'Glide gesture typing', 'Trace across keys to type complete words'],
                ['spacebarCursorSwipe', 'Spacebar cursor control', 'Slide left or right along spacebar'],
                ['backspaceWordSwipe', 'Swipe backspace delete', 'Swipe left from ⌫ to remove whole word'],
                ['autoCapitalize', 'Auto-capitalize sentences', 'Shift turns on after period or newline'],
                ['doubleSpacePeriod', 'Double-space period', 'Tap space twice to insert ". "'],
                ['autoCorrect', 'Smart autocorrect', 'Replace typos cleanly on spacebar'],
                ['showPredictions', 'Prediction suggestion bar', 'Offline completions and bigrams'],
                ['showToolbar', 'Quick tool strip', 'Emoji, clipboard, fonts, snippets above keys'],
                ['showToolbarThemeIcon', 'Show Theme icon on toolbar', 'Display quick theme switcher in the top toolbar'],
                ['showToolbarEmojiIcon', 'Show Emoji icon on toolbar', 'Display emoji drawer icon in the top toolbar'],
                ['showToolbarMicIcon', 'Show Mic icon on toolbar', 'Display Voice & Flow dictation icon in the top toolbar'],
                ['keyPopupPreview', 'Key press popup bubble', 'Gboard-style enlarged character preview'],
                ['showDiagnostics', 'Input diagnostics inspector', 'Show real-time key & gesture latency log'],
              ] as [keyof KeyboardSettings, string, string][]
            ).map(([key, title, desc]) => (
              <label key={key} className="flex items-center justify-between gap-4 py-3 cursor-pointer">
                <div>
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{title}</div>
                  <div className="text-xs text-slate-500">{desc}</div>
                </div>
                <input
                  type="checkbox"
                  checked={Boolean(settings[key])}
                  onChange={(e) => onUpdateSetting(key, e.target.checked as never)}
                  className="w-4 h-4 accent-blue-600 shrink-0"
                />
              </label>
            ))}
          </div>

          <div className="pt-2 space-y-2 border-t border-slate-100 dark:border-slate-800">
            <div>
              <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                Long-press key to open Settings
              </div>
              <div className="text-xs text-slate-500">
                Access Settings even when toolbar icons are hidden. When set to Any key, it takes priority over letter hints.
              </div>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {LONG_PRESS_TARGETS.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateSetting('longPressSettingsTarget', opt.id)}
                  className={`px-2 py-2 text-xs font-medium rounded-lg border transition-colors ${
                    (settings.longPressSettingsTarget ?? 'off') === opt.id
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label className="block text-xs pt-1">
            <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-300">
              <span>Long-press Settings delay</span>
              <span className="font-mono tabular-nums">{settings.longPressSettingsDelayMs ?? 550}ms</span>
            </div>
            <input
              type="range"
              min={350}
              max={900}
              step={25}
              value={settings.longPressSettingsDelayMs ?? 550}
              onChange={(e) => onUpdateSetting('longPressSettingsDelayMs', Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </label>

          <label className="block text-xs pt-1">
            <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-300">
              <span>Bottom gesture-bar padding</span>
              <span className="font-mono tabular-nums">{settings.bottomGesturePadding ?? 6}px</span>
            </div>
            <input
              type="range"
              min={0}
              max={40}
              step={1}
              value={settings.bottomGesturePadding ?? 6}
              onChange={(e) => onUpdateSetting('bottomGesturePadding', Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </label>

          <label className="block text-xs pt-1">
            <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-300">
              <span>Gesture trail thickness</span>
              <span className="font-mono tabular-nums">{settings.gestureTrailWidth}px</span>
            </div>
            <input
              type="range"
              min={3}
              max={12}
              value={settings.gestureTrailWidth}
              onChange={(e) => onUpdateSetting('gestureTrailWidth', Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </label>
        </section>

        {/* Sound, Haptics & Appearance */}
        <div className="space-y-6">
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
                <Volume2 className="w-4 h-4 text-slate-500" />
                Sound & Haptics
              </h2>
              <div className="flex items-center gap-1 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                {(['light', 'dark'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => onUpdateSetting('appColorMode', mode)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md capitalize ${
                      settings.appColorMode === mode
                        ? 'bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 shadow-sm'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {SOUND_PROFILES.map((sp) => (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => {
                    onUpdateSetting('soundProfile', sp.id);
                    playKeySound(sp.id, settings.soundVolume, false);
                  }}
                  className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors ${
                    settings.soundProfile === sp.id
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  {sp.label}
                </button>
              ))}
            </div>

            <label className="block text-xs">
              <div className="flex justify-between mb-1 text-slate-700 dark:text-slate-300">
                <span>Key sound volume</span>
                <span className="font-mono tabular-nums">{Math.round(settings.soundVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.soundVolume}
                onChange={(e) => onUpdateSetting('soundVolume', Number(e.target.value))}
                className="w-full accent-blue-600"
              />
            </label>

            <div className="flex items-center justify-between gap-4 pt-1">
              <label className="flex items-center gap-2 text-sm text-slate-800 dark:text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={settings.hapticsEnabled}
                  onChange={(e) => {
                    onUpdateSetting('hapticsEnabled', e.target.checked);
                    if (e.target.checked) triggerHaptic(true, settings.hapticMs);
                  }}
                  className="accent-blue-600"
                />
                Vibration haptics (mobile)
              </label>
              <span className="text-xs font-mono tabular-nums text-slate-500">{settings.hapticMs}ms</span>
            </div>
            <input
              type="range"
              min={5}
              max={40}
              value={settings.hapticMs}
              onChange={(e) => onUpdateSetting('hapticMs', Number(e.target.value))}
              className="w-full accent-blue-600"
            />
          </section>

          {/* Voice & Quill Flow */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Mic className="w-4 h-4 text-blue-600" />
              Voice Dictation & Flow Cleanup
            </h2>
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {(
                [
                  ['voiceSmartCleanup', 'Smart filler & correction cleanup', 'Remove um/uh stutters and resolve self-corrections'],
                  ['voiceAutoPunctuate', 'Auto-punctuate & capitalize', 'Detect questions, sentences, and spoken commands'],
                  ['voiceWhisperMode', 'Whisper Mode', 'Longer quiet pauses for soft-spoken environments'],
                  ['floatingBubbleEnabled', 'Floating dictation bubble', 'Keep a draggable quick-mic overlay on screen'],
                ] as [keyof KeyboardSettings, string, string][]
              ).map(([key, title, desc]) => (
                <label key={key} className="flex items-center justify-between gap-4 py-2.5 cursor-pointer">
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">{title}</div>
                    <div className="text-xs text-slate-500">{desc}</div>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(settings[key])}
                    onChange={(e) => onUpdateSetting(key, e.target.checked as never)}
                    className="w-4 h-4 accent-blue-600 shrink-0"
                  />
                </label>
              ))}
            </div>
            <div className="space-y-1.5 pt-1">
              <div className="text-xs font-medium text-slate-700 dark:text-slate-300">Default dictation & rewrite tone</div>
              <div className="flex flex-wrap gap-1.5">
                {FLOW_TONES.map((tone) => (
                  <button
                    key={tone.id}
                    type="button"
                    onClick={() => onUpdateSetting('flowTone', tone.id)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 ${
                      settings.flowTone === tone.id
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {tone.label}
                  </button>
                ))}
              </div>
            </div>
            <label className="block text-xs">
              <span className="block mb-1 text-slate-700 dark:text-slate-300">Voice recognition language</span>
              <select
                value={settings.voiceLanguage}
                onChange={(e) => onUpdateSetting('voiceLanguage', e.target.value)}
                className="w-full px-3 py-2 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
              >
                <option value="auto">Auto (follow active keyboard language)</option>
                {VOICE_LANGUAGES.map((vl) => (
                  <option key={vl.code} value={vl.code}>
                    {vl.label}
                  </option>
                ))}
              </select>
            </label>
          </section>

          {/* Privacy & Backup */}
          <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Shield className="w-4 h-4 text-emerald-600" />
              Offline Privacy & Backup
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Every keystroke, clipboard item, custom theme, layout, and learned word stays strictly inside your device browser storage. Zero cloud sync, zero analytics, zero ads.
            </p>
            <div className="flex items-center justify-between text-xs py-2 border-y border-slate-100 dark:border-slate-800">
              <span className="text-slate-600 dark:text-slate-400">Learned personal dictionary</span>
              <div className="flex items-center gap-3">
                <span className="font-mono tabular-nums text-slate-900 dark:text-slate-100">
                  {userWordsCount} words
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onResetDictionary();
                    flash('Personal dictionary cleared');
                  }}
                  className="text-rose-600 hover:underline"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <input ref={fileRef} type="file" accept=".json" onChange={handleImportFile} className="hidden" />
              <button
                type="button"
                onClick={onExportBackup}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                Export Full Backup
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-1.5"
              >
                <Upload className="w-3.5 h-3.5" />
                Restore Backup
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetAll();
                  flash('Defaults restored');
                }}
                className="px-3 py-2 text-xs font-medium rounded-lg text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Defaults
              </button>
            </div>
          </section>
        </div>
      </div>

      {/* Android APK & Install Section */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 flex items-center gap-2">
              <Smartphone className="w-4 h-4 text-blue-600" />
              Install on Android & APK Packaging
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-1 max-w-2xl leading-relaxed">
              Just Type is configured as a full offline-first Progressive Web App. You can install it immediately on Android, iOS, and Desktop. A native Android `.apk` binary requires the Android SDK, Gradle, and JDK — which are not installed in this browser build environment — so you can package this exact codebase locally using Capacitor or PWABuilder.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={downloadCapacitorConfig}
              className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              Download capacitor.config.json
            </button>
            <button
              type="button"
              onClick={onOpenInstallGuide}
              className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-blue-600 text-white hover:bg-blue-700"
            >
              Install App
            </button>
          </div>
        </div>
        <pre className="p-3.5 rounded-xl bg-slate-950 text-slate-200 text-xs font-mono overflow-x-auto leading-relaxed">
{`npm install --legacy-peer-deps && npm run build
npm install --legacy-peer-deps @capacitor/core@7 @capacitor/cli@7 @capacitor/android@7
npx cap add android && npx cap sync android
cd android && ./gradlew assembleDebug --no-daemon
# Requires Node 22+ & JDK 21+ -> android/app/build/outputs/apk/debug/app-debug.apk`}
        </pre>
      </section>

      {/* Diagnostics log when enabled */}
      {settings.showDiagnostics && (
        <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
            Recent Input Diagnostics
          </h2>
          <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 font-mono text-xs">
            {debugEvents.length === 0 ? (
              <p className="text-slate-500 py-4">Type or glide on the keyboard tab to inspect events and latency.</p>
            ) : (
              debugEvents.map((ev) => (
                <div key={ev.id} className="py-1.5 flex items-center justify-between gap-4">
                  <span className="text-slate-500 tabular-nums shrink-0">{ev.time}</span>
                  <span className="text-slate-700 dark:text-slate-300 truncate flex-1">{ev.detail}</span>
                  <span className="text-blue-600 dark:text-blue-400 tabular-nums shrink-0">{ev.latencyMs}ms</span>
                </div>
              ))
            )}
          </div>
        </section>
      )}

      {/* About Just Type */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100/80 dark:bg-slate-900/50 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold font-display text-slate-900 dark:text-slate-50">
            Just Type
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Developed by <span className="font-semibold text-slate-900 dark:text-slate-100">Vishal Rana</span> · Made in India
          </p>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400">
          All features free · Zero ads · 100% offline privacy
        </div>
      </section>
    </div>
  );
};
