// audio.js — all sound is synthesized with WebAudio: no audio files, no
// network. One job: the ship's ears — thrust hum, scan ping, discovery chime.

export function createAudio() {
  const state = { ctx: null, muted: false, unlocked: false, thrustGain: null, thrustOsc: null };
  function ensure() {
    // No AudioContext before a user gesture: creating one earlier only logs
    // an autoplay warning and stays suspended.
    if (!state.unlocked) return null;
    if (state.ctx) return state.ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    state.ctx = new AC();
    // Continuous low thrust hum, gain driven by the game loop.
    state.thrustOsc = state.ctx.createOscillator();
    state.thrustOsc.type = 'sawtooth';
    state.thrustOsc.frequency.value = 52;
    const filter = state.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    state.thrustGain = state.ctx.createGain();
    state.thrustGain.gain.value = 0;
    state.thrustOsc.connect(filter).connect(state.thrustGain).connect(state.ctx.destination);
    state.thrustOsc.start();
    return state.ctx;
  }
  function blip(freq, dur, type, vol, slideTo) {
    if (state.muted) return;
    const ctx = ensure();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol || 0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }
  return {
    unlock() {
      state.unlocked = true;
      ensure();
    },
    setThrust(on) {
      const ctx = ensure();
      if (!ctx || !state.thrustGain) return;
      state.thrustGain.gain.setTargetAtTime(on && !state.muted ? 0.05 : 0, ctx.currentTime, 0.08);
    },
    scanTick() { blip(880, 0.08, 'sine', 0.06); },
    scanDone() { blip(660, 0.18, 'sine', 0.12, 990); setTimeout(() => blip(990, 0.22, 'sine', 0.1, 1320), 90); },
    discovery() {
      blip(523, 0.16, 'triangle', 0.14);
      setTimeout(() => blip(659, 0.16, 'triangle', 0.14), 110);
      setTimeout(() => blip(784, 0.3, 'triangle', 0.16), 220);
    },
    harvest() { blip(220, 0.07, 'square', 0.04, 330); },
    dock() { blip(392, 0.2, 'sine', 0.12); setTimeout(() => blip(523, 0.3, 'sine', 0.12), 130); },
    alarm() { blip(180, 0.25, 'sawtooth', 0.1, 120); },
    thud() { blip(90, 0.18, 'sine', 0.18, 55); },
    victory() {
      [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.35, 'triangle', 0.15), i * 140));
    },
    toggleMute() {
      state.muted = !state.muted;
      if (state.ctx && state.thrustGain) state.thrustGain.gain.value = 0;
      return state.muted;
    },
  };
}
