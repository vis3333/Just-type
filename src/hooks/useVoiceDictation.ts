import { useCallback, useEffect, useRef, useState } from 'react';

interface SpeechRecognitionAlternativeLike {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionResultListLike {
  length: number;
  [index: number]: SpeechRecognitionResultLike;
}

interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: SpeechRecognitionResultListLike;
}

interface SpeechRecognitionErrorEventLike {
  error: string;
  message?: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onstart: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function getSpeechRecognitionCtor(): SpeechRecognitionCtor | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as {
    SpeechRecognition?: SpeechRecognitionCtor;
    webkitSpeechRecognition?: SpeechRecognitionCtor;
  };
  return win.SpeechRecognition ?? win.webkitSpeechRecognition ?? null;
}

export interface VoiceDictationState {
  supported: boolean;
  listening: boolean;
  interim: string;
  error: string | null;
  whisperMode: boolean;
}

interface UseVoiceDictationOptions {
  lang: string;
  whisperMode: boolean;
  onFinalTranscript: (transcript: string) => void;
}

export function useVoiceDictation({
  lang,
  whisperMode,
  onFinalTranscript,
}: UseVoiceDictationOptions) {
  const [supported] = useState<boolean>(() => getSpeechRecognitionCtor() !== null);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [error, setError] = useState<string | null>(null);

  const recRef = useRef<SpeechRecognitionLike | null>(null);
  const silenceTimerRef = useRef<number | null>(null);
  const onFinalRef = useRef(onFinalTranscript);
  onFinalRef.current = onFinalTranscript;

  const clearSilenceTimer = useCallback(() => {
    if (silenceTimerRef.current !== null) {
      window.clearTimeout(silenceTimerRef.current);
      silenceTimerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    clearSilenceTimer();
    const rec = recRef.current;
    recRef.current = null;
    if (rec) {
      try {
        rec.stop();
      } catch {
        // ignore if already stopped
      }
    }
    setListening(false);
    setInterim('');
  }, [clearSilenceTimer]);

  const start = useCallback(() => {
    setError(null);
    const Ctor = getSpeechRecognitionCtor();
    if (!Ctor) {
      setError('Speech recognition is not supported in this browser. Use the rough-speech cleaner below.');
      return;
    }
    stop();

    const rec = new Ctor();
    rec.lang = lang || 'en-IN';
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;

    const resetSilenceTimer = () => {
      clearSilenceTimer();
      // Whisper mode allows longer quiet pauses before auto-stopping
      const timeoutMs = whisperMode ? 12000 : 5500;
      silenceTimerRef.current = window.setTimeout(() => {
        stop();
      }, timeoutMs);
    };

    rec.onstart = () => {
      setListening(true);
      setInterim('');
      resetSilenceTimer();
    };

    rec.onresult = (event) => {
      resetSilenceTimer();
      let live = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const res = event.results[i];
        const alt = res[0]?.transcript ?? '';
        if (res.isFinal) {
          const finalStr = alt.trim();
          if (finalStr) onFinalRef.current(finalStr);
        } else {
          live += alt;
        }
      }
      setInterim(live.trim());
    };

    rec.onerror = (event) => {
      if (event.error === 'no-speech') {
        setError(whisperMode ? 'Whisper Mode heard quiet audio — speak closer to the mic.' : 'No speech detected.');
      } else if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        setError('Microphone permission denied. Allow mic access or paste speech in the cleaner.');
      } else if (event.error !== 'aborted') {
        setError(`Voice error: ${event.error}`);
      }
      stop();
    };

    rec.onend = () => {
      clearSilenceTimer();
      recRef.current = null;
      setListening(false);
      setInterim('');
    };

    recRef.current = rec;
    try {
      rec.start();
    } catch {
      setError('Could not start microphone right now.');
      recRef.current = null;
      setListening(false);
    }
  }, [clearSilenceTimer, lang, stop, whisperMode]);

  const toggle = useCallback(() => {
    if (listening) stop();
    else start();
  }, [listening, start, stop]);

  useEffect(() => {
    return () => {
      clearSilenceTimer();
      const rec = recRef.current;
      recRef.current = null;
      if (rec) {
        try {
          rec.abort();
        } catch {
          // ignore
        }
      }
    };
  }, [clearSilenceTimer]);

  const state: VoiceDictationState = {
    supported,
    listening,
    interim,
    error,
    whisperMode,
  };

  return { state, start, stop, toggle, clearError: () => setError(null) };
}
