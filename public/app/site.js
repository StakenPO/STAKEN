/* The panels on this page are the extension's own interface and stake engine, with invented numbers. */
(function () {
  'use strict';
  const E = PPEngine, $ = (i) => document.getElementById(i), usd = PPUI.usd, r2 = E.r2, PAY = 92;
  const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) { /* ignore */ } return null; };
  const motion = true;
  PPI18n.setLang(self.AeraLang === 'en' ? 'en' : 'ru');
  self.PPLicense = { info: () => ({ lastKey: '' }), describe: () => '' };

  /* one panel: box id, starting balance, plan, results so far */
  function panel(box, bal, plan, results, act, set) {
    const st = Object.assign({}, E.DEFAULT_SETTINGS, { winsNeeded: plan[0], slots: plan[1], motion: false, hideId: true });
    const ui = PPUI.create({ tap: (a, d, on) => { if (playing()) prac.tap(a, d, on); }, act: act || (() => {}), set: set || (() => {}), moved() {} }), hosts = document.querySelectorAll('#pocketpilot-host'), host = hosts[hosts.length - 1];
    host.id = ''; host.style.cssText = 'all:initial;display:block'; $(box).appendChild(host);
    const css = document.createElement('style');      // window buttons make no sense on a page
    css.textContent = '.hdr{cursor:default!important}:host(:not([data-full])) .hdr button,.hdr button:not([data-tab]),[data-act=csv],[data-act=card],[data-sub=license],[data-sub=page],[data-act=reset],.row:has([data-set=clickMode]),.tr:has([data-key=testMode]),.tr:has([data-key=hideId]){display:none!important}:host([data-full]) .body{max-height:none}:host([data-call]) .go:not(.dim){animation:call 1.5s infinite}.lnks{flex-wrap:wrap}[data-act=ask],:host(:not([data-full])) .foot span:first-child,:host(:not([data-full])) [data-act=change]{visibility:hidden}:host(.done) .body>.note,:host(.done) .body>.sec,:host(.done) .body>.lnks,:host(.done) .foot{visibility:hidden}:host(.call) .btn:not([disabled]){animation:call 1.5s infinite}@keyframes call{50%{filter:brightness(1.18);transform:translateY(-2px)}}';
    host.shadowRoot.appendChild(css);
    if (!act) { host.inert = true; host.style.pointerEvents = 'none'; }
    const S = { settings: st, session: null, history: [], series: null, pending: null, live: { account: 'REAL', balance: bal, payout: PAY, asset: { name: 'EUR/USD', otc: true }, expiry: 60 }, lic: { ok: true, life: true }, tab: 'trade', info: {}, fields: { amount: true, buy: true, sell: true } };
    const P = {
      S, host, box: $(box), look: () => (S.session ? E.view(S.session, { payout: PAY, liveBalance: null, pending: !!S.pending, maxStakePct: st.maxStakePct || 0 }) : null),
      draw() { ui.render(S, P.look()); },
      start() { S.session = Object.assign(E.newSession(st, S.live.balance, Date.now(), PAY), { startedAt: Date.now() }); S.pending = null; S.history = [S.session]; S.logOpen = false; },
      add(win) { const v = P.look(), stake = S.pending ? S.pending.stake : v.stake, d = win ? r2(stake * PAY / 100) : -stake, before = S.pending ? S.pending.before : v.balance; S.pending = null; E.addTrade(S.session, { id: Math.random(), stake, result: win ? 'WIN' : 'LOSS', profit: d, payout: PAY, balanceAfter: r2(before + d), closedAt: Date.now() }); },
      open(sec, gone) { const v = P.look(); P.draw(); S.pending = { stake: v.stake, before: v.balance, openedAt: Date.now() - (gone || 0) * 1000, expiry: sec, phase: 'open' }; },
      calm(on) { st.motion = !on; },
      party(t) { ui.celebrate(st.celebration, t); const c = document.body.lastElementChild; if (stg.open && c.tagName === 'CANVAS') stg.append(c); },
    };
    if (results != null) { P.start(); for (const x of results) P.add(x === 'W'); }
    return P;
  }

  const playing = () => stg.open && !stg.classList.contains('bye');      // false as soon as the panel starts its way back
  const stg = $('stg'), chart = AeraChart($('scv')); let clock = Date.now();
  const snd = PPSound(() => ({ on: live.S.settings.sound !== 'off', volume: live.S.settings.volume }));
  /* first screen: a working panel. Until the visitor touches it, it plays by itself while it is on screen */
  let touched = false, visible = false, wait = 0;
  const once = {}, count = (k) => { if (!once[k]) { once[k] = 1; beacon('/api/hit', k); } };      // how many visitors tried the panel and finished a session
  const say = (t) => { $('ex').textContent = t; }, fin = (t, s) => { $('fin').hidden = !t; live.host.className = t ? 'done' : ''; if (t) { $('fint').textContent = t; $('fins').textContent = s; say(''); live.S.logOpen = false; live.draw(); if (playing()) setTimeout(() => stg.scrollTo({ top: stg.scrollHeight, behavior: 'smooth' }), 60); } else stg.scrollTop = 0; };
  const live = panel('live', 1000, [2, 9], null, (a, d) => {
    const S = live.S;
    if (playing() && prac.act(a, d)) return;
    if (!touched && a === 'trade' && S.pending) return;      // the panel was showing itself a trade: it ends first
    touched = true;
    if (a === 'trade') { const v = live.look(); if (!S.pending && v.active && v.stake) { live.host.className = ''; say(''); count('demo'); live.open(playing() ? 5 : 3); if (playing()) { S.pending.side = d.side; chart.open(d.side, 5, usd(S.pending.stake)); } } }
    else if (a === 'start' || a === 'end') { fin(''); chart.reset(); live.start(); }
    else if (a === 'log') S.logOpen = !S.logOpen;
    else if (a === 'details') S.detailsOpen = !S.detailsOpen;
    live.draw();
  }, (k, v) => { if (playing()) prac.set(k, v); });

  live.S.live.account = 'DEMO'; live.S.settings.targetMode = 'auto'; live.S.settings.targetValue = 50;      // half of an invented $1000
  const prac = AeraPractice(live, PAY, { snd, chart, store, clear() { fin(''); chart.reset(); live.host.className = ''; }, balance: bal, top() { stg.scrollTo({ top: 0, behavior: 'smooth' }); } });
  live.start(); live.add(false); live.add(true);

  /* first screen: the ring around the panel answers the cursor, the main button and every closed trade */
  const hero = $('hero'), glow = $('glow'), ring = AeraRing($('duo')), sign = (x) => (x < 0 ? '−' : '+') + usd(Math.abs(x));
  let gx = 0, gy = 0, hx = 0, hy = 0, raf = 0, last = 0;
  function frame(t) {
    raf = 0; const k = 1 - Math.pow(0.002, Math.min(50, t - (last || t)) / 1000); last = t;
    gx += (hx - gx) * k; gy += (hy - gy) * k; glow.style.transform = `translate(${gx.toFixed(1)}px,${gy.toFixed(1)}px)`;
    ring.draw(t, motion);
    if (visible && motion && !document.hidden && !playing()) raf = requestAnimationFrame(frame);
  }
  const go = () => { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } };
  const wake = () => { live.calm(!(motion && visible)); live.draw(); go(); };
  new IntersectionObserver((e) => { visible = e[0].isIntersecting; wake(); }).observe(hero);
  document.addEventListener('visibilitychange', go); addEventListener('resize', go);
  wait = Date.now() + 2400;
  setInterval(() => {
    const S = live.S, now = Date.now(), gone = now - clock; clock = now;
    if (document.hidden) return;
    if (stg.open || chart.busy()) chart.tick(gone); if (playing()) prac.tick(); else if (touched && !S.pending) live.draw();
    if (S.pending) {
      if (now - S.pending.openedAt >= S.pending.expiry * 1000) {
        const win = chart.busy() ? chart.close() : Math.random() < 0.5; live.add(win); const tr = S.session.trades.at(-1), more = live.look().active; chart.label(sign(tr.profit)); if (playing()) { prac.closed(); const v = live.look(); if (v.status === 'won') live.party(sign(v.pl)); snd.play(v.active ? (win ? 'win' : 'loss') : v.status === 'won' ? 'complete' : 'over', v.active && win ? v.wins - 1 : 0); } bal(); if (!playing()) { ring.result(win, sign(tr.profit)); go(); } wait = now + (more ? 1700 : 4500);
        if (touched && !more) { count('finish'); const won = live.look().status === 'won', cur = S.session; setTimeout(() => { if (S.session === cur) { if (playing() && S.settings.autoContinue && won) prac.begin(); else if (won) fin('Цель достигнута. Стоп.', 'Следующую сессию пройдите на своём счёте. Одна сессия бесплатно.'); else fin('План исчерпан. Стоп.', 'Так тоже бывает. Панель останавливает вас на лимите, который вы задали сами.'); } }, 1500); }
      }
      live.draw();
    } else if (!touched && motion && visible && now >= wait) {
      if (live.look().active) live.open(3); else { live.start(); wait = now + 1600; }
      live.draw();
    }
  }, 40);
  /* the main button hands the panel over: a fresh session, and the panel comes into view */
  function tryHere() {
    touched = true; if (playing()) prac.begin(); else rise();
  }
  let seen = null, run = 0;      // the balance counts up or down to its new value
  function bal() {
    const v = live.look(), to = v ? v.balance : live.S.live.balance, from = seen == null || !stg.open ? to : seen, t0 = performance.now(); if (to === seen && stg.open) return; seen = to; cancelAnimationFrame(run);
    const f = (t) => { const k = from === to ? 1 : Math.min(1, Math.max(0, (t - t0) / 600)); $('sbal').textContent = usd(r2(to + (from - to) * Math.pow(1 - k, 3))); if (k < 1) run = requestAnimationFrame(f); }; f(t0);
  }
  /* the panel flies from its place on the first screen to the chart and back */
  const box = $('live'), seat = $('seat');
  function size() {      // as large as the window allows, in steps that fall on whole screen pixels: anything between looks soft
    const h = innerHeight, w = innerWidth, wide = w > 1000, sc = Math.max(170, Math.min(300, h - 530)), z = wide ? Math.max(0.8, Math.min(1.17, (h - 48) / 640)) : Math.max(0.78, Math.min(1, (w - 20) / 342, (h - 30 - sc) / 470)), st = 6 * (devicePixelRatio || 1);
    seat.style.setProperty('--z', Math.max(5, Math.floor(z * st + 0.001)) / st); stg.style.setProperty('--sc', sc + 'px');
  }
  const EASE = 'cubic-bezier(.32,.72,0,1)', move = (r, to) => `translate(${r.left - to.left}px,${r.top - to.top}px) scale(${r.width / to.width})`;
  let place = null, trip = null, gap = null, veil = null;
  function rise() {
    if (stg.open) return; const from = box.getBoundingClientRect(); place = { top: box.offsetTop, width: from.width }; const play = $('duo').parentNode, root = document.documentElement; play.style.minHeight = play.offsetHeight + 'px'; root.style.paddingRight = innerWidth - root.clientWidth + 'px';      // the page under the window must not move
    prac.enter(); bal(); size(); $('duo').classList.add('been'); document.documentElement.classList.add('play-on');
    seat.append(box, $('fin')); $('cex').append($('ex')); stg.showModal(); stg.focus({ preventScroll: true }); stg.scrollTop = 0; chart.show(true); live.draw();
    const to = seat.getBoundingClientRect(); if (!to.width || !from.width) return;
    const a = seat.animate([{ transform: move(from, to) }, { transform: 'none' }], { duration: 750, easing: EASE }); a.pause(); requestAnimationFrame(() => requestAnimationFrame(() => { if (a.playState === 'paused') a.play(); }));      // the first, heavy frame is drawn before the flight
  }
  /* back: the window stays until the panel has landed exactly on its place, already with its first screen content */
  function leave() {
    if (!playing()) return; const act = live.host.shadowRoot.activeElement; if (act) act.blur();
    seat.getAnimations().forEach((a) => a.finish()); const r = seat.getBoundingClientRect(), d = $('duo').getBoundingClientRect();
    gap = document.createElement('div'); gap.style.cssText = `width:${r.width}px;height:${r.height}px`; seat.before(gap); seat.style.position = 'fixed'; seat.style.left = r.left + 'px'; seat.style.top = r.top + 'px'; seat.style.width = r.width + 'px';
    stg.classList.add('bye'); prac.leave(); say(''); live.host.className = $('fin').hidden ? '' : 'done'; live.draw();
    /* the ring turns again from the first moment; its front half is lifted above the window, so the panel lands inside it */
    veil = document.createElement('div'); veil.style.cssText = `position:fixed;z-index:3;pointer-events:none;left:${d.left}px;top:${d.top}px;width:${d.width}px;height:${d.height}px`; veil.append(document.querySelector('.rg.front')); stg.append(veil); veil.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, easing: 'ease' }); go();
    const to = { left: d.left + d.width / 2 - place.width / 2, top: d.top + place.top, width: place.width };
    trip = seat.animate([{ transform: 'none' }, { transform: move(to, r) }], { duration: 650, easing: EASE, fill: 'forwards' }); const mine = trip, end = () => { if (trip === mine && stg.open) { stg.close(); land(); } }; trip.onfinish = end; setTimeout(end, 900);
  }
  function drop() { if (!stg.open) return; if (playing()) { stg.classList.add('bye'); prac.leave(); say(''); live.host.className = $('fin').hidden ? '' : 'done'; } stg.close(); land(); }      // at once, when a link leads elsewhere
  function land() {      // in the same frame as the window closes
    const play = $('duo').parentNode; play.style.minHeight = ''; document.documentElement.style.paddingRight = '';
    chart.show(false); document.documentElement.classList.remove('play-on'); $('duo').append(box); if (veil) { $('duo').append(veil.firstChild); veil.remove(); veil = null; } $('duo').after($('ex'), $('fin')); if (trip) trip.cancel(); if (gap) gap.remove(); trip = gap = null; for (const k of ['position', 'left', 'top', 'width']) seat.style[k] = '';
    stg.classList.remove('bye'); live.draw(); go();
  }
  $('stx').addEventListener('click', leave); stg.addEventListener('cancel', (e) => { e.preventDefault(); leave(); });
  /* a click past the chart and the panel closes too; a press that began in a field, or on the scrollbar, does not count */
  let past = false; stg.addEventListener('pointerdown', (e) => { past = e.target === stg && e.clientX < stg.clientWidth; }); stg.addEventListener('click', (e) => { if (past && e.target === stg) leave(); past = false; });
  addEventListener('resize', () => { if (stg.open) size(); });
  $('demo').addEventListener('click', tryHere); $('again').addEventListener('click', tryHere);
  const mouse = matchMedia('(hover:hover) and (pointer:fine)').matches;
  if (mouse) {
    hero.addEventListener('pointermove', (e) => { if (!motion) return; const r = hero.getBoundingClientRect(); hx = e.clientX - r.left; hy = e.clientY - r.top; if (!glow.classList.contains('on')) { gx = hx; gy = hy; glow.classList.add('on'); } ring.aim(hx / r.width * 2 - 1, hy / r.height * 2 - 1); ring.cursor(e.clientX, e.clientY); });
    hero.addEventListener('pointerleave', () => { ring.aim(0, 0); ring.cursor(null); glow.classList.remove('on'); });
    const cta = $('demo'); cta.addEventListener('pointerenter', () => ring.hurry(true)); cta.addEventListener('pointerleave', () => ring.hurry(false));
    document.querySelectorAll('.price').forEach((el) => {
      el.addEventListener('pointermove', (e) => { if (!motion) return; const r = el.getBoundingClientRect(); el.classList.add('on'); el.style.setProperty('--px', e.clientX - r.left + 'px'); el.style.setProperty('--py', e.clientY - r.top + 'px'); });
      el.addEventListener('pointerleave', () => el.classList.remove('on'));
    });
  }

  /* one session as a line of balls: real stakes from the engine for $1000, plan "2 wins in 9 trades" */
  (() => {
    const N = 9, seq = 'WLLW', s = E.newSession(Object.assign({}, E.DEFAULT_SETTINGS, { winsNeeded: 2, slots: N }), 1000, Date.now(), PAY), V = () => E.view(s, { payout: PAY, liveBalance: null, pending: false, maxStakePct: 0 });
    const goal = E.worstCase(Object.assign({}, E.DEFAULT_SETTINGS, { winsNeeded: 2, slots: N }), 1000, PAY).profit, tr = [];
    for (const x of seq) { const v = V(), win = x === 'W', d = win ? r2(v.stake * PAY / 100) : -v.stake; E.addTrade(s, { id: tr.length, stake: v.stake, result: win ? 'WIN' : 'LOSS', profit: d, payout: PAY, balanceAfter: r2(v.balance + d), closedAt: Date.now() }); tr.push({ stake: v.stake, win, pl: V().pl }); }
    const max = Math.max(...tr.map((x) => x.stake)), T = $('track'), bar = document.createElement('div'), li = [...$('rs').children]; bar.className = 'bar'; T.appendChild(bar);
    const bd = Array.from({ length: N }, () => { const e = document.createElement('div'); e.className = 'bd'; e.innerHTML = '<i></i><span></span>'; T.appendChild(e); return e; });
    const num = (text, label, tone) => { $('rb').textContent = text; $('rl').textContent = label; $('rn').className = 'rn ' + (tone || ''); };
    const time = [2600, seq.length * 1700, 4200], step = (n) => li.forEach((e, i) => { e.classList.toggle('on', i === n); e.style.setProperty('--t', time[n] + 'ms'); });
    const clear = () => { T.classList.remove('done'); bar.style.width = '0'; bd.forEach((e) => { e.className = 'bd'; e.firstChild.style.removeProperty('--z'); }); };
    const close = (i) => { bd[i].className = 'bd ' + (tr[i].win ? 'win' : 'loss'); num(sign(tr[i].pl), 'После ' + (i + 1) + '-й сделки', tr[i].pl < 0 ? 'r' : 'g'); };
    const open = (i) => { bd[i].className = 'bd next'; bd[i].firstChild.style.setProperty('--z', 44 + 48 * tr[i].stake / max + 'px'); bd[i].lastChild.textContent = usd(tr[i].stake); bar.style.width = i / (N - 1) * 88.9 + '%'; num(usd(tr[i].stake), 'Ставка ' + (i + 1)); };
    const end = () => { step(2); T.classList.add('done'); bd.forEach((e, i) => { if (i >= tr.length) e.className = 'bd off'; }); num(sign(tr.at(-1).pl), 'Цель достигнута. Стоп', 'g'); };
    const all = () => { clear(); tr.forEach((x, i) => { open(i); close(i); }); };
    let tok = 0;
    async function play(from) {
      const my = ++tok, z = (ms) => new Promise((r) => setTimeout(r, ms));
      if (!motion) { if (from === 0) { clear(); step(0); num(sign(goal), 'Цель сессии'); } else { all(); if (from === 1) step(1); else end(); } return; }
      for (let p = from; ; p = (p + 1) % 3) {
        if (p === 0) { clear(); step(0); num(sign(goal), 'Цель сессии'); await z(time[0]); }
        else if (p === 1) { clear(); step(1); for (let i = 0; i < tr.length; i++) { open(i); await z(950); if (my !== tok) return; close(i); await z(750); if (my !== tok) return; } }
        else { if (from === 2 && !bd[0].classList.contains('win')) all(); end(); await z(time[2]); }
        if (my !== tok) return;
      }
    }
    li.forEach((e, i) => e.firstElementChild.addEventListener('click', () => play(i)));
    clear(); num(sign(goal), 'Цель сессии');
    new IntersectionObserver((e) => { if (e[0].isIntersecting) play(motion ? 0 : 2); else tok++; }, { threshold: 0.35 }).observe(T);
  })();

  /* sections come up when they are reached; whatever is already on screen is left alone */
  if (motion) {
    const io = new IntersectionObserver((l) => { for (const e of l) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }, { rootMargin: '0px 0px -7% 0px' });
    document.querySelectorAll('main .sec h2,.rng,.plans,.out,.price,.inst li,.warnb,.faq details,.final h2').forEach((el) => { if (el.getBoundingClientRect().top < innerHeight) return; const i = [...el.parentNode.children].indexOf(el); if (el.matches('.price,details,li')) el.style.setProperty('--dl', i * 0.05 + 's'); el.classList.add('rv'); io.observe(el); });
  }

  /* the menu shows where you are: one line slides from item to item */
  (() => {
    const bar = document.querySelector('.nav nav'), links = [...bar.querySelectorAll('a')], mk = document.createElement('i'); mk.className = 'mk'; bar.append(mk); let cur = null;
    const put = (a) => { if (a === cur) return; const first = !cur; cur = a; links.forEach((l) => (l === a ? l.setAttribute('aria-current', 'true') : l.removeAttribute('aria-current'))); mk.style.opacity = a ? 1 : 0; if (!a) return; if (first) mk.style.transition = 'opacity .25s'; mk.style.transform = `translateX(${a.offsetLeft}px) scaleX(${a.offsetWidth / 100})`; if (first) { mk.offsetWidth; mk.style.transition = ''; } };
    const at = () => { const y = innerHeight * 0.4; let a = null; for (const l of links) if (document.querySelector(l.hash).getBoundingClientRect().top < y) a = l; if (document.querySelector('.final').getBoundingClientRect().top < y) a = null; put(a); };
    let q = 0; addEventListener('scroll', () => { if (!q) q = requestAnimationFrame(() => { q = 0; at(); }); }, { passive: true }); addEventListener('resize', () => { const c = cur; cur = null; put(c); }); at();
  })();

  /* calculator: the same formulas the extension uses */
  let plan = [2, 9], shownGoal = 0, tw = 0, lost = null;
  const orb = AeraWave($('orb')), out = $('out');
  if (mouse) { out.addEventListener('pointermove', (e) => orb.cursor(e.clientX, e.clientY)); out.addEventListener('pointerleave', () => orb.cursor(null)); }
  function roll(to) {                                      // the number runs to its new value
    const from = shownGoal, t0 = performance.now(); cancelAnimationFrame(tw); shownGoal = to;
    const st = (t) => { const k = motion ? Math.min(1, Math.max(0, (t - t0) / 350)) : 1; $('og').textContent = '+' + usd(from + (to - from) * (1 - Math.pow(1 - k, 3))); if (k < 1) tw = requestAnimationFrame(st); };
    st(t0); if (!motion) return; tw = requestAnimationFrame(st);
  }
  function calc() {
    const b = +$('ib').value, k = +$('ir').value, set = Object.assign({}, E.DEFAULT_SETTINGS, { targetMode: 'auto', targetValue: k, winsNeeded: plan[0], slots: plan[1] }), w = E.worstCase(set, b, PAY), ok = !!w && !w.short;
    for (const i of ['ib', 'ir']) { const e = $(i); e.style.setProperty('--p', (e.value - e.min) / (e.max - e.min) * 100 + '%'); }
    $('cb').textContent = '$' + b.toLocaleString('en-US'); $('cr').textContent = '$' + Math.round(b * k / 100).toLocaleString('en-US');
    const f = Math.max(1, Math.round(E.failChance(plan[0], plan[1]) * 100)), bad = ok ? f : -1;
    if (ok) roll(w.profit); else { cancelAnimationFrame(tw); shownGoal = 0; $('og').textContent = usd(w ? w.minCapital : 0); }
    $('oh').textContent = ok ? 'Цель сессии' : 'Нужен лимит от'; out.classList.toggle('low', !ok);
    $('op').textContent = ok ? '+' + (w.profit / b * 100).toFixed(2) + '% к балансу' : '';
    $('of').textContent = ok ? usd(w.first) : '—'; $('on1').textContent = 'до ' + plan[1]; orb.size(k / 100);
    $('ow').textContent = ok ? 100 - f : '—';
    if (bad !== lost) { lost = bad; orb.set(bad); }
    $('on').textContent = ok ? 'Расчёт при выплате 92% и половине выигранных сделок.' : 'Для этого плана лимит маловат. Увеличьте его или выберите другой план.';
  }
  $('ib').addEventListener('input', calc); $('ir').addEventListener('input', calc);
  $('ip').addEventListener('click', (e) => { const b = e.target.closest('button'); if (!b) return; plan = [+b.dataset.w, +b.dataset.n]; for (const x of $('ip').children) x.setAttribute('aria-pressed', x === b); calc(); });
  calc();

  const st = $('sticky'), prc = $('pricing'), onS = () => { const r = prc.getBoundingClientRect(); st.classList.toggle('show', scrollY > 620 && !(r.top < innerHeight * 0.6 && r.bottom > innerHeight * 0.4)); };      // not over the prices it leads to
  addEventListener('scroll', onS, { passive: true }); onS();

  /* where the visitor came from: /?s=ivan. The first tag stays; only the tag and daily counters are sent */
  const q = new URLSearchParams(location.search), okSrc = (v) => (/^[a-z0-9][a-z0-9_-]{0,31}$/.test(v || '') ? v : '');
  const came = okSrc((q.get('s') || q.get('utm_source') || '').toLowerCase());
  let src = okSrc(store('staken_src')); if (!src && came) { src = came; store('staken_src', src); }
  if (q.has('s')) { q.delete('s'); history.replaceState(null, '', location.pathname + (q.toString() ? '?' + q : '') + location.hash); }
  const tag = src ? '.' + src : '', beacon = (u, d) => { try { navigator.sendBeacon(u, d + tag); } catch (e) { /* statistics only */ } };
  try { if (!sessionStorage.getItem('aera_v')) { sessionStorage.setItem('aera_v', '1'); beacon('/api/hit', 'visit'); } } catch (e) { /* ignore */ }

  /* "get a key" opens our own page with the steps; the registration link is on it (status.js) */
  function gid(trial) {                                    // one number per visitor: the trial and a later registration share it
    const old = store('staken_cid'), t = store('aera_tid'), hex = /^[a-f0-9]{32}$/;
    if (hex.test(old)) return old;
    const id = hex.test(t) ? t : Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    store(trial ? 'aera_tid' : 'staken_cid', id);
    return id;
  }
  /* the visitor may be back after a break: the button in the header leads on */
  try { if (/^[a-f0-9]{32}$/.test(localStorage.getItem('staken_cid'))) { const n = $('navkey'); n.textContent = 'Продолжить'; n.removeAttribute('data-price'); n.dataset.reg = 'nav'; n.href = '/status.html'; } } catch (e) { /* ignore */ }
  document.querySelectorAll('[data-reg]').forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault(); const id = gid();
    beacon('/api/click', id);
    location.href = 'status.html?c=' + id;
  }));
  /* a plain "get a key" shows both ways to get it; the cards answer even when they are already on screen */
  document.querySelectorAll('[data-price]').forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault(); drop();
    setTimeout(() => { $('pricing').scrollIntoView({ behavior: 'smooth' }); setTimeout(() => document.querySelectorAll('.price').forEach((x, i) => x.animate([{ translate: '0 0' }, { translate: '0 -12px' }, { translate: '0 0' }], { duration: 650, delay: i * 130, easing: 'ease-in-out' })), 500); }, 30);
  }));
  /* trial key: one per visitor, the server gives the same one again */
  const dlg = $('tr'); let got = '', to = null;
  function face(title, text, mode) {                 // mode: key, over, net, err
    $('trh').textContent = title; $('trp').textContent = text; $('trt').textContent = mode === 'over' ? '0' : '1'; $('tru').textContent = mode === 'over' ? 'пробных сессий' : 'полная сессия'; $('trk').hidden = mode !== 'key'; $('tre').hidden = mode === 'key';
    $('trb').hidden = mode === 'err'; $('trg').hidden = false; $('tra').hidden = mode !== 'err'; to.set(mode === 'key' ? 0 : -1);
  }
  async function take() {
    const again = !$('tre').hidden && !$('tra').hidden, tra = $('tra');      // pressed "try again": the window stays, the button shows that it works
    if (again) { tra.disabled = true; tra.textContent = 'Пробуем…'; } else fresh();
    const r = (await Promise.all([ask(), new Promise((z) => setTimeout(z, again ? 700 : 0))]))[0];
    if (again) { tra.disabled = false; tra.textContent = 'Попробовать снова'; if (r && r.ok && !r.over) fresh(); }
    show(r, again);
  }
  async function ask() { try { const q = await fetch('/api/trial', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ c: gid(true), s: src }) }); return await q.json().catch(() => ({ error: 'server' })); } catch (e) { return null; } }
  function fresh() {
    $('trc').disabled = true; $('trv').textContent = got || 'TR-····-····'; $('trs').textContent = 'Скопировать'; $('trc').classList.remove('ok');
    face('Ваш пробный ключ', 'Одна полная сессия на вашем счёте: до цели или до конца плана. Время не ограничено.', 'key');
  }
  function show(r, again) {
    if (r && r.ok && !r.over) {
      got = r.key; $('trc').disabled = false;
      if (r.started) $('trp').textContent = 'Ключ уже запущен. Закончите сессию в панели на Pocket Option.';
      if ($('trv').textContent === got) return;
      const abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', t0 = performance.now();      // the letters settle one by one
      const spin = (t) => { const n = Math.floor((t - t0) / 45); $('trv').textContent = [...got].map((c, i) => (i < 3 || c === '-' || i < n ? c : abc[Math.random() * 32 | 0])).join(''); if (n <= got.length) requestAnimationFrame(spin); else $('trv').textContent = got; };
      requestAnimationFrame(spin);
    } else if (r && r.over) face('Пробная сессия закончилась', 'Дальше нужен полный ключ: бесплатно с депозитом от $100 на новом аккаунте или $67 навсегда.', 'over');
    else if (r && r.error === 'trial_net') face('Пробных ключей больше нет', 'Из вашей сети их уже взяли несколько раз. Вы здесь впервые? Напишите нам, и мы дадим ключ.', 'net');
    else face(again ? 'Снова не получилось' : 'Не получилось выдать ключ', !r ? 'Нет связи с сайтом. Проверьте интернет и попробуйте снова.' : r.error === 'too_many' ? 'Слишком много попыток. Попробуйте через 10 минут.' : 'Ошибка на нашей стороне. Попробуйте чуть позже или напишите нам, и мы дадим ключ.', 'err');
  }
  function openTrial() { if (document.documentElement.classList.contains('phone')) { $('install').scrollIntoView(); return; } if (dlg.open) return; dlg.showModal(); if (!to) to = AeraOrbit($('tro')); take(); }
  const shut = () => dlg.close();
  document.querySelectorAll('[data-trial]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); openTrial(); }));
  $('trx').addEventListener('click', shut); $('tra').addEventListener('click', take);
  dlg.addEventListener('mousedown', (e) => { if (e.target === dlg) { const q = dlg.getBoundingClientRect(); if (e.clientX < q.left || e.clientX > q.right || e.clientY < q.top || e.clientY > q.bottom) shut(); } });
  dlg.addEventListener('close', () => { if (location.hash === '#trial') history.replaceState(null, '', location.pathname + location.search); });
  $('trc').addEventListener('click', () => navigator.clipboard.writeText(got).then(() => { $('trs').textContent = 'Скопировано'; $('trc').classList.add('ok'); }, () => {}));
  const byHash = () => { if (location.hash === '#trial') openTrial(); }; addEventListener('hashchange', byHash);

  /* on a phone the extension cannot be installed: say so instead of downloading an archive */
  if (/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)) {
    document.documentElement.classList.add('phone');
    const b = document.querySelector('#install [data-dl]'), link = location.origin + '/#install'; b.removeAttribute('download'); b.href = '#install'; b.textContent = 'Отправить ссылку себе';
    b.parentNode.querySelector('.sub').textContent = 'AERA ставится на компьютер. Ключ можно получить и с телефона.';
    b.addEventListener('click', (e) => { e.preventDefault(); if (navigator.share) navigator.share({ title: 'AERA', url: link }).catch(() => {}); else navigator.clipboard.writeText(link).then(() => { b.textContent = 'Ссылка скопирована'; }, () => {}); });
  }
  document.querySelectorAll('[data-dl][download]').forEach((b) => b.addEventListener('click', () => beacon('/api/hit', 'download')));
  document.querySelectorAll('[data-copy]').forEach((b) => b.addEventListener('click', () => { const t = b.dataset.copy; navigator.clipboard.writeText(t).then(() => { b.textContent = 'Скопировано'; setTimeout(() => { b.textContent = t; }, 1400); }, () => {}); }));
  byHash();
})();
