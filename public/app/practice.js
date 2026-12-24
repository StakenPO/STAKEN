/* Practice on the first screen: the full panel (plan, controls, settings) on an invented balance, with a guide that leads through it. */
(function () {
  'use strict';
  const E = PPEngine, usd = PPUI.usd, $ = (i) => document.getElementById(i);
  const KINDS = { calm: [20, 1, 7], mid: [35, 2, 9], bold: [50, 1, 4] };      // risk %, wins, trades
  const HELP = {
    targetValue: 'Сумма риска: какую часть баланса сессия может потратить, если проиграть все сделки.', slots: 'Сделок: на сколько попыток хватит денег. Больше сделок, меньше ставки и цель.', winsNeeded: 'Сколько выигранных сделок нужно, чтобы дойти до цели.',
    targetMode: 'Как считать цель: от суммы риска, в процентах от баланса или в долларах.', minStake: 'Меньше этой суммы Pocket Option не принимает.', dayLossPct: 'После такой потери за день новая сессия не начнётся.', maxStakePct: 'Ни одна ставка не будет больше этой части баланса.', minPayout: 'Если выплата по активу ниже, панель предупредит.',
  };
  self.AeraPractice = function (live, pay, hooks) {
    const S = live.S, home = Object.assign({}, S.settings), shadow = live.host.shadowRoot; const snd = hooks.snd; let sec = 0, mine = null, step = 0, kind = 'mid', help = '', shown = null, day0 = 1000;
    const st = () => S.settings, worst = (s) => E.worstCase(s, S.live.balance, pay), sum = (n) => Math.round(n * 100) / 100;

    /* fill the plan in: the chosen risk stays, the plan gives way until the balance is enough */
    function fit(k) {
      const [risk, w, n] = KINDS[k], tryIt = (r, a, b) => { const s = Object.assign({}, st(), { targetMode: 'auto', targetValue: r, winsNeeded: a, slots: b }), x = worst(s); return x && !x.short ? s : null; };
      let got = null, low = 1; for (const r of [risk, 50, 100]) { if (r < risk) continue; const full = tryIt(r, w, n); if (full) { got = full; break; } for (let a = w; a >= 1; a--) for (let b = Math.min(n, a === 1 ? 7 : 20); b >= 3; b--) { const s = tryIt(r, a, b), f = E.failChance(a, b); if (s && f < low) { low = f; got = s; } } if (low <= 0.15) break; }      // the safest plan the balance can pay for
      kind = k; Object.assign(st(), got ? { targetMode: 'auto', targetValue: got.targetValue, winsNeeded: got.winsNeeded, slots: got.slots } : { targetMode: 'auto', targetValue: 100, winsNeeded: 1, slots: 3 });
    }
    function derive() {
      const b = S.live.balance, s = st(); S.dayBlocked = s.dayLossPct > 0 && day0 - b >= day0 * s.dayLossPct / 100;
      if (S.session) return;
      S.worst = E.worstCase(s, b, pay); S.preview = E.planStake(E.targetProfitFor(s, b, pay), Math.min(s.winsNeeded, s.slots), s.slots, pay); S.presets = E.presets(s, b, pay);
    }
    /* the plan controls are a fold inside the panel */
    let want = null; const controls = (open) => { want = open; };
    function fold() { const b = want !== null && !S.session && shadow.querySelector('[data-act=adj]'); if (!b) return; if (!!shadow.querySelector('[data-set=slots]') !== want) b.click(); else want = null; }
    function refresh() { derive(); live.draw(); guide(); }

    function words() {
      if (help) return help;
      if (S.tab === 'settings') return 'Это настройки расширения. Меняйте что угодно, здесь всё учебное.';
      if (step === 0) return 'Введите свой баланс на Pocket Option или возьмите пример.';
      const v = live.look();
      if (step === 1 || !v) {
        const w = S.worst; if (!w) return ''; if (S.dayBlocked) return 'Сработал дневной лимит потерь из настроек. Поменяйте лимит или баланс.';
        if (w.short) return `Для этого плана нужно от ${usd(w.minCapital)}. Нажмите вариант ниже, и AERA подберёт план сама.`;
        return `Цель +${usd(w.profit)}, в худшем случае потеряете ${usd(w.maxLiquidation)}. Если выигрывать половину сделок, до цели дойдёт примерно ${100 - Math.max(1, Math.round(E.failChance(Math.min(st().winsNeeded, st().slots), st().slots) * 100))}% сессий.`;
      }
      const p = S.pending, t = S.session.trades.at(-1);
      if (p) return p.side === 'sell' ? 'Сделка идёт. Выигрыш, если цена закроется ниже линии.' : 'Сделка идёт. Выигрыш, если цена закроется выше линии.';
      if (!v.active) return '';
      if (!v.stake) return 'Денег на следующую ставку по плану не хватает. Завершите сессию.';
      if (!t) return `Ставка ${usd(v.stake)} уже посчитана. Цена пойдёт вверх или вниз за 5 секунд?`;
      return t.result === 'WIN' ? `Плюс ${usd(t.profit)}. До цели осталось побед: ${S.session.winsNeeded - v.wins}.` : `Минус ${usd(-t.profit)}. Следующая ставка ${usd(v.stake)} уже учитывает этот проигрыш.`;
    }
    function guide() {
      const c = $('coach'), t = words(); if (t !== shown) { const first = shown === null; shown = t; $('ex').textContent = t; if (!first && t) $('ex').animate([{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.85,.25,1)' }); }
      const p = S.pending, left = p ? Math.ceil((p.openedAt + p.expiry * 1000 - Date.now()) / 1000) : 0; if (left !== sec) { if (left > 0 && left <= 3 && sec > left) snd.play('tick'); sec = left; }
      const k = step + '|' + kind + '|' + !!S.pending; if (c.dataset.k === k) return; c.dataset.k = k;
      $('sc').dataset.step = step; for (const b of $('stp').querySelectorAll('button')) { const n = +b.dataset.s; b.className = n === step ? 'on' : n < step ? 'ok' : ''; b.disabled = !!S.pending || (n === 2 && step < 2); if (n === step) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); }
      for (const [e, n] of [[$('cb0'), 0], [$('cb1'), 1]]) { const was = e.hidden; e.hidden = step !== n; if (was && !e.hidden) [...e.children].forEach((x, i) => x.animate([{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }], { duration: 380, delay: i * 45, easing: 'cubic-bezier(.2,.85,.25,1)', fill: 'backwards' })); }
      for (const b of $('cb1').querySelectorAll('[data-k]')) b.setAttribute('aria-pressed', b.dataset.k === kind);
      for (const b of $('cb0').querySelectorAll('[data-b]')) b.setAttribute('aria-pressed', +b.dataset.b === S.live.balance);
      if (step === 1) live.host.dataset.call = '1'; else delete live.host.dataset.call;
    }
    const mark = () => { delete $('coach').dataset.k; };

    function archive() { const s = S.session; if (s && s.trades.length && !S.history.includes(s)) { s.endedAt = Date.now(); S.history.push(s); } }
    function plan(n, report) {                       // back to the plan screen; a running session is closed as it is
      if (S.pending) return; archive(); const r = S.series, own = r ? S.history.filter((x) => x.startedAt >= r.startedAt) : [];
      S.report = report && own.length ? { startBalance: r.startBalance, endBalance: S.live.balance, pl: sum(S.live.balance - r.startBalance), sessions: own.length, won: own.filter((x) => E.view(x, { payout: pay, liveBalance: null, pending: false, maxStakePct: 0 }).status === 'won').length, trades: own.reduce((a, x) => a + x.trades.length, 0), other: 0, endedAt: Date.now() } : null;
      if (report) S.series = null; S.session = null; S.tab = 'trade'; S.logOpen = false; step = n; help = ''; hooks.clear(); refresh(); controls(n === 1 && !S.report); guide(); hooks.top();
    }
    function begin() {
      if (S.pending) return; derive(); if (S.dayBlocked) return plan(1); archive();
      if (!S.series) S.series = { startedAt: Date.now(), startBalance: S.live.balance };
      S.session = Object.assign(E.newSession(st(), S.live.balance, Date.now(), pay), { startedAt: Date.now() }); S.report = null; S.tab = 'trade'; S.logOpen = S.presetsOpen = false; step = 2; help = ''; want = null; hooks.clear(); live.host.className = 'call'; refresh(); hooks.top(); snd.play('start');
    }
    function balance(n) { if (!(n >= 1)) return; S.live.balance = day0 = sum(Math.min(n, 1e6)); S.series = S.report = null; if (kind) fit(kind); mark(); refresh(); hooks.balance(); }

    /* sound: on by default, the choice is remembered */
    if (hooks.store('aera_mute') === '1') st().sound = home.sound = 'off';
    const mute = () => { const on = st().sound !== 'off'; $('snd').setAttribute('aria-pressed', on); }, sound = (on) => { st().sound = home.sound = on ? 'on' : 'off'; if (mine) mine.sound = home.sound; hooks.store('aera_mute', on ? '0' : '1'); mute(); if (on) snd.play('on'); refresh(); };
    $('snd').addEventListener('click', () => sound(st().sound === 'off')); mute();
    $('coach').addEventListener('click', (e) => { if (e.isTrusted && e.target.closest('button') && !e.target.closest('#cgo')) snd.play('tap'); });

    const api = {
      tap(a, d, on) { if (a === 'toggle' && d.key !== 'sounds') snd.play(on ? 'off' : 'on'); else if (!['trade', 'start', 'end', 'toggle'].includes(a)) snd.play('tap'); },
      begin,
      /* the panel skips a redraw while a button is held down, so it is drawn again on every tick, as in the extension */
      tick() { derive(); live.draw(); fold(); guide(); },
      enter() {
        live.host.dataset.full = '1'; if (S.pending && !S.pending.side) S.pending = null;      // the panel was only showing itself a trade
        if (mine) Object.assign(st(), mine); if (S.pending) { step = 2; mark(); return refresh(); }
        S.session = null; S.history = []; S.series = S.report = null; S.live.balance = day0 = +String($('pb').value).replace(/[^\d.]/g, '') || 1000; if (kind) fit(kind); mark(); shown = null; plan(0);
      },
      leave() { const m = st().motion; mine = Object.assign({}, st()); Object.assign(st(), home, { motion: m }); S.tab = 'trade'; S.presetsOpen = S.logOpen = false; S.report = null; S.dayBlocked = false; help = ''; delete live.host.dataset.full; delete live.host.dataset.call; if (!S.session) { S.live.balance = 1000; live.start(); } },
      closed() { const v = live.look(); S.live.balance = v.balance; if (!v.active) archive(); mark(); },
      /* true: handled here */
      act(a, d) {
        const s = st(); help = '';
        if (a === 'trade') { mark(); return false; }
        if (a === 'tab') S.tab = d.tab; else if (a === 'presets') S.presetsOpen = !S.presetsOpen;
        else if (a === 'preset') { s.winsNeeded = +d.w; s.slots = +d.n; S.presetsOpen = false; kind = ''; if (step === 0) step = 1; }
        else if (a === 'toggle') { if (d.key === 'sounds') { sound(s.sound === 'off'); return true; } if (d.key === 'compact') { s.compact = !s.compact; if (s.compact) s.miniLog = false; } else if (d.key === 'miniLog') { s.miniLog = !s.miniLog; if (s.miniLog) s.compact = false; } else if (['motion', 'dynamicStaking', 'autoContinue', 'hotkeys'].includes(d.key)) s[d.key] = s[d.key] === false || !s[d.key]; }
        else if (a === 'info') S.info[d.key] = !S.info[d.key]; else if (a === 'details') S.detailsOpen = !S.detailsOpen; else if (a === 'log') S.logOpen = !S.logOpen; else if (a === 'closeReport') S.report = null;
        else if (a === 'celeb') { s.celebration = d.v; live.party('+$0.00'); }
        else if (a === 'start') { begin(); return true; } else if (a === 'end' || a === 'change') { plan(1, a === 'end'); return true; }
        refresh(); return true;
      },
      set(k, raw) {
        const s = st(); if (k === 'targetMode') { s.targetMode = raw; s.targetValue = { auto: 35, percent: 0.2, fixed: 10 }[raw] || 35; kind = ''; }
        else {
          const l = { winsNeeded: [1, 5, 1], slots: [3, 20, 1], targetValue: s.targetMode === 'auto' ? [1, 100] : [0.01, 100000], minStake: [0.01, 1000], maxStakePct: [0, 100], minPayout: [50, 100, 1], dayLossPct: [0, 100], volume: [0, 100, 1] }[k], n = parseFloat(raw); if (!l || isNaN(n)) return refresh();
          const x = Math.min(l[1], Math.max(l[0], n)); s[k] = l[2] ? Math.round(x) : x; if (k === 'volume') snd.play('win'); if (['winsNeeded', 'slots', 'targetValue'].includes(k)) kind = '';
        }
        if (s.winsNeeded > s.slots) s.winsNeeded = s.slots; if (step === 0 && !kind) step = 1; refresh();
      },
    };
    shadow.addEventListener('focusin', (e) => { const k = live.host.dataset.full && e.target.dataset && e.target.dataset.set; if (!k) return; help = k === 'targetValue' && st().targetMode !== 'auto' ? 'Сколько хотите заработать за одну сессию.' : HELP[k] || ''; guide(); });
    shadow.addEventListener('focusout', () => { if (live.host.dataset.full) { help = ''; setTimeout(refresh, 0); } });
    $('pb').addEventListener('input', (e) => balance(+e.target.value.replace(/[^\d.]/g, '')));
    $('pb').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('cnext').click(); } });
    $('cb0').addEventListener('click', (e) => { const b = e.target.closest('[data-b]'); if (b) { $('pb').value = b.dataset.b; balance(+b.dataset.b); } });
    $('cnext').addEventListener('click', () => plan(1)); $('cgo').addEventListener('click', begin);
    $('cb1').addEventListener('click', (e) => { const b = e.target.closest('[data-k]'); if (b) { fit(b.dataset.k); S.presetsOpen = false; refresh(); } });
    $('stp').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b && +b.dataset.s !== step && +b.dataset.s < 2) plan(+b.dataset.s); });
    addEventListener('keydown', (e) => { if (!live.host.dataset.full || !st().hotkeys || !e.altKey || e.repeat || S.tab !== 'trade' || !/^Arrow(Up|Down)$/.test(e.key)) return; e.preventDefault(); const b = shadow.querySelector(`[data-side=${e.key === 'ArrowUp' ? 'buy' : 'sell'}]:not([disabled])`); if (b) b.click(); }, true);
    return api;
  };
})();
