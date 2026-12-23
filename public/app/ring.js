/* The ring on the first screen: a band of light particles and glass balls that goes behind the panel and in front of it,
 * tilted like the ring in the logo. Two canvases (behind / in front). The panel itself is never transformed, so it stays sharp. */
(function () {
  'use strict';
  const TAU = Math.PI * 2, F = 1150, ICE = [157, 178, 255], MOON = [238, 241, 255], WIN = [74, 222, 168], LOSS = [255, 107, 122];
  const mix = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k], css = (c, a) => `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`;
  const rnd = (a, b) => a + Math.random() * (b - a), clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  function ball(c) {                                       // one glass ball, drawn once
    const S = 160, cv = document.createElement('canvas'), g = cv.getContext('2d'), m = S / 2, R = 50; cv.width = cv.height = S;
    let f = g.createRadialGradient(m, m, R * 0.8, m, m, m); f.addColorStop(0, css(c, 0.5)); f.addColorStop(0.35, css(c, 0.16)); f.addColorStop(1, css(c, 0)); g.fillStyle = f; g.fillRect(0, 0, S, S);
    f = g.createRadialGradient(m - R * 0.3, m - R * 0.42, R * 0.05, m, m, R); f.addColorStop(0, '#fff'); f.addColorStop(0.16, css(mix(c, [255, 255, 255], 0.62), 1)); f.addColorStop(0.55, css(mix(c, [16, 20, 46], 0.22), 1)); f.addColorStop(0.92, css(mix(c, [11, 14, 26], 0.66), 1)); f.addColorStop(1, css(mix(c, [11, 14, 26], 0.42), 1));
    g.fillStyle = f; g.beginPath(); g.arc(m, m, R, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.ellipse(m - R * 0.34, m - R * 0.5, R * 0.24, R * 0.12, -0.6, 0, TAU); g.fill();
    return cv;
  }

  function glow(c) { const cv = document.createElement('canvas'), g = cv.getContext('2d'); cv.width = cv.height = 64; const f = g.createRadialGradient(32, 32, 0, 32, 32, 32); f.addColorStop(0, css(c, 1)); f.addColorStop(0.45, css(c, 0.45)); f.addColorStop(1, css(c, 0)); g.fillStyle = f; g.fillRect(0, 0, 64, 64); return cv; }

  /* calculator: a sea of light points with 100 balls on it, one per session. Green ones reach the goal, red ones hit the limit.
   * The higher the risk limit, the higher the waves; the cursor lifts the surface. */
  self.AeraWave = function (box) {
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), sp = { w: ball(WIN), l: ball(LOSS), n: ball([70, 82, 130]) }; cv.setAttribute('aria-hidden', 'true'); box.prepend(cv);
    const COLS = 20, ROWS = 5, b = [], pts = [];
    for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) { const i = r * COLS + c; b.push({ u: ((c + (r % 2 ? 0.75 : 0.25)) / COLS * 2 - 1) * 0.97, v: 0.06 + r / (ROWS - 1) * 0.88, n: (i * 37 + 11) % 100, k: 'n', next: 'n', at: 0, sink: 0 }); }
    for (let r = 0; r < 17; r++) for (let c = 0; c < 64; c++) pts.push({ u: (c + (r % 2) * 0.5) / 63 * 2.3 - 1.15, v: r / 16 });
    let W = 0, H = 0, d = 0, amp = 0.4, want = 0.4, cx = -1e4, cy = 0, near = 0, tn = 0, raf = 0, on = false, last = 0, T = 0, born = -1e4;
    function draw(t) {
      raf = 0; const w = box.clientWidth, h = box.clientHeight, q = Math.min(2, devicePixelRatio || 1); if (!w) return;
      if (w !== W || h !== H || q !== d) { W = w; H = h; d = q; cv.width = w * q; cv.height = h * q; }
      const dt = Math.min(50, t - (last || t)) / 1000, k = 1 - Math.pow(0.01, dt); last = t; T += dt; amp += (want - amp) * k; near += (tn - near) * k;
      const M = Math.min(1, W / 560), A = (11 + 30 * amp) * (0.55 + 0.45 * M), top = H * 0.555, deep = H * 0.33, front = (t - born) / 1000 * 1.9 - 1.3;
      const at = (u, v) => {
        const s = 0.5 + v * 0.62, x = W / 2 + u * W * (0.3 + v * 0.185), y0 = top + Math.pow(v, 1.35) * deep;
        let z = Math.sin(u * 3.1 + T * 0.95 + v * 1.3) + 0.55 * Math.sin(u * 5.7 - T * 0.7 - v * 3.4) + 0.35 * Math.sin(v * 6 + T * 1.2); z *= A;
        const e = u - front; z += 34 * M * Math.exp(-e * e * 22);                                     // a crest runs across when the plan changes
        if (near > 0.01) { const dx = (x - cx) / (92 * s), dy = (y0 - cy) / (46 * s); z += 46 * M * near * Math.exp(-dx * dx - dy * dy); }
        return { x, y: y0 - z * s, s, z };
      };
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
      for (const o of pts) { const p = at(o.u, o.v), l = clamp((p.z / A + 1.9) / 3.8, 0, 1), a = (0.2 + l * 0.75) * (0.4 + o.v * 0.6) * clamp((1.15 - Math.abs(o.u)) * 5, 0, 1), z = (0.8 + l * 0.9) * p.s; g.fillStyle = css(mix(ICE, MOON, l), a); g.fillRect(p.x - z / 2, p.y - z / 2, z, z); }
      for (const o of b) {                                                                          // rows go from the back to the front
        if (t >= o.at) o.k = o.next;
        o.sink += ((o.k === 'l' ? 1 : 0) - o.sink) * k; const p = at(o.u, o.v), r = Math.max(4.4, W * 0.0165) * p.s, z = r * 3.2, y = p.y - r * (0.9 - o.sink * 1.5);
        g.globalAlpha = (o.k === 'n' ? 0.45 : 0.55 + o.v * 0.45); g.drawImage(sp[o.k], p.x - z / 2, y - z / 2, z, z);
      }
      g.globalAlpha = 1; go();
    }
    const go = () => { if (on && !raf && !document.hidden) raf = requestAnimationFrame(draw); };
    new IntersectionObserver((e) => { on = e[0].isIntersecting; last = 0; go(); }).observe(box); document.addEventListener('visibilitychange', () => { last = 0; go(); });
    return {
      set(lost) { const t = performance.now(); born = t; for (const o of b) { o.next = lost < 0 ? 'n' : o.n >= 100 - lost ? 'l' : 'w'; o.at = t + (o.u + 1.3) / 1.9 * 1000; } go(); },   // the crest recolours the balls it passes
      size(x) { want = x; },
      cursor(x, y) { if (x == null) { tn = 0; return; } const r = cv.getBoundingClientRect(); cx = x - r.left; cy = y - r.top; tn = 1; },
    };
  };

  /* trial window: 100 balls on a tilted orbit around the clock */
  self.AeraOrbit = function (box) {
    const cv = document.createElement('canvas'), g = cv.getContext('2d'), sp = { w: ball(WIN), l: ball(LOSS), n: ball([70, 82, 130]) }; cv.setAttribute('aria-hidden', 'true'); box.prepend(cv);
    const dust = Array.from({ length: 260 }, () => ({ a: rnd(0, TAU), r: rnd(0.78, 1.2), s: rnd(0.6, 1.7), l: rnd(0.15, 0.7) }));
    const b = Array.from({ length: 100 }, (_, i) => ({ a: i / 100 * TAU, r: i % 2 ? 0.885 : 1, k: 'n', next: 'n', at: 0, z: 0 }));
    let W = 0, H = 0, d = 0, spin = 0, last = 0, size = 1, want = 1, mx = 0, my = 0, tx = 0, ty = 0, raf = 0, on = false, kick = 0;
    function draw(t) {
      raf = 0; const w = box.clientWidth, h = box.clientHeight, q = Math.min(2, devicePixelRatio || 1); if (!w) return;
      if (w !== W || h !== H || q !== d) { W = w; H = h; d = q; cv.width = w * q; cv.height = h * q; }
      const dt = Math.min(50, t - (last || t)) / 1000, k = 1 - Math.pow(0.004, dt); last = t; size += (want - size) * k; mx += (tx - mx) * k; my += (ty - my) * k; kick *= Math.pow(0.12, dt); spin += dt * (0.1 + kick);
      const R = Math.min(W * 0.43, H * 0.61, 262), T = 0.62 + my * 0.12, P = { c: Math.cos(T), s: Math.sin(T) }, roll = -0.2 + mx * 0.08, cr = Math.cos(roll), sr = Math.sin(roll), F0 = 900;
      const at = (a, r) => { const x = Math.cos(a) * r, z = Math.sin(a) * r, s = F0 / (F0 - z * P.c), X = x * s, Y = z * P.s * s; return { x: W / 2 + X * cr - Y * sr, y: H / 2 + X * sr + Y * cr, s, d: (z / r + 1) / 2 }; };
      g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
      for (const r of [1, 0.885]) { g.strokeStyle = css(ICE, 0.16); g.lineWidth = 1; g.beginPath(); for (let i = 0; i <= 90; i++) { const p = at(i / 90 * TAU, R * r); if (i) g.lineTo(p.x, p.y); else g.moveTo(p.x, p.y); } g.stroke(); }
      for (const o of dust) { const p = at(o.a + spin * 0.6 / o.r, R * o.r); g.fillStyle = css(MOON, o.l * (0.2 + p.d * 0.8)); g.fillRect(p.x, p.y, o.s * p.s, o.s * p.s); }
      for (const e of b.map((o) => ({ o, p: at(o.a + spin, R * o.r) })).sort((x, y) => x.p.d - y.p.d)) {
        const o = e.o, p = e.p, age = t - o.at; if (age >= 0) o.k = o.next;
        o.z += ((age < 0 ? 0.55 : age < 180 ? 1.45 : 1) - o.z) * (1 - Math.pow(0.0004, dt));
        const z = R * 0.031 * size * o.z * (0.42 + p.d * 0.78) * p.s * 3.2; g.globalAlpha = o.k === 'n' ? 0.5 : 0.4 + p.d * 0.6; g.drawImage(sp[o.k], p.x - z / 2, p.y - z / 2, z, z);
      }
      g.globalAlpha = 1; go();
    }
    const go = () => { if (on && !raf && !document.hidden) raf = requestAnimationFrame(draw); };
    new IntersectionObserver((e) => { on = e[0].isIntersecting; last = 0; go(); }).observe(box); document.addEventListener('visibilitychange', () => { last = 0; go(); });
    return {
      set(lost) { const t = performance.now(); kick = 1.3; b.forEach((o, i) => { o.next = lost < 0 ? 'n' : i >= 100 - lost ? 'l' : 'w'; o.at = t + i * 6; }); go(); },      // -1: the plan does not fit this balance
      size(k) { want = 0.8 + k * 0.5; },
      aim(x, y) { tx = x; ty = y; },
    };
  };

  self.AeraRing = function (box) {
    const back = document.createElement('canvas'), front = document.createElement('canvas'), gb = back.getContext('2d'), gf = front.getContext('2d');
    back.className = 'rg back'; front.className = 'rg front'; for (const c of [back, front]) { c.setAttribute('aria-hidden', 'true'); box.appendChild(c); }
    const sprite = { p: ball(MOON), i: ball(ICE), w: ball(WIN), l: ball(LOSS) }, soft = { p: glow(MOON), i: glow(ICE), w: glow(WIN), l: glow(LOSS) };
    let W = 0, H = 0, dpr = 0, R = 0, CY = 0, dots = [], small = false;
    const balls = [['p', 1.6, 27], ['i', 2.95, 19], ['w', 4.1, 22], ['i', 5.1, 15], ['l', 0.35, 20]].map(([k, a, r]) => ({ k, a, r }));
    let mx = 0, my = 0, tx = 0, ty = 0, cx = -1e4, cy = -1e4, boost = 0, want = 0, born = 0, last = 0, wave = null, tags = [];

    function size() {
      const s = innerWidth <= 760, w = s ? Math.min(innerWidth, 560) : 900, h = s ? 820 : 760, d = Math.min(2, devicePixelRatio || 1);
      if (w === W && h === H && d === dpr) return;
      W = w; H = h; dpr = d; small = s; R = s ? Math.max(190, w * 0.53) : 322; CY = s ? 232 : 152;
      for (const c of [back, front]) { c.width = W * d; c.height = H * d; c.style.width = W + 'px'; c.style.height = H + 'px'; c.style.marginLeft = -W / 2 + 'px'; c.style.marginTop = -H / 2 + 'px'; }
      dots = Array.from({ length: s ? 520 : 1150 }, () => {
        const q = Math.random(), r = q < 0.62 ? rnd(0.95, 1.1) : q < 0.9 ? rnd(0.8, 0.905) : rnd(1.13, 1.24);      // a dense band, a gap, a thin inner band, dust
        return { a: rnd(0, TAU), r, h: rnd(-3, 3), s: rnd(0.6, 1.7) * (Math.random() < 0.05 ? 1.8 : 1), l: rnd(0.25, 1), v: 1 / Math.pow(r, 1.5), far: rnd(1.5, 3.2), x: 0, y: 0 };
      });
    }
    function at(a, r, h, P, cr, sr) {
      const x0 = Math.cos(a) * r, z0 = Math.sin(a) * r, y1 = h * P.c + z0 * P.s, z1 = z0 * P.c - h * P.s, s = F / (F - z1), X = x0 * s, Y = y1 * s;
      return { x: W / 2 + X * cr - Y * sr, y: H / 2 + CY + X * sr + Y * cr, s, d: clamp((z1 / R + 1) / 2, 0, 1), near: z0 >= 0 };
    }
    const angle = (a, b) => Math.abs(((a - b) % TAU + TAU + Math.PI) % TAU - Math.PI);

    function draw(t, moving) {
      size();
      const dt = Math.min(50, t - (last || t)) / 1000; last = t; if (!born) born = t;
      const k = 1 - Math.pow(0.004, dt), e = moving ? 1 - Math.pow(1 - clamp((t - born) / 1900, 0, 1), 4) : 1;
      mx += (tx - mx) * k; my += (ty - my) * k; boost += (want - boost) * k;
      const pitch = 0.38 + my * 0.13, roll = -0.17 + mx * 0.09, P = { c: Math.cos(pitch), s: Math.sin(pitch) }, cr = Math.cos(roll), sr = Math.sin(roll);
      const w = moving ? dt * (0.17 + boost * 0.55 + (1 - e) * 2.2) : 0;
      for (const g of [gb, gf]) { g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H); }
      if (wave && t - wave.t > 1700) wave = null;
      const wp = wave ? (t - wave.t) / 1000 * 3.4 : 0, tint = (a) => { if (!wave) return 0; const q = angle(a, Math.PI / 2); return q > wp ? 0 : clamp(1 - (wp - q) / 2.6, 0, 1); };

      /* two hairlines give the band its edge */
      for (const [r, al] of [[R * 1.02, 0.34], [R * 0.855, 0.16]]) for (let i = 0; i < 120; i++) {
        const a0 = i / 120 * TAU, p = at(a0, r, 0, P, cr, sr), q = at(a0 + TAU / 118, r, 0, P, cr, sr), g = Math.sin(a0 + 0.026) >= 0 ? gf : gb, n = tint(a0);
        g.strokeStyle = css(mix(ICE, wave ? wave.c : ICE, n), e * al * (0.25 + p.d * 0.9) + n * 0.45); g.lineWidth = 0.7 + p.d * 0.9 + n; g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(q.x, q.y); g.stroke();
      }
      for (const o of dots) {
        o.a += w * o.v;
        const p = at(o.a, R * o.r * (e + (1 - e) * o.far), o.h + (1 - e) * o.far * 40, P, cr, sr), g = p.near ? gf : gb, n = tint(o.a);
        const dx = p.x + o.x - cx, dy = p.y + o.y - cy, q = Math.hypot(dx, dy) || 1;      // particles make way for the cursor
        if (q < 95) { const f = (1 - q / 95) * 26 * Math.min(1, dt * 14); o.x += dx / q * f; o.y += dy / q * f; }
        o.x *= 1 - Math.min(1, dt * 2.6); o.y *= 1 - Math.min(1, dt * 2.6);
        const z = o.s * (0.5 + p.d * 0.8) * (1 + n * 0.7 + boost * 0.25);
        g.fillStyle = css(mix(mix(ICE, MOON, o.l), wave ? wave.c : ICE, n), clamp(e * o.l * (0.16 + p.d * 0.8) * (1 + boost * 0.5) + n * 0.4, 0, 1)); if (z > 1.5) { g.beginPath(); g.arc(p.x + o.x, p.y + o.y, z * 0.56, 0, TAU); g.fill(); } else g.fillRect(p.x + o.x - z / 2, p.y + o.y - z / 2, z, z);
      }
      for (const b of balls) {
        b.a += w * 1.15;
        const L = 0.5 + boost * 0.5;
        for (let i = 34; i > 0; i--) {                      // light trail
          const p = at(b.a - i / 34 * L, R, 0, P, cr, sr), g = p.near ? gf : gb, q = 1 - i / 35, z = b.r * p.s * (0.18 + q * 0.8) * (0.55 + p.d * 0.5); g.globalAlpha = e * 0.34 * q * q * (0.4 + p.d * 0.6); g.drawImage(soft[b.k], p.x - z, p.y - z, z * 2, z * 2); g.globalAlpha = 1;
        }
      }
      for (const b of balls.map((x) => ({ b: x, p: at(x.a, R, 0, P, cr, sr) })).sort((x, y) => x.p.d - y.p.d)) {
        const g = b.p.near ? gf : gb, z = b.b.r * (small ? 0.78 : 1) * (0.5 + b.p.d * 0.62) * 3.2; g.globalAlpha = e * (0.5 + b.p.d * 0.5); g.drawImage(sprite[b.b.k], b.p.x - z / 2, b.p.y - z / 2, z, z); g.globalAlpha = 1;
      }
      tags = tags.filter((x) => t - x.t < 1900);
      for (const x of tags) {                               // what the closed trade brought
        const q = (t - x.t) / 1900, a = Math.min(1, q * 7) * (1 - Math.pow(q, 5)); gf.font = `600 ${small ? 24 : 30}px Onest,system-ui,sans-serif`; gf.textAlign = 'center'; gf.fillStyle = css(x.c, a);
        gf.fillText(x.s, W / 2 + (small ? 0 : 252), H / 2 + (small ? 366 : 200) - (1 - Math.pow(1 - q, 3)) * (small ? 14 : 74));
      }
    }
    return {
      draw,
      aim(x, y) { tx = x; ty = y; },
      cursor(x, y) { if (x == null) { cx = cy = -1e4; return; } const r = back.getBoundingClientRect(); cx = x - r.left; cy = y - r.top; },
      hurry(on) { want = on ? 1 : 0; },
      /* a trade closed: colour runs around the ring from the front, the nearest ball takes the result */
      result(win, text) { const t = performance.now(), c = win ? WIN : LOSS; wave = { t, c }; tags.push({ t, c, s: text }); balls.slice().sort((a, b) => angle(a.a, Math.PI / 2) - angle(b.a, Math.PI / 2))[0].k = win ? 'w' : 'l'; },
    };
  };
})();
