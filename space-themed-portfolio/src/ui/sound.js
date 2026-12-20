// Ambient space made with Web Audio (no audio files): a low drone of detuned tones over a
// soft wash of filtered noise, like the hum inside a spacecraft. It thins out and drops in
// pitch as the flight heads into deep space. Off until the visitor turns it on.

export function createSound(button) {
  let ctx = null;
  let master, wash, washFilter, drone, droneFilter, fxBus, noiseBuf;
  let on = false;

  function build() {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const len = ctx.sampleRate * 4;
    const buf = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let last = 0;
      for (let i = 0; i < len; i++) {
        // Brown noise: integrated white noise.
        const w = Math.random() * 2 - 1;
        last = (last + 0.02 * w) / 1.02;
        d[i] = last * 3.2;
      }
    }
    noiseBuf = buf;
    master = ctx.createGain();
    master.gain.value = 0;
    master.connect(ctx.destination);

    // The wash: brown noise through a slowly breathing low-pass filter.
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    washFilter = ctx.createBiquadFilter();
    washFilter.type = 'lowpass';
    washFilter.frequency.value = 520;
    washFilter.Q.value = 0.5;
    wash = ctx.createGain();
    wash.gain.value = 0.32;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.05;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 160;
    lfo.connect(lfoGain).connect(washFilter.frequency);
    src.connect(washFilter).connect(wash).connect(master);

    // The drone: a fifth and an octave, each pair slightly detuned so they beat slowly.
    droneFilter = ctx.createBiquadFilter();
    droneFilter.type = 'lowpass';
    droneFilter.frequency.value = 700;
    drone = ctx.createGain();
    drone.gain.value = 0.11;
    droneFilter.connect(drone).connect(master);
    const tones = [55, 55.4, 82.4, 82.1, 110.2];
    drone.oscs = tones.map((f, i) => {
      const o = ctx.createOscillator();
      o.type = i === 4 ? 'sine' : 'triangle';
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.value = i === 4 ? 0.35 : 0.5;
      o.connect(g).connect(droneFilter);
      o.start();
      return o;
    });

    // Effects (radar pings, pops, blips) go through a long, dark echo.
    fxBus = ctx.createGain();
    fxBus.gain.value = 0.5;
    const echo = ctx.createDelay(2);
    echo.delayTime.value = 0.48;
    const feedback = ctx.createGain();
    feedback.gain.value = 0.4;
    const echoTone = ctx.createBiquadFilter();
    echoTone.type = 'lowpass';
    echoTone.frequency.value = 2200;
    fxBus.connect(master);
    fxBus.connect(echo).connect(echoTone).connect(feedback).connect(echo);
    echoTone.connect(master);

    src.start();
    lfo.start();
  }

  async function toggle() {
    try {
      if (!ctx) build();
      if (ctx.state === 'suspended') await ctx.resume();
      on = !on;
      const now = ctx.currentTime;
      master.gain.cancelScheduledValues(now);
      master.gain.setTargetAtTime(on ? 0.4 : 0, now, 0.5);
    } catch {
      on = false;
    }
    button.setAttribute('aria-pressed', String(on));
    button.setAttribute('aria-label', on ? 'Ambient sound on' : 'Ambient sound off');
    button.querySelector('.sound-label').textContent = on ? 'Sound on' : 'Sound off';
  }

  button.addEventListener('click', toggle);

  const live = () => ctx && on;
  function voice(type) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    g.gain.value = 0.0001;
    o.connect(g).connect(fxBus);
    return [o, g.gain];
  }
  let lastLevel = -1;

  return {
    /** A radar ping when a signal is found. */
    ping() {
      if (!live()) return;
      const t = ctx.currentTime;
      const [o, g] = voice('sine');
      o.frequency.setValueAtTime(1480, t);
      o.frequency.exponentialRampToValueAtTime(1320, t + 1.1);
      g.setValueAtTime(0.0001, t);
      g.exponentialRampToValueAtTime(0.3, t + 0.01);
      g.exponentialRampToValueAtTime(0.0001, t + 1.2);
      o.start(t);
      o.stop(t + 1.3);
    },
    /** Deeper into space the drone drops and the wash thins: a darker, emptier sound. */
    setDistance(km) {
      if (!ctx || !on) return;
      const level = Math.round(Math.min(1, Math.max(0, Math.log10(km / 400) / 7.8)) * 100) / 100;
      if (level === lastLevel) return;
      lastLevel = level;
      const t = ctx.currentTime;
      washFilter.frequency.setTargetAtTime(560 - level * 300, t, 0.5);
      wash.gain.setTargetAtTime(0.34 - level * 0.16, t, 0.5);
      droneFilter.frequency.setTargetAtTime(760 - level * 420, t, 0.5);
      drone.oscs.forEach((o, i) => o.detune.setTargetAtTime(-level * 200 + (i % 2 ? 4 : -4) * level, t, 1.2));
    },
    /** An orb popping: a quick rising blip with a tiny click. */
    pop() {
      if (!live()) return;
      const t = ctx.currentTime;
      const [o, g] = voice('sine');
      o.frequency.setValueAtTime(620 + Math.random() * 260, t);
      o.frequency.exponentialRampToValueAtTime(1700 + Math.random() * 600, t + 0.07);
      g.setValueAtTime(0.0001, t);
      g.exponentialRampToValueAtTime(0.3, t + 0.006);
      g.exponentialRampToValueAtTime(0.0001, t + 0.14);
      o.start(t);
      o.stop(t + 0.16);
      const src = ctx.createBufferSource();
      src.buffer = noiseBuf;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 3200;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.4, t);
      ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
      src.connect(hp).connect(ng).connect(master);
      src.start(t, Math.random() * 2);
      src.stop(t + 0.05);
    },
    /** A soft blip for a click on empty space. */
    blip() {
      if (!live()) return;
      const t = ctx.currentTime;
      const [o, g] = voice('sine');
      o.frequency.setValueAtTime(880 + Math.random() * 220, t);
      o.frequency.exponentialRampToValueAtTime(440, t + 0.18);
      g.setValueAtTime(0.0001, t);
      g.exponentialRampToValueAtTime(0.16, t + 0.01);
      g.exponentialRampToValueAtTime(0.0001, t + 0.22);
      o.start(t);
      o.stop(t + 0.25);
    },
  };
}
