import type { GameStatusInfo, MoveRecord } from './types';

export type SoundEffect =
  | 'move'
  | 'capture'
  | 'castle'
  | 'check'
  | 'promote'
  | 'gameStart'
  | 'win'
  | 'loss'
  | 'draw'
  | 'illegal';

const STORAGE_KEY = 'ddchess_sound_v1';

let sharedAudioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor =
    window.AudioContext ??
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Ctor) return null;

  if (!sharedAudioCtx) {
    try {
      sharedAudioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function loadSoundEnabled(): boolean {
  if (typeof localStorage === 'undefined') return true;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === '0' || raw === 'false') return false;
    return true;
  } catch {
    return true;
  }
}

export function saveSoundEnabled(enabled: boolean): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? '1' : '0');
  } catch {
    // Ignore storage quota errors
  }
}

export function classifyMoveSound(
  move: Pick<MoveRecord, 'san' | 'captured' | 'promotion'>,
  nextStatus: Pick<GameStatusInfo, 'inCheck'>
): SoundEffect {
  if (nextStatus.inCheck) return 'check';
  if (move.promotion) return 'promote';
  if (move.san.startsWith('O-O')) return 'castle';
  if (move.captured) return 'capture';
  return 'move';
}

function playTone(
  ctx: AudioContext,
  opts: {
    freqStart: number;
    freqEnd: number;
    duration: number;
    gain: number;
    type?: OscillatorType;
    delay?: number;
  }
): void {
  const start = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  const gainNode = ctx.createGain();
  osc.type = opts.type ?? 'triangle';
  osc.frequency.setValueAtTime(opts.freqStart, start);
  osc.frequency.exponentialRampToValueAtTime(
    Math.max(20, opts.freqEnd),
    start + opts.duration
  );

  gainNode.gain.setValueAtTime(0.0001, start);
  gainNode.gain.linearRampToValueAtTime(opts.gain, start + 0.006);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, start + opts.duration);

  osc.connect(gainNode);
  gainNode.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + opts.duration + 0.01);
}

function playNoiseBurst(
  ctx: AudioContext,
  opts: {
    duration: number;
    cutoffHz: number;
    gain: number;
    delay?: number;
  }
): void {
  const start = ctx.currentTime + (opts.delay ?? 0);
  const sampleCount = Math.max(1, Math.floor(ctx.sampleRate * opts.duration));
  const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < sampleCount; i++) {
    data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleCount * 0.35));
  }

  const source = ctx.createBufferSource();
  source.buffer = buffer;

  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(opts.cutoffHz, start);
  filter.Q.setValueAtTime(1.4, start);

  const gainNode = ctx.createGain();
  gainNode.gain.setValueAtTime(opts.gain, start);
  gainNode.gain.exponentialRampToValueAtTime(0.0001, start + opts.duration);

  source.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(ctx.destination);
  source.start(start);
}

export function playChessSound(effect: SoundEffect, enabled: boolean): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (effect) {
      case 'move':
        playTone(ctx, {
          freqStart: 220,
          freqEnd: 105,
          duration: 0.065,
          gain: 0.22,
          type: 'triangle',
        });
        playNoiseBurst(ctx, { duration: 0.032, cutoffHz: 900, gain: 0.1 });
        break;

      case 'capture':
        playTone(ctx, {
          freqStart: 300,
          freqEnd: 85,
          duration: 0.085,
          gain: 0.28,
          type: 'triangle',
        });
        playNoiseBurst(ctx, { duration: 0.055, cutoffHz: 1450, gain: 0.22 });
        break;

      case 'castle':
        playTone(ctx, {
          freqStart: 230,
          freqEnd: 110,
          duration: 0.06,
          gain: 0.2,
        });
        playNoiseBurst(ctx, { duration: 0.03, cutoffHz: 950, gain: 0.1 });
        playTone(ctx, {
          freqStart: 260,
          freqEnd: 120,
          duration: 0.06,
          gain: 0.2,
          delay: 0.085,
        });
        playNoiseBurst(ctx, {
          duration: 0.03,
          cutoffHz: 1050,
          gain: 0.1,
          delay: 0.085,
        });
        break;

      case 'check':
        playTone(ctx, {
          freqStart: 560,
          freqEnd: 380,
          duration: 0.12,
          gain: 0.22,
          type: 'sine',
        });
        playTone(ctx, {
          freqStart: 840,
          freqEnd: 560,
          duration: 0.1,
          gain: 0.14,
          type: 'triangle',
          delay: 0.02,
        });
        break;

      case 'promote':
        playTone(ctx, {
          freqStart: 440,
          freqEnd: 440,
          duration: 0.08,
          gain: 0.16,
          type: 'sine',
        });
        playTone(ctx, {
          freqStart: 660,
          freqEnd: 880,
          duration: 0.14,
          gain: 0.2,
          type: 'sine',
          delay: 0.06,
        });
        break;

      case 'gameStart':
        playTone(ctx, {
          freqStart: 392,
          freqEnd: 392,
          duration: 0.08,
          gain: 0.14,
          type: 'sine',
        });
        playTone(ctx, {
          freqStart: 523.25,
          freqEnd: 523.25,
          duration: 0.12,
          gain: 0.16,
          type: 'sine',
          delay: 0.075,
        });
        break;

      case 'win':
        playTone(ctx, {
          freqStart: 523.25,
          freqEnd: 523.25,
          duration: 0.1,
          gain: 0.16,
          type: 'sine',
        });
        playTone(ctx, {
          freqStart: 659.25,
          freqEnd: 659.25,
          duration: 0.1,
          gain: 0.16,
          type: 'sine',
          delay: 0.09,
        });
        playTone(ctx, {
          freqStart: 783.99,
          freqEnd: 783.99,
          duration: 0.22,
          gain: 0.18,
          type: 'sine',
          delay: 0.18,
        });
        break;

      case 'loss':
        playTone(ctx, {
          freqStart: 370,
          freqEnd: 330,
          duration: 0.13,
          gain: 0.16,
          type: 'triangle',
        });
        playTone(ctx, {
          freqStart: 277,
          freqEnd: 220,
          duration: 0.22,
          gain: 0.16,
          type: 'triangle',
          delay: 0.12,
        });
        break;

      case 'draw':
        playTone(ctx, {
          freqStart: 440,
          freqEnd: 440,
          duration: 0.1,
          gain: 0.14,
          type: 'sine',
        });
        playTone(ctx, {
          freqStart: 440,
          freqEnd: 440,
          duration: 0.15,
          gain: 0.14,
          type: 'sine',
          delay: 0.12,
        });
        break;

      case 'illegal':
        playTone(ctx, {
          freqStart: 190,
          freqEnd: 130,
          duration: 0.11,
          gain: 0.18,
          type: 'sawtooth',
        });
        break;
    }
  } catch {
    // Ignore audio context errors on restricted platforms
  }
}
