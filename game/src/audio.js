// Sound, synthesized live with WebAudio: no audio files, nothing to load.
// A scan chirp, a discovery chime, a pickup blip, a hull thud, and a soft
// engine hum while thrusting. M toggles mute; everything guards against a
// missing AudioContext so the game never depends on sound.

export function createAudio() {
  let ctx = null;
  let muted = false;
  let hum = null;

  function ensure() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain, when = 0) {
    if (muted) return;
    const ac = ensure();
    if (!ac) return;
    const t0 = ac.currentTime + when;
    const osc = ac.createOscillator();
    const g = ac.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain, t0 + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(ac.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  return {
    get muted() {
      return muted;
    },
    toggleMute() {
      muted = !muted;
      if (muted) this.stopHum();
      return muted;
    },
    unlock() {
      ensure();
    },
    scan() {
      tone(520, 0.5, 'sine', 0.12);
      tone(780, 0.4, 'sine', 0.08, 0.12);
    },
    discovery() {
      tone(523, 0.22, 'triangle', 0.14);
      tone(659, 0.22, 'triangle', 0.14, 0.14);
      tone(784, 0.4, 'triangle', 0.16, 0.28);
    },
    pickup() {
      tone(880, 0.14, 'sine', 0.1);
      tone(1174, 0.2, 'sine', 0.08, 0.08);
    },
    thud() {
      tone(90, 0.25, 'sawtooth', 0.16);
    },
    dock() {
      tone(392, 0.18, 'sine', 0.1);
      tone(523, 0.3, 'sine', 0.1, 0.12);
    },
    click() {
      tone(660, 0.07, 'square', 0.05);
    },
    startHum() {
      if (muted || hum) return;
      const ac = ensure();
      if (!ac) return;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(55, ac.currentTime);
      g.gain.setValueAtTime(0.0001, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.035, ac.currentTime + 0.1);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start();
      hum = { osc, g };
    },
    stopHum() {
      if (!hum || !ctx) {
        hum = null;
        return;
      }
      const h = hum;
      hum = null;
      h.g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
      h.osc.stop(ctx.currentTime + 0.12);
    },
  };
}
