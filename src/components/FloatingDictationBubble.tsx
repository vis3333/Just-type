import React, { useRef, useState } from 'react';
import { Mic, MicOff, VolumeX, X, GripHorizontal } from 'lucide-react';
import { FlowTone } from '../types/keyboard';
import { FLOW_TONES } from '../utils/flowEngine';
import { VoiceDictationState } from '../hooks/useVoiceDictation';

interface FloatingDictationBubbleProps {
  voiceState: VoiceDictationState;
  flowTone: FlowTone;
  isDark: boolean;
  onToggleVoice: () => void;
  onToggleWhisper: () => void;
  onSelectTone: (tone: FlowTone) => void;
  onClose: () => void;
}

export const FloatingDictationBubble: React.FC<FloatingDictationBubbleProps> = ({
  voiceState,
  flowTone,
  isDark,
  onToggleVoice,
  onToggleWhisper,
  onSelectTone,
  onClose,
}) => {
  const [pos, setPos] = useState<{ x: number; y: number }>(() => ({
    x: typeof window !== 'undefined' ? Math.max(16, window.innerWidth - 88) : 280,
    y: typeof window !== 'undefined' ? Math.max(80, window.innerHeight - 260) : 280,
  }));
  const [expanded, setExpanded] = useState(false);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number; moved: boolean } | null>(null);

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    (e.currentTarget as HTMLDivElement).setPointerCapture(e.pointerId);
    dragRef.current = {
      startX: e.clientX,
      startY: e.clientY,
      origX: pos.x,
      origY: pos.y,
      moved: false,
    };
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = dragRef.current;
    if (!d) return;
    const dx = e.clientX - d.startX;
    const dy = e.clientY - d.startY;
    if (Math.hypot(dx, dy) > 4) d.moved = true;
    const maxX = Math.max(16, window.innerWidth - 72);
    const maxY = Math.max(16, window.innerHeight - 72);
    setPos({
      x: Math.max(12, Math.min(maxX, d.origX + dx)),
      y: Math.max(12, Math.min(maxY, d.origY + dy)),
    });
  };

  const onPointerUp = () => {
    dragRef.current = null;
  };

  const panelClass = isDark
    ? 'bg-slate-900/95 text-slate-100 border-slate-700/80'
    : 'bg-white/95 text-slate-900 border-slate-200';

  const openLeft = typeof window !== 'undefined' && pos.x > window.innerWidth / 2;

  return (
    <div
      className="fixed z-50 select-none touch-none"
      style={{ left: `${pos.x}px`, top: `${pos.y}px` }}
    >
      <div className="relative flex flex-col items-end gap-2">
        {(expanded || voiceState.listening || voiceState.error) && (
          <div
            className={`absolute bottom-16 w-64 rounded-2xl border p-3 shadow-2xl backdrop-blur-md ${panelClass} ${
              openLeft ? 'right-0' : 'left-0'
            }`}
          >
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-500/20">
              <div className="min-w-0">
                <p className="text-xs font-semibold truncate">
                  {voiceState.listening
                    ? voiceState.whisperMode
                      ? 'Whisper listening…'
                      : 'Listening…'
                    : 'Flow Dictation'}
                </p>
                <p className={`text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Tone: {flowTone}
                </p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={onToggleWhisper}
                  title="Toggle Whisper Mode"
                  className={`p-1.5 rounded-lg border text-xs transition ${
                    voiceState.whisperMode
                      ? 'bg-indigo-600 text-white border-indigo-500'
                      : isDark
                        ? 'border-slate-700 text-slate-300 hover:bg-slate-800'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  <VolumeX className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  title="Hide floating bubble"
                  className={`p-1.5 rounded-lg border transition ${
                    isDark
                      ? 'border-slate-700 text-slate-400 hover:text-white hover:bg-slate-800'
                      : 'border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {voiceState.interim && (
              <p className={`mt-2 text-xs leading-relaxed rounded-lg px-2 py-1.5 ${isDark ? 'bg-slate-800 text-sky-200' : 'bg-sky-50 text-sky-900'}`}>
                {voiceState.interim}
              </p>
            )}

            {voiceState.error && (
              <p className={`mt-2 text-[11px] leading-snug rounded-lg px-2 py-1.5 ${isDark ? 'bg-rose-950/70 text-rose-200' : 'bg-rose-50 text-rose-700'}`}>
                {voiceState.error}
              </p>
            )}

            <div className="mt-2 flex flex-wrap gap-1">
              {FLOW_TONES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => onSelectTone(t.id)}
                  className={`px-2 py-1 rounded-md text-[10px] font-medium whitespace-nowrap shrink-0 border transition ${
                    flowTone === t.id
                      ? 'bg-blue-600 text-white border-blue-600'
                      : isDark
                        ? 'bg-slate-800/80 text-slate-300 border-slate-700 hover:border-slate-500'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-slate-300'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>
        )}

        <div
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={onPointerUp}
          className={`flex items-center gap-1 rounded-full border p-1 shadow-xl backdrop-blur-md cursor-grab active:cursor-grabbing ${panelClass}`}
        >
          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            title="Expand Flow bubble controls"
            className={`p-1.5 rounded-full transition ${
              isDark ? 'text-slate-400 hover:text-white' : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <GripHorizontal className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              if (!dragRef.current?.moved) onToggleVoice();
            }}
            title={voiceState.listening ? 'Stop dictation' : 'Start voice dictation'}
            className={`w-10 h-10 rounded-full flex items-center justify-center transition ${
              voiceState.listening
                ? 'bg-rose-600 text-white ring-4 ring-rose-500/30'
                : voiceState.whisperMode
                  ? 'bg-indigo-600 text-white hover:bg-indigo-500'
                  : 'bg-blue-600 text-white hover:bg-blue-500'
            }`}
          >
            {voiceState.listening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
          </button>
        </div>
      </div>
    </div>
  );
};
