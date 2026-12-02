// Synthesised WebAudio sound effects. No audio files: every sound is built
// from oscillators and noise buffers. The context is created lazily on the
// first user gesture (browsers block audio before that) and every call is
// guarded so a missing AudioContext can never break the game.
export function createAudio() {
  let ctx = null;
  let muted = false;
  let noiseBuffer = null;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      return ctx;
    }
    try {
      const AudioContext =
        window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      ctx = new AudioContext();
      const length = Math.floor(ctx.sampleRate * 0.4);
      noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1;
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function unlock() {
    ensure();
  }

  function tone(freq, duration, type, volume, slideTo) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    try {
      const osc = ac.createOscillator();
      const gain = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ac.currentTime);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(20, slideTo),
          ac.currentTime + duration,
        );
      }
      gain.gain.setValueAtTime(volume, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
      osc.connect(gain).connect(ac.destination);
      osc.start();
      osc.stop(ac.currentTime + duration + 0.02);
    } catch {
      // Sound is decoration; never let it break the game.
    }
  }

  function noise(duration, volume, filterFreq) {
    if (muted) return;
    const ac = ensure();
    if (!ac || !noiseBuffer) return;
    try {
      const src = ac.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = ac.createGain();
      gain.gain.setValueAtTime(volume, ac.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + duration);
      src.connect(filter).connect(gain).connect(ac.destination);
      src.start();
      src.stop(ac.currentTime + duration + 0.02);
    } catch {
      // Sound is decoration; never let it break the game.
    }
  }

  function shoot() {
    tone(720, 0.07, 'square', 0.05, 320);
  }

  function explosion(big) {
    noise(big ? 0.5 : 0.28, big ? 0.28 : 0.18, big ? 900 : 1400);
    tone(big ? 120 : 170, big ? 0.4 : 0.22, 'sawtooth', 0.12, 40);
  }

  function hit() {
    noise(0.3, 0.25, 700);
    tone(220, 0.3, 'sawtooth', 0.16, 50);
  }

  function shard(combo) {
    const step = Math.min(combo || 0, 12);
    tone(520 * Math.pow(1.059, step), 0.12, 'sine', 0.12, 1040);
  }

  function graze() {
    tone(1400, 0.06, 'sine', 0.06, 1800);
  }

  function dash() {
    noise(0.18, 0.14, 2600);
    tone(300, 0.16, 'sine', 0.08, 900);
  }

  function wave() {
    tone(440, 0.12, 'triangle', 0.12);
    setTimeout(() => tone(660, 0.16, 'triangle', 0.12), 110);
  }

  function gameOver() {
    tone(392, 0.25, 'triangle', 0.14, 300);
    setTimeout(() => tone(311, 0.25, 'triangle', 0.14, 240), 220);
    setTimeout(() => tone(233, 0.5, 'triangle', 0.14, 120), 440);
  }

  function power() {
    tone(523, 0.1, 'square', 0.08);
    setTimeout(() => tone(784, 0.14, 'square', 0.08), 90);
  }

  function toggleMute() {
    muted = !muted;
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return {
    unlock,
    shoot,
    explosion,
    hit,
    shard,
    graze,
    dash,
    wave,
    gameOver,
    power,
    toggleMute,
    isMuted,
  };
}
