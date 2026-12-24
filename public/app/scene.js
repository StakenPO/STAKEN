/* AERA – the orbit: the stake stands in the centre, one glass lens per trade travels around it in 3D.
 * Far lenses pass behind the number, near ones in front. The current trade is the front lens; while it runs, a beam
 * goes once around the orbit in exactly the time of the trade. When the goal is reached the orbit turns to face the
 * viewer and closes into a ring. Plain Canvas 2D; it draws only while something moves. */
(function (root) {
  'use strict';

  const W = 340, H = 240, CX = W / 2, TAU = Math.PI * 2, F = 430;
  const MOON = [238, 241, 255], ICE = [157, 178, 255], WIN = [74, 222, 168], LOSS = [255, 107, 122], DIM = [92, 102, 140], INK = [11, 14, 26];
  const COL = { idle: ICE, next: MOON, run: MOON, win: WIN, loss: LOSS, off: DIM };
  const rgba = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.max(0, Math.min(1, a))})`;
  const lerp = (a, b, k) => a + (b - a) * k, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  const lerp3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  const font = (w, px) => `${w} ${px}px Onest,"Segoe UI",system-ui,sans-serif`;

  /* fluid: the canvas follows the width of its container (used on the site) */
  function create(opt) {
    const fluid = !!(opt && opt.fluid);
    const cv = document.createElement('canvas');
    cv.style.cssText = fluid ? 'display:block;width:100%;height:auto' : `display:block;width:${W}px;height:${H}px`;
    cv.setAttribute('role', 'img');
    const g = cv.getContext('2d');
    let dpr = 0, model = null, sig = '', calm = false, raf = 0, last = 0, hover = -1, mx = 0, my = 0, spots = [];
    const v = { rot: -2.2, pitch: 0.16, roll: 0.02, ring: 0, prog: 0, beam: 0, num: 0, tx: 0, ty: 0, flash: 0 };
    let lenses = [];
    const cy = () => lerp(102, 120, v.ring);

    function size() {
      const d = clamp((root.devicePixelRatio || 1) * (cv.currentCSSZoom || 1), 1, 3) * (fluid && cv.clientWidth ? cv.clientWidth / W : 1);
      if (d === dpr) return false;
      dpr = d; cv.width = Math.round(W * d); cv.height = Math.round(H * d);
      return true;
    }

    /* a = 0 is the point nearest to the viewer; positive angles run to the right */
    function at(a) {
      const R = lerp(126, 108, v.ring), p = v.pitch + v.ty, y0 = Math.cos(a) * R;
      const x = Math.sin(a) * R, y = y0 * Math.sin(p), z = -y0 * Math.cos(p) + x * v.tx, s = F / (F + z), r = v.roll;
      const X = x * s, Y = y * s;
      return { x: CX + X * Math.cos(r) - Y * Math.sin(r), y: cy() + X * Math.sin(r) + Y * Math.cos(r), s, d: clamp((s - 0.78) / 0.6, 0, 1), near: Math.cos(a) >= 0 };
    }

    /* the orbit line and the beam, one half at a time so the number can stand between them */
    /* lines are mixed with the background instead of being transparent: short segments then join without dots */
    const over = (c, a) => rgba(lerp3([15, 19, 40], c, clamp(a, 0, 1)), 1);
    const half = (from, to, near) => {      // one continuous line over the visible part of this half
      let pen = false; g.beginPath();
      for (let i = 0; i <= 90; i++) { const a = lerp(from, to, i / 90) * TAU, p = at(a); if (p.near !== near) { pen = false; continue; } if (pen) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); pen = true; }
      g.stroke();
    };
    function path(near) {
      const N = 120, end = v.prog;
      if (v.ring < 0.98) for (let i = 0; i < N; i++) {
        const a0 = (i / N) * TAU, a1 = ((i + 1.15) / N) * TAU, p = at(a0), q = at(a1);
        if (at((a0 + a1) / 2).near !== near) continue;
        g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y);
        g.lineWidth = lerp(0.8, 1.5, p.d); g.strokeStyle = over(ICE, lerp(0.16, 0.42, p.d) * (1 - v.ring)); g.stroke();
      }
      if (v.beam > 0.01 && end > 0.002) {
        g.lineWidth = 7; g.strokeStyle = rgba(ICE, 0.1 * v.beam); half(0, end, near);
        for (let i = 0; i < N && i / N < end; i++) {
          const a0 = (i / N) * TAU, a1 = Math.min(end, (i + 1.15) / N) * TAU, p = at(a0), q = at(a1);
          if (at((a0 + a1) / 2).near !== near) continue;
          const tail = 0.45 + 0.55 * Math.pow(clamp(1 - (end - i / N) / 0.45, 0, 1), 2);
          g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y);
          g.lineWidth = 2.2 * p.s; g.strokeStyle = over(MOON, v.beam * tail * lerp(0.7, 1, p.d)); g.stroke();
        }
      }
      if (v.ring > 0.01 && !near) {
        const c = model.tone === 'r' ? LOSS : WIN, k = v.ring, R = 108, y = cy(), sq = Math.sin(v.pitch + v.ty);
        const loop = (rr) => { g.beginPath(); g.ellipse(CX, y, rr, rr * sq, v.roll, 0, TAU); };
        let q = g.createRadialGradient(CX, y, R * 0.55, CX, y, R);      // a shallow glass bowl inside the ring
        q.addColorStop(0, rgba(c, 0)); q.addColorStop(0.86, rgba(c, 0.07 * k)); q.addColorStop(1, rgba(c, (0.24 + 0.3 * v.flash) * k));
        g.fillStyle = q; loop(R); g.fill();
        for (const [w, a] of [[26, 0.035], [14, 0.07], [8, 0.1]]) { g.lineWidth = w * (1 + v.flash); g.strokeStyle = rgba(c, a * k); loop(R); g.stroke(); }
        q = g.createLinearGradient(CX - R, y - R, CX + R * 0.8, y + R);
        q.addColorStop(0, rgba(MOON, k)); q.addColorStop(0.22, rgba(lerp3(c, MOON, 0.35), k)); q.addColorStop(0.55, rgba(c, 0.55 * k)); q.addColorStop(0.85, rgba(c, k)); q.addColorStop(1, rgba(lerp3(c, MOON, 0.6), k));
        g.lineWidth = 3.4; g.strokeStyle = q; loop(R); g.stroke();
      }
      if (v.beam > 0.01 && end > 0.004 && end < 0.998) {
        const p = at(end * TAU);
        if (p.near === near) {
          const r = 13 * p.s, gr = g.createRadialGradient(p.x, p.y, 0, p.x, p.y, r);
          gr.addColorStop(0, rgba([255, 255, 255], v.beam)); gr.addColorStop(0.2, rgba(MOON, 0.85 * v.beam)); gr.addColorStop(0.45, rgba(ICE, 0.28 * v.beam)); gr.addColorStop(1, rgba(ICE, 0));
          g.fillStyle = gr; g.beginPath(); g.arc(p.x, p.y, r, 0, TAU); g.fill();
        }
      }
    }

    function lens(p, l, i) {
      const n = lenses.length, base = clamp(22 - n * 0.55, 10.5, 17.5), r = (base * Math.pow(p.s, 1.35) * (1 + 0.16 * l.k) + l.up * 3) * (1 - v.ring);
      if (r < 0.7) return;
      const { x } = p, y = p.y - l.up * 5, d = p.d, c = l.c, k = l.k, a = lerp(0.42 + 0.4 * k, 1, Math.pow(d, 0.7));
      const disc = (rr) => { g.beginPath(); g.arc(x, y, rr, 0, TAU); };
      let q;
      if (k > 0.3) {      // a lit lens throws a little light around itself
        q = g.createRadialGradient(x, y, r * 0.8, x, y, r * 1.9); q.addColorStop(0, rgba(c, 0.26 * k * a)); q.addColorStop(1, rgba(c, 0));
        g.fillStyle = q; disc(r * 1.9); g.fill();
      }
      // body; the far ones have soft edges, as if out of focus
      const soft = lerp(0.62, 0.97, d);
      q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, rgba(INK, 0.72 * a)); q.addColorStop(soft, rgba(INK, 0.72 * a)); q.addColorStop(1, rgba(INK, 0));
      g.fillStyle = q; disc(r); g.fill();
      const hi = c.map((t) => lerp(t, 255, 0.45)), lo = c.map((t, q2) => lerp(t, [70, 92, 200][q2], 0.28));
      q = g.createRadialGradient(x - r * 0.12, y - r * 0.2, 0, x, y, r);
      q.addColorStop(0, rgba(hi, (0.05 + 0.95 * k) * a)); q.addColorStop(0.5, rgba(c, (0.07 + 0.9 * k) * a)); q.addColorStop(0.8 * soft, rgba(lerp3(c, lo, k), (0.2 + 0.72 * k) * a)); q.addColorStop(soft, rgba(lerp3(c, lo, k * 0.6), (0.52 + 0.4 * k) * a)); q.addColorStop(1, rgba(c, d > 0.55 ? 0.5 * a : 0));
      g.fillStyle = q; disc(r); g.fill();
      // light gathered at the far side of the glass
      q = g.createRadialGradient(x + r * 0.38, y + r * 0.5, 0, x + r * 0.38, y + r * 0.5, r * 0.62);
      q.addColorStop(0, rgba(c.map((t) => lerp(t, 255, 0.5)), 0.42 * a * (1 - 0.4 * k))); q.addColorStop(1, rgba(c, 0));
      g.save(); disc(r); g.clip(); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); g.restore();
      if (d > 0.25) {
        const e = (d - 0.25) / 0.75;
        q = g.createLinearGradient(x - r, y - r, x + r * 0.7, y + r); q.addColorStop(0, rgba([255, 255, 255], 0.9 * e)); q.addColorStop(0.42, rgba(c, 0.35 * e)); q.addColorStop(1, rgba(c, 0.62 * e));
        g.lineWidth = 1.1; g.strokeStyle = q; disc(r - 0.5); g.stroke();
        g.save(); g.translate(x - r * 0.36, y - r * 0.52); g.rotate(-0.6); g.scale(1, 0.42);
        q = g.createRadialGradient(0, 0, 0, 0, 0, r * 0.42); q.addColorStop(0, rgba([255, 255, 255], 0.85 * e)); q.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = q; g.beginPath(); g.arc(0, 0, r * 0.42, 0, TAU); g.fill(); g.restore();
      }
      const t = clamp((d - 0.42) / 0.3, 0, 1) * (1 - v.ring);
      if (t > 0.02 && r > 8) {
        g.font = font(k > 0.45 ? 600 : 500, Math.max(10, r * lerp(0.66, 0.84, k))); g.textAlign = 'center'; g.textBaseline = 'middle';
        g.fillStyle = k > 0.45 ? rgba(INK, t) : rgba(MOON, 0.78 * t);
        g.fillText(String(i + 1), x, y + r * 0.06);
      }
      spots.push([i, x, y, r]);
    }

    function number() {
      const s = model.number, m = s.match(/^([+\u2212]?)(\$)(.*)$/) || [0, '', '', s], max = lerp(202, 172, v.ring), K = 0.52;
      const width = (px) => { let w = 0; g.font = font(500, px); w += g.measureText(m[1]).width + g.measureText(m[3]).width - px * 0.035 * m[3].length; g.font = font(500, px * K); return w + g.measureText(m[2]).width - px * 0.02; };
      let px = 66; const w0 = width(px); if (w0 > max) px *= max / w0;
      const y = cy() - lerp(13, 15, v.ring) + (1 - v.num) * 7, tone = model.tone === 'g' ? WIN : model.tone === 'r' ? LOSS : MOON;
      let x = CX - width(px) / 2;
      g.textAlign = 'left'; g.textBaseline = 'alphabetic';
      const by = y + px * 0.355;
      const put = (txt, size, dy, col, track) => { if (!txt) return; g.font = font(500, size); if ('letterSpacing' in g) g.letterSpacing = track + 'px'; g.fillStyle = col; g.fillText(txt, x, dy); x += g.measureText(txt).width; if ('letterSpacing' in g) g.letterSpacing = '0px'; };
      put(m[1], px, by, rgba(tone, v.num), 0);
      put(m[2], px * K, by - px * 0.34, rgba(tone, 0.55 * v.num), 0); x -= px * 0.02;
      put(m[3], px, by, rgba(tone, v.num), -px * 0.035);
    }

    function draw() {
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); spots = [];
      const n = lenses.length, all = lenses.map((l, i) => [at(((i - v.rot) / n) * TAU), l, i]).sort((a, b) => a[0].s - b[0].s);
      path(false);
      for (const [p, l, i] of all) if (!p.near) lens(p, l, i);
      number();
      path(true);
      for (const [p, l, i] of all) if (p.near) lens(p, l, i);
      const h = hover >= 0 && spots.find((s) => s[0] === hover), tip = h && model.plates[hover].tip;
      if (tip) {
        g.font = font(600, 13); g.textAlign = 'center'; g.textBaseline = 'middle';
        const w = g.measureText(tip).width + 22, x = clamp(h[1], w / 2 + 8, W - w / 2 - 8), up = h[2] < cy(), y = up ? h[2] - h[3] - 20 : h[2] + h[3] + 20;
        g.fillStyle = rgba(MOON, 1); g.beginPath(); g.roundRect(x - w / 2, y - 13, w, 26, 9); g.fill(); g.fillStyle = rgba(INK, 1); g.fillText(tip, x, y + 0.5);
      }
    }

    function step(now) {
      raf = 0;
      if (!cv.isConnected || !model) return;
      const dt = Math.min(0.05, (now - last) / 1000 || 0.016); last = now;
      let moving = false;
      const go = (o, key, to, rate, eps) => { o[key] = calm ? to : lerp(o[key], to, 1 - Math.exp(-dt * rate)); if (Math.abs(o[key] - to) > eps) moving = true; else o[key] = to; };
      const won = model.end === 'won';
      go(v, 'ring', won ? 1 : 0, 3.6, 0.002);
      go(v, 'rot', model.cur, 4.2, 0.002);
      go(v, 'pitch', won ? Math.PI / 2 : 0.5, 3.6, 0.001);
      go(v, 'roll', won ? 0 : -0.17, 3.6, 0.001);
      go(v, 'beam', model.running ? 1 : 0, 6, 0.01);
      if (model.running) go(v, 'prog', model.k, 9, 0.0008); else if (v.beam < 0.02) v.prog = 0;
      go(v, 'num', 1, 9, 0.004); go(v, 'flash', 0, 1.6, 0.01);
      go(v, 'tx', won ? 0 : mx * 0.16, 7, 0.001); go(v, 'ty', won ? 0 : my * 0.1, 7, 0.001);
      lenses.forEach((l, i) => {
        const s = model.plates[i].s, c = COL[s] || ICE, hot = hover === i && !won;
        go(l, 'k', s === 'idle' || s === 'off' ? 0 : s === 'win' || s === 'loss' ? 0.8 : 1, 7, 0.01); go(l, 'up', hot ? 1 : 0, 12, 0.02);
        for (let q = 0; q < 3; q++) go(l.c, q, c[q], 7, 1);
      });
      draw();
      if (moving) kick();
    }
    function kick() { if (!raf) { if (performance.now() - last > 100) last = performance.now() - 16; raf = requestAnimationFrame(step); } }

    cv.addEventListener('pointermove', (e) => {
      const r = cv.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W, y = ((e.clientY - r.top) / r.height) * H;
      mx = calm ? 0 : x / W - 0.5; my = calm ? 0 : 0.5 - y / H; hover = -1;
      for (const [i, sx, sy, sr] of spots) if (Math.hypot(x - sx, y - sy) < Math.max(11, sr)) hover = i;      // painted far to near: the last hit is on top
      kick();
    });
    cv.addEventListener('pointerleave', () => { mx = my = 0; hover = -1; kick(); });
    if (root.PPFont) root.PPFont.ready.then(kick);
    if (fluid) new ResizeObserver(() => { size(); kick(); }).observe(cv);

    /* m = { number, tone, label, cur, running, k, end, plates: [{ s, tip }] } */
    function update(m) {
      const key = JSON.stringify(m), resized = size();
      if (key === sig && !resized) return;
      if (model && model.number !== m.number) v.num = 0;
      if (model && m.end === 'won' && model.end !== 'won') v.flash = 1;
      sig = key; model = m;
      cv.setAttribute('aria-label', `${m.label} ${m.number}`);
      lenses.length = Math.min(lenses.length, m.plates.length);
      while (lenses.length < m.plates.length) lenses.push({ k: 0, up: 0, c: ICE.slice() });
      kick();
    }
    return { el: cv, update, kick, setCalm: (x) => { calm = x; }, pulse: () => { v.flash = 1; kick(); } };
  }

  root.PPScene = { create };
})(typeof self !== 'undefined' ? self : globalThis);
