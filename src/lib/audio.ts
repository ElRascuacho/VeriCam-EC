let audioCtx: AudioContext | null = null;
let lastBeepAt = 0;

/**
 * Sintetiza una alerta sonora táctica breve vía Web Audio API sin archivos externos.
 */
export function playTacticalBeep(type: 'intrusion' | 'sealed' | 'corrupted' = 'intrusion') {
  const now = Date.now();
  if (type === 'intrusion' && now - lastBeepAt < 1800) return;
  lastBeepAt = now;

  try {
    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextCtor) return;
    if (!audioCtx) audioCtx = new AudioContextCtor();
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume();
    }

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    const t = audioCtx.currentTime;
    if (type === 'intrusion') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(880, t);
      osc.frequency.setValueAtTime(660, t + 0.08);
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.start(t);
      osc.stop(t + 0.22);
    } else if (type === 'sealed') {
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, t);
      osc.frequency.setValueAtTime(930, t + 0.08);
      gain.gain.setValueAtTime(0.045, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      osc.start(t);
      osc.stop(t + 0.24);
    } else {
      osc.type = 'square';
      osc.frequency.setValueAtTime(280, t);
      osc.frequency.setValueAtTime(190, t + 0.14);
      gain.gain.setValueAtTime(0.06, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.32);
      osc.start(t);
      osc.stop(t + 0.32);
    }
  } catch {
    // Ignore autoplay audio restrictions silently
  }
}
