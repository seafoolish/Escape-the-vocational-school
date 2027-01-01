/* =========================================================
   程序化音效（WebAudio，无外部音频文件）
   ========================================================= */
window.Sfx = (function () {
  let ac = null, master = null, sfxGain = null, bgmGain = null, amb = null, ambGain = null, ready = false;

  function init() {
    if (ready) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.6;
    master.connect(ac.destination);
    sfxGain = ac.createGain(); sfxGain.gain.value = 0.8; sfxGain.connect(master);
    bgmGain = ac.createGain(); bgmGain.gain.value = 0.7; bgmGain.connect(master);
    ready = true;
  }

  function now() { return ac.currentTime; }

  function noiseBuf(dur) {
    const n = Math.floor(ac.sampleRate * dur);
    const b = ac.createBuffer(1, n, ac.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  function env(gainNode, t0, attack, decay, peak) {
    gainNode.gain.setValueAtTime(0.0001, t0);
    gainNode.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    gainNode.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  }

  function tone(freq, dur, type, gain, slideTo, delay) {
    if (!ready) return;
    const t0 = now() + (delay || 0);
    const o = ac.createOscillator();
    const g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.15, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g); g.connect(sfxGain);
    o.start(t0); o.stop(t0 + dur + 0.05);
  }

  function noiseBurst(dur, freq, q, gain, type, delay, slideTo) {
    if (!ready) return;
    const t0 = now() + (delay || 0);
    const s = ac.createBufferSource(); s.buffer = noiseBuf(dur + 0.05);
    const f = ac.createBiquadFilter();
    f.type = type || 'lowpass'; f.frequency.setValueAtTime(freq, t0); f.Q.value = q || 1;
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.2, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    s.connect(f); f.connect(g); g.connect(sfxGain);
    s.start(t0); s.stop(t0 + dur + 0.06);
    return s;
  }

  /* ---------------- 背景音乐：片头 CG 后循环播放 ---------------- */
  let music = null, musicGain = null;
  function startMusic() {
    if (!ready || music) return;
    music = document.getElementById('bgmAudio');
    if (!music) return;
    try {
      if (ac.state === 'suspended') ac.resume();
      music.loop = false;
      const src = ac.createMediaElementSource(music);
      musicGain = ac.createGain();
      musicGain.gain.value = 0.0;
      src.connect(musicGain); musicGain.connect(bgmGain);
      const p = music.play();
      if (p && p.catch) p.catch(function () { });
      musicGain.gain.linearRampToValueAtTime(0.6, now() + 1.2);
      let faded = false;
      music.addEventListener('timeupdate', function () {
        if (!faded && isFinite(music.duration) && music.duration - music.currentTime <= 2.5) {
          faded = true;
          const t = now();
          musicGain.gain.cancelScheduledValues(t);
          musicGain.gain.setValueAtTime(musicGain.gain.value, t);
          musicGain.gain.linearRampToValueAtTime(0.0001, t + Math.max(0.3, music.duration - music.currentTime));
        }
      });
    } catch (e) { music = null; }
  }

  /* ---------------- 环境音 ---------------- */
  function startAmbient() {
    if (!ready || amb) return;
    const src = ac.createBufferSource();
    src.buffer = noiseBuf(6); src.loop = true;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 210; lp.Q.value = 0.8;
    ambGain = ac.createGain(); ambGain.gain.value = 0.0;
    src.connect(lp); lp.connect(ambGain); ambGain.connect(bgmGain);
    src.start();
    ambGain.gain.linearRampToValueAtTime(0.10, now() + 3.0);

    // 低频嗡鸣
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = 47;
    const og = ac.createGain(); og.gain.value = 0.0;
    o.connect(og); og.connect(bgmGain); o.start();
    og.gain.linearRampToValueAtTime(0.035, now() + 4.0);
    amb = { src, o, og };
  }

  function setTension(v) {
    if (!ready || !amb) return;
    ambGain.gain.linearRampToValueAtTime(0.08 + v * 0.14, now() + 1.2);
  }

  /* ---------------- 具体音效 ---------------- */
  function setSfx(v) { if (sfxGain) sfxGain.gain.value = Math.max(0, Math.min(1, v)); }
  function setBgm(v) { if (bgmGain) bgmGain.gain.value = Math.max(0, Math.min(1, v)); }
  function getSfx() { return sfxGain ? sfxGain.gain.value : 0.8; }
  function getBgm() { return bgmGain ? bgmGain.gain.value : 0.7; }

  const API = {
    init, startAmbient, startMusic, setTension, setSfx, setBgm, getSfx, getBgm,
    step(run, quiet, surface) {
      const q = quiet ? 0.28 : 1;
      if (run) {
        noiseBurst(0.085, 230 + Math.random() * 110, 0.9, 0.17 * q, 'lowpass');
        tone(62 + Math.random() * 14, 0.11, 'sine', 0.075 * q);
      } else {
        noiseBurst(0.075, (quiet ? 190 : 280) + Math.random() * 100, 0.9, 0.095 * q, 'lowpass');
        tone(72 + Math.random() * 16, 0.09, 'sine', 0.05 * q);
      }
      if (surface === 'concrete') {
        noiseBurst(0.05, 1400 + Math.random() * 400, 1.2, 0.018 * q, 'bandpass');
      }
    },
    land(strength) {
      const p = Math.min(0.22, 0.08 + (strength || 4) * 0.03);
      tone(58, 0.16, 'sine', p, 32);
      noiseBurst(0.13, 300, 0.8, p * 0.85, 'lowpass');
    },
    jump() {
      noiseBurst(0.07, 200, 0.9, 0.055, 'lowpass');
      tone(80, 0.07, 'sine', 0.03);
    },
    door() {
      // 门轴吱呀
      const t0 = now();
      const o = ac.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(180, t0);
      o.frequency.linearRampToValueAtTime(320, t0 + 0.35);
      o.frequency.linearRampToValueAtTime(140, t0 + 0.7);
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 6;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.10, t0 + 0.06);
      g.gain.linearRampToValueAtTime(0.02, t0 + 0.5);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.85);
      o.connect(f); f.connect(g); g.connect(sfxGain); o.start(t0); o.stop(t0 + 0.9);
      noiseBurst(0.5, 1200, 0.7, 0.05, 'bandpass');
    },
    locked() {
      noiseBurst(0.16, 320, 1.2, 0.22, 'lowpass');
      tone(96, 0.22, 'square', 0.045, 70);
      noiseBurst(0.1, 2400, 2, 0.05, 'bandpass', 0.05);
    },
    pickup() {
      tone(720, 0.14, 'sine', 0.10, 1080);
      tone(1080, 0.22, 'sine', 0.05, 1440, 0.07);
    },
    drinkMonster() {
      if (!ready) return;
      tone(1650, 0.06, 'square', 0.025, 900, 0);
      noiseBurst(0.28, 4200, 1.4, 0.07, 'bandpass', 0, 2600);
      [0.34, 0.54, 0.74].forEach(d => {
        tone(180, 0.10, 'sine', 0.05, 110, d);
        noiseBurst(0.08, 320, 1, 0.04, 'lowpass', d);
      });
      noiseBurst(0.30, 900, 0.8, 0.022, 'bandpass', 1.0, 500);
    },
    ui() { tone(520, 0.06, 'square', 0.05); },
    notify() {
      tone(1046.5, 0.14, 'sine', 0.11);
      tone(1568.0, 0.30, 'sine', 0.10, null, 0.13);
      tone(2093.0, 0.22, 'sine', 0.04, null, 0.13);
    },
    chalk() { noiseBurst(0.18, 3200, 2.5, 0.07, 'bandpass'); noiseBurst(0.12, 2400, 2.5, 0.05, 'bandpass', 0.14); },
    flicker() {
      noiseBurst(0.05, 5200, 1.5, 0.05, 'highpass');
      tone(100, 0.06, 'square', 0.03, 90);
    },
    power() {
      noiseBurst(0.7, 90, 1, 0.25, 'lowpass');
      tone(50, 1.6, 'sawtooth', 0.05, 120);
      tone(60, 1.8, 'sine', 0.06, 60, 0.1);
      noiseBurst(0.4, 3800, 3, 0.06, 'bandpass', 0.2);
    },
    sting() {
      if (!ready) return;
      noiseBurst(0.9, 5600, 0.6, 0.30, 'highpass');
      const t0 = now();
      [0, 0.06, 0.13].forEach((d, i) => {
        const o = ac.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(820 - i * 120, t0 + d);
        o.frequency.exponentialRampToValueAtTime(120, t0 + d + 0.9);
        const g = ac.createGain();
        g.gain.setValueAtTime(0.0001, t0 + d);
        g.gain.exponentialRampToValueAtTime(0.10, t0 + d + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + d + 0.95);
        o.connect(g); g.connect(sfxGain); o.start(t0 + d); o.stop(t0 + d + 1.0);
      });
      tone(48, 1.4, 'sine', 0.14);
    },
    whisper() {
      noiseBurst(1.4, 1500, 3.5, 0.09, 'bandpass', 0, 700);
      noiseBurst(1.1, 900, 4, 0.07, 'bandpass', 0.25, 2200);
    },
    flush() {
      if (!ready) return;
      noiseBurst(1.6, 1800, 0.7, 0.14, 'bandpass', 0, 500);
      noiseBurst(0.5, 600, 1.2, 0.08, 'lowpass', 0.1);
      tone(180, 0.6, 'sine', 0.03, 90, 0.2);
    },
    creak() {
      noiseBurst(1.1, 420, 4, 0.05, 'bandpass', 0, 700);
    },
    heartbeat() {
      tone(52, 0.18, 'sine', 0.16, 40);
      tone(48, 0.22, 'sine', 0.11, 36, 0.26);
    },
    breathe() { noiseBurst(1.0, 700, 0.8, 0.045, 'bandpass'); },
    buffalo() {
      // 留级的人出现：低沉的水牛叫声
      if (!ready) return;
      const t0 = now();
      const o = ac.createOscillator(); o.type = 'sawtooth';
      o.frequency.setValueAtTime(118, t0);
      o.frequency.exponentialRampToValueAtTime(72, t0 + 0.55);
      o.frequency.exponentialRampToValueAtTime(96, t0 + 1.12);
      const lfo = ac.createOscillator(); lfo.type = 'sine'; lfo.frequency.value = 5.4;
      const lfoG = ac.createGain(); lfoG.gain.value = 7;
      lfo.connect(lfoG); lfoG.connect(o.frequency);
      const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 430; f.Q.value = 2.6;
      const g = ac.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.30, t0 + 0.09);
      g.gain.setValueAtTime(0.27, t0 + 0.68);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.5);
      o.connect(f); f.connect(g); g.connect(sfxGain);
      o.start(t0); o.stop(t0 + 1.55);
      lfo.start(t0); lfo.stop(t0 + 1.55);
      noiseBurst(1.15, 360, 1.1, 0.07, 'bandpass', 0.04, 190);
      tone(58, 1.25, 'sine', 0.10, 46, 0.05);
    },
    gate() {
      noiseBurst(1.4, 180, 0.8, 0.22, 'lowpass');
      tone(70, 1.8, 'sawtooth', 0.06, 44);
      noiseBurst(0.9, 2600, 2, 0.05, 'bandpass', 0.4);
    },
    sign() { tone(1200, 0.1, 'square', 0.04); tone(900, 0.12, 'square', 0.03, 600, 0.1); },
    resume() { if (ac && ac.state === 'suspended') ac.resume(); }
  };
  return API;
})();
