/* Panel sounds, made on the fly: soft glass tones with a short echo. No audio files. The site uses the same file. */
(function (root) {
  'use strict';
  /* note: [frequency Hz, start s, length s, loudness, colour]; colour: g glass, s soft, k knock */
  const SOUNDS = {
    tap: [[1320, 0, .05, .28, 's']], on: [[784, 0, .07, .4, 's'], [1175, .05, .12, .4, 's']], off: [[1175, 0, .07, .35, 's'], [784, .05, .12, .35, 's']],
    start: [[392, 0, .5, .5, 'g'], [587, .08, .5, .5, 'g'], [880, .16, .9, .55, 'g']], open: [[587, 0, .16, .6, 'k'], [1175, .03, .35, .45, 'g']], tick: [[1568, 0, .045, .3, 's']],
    win: [[659, 0, .5, .6, 'g'], [988, .08, .6, .6, 'g'], [1319, .16, 1.1, .6, 'g']], loss: [[392, 0, .28, .55, 's'], [311, .14, .55, .5, 's']], tie: [[587, 0, .3, .45, 'g'], [587, .16, .5, .4, 'g']],
    complete: [[262, 0, 1.8, .4, 's'], [523, 0, .7, .55, 'g'], [659, .1, .7, .55, 'g'], [784, .2, .7, .55, 'g'], [988, .3, .9, .55, 'g'], [1175, .4, 1, .5, 'g'], [1568, .52, 1.9, .5, 'g'], [2349, .64, 1.6, .22, 'g']],
    over: [[440, 0, .4, .45, 's'], [349, .17, .45, .45, 's'], [262, .36, 1, .5, 's']], end: [[784, 0, .3, .45, 'g'], [523, .1, .7, .5, 'g']], error: [[196, 0, .13, .8, 'k'], [165, .15, .22, .8, 'k']],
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
          if (c === 'k') { const o = tone(f, t, len, v, false, 'triangle'); o.frequency.setValueAtTime(f * 1.5, t); o.frequency.exponentialRampToValueAtTime(f, t + 0.05); }
          else if (c === 's') tone(f, t, len, v, len > 0.2);
          else { tone(f, t, len, v, true); tone(f * 2.01, t, len * 0.5, v * 0.22, true); tone(f * 3.9, t, len * 0.16, v * 0.12, false); }
        }
      } catch (e) { /* ignore */ }
    }
    /* a breath of air when something large moves */
    function whoosh(back) {
      try {
        const s = get(), vol = Math.max(0, Math.min(100, Number(s.volume))) / 100 * 0.34; if (!s.on || !(vol > 0)) return; unlock(); if (!ctx) return; out.gain.value = vol;
        const n = Math.round(ctx.sampleRate * 0.7), b = ctx.createBuffer(1, n, ctx.sampleRate), a = b.getChannelData(0); for (let i = 0; i < n; i++) a[i] = Math.random() * 2 - 1;
        const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime; src.buffer = b; f.type = 'bandpass'; f.Q.value = 1.1;
        f.frequency.setValueAtTime(back ? 1500 : 260, t); f.frequency.exponentialRampToValueAtTime(back ? 240 : 1700, t + 0.45); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(1.3, t + 0.2); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.66);
        src.connect(f); f.connect(g); g.connect(out); src.start(t);
      } catch (e) { /* ignore */ }
    }
    return { play, unlock, whoosh, state: () => (ctx ? ctx.state : 'none') };
  };
  root.PPSound.names = Object.keys(SOUNDS);
})(typeof self !== 'undefined' ? self : globalThis);
