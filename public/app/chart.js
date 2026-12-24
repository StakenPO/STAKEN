/* Practice chart: a random walk drawn as candles. The price is invented; a practice trade closes by this very price. */
(function () {
  'use strict';
  const BAR = 1500, UP = '#4ADEA8', DOWN = '#FF6B7A', STEP = 0.000021, r5 = (x) => Math.round(x * 1e5) / 1e5;
  const gauss = () => Math.sqrt(-2 * Math.log(1 - Math.random())) * Math.cos(2 * Math.PI * Math.random());
  self.AeraChart = function (box) {
    const cv = document.createElement('canvas'), c = cv.getContext('2d'); cv.setAttribute('aria-hidden', 'true'); box.appendChild(cv);
    let ps = 0, tickAt = 0, burst = null, p = 1.08412, bars = [], left = BAR, lo = 0, hi = 0, last = 0, raf = 0, on = false, trade = null, done = null;
    const bar = () => ({ o: p, h: p, l: p, c: p }), move = () => { p = r5(Math.min(1.12, Math.max(1.05, p + gauss() * STEP * 1.6))); const b = bars[bars.length - 1]; b.c = p; b.h = Math.max(b.h, p); b.l = Math.min(b.l, p); };
    for (let i = 0; i < 160; i++) { bars.push(bar()); for (let k = 0; k < 15; k++) move(); }
    let acc = 0, last0 = 0;
    const api = {
      /* the clock is the caller's: time passes only while the practice is open or a trade is running */
      tick(ms) { tickAt = performance.now(); acc += Math.min(ms, 200); left -= Math.min(ms, 200); while (acc >= 100) { acc -= 100; move(); } if (left <= 0) { left += BAR; bars.push(bar()); if (bars.length > 220) bars.shift(); } },
      open(side, sec, stake) { trade = { side, stake, at: p, t0: Date.now(), ms: sec * 1000 }; done = null; },
      /* result by the price on the screen; an exact tie waits for the next move */
      close() { if (!trade) return null; let n = 0; while (p === trade.at && n++ < 50) move(); const win = trade.side === 'buy' ? p > trade.at : p < trade.at; ps = p; burst = { t: performance.now(), win }; done = { win, at: trade.at, till: Date.now() + 1800, side: trade.side, ms: trade.ms, t1: Date.now(), label: '' }; trade = null; return win; },
      label(t) { if (done) done.label = t; }, reset() { trade = done = null; }, busy: () => !!trade, price: () => p, move: () => (trade ? (p - trade.at) * 40000 : 0),      // semitones for the sound of the chart
     
      show(v) { on = v; if (v && !raf) { last = last0 = 0; ps = p; raf = requestAnimationFrame(frame); } },
    };
    function pill(x, y, text, bg, fg) { c.font = '600 14px Onest,sans-serif'; const w = c.measureText(text).width + 20; x = Math.max(8, Math.min(x, cv.clientWidth - w - 8)); c.fillStyle = bg; c.beginPath(); c.roundRect(x, y - 14, w, 28, 9); c.fill(); c.fillStyle = fg; c.fillText(text, x + 10, y + 5); }
    function frame(t) {
      raf = 0; if (!on) return; raf = requestAnimationFrame(frame);
      const W = cv.clientWidth, H = cv.clientHeight, q = Math.min(2, devicePixelRatio || 1); if (!W || !H) return;
      if (cv.width !== Math.round(W * q) || cv.height !== Math.round(H * q)) { cv.width = Math.round(W * q); cv.height = Math.round(H * q); }
      c.setTransform(q, 0, 0, q, 0, 0); c.clearRect(0, 0, W, H);
      const small = W < 480, bw = small ? 11 : 15, axis = 74, ahead = bw * 4.6, x1 = W - axis - ahead, k = bw / BAR, soon = Math.min(80, Math.max(0, performance.now() - tickAt)), off = (BAR - left + soon) * k, n = Math.ceil(x1 / bw) + 2, seen = bars.slice(-n);
      let a = Infinity, b = -Infinity; for (const s of seen) { a = Math.min(a, s.l); b = Math.max(b, s.h); } if (trade) { a = Math.min(a, trade.at); b = Math.max(b, trade.at); }
      const pad = Math.max((b - a) * 0.16, 0.00015); a -= pad; b += pad;
      const e = last ? 1 - Math.pow(0.02, Math.min(60, t - last) / 1000) : 1; last = t; lo += (a - lo) * e; hi += (b - hi) * e;
      const Y = (v) => 14 + (hi - v) / (hi - lo) * (H - 28), sm = last0 ? 1 - Math.pow(0.0000001, Math.min(60, t - last0) / 1000) : 1; ps = ps ? ps + (p - ps) * sm : p; last0 = t; const yp = Y(ps);
      c.font = '13px Onest,sans-serif'; c.lineWidth = 1;
      const rows = small ? 3 : 6; for (let i = 0; i <= rows; i++) { const y = 14 + i / rows * (H - 28), v = hi - i / rows * (hi - lo); c.strokeStyle = 'rgba(157,178,255,.08)'; c.beginPath(); c.moveTo(0, y); c.lineTo(W - axis, y); c.stroke(); if (Math.abs(y - yp) > 18) { c.fillStyle = '#7E88AC'; c.fillText(v.toFixed(5), W - axis + 8, y + 4); } }
      for (let i = seen.length - 1, x = x1 - off; i >= 0 && x > -bw; i--, x -= bw) {      // x: left edge of the candle, the newest one ends at "now"
        const s = seen[i], sc = i === seen.length - 1 ? ps : s.c, up = sc >= s.o, cx = x + bw * 0.5; c.strokeStyle = c.fillStyle = up ? UP : DOWN; c.globalAlpha = Math.min(1, Math.max(0, (x + 10) / 90));
        c.beginPath(); c.moveTo(cx, Y(s.h)); c.lineTo(cx, Y(s.l)); c.stroke(); const y0 = Y(Math.max(s.o, sc)), h = Math.max(1.5, Math.abs(Y(s.o) - Y(sc))); c.beginPath(); c.roundRect(x + bw * 0.17, y0, bw * 0.66, h, Math.min(2, h / 2)); c.fill();
      }
      c.globalAlpha = 1; const px = x1 + bw * 0.5;
      if (trade) {
        const el = Date.now() - trade.t0, x0 = px - el * k, xe = px + Math.max(0, trade.ms - el) * k, y = Y(trade.at), up = trade.side === 'buy', win = up ? p > trade.at : p < trade.at, col = win ? '74,222,168' : p === trade.at ? '157,178,255' : '255,107,122';
        const g = c.createLinearGradient(0, y, 0, up ? 0 : H); g.addColorStop(0, `rgba(${col},.2)`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x0, up ? 0 : y, xe - x0, up ? y : H - y);
        c.strokeStyle = '#EEF1FF'; c.setLineDash([5, 5]); c.beginPath(); c.moveTo(x0, y); c.lineTo(xe, y); c.moveTo(xe, 0); c.lineTo(xe, H); c.stroke(); c.setLineDash([]);
        c.fillStyle = '#EEF1FF'; c.beginPath(); c.arc(x0, y, 4.5, 0, 7); c.fill(); pill(x0 - 100, y, (up ? '\u2191 ' : '\u2193 ') + trade.stake, '#EEF1FF', '#0B0E1A');
      } else if (done && Date.now() < done.till) {
        const y = Y(done.at), xe = px - (Date.now() - done.t1) * k; c.strokeStyle = done.win ? UP : DOWN; c.setLineDash([5, 5]); c.beginPath(); c.moveTo(xe - done.ms * k, y); c.lineTo(xe, y); c.stroke(); c.setLineDash([]);
        if (done.label) pill(xe - 45, y + (yp < y ? 28 : -28), done.label, done.win ? UP : DOWN, '#0B0E1A');
      }
      c.strokeStyle = 'rgba(157,178,255,.55)'; c.beginPath(); c.moveTo(0, yp); c.lineTo(W - axis, yp); c.stroke();
      const beat = 9 + 2.5 * Math.sin(t / 380); c.fillStyle = 'rgba(157,178,255,.22)'; c.beginPath(); c.arc(px, yp, beat, 0, 7); c.fill();
      if (burst) { const b = (t - burst.t) / 900; if (b >= 1) burst = null; else if (b > 0) for (const d of [0, 0.22]) { const z = Math.max(0, (b - d) / (1 - d)); c.strokeStyle = burst.win ? UP : DOWN; c.globalAlpha = (1 - z) * 0.8; c.lineWidth = 2.5 * (1 - z) + 0.5; c.beginPath(); c.arc(px, yp, 6 + 62 * (1 - Math.pow(1 - z, 3)), 0, 7); c.stroke(); } c.globalAlpha = 1; c.lineWidth = 1; } c.fillStyle = '#EEF1FF'; c.beginPath(); c.arc(px, yp, 4, 0, 7); c.fill();
      c.fillStyle = '#9DB2FF'; c.beginPath(); c.roundRect(W - axis + 2, yp - 12, axis - 4, 24, 7); c.fill(); c.fillStyle = '#0B0E1A'; c.font = '600 13px Onest,sans-serif'; c.fillText(p.toFixed(5), W - axis + 8, yp + 4.5);
    }
    return api;
  };
})();
