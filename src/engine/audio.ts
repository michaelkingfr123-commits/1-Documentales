// Subtle procedural documentary SFX (zero harsh beeps — filtered noise & muted mechanical thuds)
// + Spanish Web Speech narrator + real MP3/WAV voiceover playback controller.

export type SfxKind = 'pin' | 'paper' | 'type' | 'marker' | 'stamp' | 'whoosh' | 'boom';

class DocumentaryAudioEngine {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.noiseBuffer && this.ctx) {
      const sr = this.ctx.sampleRate;
      const buf = this.ctx.createBuffer(1, sr * 0.6, sr);
      const data = buf.getChannelData(0);
      // Deterministic pink-ish noise for tactile paper/stamp/whoosh SFX
      let seed = 133791;
      let b0 = 0;
      let b1 = 0;
      for (let i = 0; i < data.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        const white = (seed / 4294967296) * 2 - 1;
        b0 = 0.92 * b0 + white * 0.08;
        b1 = 0.72 * b1 + white * 0.28;
        data[i] = (b0 + b1) * 0.6;
      }
      this.noiseBuffer = buf;
    }
    return this.ctx;
  }

  public playSfx(kind: SfxKind): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.noiseBuffer) return;
    const now = ctx.currentTime;

    if (kind === 'pin' || kind === 'type') {
      // Soft wooden/mechanical click (filtered short noise impulse, never a sine beep)
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = kind === 'pin' ? 1450 : 2100;
      filter.Q.value = 2.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(kind === 'pin' ? 0.14 : 0.08, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.032);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now, 0, 0.04);
    } else if (kind === 'paper') {
      // Tactile paper card drop/slide on felt board
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(750, now);
      filter.frequency.exponentialRampToValueAtTime(340, now + 0.14);
      filter.Q.value = 0.9;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.14, now + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now, 0.05, 0.18);
    } else if (kind === 'marker') {
      // Soft felt-tip marker stroke on paper
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'highpass';
      filter.frequency.value = 1600;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.06, now + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now, 0.12, 0.24);
    } else if (kind === 'stamp' || kind === 'boom') {
      // Heavy dull rubber-stamp thud / low documentary hit
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const startFreq = kind === 'stamp' ? 118 : 74;
      const dur = kind === 'stamp' ? 0.18 : 0.45;
      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + dur);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(kind === 'stamp' ? 0.28 : 0.22, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 240;

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } else if (kind === 'whoosh') {
      // Soft air whip-pan whoosh
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(220, now);
      filter.frequency.exponentialRampToValueAtTime(680, now + 0.1);
      filter.frequency.exponentialRampToValueAtTime(190, now + 0.26);
      filter.Q.value = 1.4;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start(now, 0, 0.3);
    }
  }
}

export const audioEngine = new DocumentaryAudioEngine();

export function speakSpanishBeat(text: string): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const esVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith('es-es')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('es-mx')) ||
      voices.find((v) => v.lang.toLowerCase().startsWith('es'));
    if (esVoice) utterance.voice = esVoice;
    utterance.lang = esVoice?.lang || 'es-ES';
    utterance.rate = 0.94;
    utterance.pitch = 0.88;
    window.speechSynthesis.speak(utterance);
  } catch {
    // Ignore speech synthesis errors in restricted sandboxes
  }
}

export function stopSpanishSpeech(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // Ignore
  }
}

export async function decodeAudioFile(
  file: File
): Promise<{ buffer: AudioBuffer; url: string; durationSec: number }> {
  const url = URL.createObjectURL(file);
  const arrayBuf = await file.arrayBuffer();
  const AC =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const ctx = new AC();
  try {
    const buffer = await ctx.decodeAudioData(arrayBuf.slice(0));
    return { buffer, url, durationSec: buffer.duration };
  } finally {
    ctx.close().catch(() => {});
  }
}
