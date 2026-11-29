// Tumbleworks sound — every sound is synthesized with WebAudio on the fly.
// No audio files ship with the game, so the entry stays tiny and offline.

export function makeSoundBoard() {
  let ctx = null;
  let enabled = true;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      ctx = new AudioCtx();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freqFrom, freqTo, duration, type, gainValue) {
    const ac = ensureContext();
    if (!ac || !enabled) return;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, ac.currentTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqTo), ac.currentTime + duration);
    gain.gain.setValueAtTime(gainValue, ac.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start();
    osc.stop(ac.currentTime + duration);
  }

  function noiseBurst(duration, gainValue, filterFreq) {
    const ac = ensureContext();
    if (!ac || !enabled) return;
    const length = Math.floor(ac.sampleRate * duration);
    const buffer = ac.createBuffer(1, length, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = ac.createBufferSource();
    source.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ac.createGain();
    gain.gain.value = gainValue;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);
    source.start();
  }

  return {
    unlock() {
      ensureContext();
    },
    setEnabled(value) {
      enabled = value;
    },
    isEnabled() {
      return enabled;
    },
    thud(strength) {
      const s = Math.min(1, strength);
      tone(140, 55, 0.12, 'sine', 0.25 * s + 0.05);
      noiseBurst(0.06, 0.12 * s, 400);
    },
    pop() {
      tone(420, 700, 0.07, 'triangle', 0.12);
    },
    spawn() {
      tone(300, 520, 0.09, 'sine', 0.1);
    },
    boom() {
      noiseBurst(0.5, 0.5, 900);
      tone(90, 30, 0.5, 'sine', 0.5);
    },
    score() {
      tone(523, 523, 0.12, 'triangle', 0.18);
      setTimeout(() => tone(659, 659, 0.12, 'triangle', 0.18), 110);
      setTimeout(() => tone(784, 784, 0.22, 'triangle', 0.2), 220);
    },
    click() {
      tone(800, 800, 0.04, 'square', 0.05);
    },
  };
}
