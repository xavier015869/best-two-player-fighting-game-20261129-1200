/* audio.js — synthesized sound effects with the Web Audio API.
   No audio files: every sound is built from oscillators and filtered noise. */
(function () {
  'use strict';

  var ctx = null;
  var master = null;
  var muted = false;

  function ensureContext() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.35;
      master.connect(ctx.destination);
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freqStart, freqEnd, duration, type, volume, delay) {
    if (muted) return;
    var ac = ensureContext();
    if (!ac) return;
    var t0 = ac.currentTime + (delay || 0);
    var osc = ac.createOscillator();
    var gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freqStart, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t0 + duration);
    gain.gain.setValueAtTime(volume || 0.5, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function noiseBurst(duration, volume, filterFreq, delay) {
    if (muted) return;
    var ac = ensureContext();
    if (!ac) return;
    var t0 = ac.currentTime + (delay || 0);
    var len = Math.max(1, Math.floor(ac.sampleRate * duration));
    var buffer = ac.createBuffer(1, len, ac.sampleRate);
    var data = buffer.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ac.createBufferSource();
    src.buffer = buffer;
    var filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 1200;
    var gain = ac.createGain();
    gain.gain.setValueAtTime(volume || 0.5, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(t0);
  }

  // Named effects used by game.js and fighter.js.
  window.Sfx = {
    unlock: function () { ensureContext(); },
    toggleMute: function () { muted = !muted; return muted; },
    swing: function () { noiseBurst(0.09, 0.25, 2400); },
    jabHit: function () { tone(180, 60, 0.10, 'square', 0.5); noiseBurst(0.07, 0.4, 1600); },
    heavyHit: function () { tone(120, 40, 0.18, 'square', 0.7); noiseBurst(0.14, 0.6, 900); },
    specialHit: function () {
      tone(320, 50, 0.28, 'sawtooth', 0.6);
      noiseBurst(0.22, 0.55, 2000);
      tone(90, 30, 0.3, 'sine', 0.7, 0.02);
    },
    block: function () { tone(700, 500, 0.06, 'triangle', 0.35); },
    jump: function () { tone(260, 520, 0.12, 'sine', 0.25); },
    land: function () { noiseBurst(0.05, 0.2, 700); },
    roundBell: function () {
      tone(880, 880, 0.5, 'sine', 0.5);
      tone(1320, 1320, 0.5, 'sine', 0.25, 0.02);
    },
    ko: function () {
      tone(220, 30, 0.7, 'sawtooth', 0.7);
      noiseBurst(0.5, 0.7, 600);
      tone(60, 25, 0.8, 'sine', 0.8, 0.05);
    },
    select: function () { tone(520, 780, 0.09, 'triangle', 0.4); }
  };
})();
