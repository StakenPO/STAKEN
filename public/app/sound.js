/* Panel sounds, made on the fly: soft glass tones with a short echo. No audio files. The site uses the same file. */
(function (root) {
  'use strict';
  /* Only results have a sound: a trade won or lost, a session won or lost. note: [frequency Hz, start s, length s, loudness, colour]; colour: g glass, s soft */
  const SOUNDS = {
    win: [[659, 0, .5, .6, 'g'], [988, .08, .6, .6, 'g'], [1319, .16, 1.1, .6, 'g']], loss: [[392, 0, .28, .55, 's'], [311, .14, .55, .5, 's']],
    complete: [[262, 0, 1.8, .4, 's'], [523, 0, .7, .55, 'g'], [659, .1, .7, .55, 'g'], [784, .2, .7, .55, 'g'], [988, .3, .9, .55, 'g'], [1175, .4, 1, .5, 'g'], [1568, .52, 1.9, .5, 'g'], [2349, .64, 1.6, .22, 'g']],
    over: [[440, 0, .4, .45, 's'], [349, .17, .45, .45, 's'], [262, .36, 1, .5, 's']],
  };
  root.PPSound = function (get) {                     // get() -> { on, volume 0..100 }
    let ctx = null, out = null, wet = null;
    function unlock() {                               // must run inside a user gesture
      try {
        if (!ctx) {
          const AC = root.AudioContext || root.webkitAudioContext; if (!AC) return;
          ctx = new AC(); out = ctx.createGain(); const comp = ctx.createDynamicsCompressor(); out.connect(comp); comp.connect(ctx.destination);
          wet = ctx.createGain(); wet.gain.value = 0.32; const d = ctx.createDelay(1), fb = ctx.createGain(), lp = ctx.createBiquadFilter(); d.delayTime.value = 0.17; fb.gain.value = 0.34; lp.type = 'lowpass'; lp.frequency.value = 2600;
          wet.connect(d); d.connect(lp); lp.connect(fb); fb.connect(d); lp.connect(out);
        }
        if (ctx.state === 'suspended') ctx.resume();
      } catch (e) { /* no audio available */ }
    }
    function tone(f, at, len, vol, echo, type) {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type || 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, at + len);
      o.connect(g); g.connect(out); if (echo) g.connect(wet); o.start(at); o.stop(at + len + 0.03); return o;
    }
    /* up: how many steps higher, so every next win of a session rings above the last one */
    function play(name, up) {
      try {
        const s = get(), list = SOUNDS[name], vol = Math.max(0, Math.min(100, Number(s.volume))) / 100 * 0.34; if (!s.on || !list || !(vol > 0)) return;
        unlock(); if (!ctx) return; out.gain.value = vol; const t0 = ctx.currentTime + 0.01, k = Math.pow(2, Math.min(5, up || 0) * 2 / 12);
        for (const [f0, st, len, v, c] of list) {
          const f = f0 * k, t = t0 + st;
          if (c === 's') tone(f, t, len, v, len > 0.2);
          else { tone(f, t, len, v, true); tone(f * 2.01, t, len * 0.5, v * 0.22, true); tone(f * 3.9, t, len * 0.16, v * 0.12, false); }
        }
      } catch (e) { /* ignore */ }
    }
    /* the chart while a trade is open: a faint drop, higher when the price is above the entry and lower when below */
    function price(step) {
      try { const s = get(), vol = Math.max(0, Math.min(100, Number(s.volume))) / 100 * 0.34; if (!s.on || !(vol > 0)) return; unlock(); if (!ctx) return; out.gain.value = vol; tone(740 * Math.pow(2, Math.max(-9, Math.min(9, step)) / 12), ctx.currentTime + 0.01, 0.09, 0.22, true); } catch (e) { /* ignore */ }
    }
    return { play, unlock, price, state: () => (ctx ? ctx.state : 'none') };
  };
  root.PPSound.names = Object.keys(SOUNDS);
})(typeof self !== 'undefined' ? self : globalThis);
