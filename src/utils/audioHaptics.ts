import { SoundProfile } from '../types/keyboard';

let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioCtor) {
      audioCtx = new AudioCtor();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playKeySound(profile: SoundProfile, volume = 0.5, isSpecial = false): void {
  if (profile === 'silent' || volume <= 0.01) return;
  const ctx = getCtx();
  if (!ctx) return;

  const now = ctx.currentTime;
  const gain = ctx.createGain();
  gain.connect(ctx.destination);

  const vol = Math.min(1, Math.max(0, volume)) * 0.25;
  const pitchShift = isSpecial ? 0.78 : 1 + (Math.random() - 0.5) * 0.06;

  if (profile === 'crisp') {
    const osc = ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(920 * pitchShift, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.028);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.035);
    return;
  }

  if (profile === 'mechanical' || profile === 'typewriter') {
    // Noise click burst + low resonant body
    const bufferSize = Math.floor(ctx.sampleRate * 0.018);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.28));
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = profile === 'typewriter' ? 2400 * pitchShift : 3600 * pitchShift;
    filter.Q.value = profile === 'typewriter' ? 2.2 : 1.4;

    gain.gain.setValueAtTime(vol * 1.4, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);

    noise.connect(filter);
    filter.connect(gain);
    noise.start(now);

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(profile === 'typewriter' ? 190 * pitchShift : 280 * pitchShift, now);
    osc.frequency.exponentialRampToValueAtTime(85, now + 0.026);
    const bodyGain = ctx.createGain();
    bodyGain.gain.setValueAtTime(vol * 0.7, now);
    bodyGain.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    osc.connect(bodyGain);
    bodyGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.03);
    return;
  }

  if (profile === 'thocky') {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220 * pitchShift, now);
    osc.frequency.exponentialRampToValueAtTime(68, now + 0.055);
    gain.gain.setValueAtTime(vol * 1.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.065);
    return;
  }

  if (profile === 'water') {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(420 * pitchShift, now);
    osc.frequency.exponentialRampToValueAtTime(980 * pitchShift, now + 0.045);
    gain.gain.setValueAtTime(vol * 0.65, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.052);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + 0.055);
    return;
  }

  // soft membrane default
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(340 * pitchShift, now);
  osc.frequency.exponentialRampToValueAtTime(120, now + 0.026);
  gain.gain.setValueAtTime(vol * 0.7, now);
  gain.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
  osc.connect(gain);
  osc.start(now);
  osc.stop(now + 0.032);
}

export function triggerHaptic(enabled: boolean, ms = 12): void {
  if (!enabled || typeof navigator === 'undefined') return;
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(Math.max(4, Math.min(50, ms)));
    }
  } catch {
    // ignore unsupported device API
  }
}
