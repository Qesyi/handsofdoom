import { config } from '../data/config.js';

// All sounds are synthesized with WebAudio (noise + oscillators), so there are no audio files to load.
// Browsers only allow audio after a user action: call unlock() from a click or key press.
export function createSound() {
  let ctx = null, master = null, noise = null, muted = false, lastImpact = 0, lastCrack = 0, busy = 0;
  const Ctx = globalThis.AudioContext || globalThis.webkitAudioContext;

  function ensure() {
    if (!Ctx) return false;
    if (!ctx) {
      ctx = new Ctx();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : config.fx.volume;
      master.connect(ctx.destination);
      noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return true;
  }

  // Filtered noise with a quick attack and exponential decay. freq may sweep from f0 to f1.
  function burst({ type = 'lowpass', f0, f1 = f0, q = 1, dur, gain, attack = 0.004, rate = 1 }) {
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = noise;
    src.playbackRate.value = rate;
    const filter = ctx.createBiquadFilter();
    filter.type = type; filter.Q.value = q;
    filter.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) filter.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter); filter.connect(g); g.connect(master);
    src.start(t, Math.random() * 0.5, dur + 0.05);
    busy++; src.onended = () => { busy--; };
  }

  // A sine that glides from f0 to f1 (thumps and pings).
  function tone({ wave = 'sine', f0, f1 = f0, dur, gain, delay = 0 }) {
    const t = ctx.currentTime + delay;
    const o = ctx.createOscillator();
    o.type = wave;
    o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(gain, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  let flameNode = null, psyNode = null;
  const SCALE = [0, 2, 4, 7, 9]; // pentatonic: any combo order sounds pleasant

  return {
    unlock() { ensure(); },
    isMuted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : config.fx.volume;
      return muted;
    },
    // Katana "shing": a bright steel scrape that rises fast, a tiny edge click, and a thin metallic ring
    // that rings out on inharmonic partials. len: length of the drawn line (screen fraction); longer = longer ring.
    slash(len = 0.4) {
      if (!ensure()) return;
      const ring = 0.35 + Math.min(0.4, len * 0.5);
      burst({ type: 'highpass', f0: 2500, f1: 9500, q: 0.8, dur: 0.11, gain: 0.32, attack: 0.008 }); // the scrape
      burst({ type: 'highpass', f0: 7000, f1: 7000, q: 0.7, dur: 0.02, gain: 0.35, attack: 0.002 }); // edge click
      const detune = 1 + (Math.random() - 0.5) * 0.04;
      [[2637, 0.13], [3951, 0.10], [5588, 0.07], [7458, 0.045], [9300, 0.03]].forEach(([f, g], i) => {
        tone({ f0: f * detune, dur: ring * (1 - i * 0.12), gain: g, delay: 0.025 + i * 0.004 }); // steel ring
      });
    },
    // something actually broke: a crack plus a low thump, bigger for more pieces
    crack(count) {
      if (!ensure()) return;
      const nowC = ctx.currentTime;
      if (nowC - lastCrack < 0.07) return; // many breaks in a row would stack into noise
      lastCrack = nowC;
      const k = Math.min(1, 0.3 + count / 40);
      burst({ type: 'lowpass', f0: 2400, f1: 300, dur: 0.3, gain: 0.5 * k });
      tone({ f0: 110, f1: 38, dur: 0.3, gain: 0.55 * k });
    },
    // pieces hitting the ground. strength = m/s of speed lost; throttled so a collapse is not ear-splitting.
    impact(strength) {
      if (!ensure()) return;
      const now = ctx.currentTime;
      if (now - lastImpact < 0.035 || busy > 14) return;
      lastImpact = now;
      const s = Math.min(1, strength / 14);
      burst({ type: 'lowpass', f0: 500 + Math.random() * 500, f1: 150, dur: 0.07 + 0.12 * s, gain: 0.06 + 0.3 * s, rate: 0.7 + Math.random() * 0.6 });
      if (s > 0.25) tone({ f0: 90 + Math.random() * 30, f1: 45, dur: 0.14, gain: 0.25 * s });
    },
    // combo ping climbs a scale as the chain grows
    ping(chain) {
      if (!ensure()) return;
      const step = Math.min(chain - 1, 14);
      const semis = SCALE[step % 5] + 12 * Math.floor(step / 5);
      tone({ wave: 'triangle', f0: 523 * Math.pow(2, semis / 12), dur: 0.28, gain: 0.16 });
    },
    // continuous fire roar while the hose is on (fades in and out)
    flame(on) {
      if (!ensure()) return;
      if (!flameNode) {
        const src = ctx.createBufferSource();
        src.buffer = noise; src.loop = true;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass'; bp.frequency.value = 600; bp.Q.value = 0.5;
        const g = ctx.createGain();
        g.gain.value = 0;
        src.connect(bp); bp.connect(g); g.connect(master);
        src.start();
        flameNode = { g, bp };
      }
      const t = ctx.currentTime;
      flameNode.g.gain.setTargetAtTime(on ? 0.3 : 0, t, on ? 0.06 : 0.18);
      flameNode.bp.frequency.setTargetAtTime(on ? 450 + Math.random() * 350 : 350, t, 0.1);
    },
    // a little pop of burning wood
    crackle() {
      if (!ensure() || busy > 14) return;
      burst({ type: 'highpass', f0: 1800 + Math.random() * 4000, dur: 0.02 + Math.random() * 0.05, gain: 0.05 + Math.random() * 0.1, rate: 0.6 + Math.random() * 0.8 });
    },
    // lightning: a sharp electric crack, a low boom, then thunder rolling away
    lightning(pieces = 0) {
      if (!ensure()) return;
      const k = Math.min(1, 0.55 + pieces / 40);
      burst({ type: 'highpass', f0: 1500, f1: 6000, q: 0.6, dur: 0.16, gain: 0.55, attack: 0.002 });
      burst({ type: 'bandpass', f0: 3500, f1: 900, q: 1.2, dur: 0.35, gain: 0.3, attack: 0.002, rate: 1.4 });
      tone({ f0: 160, f1: 40, dur: 0.5, gain: 0.7 * k });
      burst({ type: 'lowpass', f0: 420, f1: 70, dur: 1.5, gain: 0.5 * k, attack: 0.12, rate: 0.5 });
    },
    // earthquake: a long deep rumble with a heavy sub drop
    quake() {
      if (!ensure()) return;
      const d = config.earthquake.duration + 1.2;
      burst({ type: 'lowpass', f0: 180, f1: 45, q: 0.8, dur: d, gain: 0.9, attack: 0.25, rate: 0.35 });
      burst({ type: 'lowpass', f0: 600, f1: 120, q: 0.6, dur: d * 0.7, gain: 0.35, attack: 0.5, rate: 0.6 });
      tone({ f0: 62, f1: 26, dur: d, gain: 0.7 });
    },
    // telekinesis: a soft rising hum while rubble is held
    psychic(on) {
      if (!ensure()) return;
      if (!psyNode) {
        const a = ctx.createOscillator(), b = ctx.createOscillator(), g = ctx.createGain();
        a.type = 'sine'; b.type = 'triangle'; a.frequency.value = 196; b.frequency.value = 199;
        g.gain.value = 0;
        a.connect(g); b.connect(g); g.connect(master);
        a.start(); b.start();
        psyNode = { g, a, b };
      }
      const t = ctx.currentTime;
      psyNode.g.gain.setTargetAtTime(on ? 0.1 : 0, t, on ? 0.15 : 0.2);
      psyNode.a.frequency.setTargetAtTime(on ? 262 : 196, t, 0.8);
      psyNode.b.frequency.setTargetAtTime(on ? 266 : 199, t, 0.8);
    },
    // the whoosh of rubble being thrown
    whoosh(n = 20) {
      if (!ensure()) return;
      burst({ type: 'bandpass', f0: 500, f1: 2600, q: 0.7, dur: 0.45, gain: 0.25 + Math.min(0.3, n / 150), attack: 0.03, rate: 0.9 });
    },
    // the active skill changed: two quick rising notes
    skill() {
      if (!ensure()) return;
      [0, 7].forEach((st, i) => tone({ wave: 'triangle', f0: 440 * Math.pow(2, st / 12), dur: 0.22, gain: 0.2, delay: i * 0.09 }));
    },
    chime() {
      if (!ensure()) return;
      [0, 4, 7, 12].forEach((s, i) => tone({ wave: 'triangle', f0: 523 * Math.pow(2, s / 12), dur: 0.5, gain: 0.18, delay: i * 0.12 }));
    },
  };
}
