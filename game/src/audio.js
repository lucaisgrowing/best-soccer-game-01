// Golden Boot Derby — all sounds are WebAudio synthesis, no audio files.
// The context is created lazily on the first user gesture; shot and
// self-test modes never unlock it, so screenshots stay silent.
export function createAudio() {
  let context = null;
  let master = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return null;
    context = new Ctor();
    master = context.createGain();
    master.gain.value = 0.35;
    master.connect(context.destination);
    return context;
  }

  function unlock() {
    const ctx = ensure();
    if (ctx && ctx.state === 'suspended') void ctx.resume();
  }

  function tone(freqStart, freqEnd, seconds, type, gainValue, when) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + (when || 0);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + seconds);
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noise(seconds, filterFreq, gainValue) {
    const ctx = ensure();
    if (!ctx || muted) return;
    const t0 = ctx.currentTime;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 0.8;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainValue, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(t0);
  }

  return {
    unlock,
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.35;
      return muted;
    },
    isMuted() { return muted; },
    // Ball struck: a short sine drop, 160 Hz down to 60 Hz.
    kick() { tone(160, 60, 0.12, 'sine', 0.5); },
    // Whistle: two-tone square, short for a restart, long for full time.
    whistle(long) {
      tone(2200, 2200, 0.22, 'square', 0.16);
      tone(2600, 2600, 0.22, 'square', 0.16, 0.26);
      if (long) tone(2200, 2200, 0.5, 'square', 0.16, 0.55);
    },
    // Crowd cheer: filtered noise swelling for a second and a half.
    goalCheer() { noise(1.5, 900, 0.5); },
    // Ball bouncing off a boot or the woodwork.
    bounce() { tone(320, 180, 0.07, 'triangle', 0.3); },
    // UI click.
    click() { tone(800, 800, 0.05, 'sine', 0.25); },
    // Keeper's glove: a low thud.
    save() { tone(140, 70, 0.18, 'sine', 0.5); },
  };
}
