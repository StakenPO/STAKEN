/* Smooth scrolling of the page: a mouse wheel turns into one continuous movement, menu links glide to their section.
 * Touch screens and touchpads are already smooth and stay native; open windows scroll by themselves. */
(function (root) {
  'use strict';
  const page = document.documentElement, top = () => root.scrollY, end = () => page.scrollHeight - root.innerHeight, clamp = (y) => Math.max(0, Math.min(end(), y)), put = (y) => root.scrollTo({ top: y, behavior: 'instant' });
  let raf = 0, cur = 0, goal = 0, last = 0;
  const stop = () => { cancelAnimationFrame(raf); raf = 0; };
  function follow(t) {
    if (Math.abs(top() - cur) > 3) return stop();                 // something else moved the page: it wins
    const dt = Math.min(50, last ? t - last : 8); last = t; goal = clamp(goal); cur += (goal - cur) * (1 - Math.exp(-dt / 105));
    if (Math.abs(goal - cur) < 0.4) { cur = goal; put(cur); return stop(); }
    put(cur); raf = requestAnimationFrame(follow);
  }
  root.addEventListener('wheel', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.shiftKey || e.metaKey || !e.deltaY || Math.abs(e.deltaX) > Math.abs(e.deltaY) || document.querySelector('dialog[open]')) return;
    if (!e.wheelDeltaY || e.wheelDeltaY % 120) return stop();     // a touchpad
    e.preventDefault(); if (!raf || mode !== 'wheel') { stop(); cur = goal = top(); last = 0; mode = 'wheel'; }
    goal = clamp(goal + (e.deltaMode === 1 ? e.deltaY * 33 : e.deltaMode === 2 ? e.deltaY * root.innerHeight : e.deltaY));
    if (!raf) raf = requestAnimationFrame(follow);
  }, { passive: false });
  let mode = '';
  /* to an element or a height; longer distances take a little longer */
  function to(x) {
    stop(); mode = 'link'; const from = top(), y = () => clamp(typeof x === 'number' ? x : x.getBoundingClientRect().top + top() - (parseFloat(getComputedStyle(page).scrollPaddingTop) || 0)), ms = Math.min(1100, 520 + Math.abs(y() - from) * 0.12); let t0 = 0; cur = from;
    const step = (t) => {
      if (Math.abs(top() - cur) > 3) return stop(); t0 = t0 || t; const k = Math.min(1, (t - t0) / ms), q = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      cur = from + (y() - from) * q; put(cur); raf = k < 1 ? requestAnimationFrame(step) : 0;
    };
    raf = requestAnimationFrame(step);
  }
  for (const n of ['pointerdown', 'keydown', 'touchstart']) root.addEventListener(n, stop, { passive: true });
  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented || e.button || e.ctrlKey || e.metaKey || e.shiftKey || a.hash.length < 2) return;
    const el = document.getElementById(a.hash.slice(1)); if (!el) return;
    e.preventDefault(); if (location.hash !== a.hash) history.pushState(null, '', a.hash);
    to(a.hash === '#top' ? 0 : el); if (!el.hasAttribute('tabindex')) { el.tabIndex = -1; el.style.outline = 'none'; } el.focus({ preventScroll: true });
  });
  root.AeraScroll = { to };
})(self);
