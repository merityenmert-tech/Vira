/* ============================================================
   VIRA · audio  (WebAudio synth engine, sfx, music)
   ============================================================ */
(function () {
  "use strict";

  const S = {
    ctx: null,
    ready: false,
    musicVol: 0.55,
    sfxVol: 0.8,
    musicOn: true,
    sfxOn: true,
  };

  let master, sfxBus, musicBus;
  let engine = null, drift = null, wind = null;
  let noiseBuf = null;
  let musicTimer = null, musicStep = 0, musicNextTime = 0, musicPlaying = false;

  function makeNoise(ctx) {
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  S.init = () => {
    if (S.ready) {
      if (S.ctx.state === "suspended") S.ctx.resume();
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    S.ctx = ctx;
    noiseBuf = makeNoise(ctx);

    master = ctx.createGain();
    master.gain.value = 0.9;
    master.connect(ctx.destination);

    sfxBus = ctx.createGain();
    sfxBus.gain.value = S.sfxVol;
    sfxBus.connect(master);

    musicBus = ctx.createGain();
    musicBus.gain.value = S.musicVol * 0.5;
    musicBus.connect(master);

    S.ready = true;
    if (musicPlaying) S.startMusic();
  };

  const now = () => S.ctx.currentTime;

  /* ---------------- engine loop ---------------- */
  S.startEngine = () => {
    if (!S.ready || engine) return;
    const ctx = S.ctx;
    const o1 = ctx.createOscillator(); o1.type = "sawtooth";
    const o2 = ctx.createOscillator(); o2.type = "square";
    const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 900; f.Q.value = 5;
    const g = ctx.createGain(); g.gain.value = 0;
    const g2 = ctx.createGain(); g2.gain.value = 0.5;
    o1.connect(f); o2.connect(g2); g2.connect(f);
    f.connect(g); g.connect(sfxBus);
    o1.frequency.value = 55; o2.frequency.value = 27;
    o1.start(); o2.start();

    // drift squeal: band-passed noise
    const dn = ctx.createBufferSource(); dn.buffer = noiseBuf; dn.loop = true;
    const df = ctx.createBiquadFilter(); df.type = "bandpass"; df.frequency.value = 1400; df.Q.value = 2.2;
    const dg = ctx.createGain(); dg.gain.value = 0;
    dn.connect(df); df.connect(dg); dg.connect(sfxBus); dn.start();

    // wind rush
    const wn = ctx.createBufferSource(); wn.buffer = noiseBuf; wn.loop = true;
    const wf = ctx.createBiquadFilter(); wf.type = "highpass"; wf.frequency.value = 700;
    const wg = ctx.createGain(); wg.gain.value = 0;
    wn.connect(wf); wf.connect(wg); wg.connect(sfxBus); wn.start();

    engine = { o1, o2, f, g, dg, wg, df };
  };

  S.stopEngine = () => {
    if (!engine) return;
    try {
      engine.o1.stop(); engine.o2.stop();
      engine.g.gain.value = 0;
    } catch (e) { /* already stopped */ }
    engine = null;
  };

  S.updateEngine = (speed01, rpm01, drifting, slip01) => {
    if (!engine || !S.ready) return;
    const t = now();
    const base = 46 + rpm01 * 180;
    engine.o1.frequency.setTargetAtTime(base, t, 0.05);
    engine.o2.frequency.setTargetAtTime(base * 0.5, t, 0.05);
    engine.f.frequency.setTargetAtTime(500 + speed01 * 2200, t, 0.08);
    engine.g.gain.setTargetAtTime(0.05 + speed01 * 0.05, t, 0.1);
    engine.dg.gain.setTargetAtTime(drifting ? 0.05 + slip01 * 0.1 : 0.0, t, 0.06);
    engine.df.frequency.setTargetAtTime(1200 + slip01 * 900, t, 0.1);
    engine.wg.gain.setTargetAtTime(speed01 * speed01 * 0.06, t, 0.15);
  };

  /* ---------------- one-shots ---------------- */
  function blip(freq, dur, type, vol, slideTo) {
    if (!S.ready || !S.sfxOn) return;
    const ctx = S.ctx, t = now();
    const o = ctx.createOscillator(); o.type = type || "sine";
    const g = ctx.createGain();
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol || 0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(sfxBus);
    o.start(t); o.stop(t + dur + 0.02);
  }

  S.beep = (freq) => blip(freq || 440, 0.18, "square", 0.12);

  S.click = () => blip(880, 0.06, "triangle", 0.08, 520);

  S.playNitro = () => {
    if (!S.ready || !S.sfxOn) return;
    const ctx = S.ctx, t = now();
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.setValueAtTime(600, t);
    f.frequency.exponentialRampToValueAtTime(3200, t + 0.5); f.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.exponentialRampToValueAtTime(0.25, t + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.6);
    src.connect(f); f.connect(g); g.connect(sfxBus);
    src.start(t); src.stop(t + 0.7);
  };

  S.playHit = (strength) => {
    if (!S.ready || !S.sfxOn) return;
    const s = U.clamp(strength || 0.5, 0.1, 1);
    blip(120 + s * 40, 0.22, "sine", 0.3 * s, 40);
    const ctx = S.ctx, t = now();
    const src = ctx.createBufferSource(); src.buffer = noiseBuf;
    const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 500 + s * 900;
    const g = ctx.createGain(); g.gain.setValueAtTime(0.2 * s, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    src.connect(f); f.connect(g); g.connect(sfxBus);
    src.start(t); src.stop(t + 0.2);
  };

  S.playWin = () => {
    const seq = [523, 659, 784, 1046];
    seq.forEach((f, i) => setTimeout(() => blip(f, 0.3, "triangle", 0.16), i * 130));
  };
  S.playLose = () => {
    const seq = [392, 330, 262];
    seq.forEach((f, i) => setTimeout(() => blip(f, 0.35, "triangle", 0.13), i * 160));
  };
  S.playLap = () => blip(880, 0.12, "square", 0.07);

  /* ---------------- music (synthwave loop) ---------------- */
  const BPM = 108;
  const STEP = 60 / BPM / 4; // 16th note

  // A minor progression: Am, F, C, G (2 bars each pattern of 8 steps per chord?)
  const CHORDS = [
    { root: 220.0, notes: [220.0, 261.63, 329.63] }, // Am
    { root: 174.61, notes: [174.61, 220.0, 261.63] }, // F
    { root: 130.81, notes: [130.81, 164.81, 196.0] }, // C
    { root: 196.0, notes: [196.0, 246.94, 293.66] }, // G
  ];

  function playStep(step, t) {
    const ctx = S.ctx;
    const bar = Math.floor(step / 16) % 4; // 4 bars loop
    const s16 = step % 16;
    const chord = CHORDS[bar];

    // kick on every 4th
    if (s16 % 4 === 0) {
      const o = ctx.createOscillator(); o.type = "sine";
      o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.12);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.25);
    }
    // snare on 2 & 4
    if (s16 === 4 || s16 === 12) {
      const src = ctx.createBufferSource(); src.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = 1800;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
      src.connect(f); f.connect(g); g.connect(musicBus); src.start(t); src.stop(t + 0.16);
    }
    // hat on off-beats
    if (s16 % 2 === 1) {
      const src = ctx.createBufferSource(); src.buffer = noiseBuf;
      const f = ctx.createBiquadFilter(); f.type = "highpass"; f.frequency.value = 7000;
      const g = ctx.createGain(); g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      src.connect(f); f.connect(g); g.connect(musicBus); src.start(t); src.stop(t + 0.06);
    }
    // bass arp
    {
      const o = ctx.createOscillator(); o.type = "sawtooth";
      const pattern = [0, 0, 12, 0, 7, 0, 12, 0, 0, 0, 12, 0, 7, 12, 7, 0];
      const semis = pattern[s16];
      o.frequency.value = chord.root * Math.pow(2, (semis - 12) / 12);
      const f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = 500 + (s16 % 4) * 120;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.12, t); g.gain.exponentialRampToValueAtTime(0.001, t + STEP * 2.5);
      o.connect(f); f.connect(g); g.connect(musicBus); o.start(t); o.stop(t + STEP * 3);
    }
    // pad every 8 steps
    if (s16 % 8 === 0) {
      chord.notes.forEach((n, i) => {
        const o = ctx.createOscillator(); o.type = "triangle";
        o.frequency.value = n * (i === 0 ? 1 : 2);
        const g = ctx.createGain();
        const dur = STEP * 8;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.linearRampToValueAtTime(0.035, t + 0.4);
        g.gain.linearRampToValueAtTime(0.0001, t + dur);
        o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + dur + 0.1);
      });
    }
    // lead pluck every bar's 3rd beat
    if (s16 === 6 || s16 === 10) {
      const o = ctx.createOscillator(); o.type = "square";
      o.frequency.value = chord.notes[2] * 2;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.04, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      o.connect(g); g.connect(musicBus); o.start(t); o.stop(t + 0.32);
    }
  }

  function scheduler() {
    if (!S.ready || !musicPlaying) return;
    const ctx = S.ctx;
    while (musicNextTime < ctx.currentTime + 0.12) {
      playStep(musicStep, musicNextTime);
      musicStep++;
      musicNextTime += STEP;
    }
    musicTimer = setTimeout(scheduler, 30);
  }

  S.startMusic = () => {
    musicPlaying = true;
    if (!S.ready || musicTimer) return;
    musicNextTime = S.ctx.currentTime + 0.05;
    musicStep = 0;
    scheduler();
  };

  S.stopMusic = () => {
    musicPlaying = false;
    if (musicTimer) { clearTimeout(musicTimer); musicTimer = null; }
  };

  S.setMusicVolume = (v) => {
    S.musicVol = v;
    if (musicBus) musicBus.gain.value = S.musicOn ? v * 0.5 : 0;
  };
  S.setSfxVolume = (v) => {
    S.sfxVol = v;
    if (sfxBus) sfxBus.gain.value = S.sfxOn ? v : 0;
  };
  S.setMusicOn = (on) => {
    S.musicOn = on;
    if (musicBus) musicBus.gain.value = on ? S.musicVol * 0.5 : 0;
    if (on && musicPlaying) S.startMusic();
  };
  S.setSfxOn = (on) => {
    S.sfxOn = on;
    if (sfxBus) sfxBus.gain.value = on ? S.sfxVol : 0;
    if (!on && engine) engine.g.gain.value = 0;
  };
  S.pause = () => { if (S.ctx && S.ctx.state === "running") S.ctx.suspend(); };
  S.resume = () => {
    if (S.ctx && S.ctx.state === "suspended") S.ctx.resume();
    // avoid a burst of backlogged music notes after a long pause
    if (musicPlaying && S.ctx) musicNextTime = S.ctx.currentTime + 0.1;
  };

  window.Sound = S;
})();
