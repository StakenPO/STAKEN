/* AERA – panel UI (Shadow DOM so the site's CSS can't touch it). */
(function (root) {
  'use strict';
  const VERSION = '1.12.0';
  const BRAND = 'AERA';
  let sub = null, adj = false;      // open settings page; plan controls open

  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmt = (n) => Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const usd = (n) => '$' + fmt(n);
  const signed = (n) => (n < 0 ? '\u2212$' : '+$') + fmt(Math.abs(n));
  const clock = (ts) => new Date(ts).toTimeString().slice(0, 8);

  const CSS = `
  :host{all:initial}
  *{box-sizing:border-box;margin:0;padding:0}
  #root{--bg:#0B0E1A;--c1:#101427;--c2:#141930;--c3:#1E2542;--line:#1D233D;--line2:#262D4A;--txt:#EEF1FF;--txt2:#C3CAE6;--mut:#949DBD;--mut2:#8790B8;--ice:#9DB2FF;--grn:#4ADEA8;--red:#FF6B7A;--gold:#F0C987;--ink:#0B0E1A;
    width:342px;background:radial-gradient(420px 330px at 12% -4%,#1D2650 0,#121733 42%,transparent 78%) var(--bg);color:var(--txt);border:1px solid var(--line2);border-radius:22px;
    box-shadow:0 34px 80px -24px rgba(3,5,14,.95),inset 0 1px 0 rgba(238,241,255,.09);font:400 14px/1.4 Onest,"Segoe UI",system-ui,sans-serif;
    position:relative;overflow:hidden;user-select:none;font-variant-numeric:tabular-nums}
  button{font:inherit;color:inherit}
  button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--txt);outline-offset:2px}
  .sub{color:var(--mut);font-size:12px}
  a.tg{color:var(--txt);font-weight:600}

  /* header */
  .hdr{display:flex;align-items:center;gap:6px;padding:13px 12px 13px 18px;cursor:grab;position:relative;z-index:1}
  .logo svg{display:block;width:24px;height:20px}
  .brand{flex:1;font-size:15px;font-weight:600;margin-left:4px}
  .badge{font-size:12px;font-weight:500;margin-right:6px;color:var(--mut)}
  .badge.REAL{color:var(--txt)}.badge.DEMO,.badge.TEST{color:var(--ice)}
  .ib,.lang{width:30px;height:30px;border-radius:9px;border:0;background:transparent;color:var(--mut);cursor:pointer;display:grid;place-items:center;font-size:12px}
  .ib:hover,.lang:hover{background:var(--c2);color:var(--txt)}.ib.on{background:var(--c3);color:var(--txt)}
  .ib svg,.lang svg{width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
  .mini{padding:10px 12px 10px 18px}.mini b{font-size:16px;font-weight:600;margin-left:4px}

  /* free trial */
  .trial{padding:0 18px 6px}
  .trial .trl{display:flex;align-items:center;gap:7px;margin-top:6px;font-size:12px;color:var(--mut)}.trial .trl b{color:var(--txt)}
  .trial .tl2{margin:-8px 0 -8px auto;min-height:32px;background:none;border:0;color:var(--txt);font-weight:600;cursor:pointer;text-decoration:underline;text-decoration-color:var(--line2);text-underline-offset:3px}

  /* the stage */
  .body{padding:0 18px 16px;display:flex;flex-direction:column;gap:12px;max-height:calc(100vh - 170px);overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;scrollbar-width:none}
  .body>*{flex-shrink:0}
  .stage{position:relative;height:240px;margin:0 -18px 0}
  .stage canvas{position:absolute;left:0;top:0}
  .cap{position:absolute;left:0;right:0;top:118px;z-index:1;text-align:center;font-size:13px;color:var(--mut);pointer-events:none}
  .won .cap{top:148px}
  .cap b{color:var(--txt);font-weight:600;margin-left:4px}
  .line{min-height:32px;display:block;width:100%;text-align:center;background:none;border:0;cursor:pointer;color:var(--txt2);font-size:14px;margin:-8px 0 -6px}
  .line:hover{color:var(--txt)}
  .r{color:var(--red)!important}.g{color:var(--grn)!important}
  .kv{border-top:1px solid var(--line)}
  .kv div{display:flex;justify-content:space-between;gap:8px;padding:8px 0;font-size:13px;color:var(--mut);border-bottom:1px solid var(--line)}
  .kv b{color:var(--txt);font-weight:500}

  /* preset list */
  .pbtn{display:flex;align-items:center;gap:8px;width:100%;height:44px;padding:0;border:0;border-block:1px solid var(--line2);background:none;cursor:pointer;text-align:left}
  .pbtn b{font-weight:600}.pbtn span{color:var(--mut);font-size:13px;flex:1;text-align:right}.pbtn svg{width:14px;height:14px;fill:none;stroke:var(--mut);stroke-width:2;stroke-linecap:round;stroke-linejoin:round;transition:transform .18s}
  .pbtn[aria-expanded=true] svg{transform:rotate(180deg)}.pbtn:hover span,.pbtn:hover svg{color:var(--txt);stroke:var(--txt)}
  .plist{margin:-12px -10px 0}
  .prow,.phead{display:grid;grid-template-columns:1fr 82px 52px;gap:8px;align-items:center;width:100%;padding:7px 10px;text-align:left}
  .phead{font-size:12px;color:var(--mut2);padding-top:10px}.phead span+span,.prow em,.prow i{text-align:right}
  .prow{border:0;border-radius:12px;background:none;cursor:pointer}
  .prow:hover{background:var(--c2)}.prow.sel{background:var(--c3);box-shadow:inset 0 1px 0 rgba(238,241,255,.08)}.prow.sel b{color:var(--ice)}
  .prow b{display:block;font-weight:600;font-size:14px}.prow small{display:block;font-size:12px;color:var(--mut)}
  .prow em,.prow i{font-style:normal;font-weight:500;font-size:14px}.prow i{color:var(--mut)}.prow.off{opacity:.45;cursor:not-allowed}.prow.off em{grid-column:2/4;font-size:12.5px}
  .pnote{font-size:12px;color:var(--mut2);padding:8px 10px 0}

  /* plan controls */
  .pg{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}
  .pc label{display:block;font-size:12px;color:var(--mut);margin-bottom:4px;white-space:nowrap}
  .pin{position:relative}.pin span{position:absolute;right:10px;top:50%;transform:translateY(-50%);color:var(--mut)}
  .pc input{font-size:17px;font-weight:500;padding:8px 11px;appearance:textfield;-moz-appearance:textfield}.pc input::-webkit-inner-spin-button{display:none}
  input,select{background:var(--c2);border:1px solid var(--line2);color:var(--txt);border-radius:9px;padding:7px 9px;font:inherit;width:100%;user-select:text}

  /* actions */
  .two{display:grid;grid-template-columns:1fr 1fr;gap:8px}
  .btn{height:54px;border-radius:16px;border:0;font-size:16px;font-weight:600;cursor:pointer;box-shadow:inset 0 1px 0 rgba(255,255,255,.35)}
  .btn.buy{background:var(--grn);color:var(--ink)}.btn.sell{background:var(--red);color:var(--ink)}
  .btn small{display:block;font-size:12px;font-weight:500;opacity:.75;line-height:1.2}
  .cardbox canvas{display:block;width:100%;border-radius:18px}
  .btn:hover{filter:brightness(1.1)}.btn[disabled]{background:var(--c2);color:var(--mut2);cursor:default;filter:none;box-shadow:none}
  .sec{height:40px;border-radius:13px;border:0;background:var(--c2);color:var(--txt);cursor:pointer;width:100%;padding:0 12px;font-weight:500}
  .sec:hover{background:var(--c3)}
  .sec.pri{height:54px;border-radius:16px;background:var(--ice);color:var(--ink);font-size:16px;font-weight:600;box-shadow:inset 0 1px 0 rgba(255,255,255,.4)}
  .sec.pri:hover{filter:brightness(1.1)}.sec.pri[disabled]{background:var(--c2);color:var(--mut2);cursor:default;filter:none;box-shadow:none}
  .sec.go{position:sticky;bottom:-16px;z-index:2;box-shadow:inset 0 1px 0 rgba(255,255,255,.4),0 0 0 6px var(--bg),0 -14px 18px 6px var(--bg)}.sec.go[disabled]{box-shadow:none}
  .sec.dim{height:54px;border-radius:16px;color:var(--gold);font-size:16px;font-weight:600}
  .btn,.sec,.pbtn,.prow,.ib,.lang,.lnk{transition:background-color .18s,filter .18s,color .18s,transform .16s cubic-bezier(.23,1,.32,1)}
  .btn:active,.sec:active,.way:active{transform:scale(.97)}.ib:active,.back:active{transform:scale(.92)}
  button:focus-visible,input:focus-visible,select:focus-visible{outline:2px solid var(--ice);outline-offset:2px}::selection{background:rgba(157,178,255,.35)}.lnk:hover{color:var(--txt)}
  .lnks{display:flex;justify-content:space-between;gap:0 14px;flex-wrap:wrap;margin:-4px 0}
  .lnk{background:none;border:0;color:var(--mut);font-size:13px;cursor:pointer;min-height:32px;padding:0;white-space:nowrap}
  .lnk:hover{color:var(--txt)}.lnk[disabled]{opacity:.4;cursor:default}

  /* messages */
  .warn{border-radius:12px;background:rgba(240,201,135,.1);color:#F3DDB4;padding:9px 12px;font-size:13px;line-height:1.4;text-wrap:pretty}
  .warn.err{background:rgba(255,107,122,.12);color:#FFB9BF}
  .note{font-size:15px;font-weight:600}

  /* compact mode */
  .slots{display:grid;gap:4px;padding-top:2px}
  .slot{height:26px;border-radius:7px;background:var(--c2);color:var(--mut);display:grid;place-items:center;font-size:12px;font-weight:600}
  .slot.next{background:var(--ice);color:var(--ink)}.slot.win{background:var(--grn);color:var(--ink)}.slot.loss{background:var(--red);color:var(--ink)}
  .running{text-align:center;font-weight:600;color:var(--txt2)}

  /* log */
  .log{max-height:170px;overflow:auto;border-top:1px solid var(--line);scrollbar-width:thin;scrollbar-color:var(--line2) transparent}
  .lr{display:grid;grid-template-columns:18px 50px 1fr 38px auto;gap:6px;padding:6px 0;font-size:12.5px;border-bottom:1px solid var(--line);align-items:center}
  .lr .n,.lr .p,.lr .b{color:var(--mut)}.lr .b{text-align:right}
  .WIN{color:var(--grn);font-weight:600}.LOSS{color:var(--red);font-weight:600}.TIE{color:var(--ice);font-weight:600}
  .over{position:absolute;inset:0;isolation:isolate;background:var(--bg);z-index:5;display:flex;flex-direction:column}
  .oh{display:flex;justify-content:space-between;align-items:center;padding:13px 12px 11px 18px;font-size:17px;font-weight:600}
  .ob{padding:0 18px 16px;overflow:auto;flex:1;display:flex;flex-direction:column;gap:12px}
  .acc{border-radius:14px;padding:12px 14px 6px;background:var(--c2)}
  .acch{display:flex;justify-content:space-between;font-weight:600;cursor:pointer;padding-bottom:6px}.acc .kv{border:0;padding:0}

  /* settings and licence */
  .subh{display:flex;align-items:center;gap:10px;font-size:18px;font-weight:600;padding:2px 0 4px}
  .back{width:30px;height:30px;border-radius:9px;border:0;background:var(--c2);cursor:pointer;display:grid;place-items:center;transition:background-color .18s,transform .16s cubic-bezier(.23,1,.32,1)}.back:hover{background:var(--c3)}
  .nav{display:flex;align-items:center;justify-content:space-between;width:100%;padding:13px 0;background:none;border:0;border-bottom:1px solid var(--line);font-size:15px;font-weight:600;cursor:pointer;text-align:left}
  .nav small{display:block;color:var(--mut);font-size:12.5px;font-weight:400;margin-top:1px}.nav>svg{color:var(--mut2);transition:transform .18s cubic-bezier(.23,1,.32,1),color .18s}.nav:hover>svg{color:var(--txt);transform:translateX(3px)}.chev{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}.wi{display:inline-block;width:14px;height:14px;margin-left:6px;vertical-align:-2px;fill:none;stroke:var(--gold);stroke-width:2;stroke-linecap:round;stroke-linejoin:round}
  .lbl{font-size:13px;font-weight:600;color:var(--txt2)}
  .row{display:grid;grid-template-columns:1fr 116px;gap:10px;align-items:center;padding:9px 0;border-bottom:1px solid var(--line)}.row small{display:block;color:var(--mut);font-size:12px}
  .seg{display:grid;grid-auto-flow:column;grid-auto-columns:1fr;gap:6px}.seg .sec{padding:0 6px;font-size:12.5px;height:auto;min-height:40px}.seg .sec.on{background:var(--ice);color:var(--ink)}
  .tr{display:flex;align-items:center;gap:8px;padding:10px 0;border-bottom:1px solid var(--line)}.tl{flex:1}
  .ibtn{width:16px;height:16px;border-radius:50%;border:1px solid var(--mut2);background:none;color:var(--mut);font-size:10px;line-height:1;cursor:pointer;margin-left:7px}
  .sw{width:38px;height:22px;border-radius:99px;border:0;background:var(--c3);position:relative;cursor:pointer}
  .sw::after{content:"";position:absolute;top:3px;left:3px;width:16px;height:16px;border-radius:50%;background:var(--mut);transition:left .14s}
  .sw.on{background:var(--ice)}.sw.on::after{left:19px;background:var(--ink)}
  .oo{width:30px;text-align:right;font-size:12px;color:var(--mut)}
  .chk{display:flex;flex-direction:column;gap:4px;font-size:12.5px}.chk .ok{color:var(--grn)}.chk .no{color:var(--red)}
  .hero{padding:4px 0 2px}.hero .lbl{font-size:24px;line-height:1.15;font-weight:600;letter-spacing:-.02em;color:var(--txt)}.hero .sub{font-size:13.5px}
  /* after the free minutes */
  .tover{text-align:center}.tover .hero{padding-bottom:8px}.tover .lic{text-align:left}.tover .lic .st,.tover .lic .buy{display:none}
  .beads{display:flex;justify-content:center;gap:7px;padding:10px 0 4px}.beads i{width:24px;height:24px;border-radius:50%;background:radial-gradient(circle at 38% 28%,#fff 0,#C9D3FF 16%,#5B6AA8 60%,#2B3358);animation:bead .5s both cubic-bezier(.2,.9,.3,1.3)}
  .beads .w{background:radial-gradient(circle at 38% 28%,#EFFFF8 0,#8FF0CB 16%,#2FA87C 62%,#17604A);box-shadow:0 5px 16px -4px rgba(74,222,168,.6)}.beads .l{background:radial-gradient(circle at 38% 28%,#FFF1F2 0,#FFB0B8 16%,#D24656 62%,#7A2430);box-shadow:0 5px 16px -4px rgba(255,107,122,.55)}
  @keyframes bead{from{opacity:0;transform:translateY(10px) scale(.4)}}
  .way{display:block;width:100%;border:0;border-radius:16px;padding:14px 16px;background:var(--c2);color:var(--txt);cursor:pointer;text-align:center;font:inherit;transition:filter .18s,transform .16s cubic-bezier(.23,1,.32,1)}.way:hover{filter:brightness(1.1)}
  .way b{display:block;font-size:16px;font-weight:600}.way span{display:block;font-size:12.5px;color:var(--mut);margin-top:2px}
  .way.main{background:var(--ice);color:var(--ink);box-shadow:inset 0 1px 0 rgba(255,255,255,.4)}.way.main span{color:var(--ink);opacity:.78}
  .lic{display:flex;flex-direction:column;gap:9px}.lic .st{font-size:16px;font-weight:600}.lic .st.no{color:var(--red)}
  .lic input{height:46px;font-size:14px;font-weight:600;text-transform:uppercase}
  .keyrow{display:grid;grid-template-columns:1fr auto;gap:8px}.keybox{background:var(--c2);border-radius:10px;padding:0 12px;font:600 13px/40px ui-monospace,Consolas,monospace}.chg{width:auto}
  .foot{color:var(--mut2);font-size:12px;padding:0 18px 13px;display:flex;justify-content:flex-end}
  :host([data-calm]) *{transition:none!important;animation:none!important}
  `;

  const NEXT = '<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M6 3.5L10.5 8 6 12.5"/></svg>', BACK = '<svg class="chev" viewBox="0 0 16 16" aria-hidden="true"><path d="M10 3.500L5.500 8 10 12.500"/></svg>';
  const ICON_LANG = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.6 2.6 3.9 5.6 3.9 9s-1.3 6.4-3.9 9c-2.6-2.6-3.9-5.6-3.9-9S9.4 5.6 12 3z"/></svg>';
  const ICON_SET = '<svg viewBox="0 0 24 24"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.6"/><circle cx="8" cy="17" r="2.6"/></svg>';
  const MARK = '<svg viewBox="0 0 24 20" fill="none"><ellipse cx="12" cy="10" rx="10" ry="5.600" transform="rotate(-20 12 10)" stroke="currentColor" stroke-width="2"/><circle cx="7.600" cy="15.200" r="4" fill="#9DB2FF" stroke="#121733" stroke-width="1.600"/></svg>';

  function create(h) {
    const stale = document.getElementById('pocketpilot-host');      // left by an older version of the extension in this tab
    if (stale) stale.remove();
    const host = document.createElement('div');
    host.id = 'pocketpilot-host';
    host.style.cssText = 'all:initial;position:fixed;z-index:2147483647;top:70px;right:16px;';
    const shadow = host.attachShadow({ mode: 'open' });
    shadow.innerHTML = `<style>${CSS}</style><div id="root"></div>`;
    const rootEl = shadow.getElementById('root');
    (document.body || document.documentElement).appendChild(host);
    try { if (!matchMedia('(prefers-reduced-motion: reduce)').matches) host.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'cubic-bezier(.2,.8,.2,1)' }); } catch (e) { /* ignore */ }
    ['keydown', 'keyup', 'keypress'].forEach((t) => host.addEventListener(t, (e) => e.stopPropagation()));

    shadow.addEventListener('click', (e) => {
      const el = e.target.closest('[data-act]');
      if (el && h.tap && e.isTrusted) h.tap(el.dataset.act, el.dataset, el.classList.contains('on'));
      if (el && el.dataset.act === 'adj') { adj = !adj; render(lastS, lastV); return; }
      if (el && (el.dataset.act === 'sub' || el.dataset.act === 'subBack')) { sub = el.dataset.act === 'sub' ? el.dataset.sub : null; lastKey = ''; render(lastS, lastV); return; }
      if (el && el.dataset.act === 'tab') sub = null;
      if (el) {
        const d = Object.assign({}, el.dataset);
        if (d.act === 'activate') { const i = shadow.getElementById('lickey'); d.key = i ? i.value : ''; }
        h.act(d.act, d);
      }
    });
    shadow.addEventListener('change', (e) => {
      const el = e.target.closest('[data-set]');
      if (!el) return;
      if (el.tagName === 'SELECT') el.blur();      // the panel is not redrawn while a field has the focus
      h.set(el.dataset.set, el.value);
    });
    shadow.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
      if (e.target.id === 'lickey') { const b = shadow.querySelector('[data-act=activate]'); if (b) b.click(); } else e.target.blur();
    });
    // a redraw between press and release would swallow the click
    let held = 0;
    shadow.addEventListener('pointerdown', () => { held = Date.now(); });
    for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => { setTimeout(() => { held = 0; }, 0); }, true);

    // dragging
    let drag = null;
    shadow.addEventListener('pointerdown', (e) => {
      const handle = e.target.closest('.hdr,.mini');
      if (!handle || e.target.closest('button')) return;
      const r = host.getBoundingClientRect();
      drag = { dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY, moved: false, mini: handle.classList.contains('mini') };
      handle.setPointerCapture(e.pointerId);
    });
    shadow.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 4) return;
      drag.moved = true;
      const x = Math.min(innerWidth - 60, Math.max(0, e.clientX - drag.dx));
      const y = Math.min(innerHeight - 40, Math.max(0, e.clientY - drag.dy));
      host.style.left = x + 'px'; host.style.top = y + 'px'; host.style.right = 'auto';
    });
    for (const t of ['pointerup', 'pointercancel']) shadow.addEventListener(t, () => {
      if (!drag) return;
      const was = drag; drag = null;
      if (!was.moved) { if (was.mini && t === 'pointerup') h.act('minimize', {}); return; }      // a click on the small bar opens the panel
      const r = host.getBoundingClientRect(); saved = { x: r.left, y: r.top }; h.moved(saved);
    });

    shadow.addEventListener('dblclick', (e) => { if (e.target.closest('.hdr:not(.mini)') && !e.target.closest('button')) h.act('minimize', {}); });

    /* the site can rebuild the page or show the chart full screen: keep the panel attached and on top */
    function mount() {
      const fs = document.fullscreenElement;
      const home = fs && !/^(CANVAS|VIDEO|IFRAME|IMG)$/.test(fs.tagName) ? fs : document.body || document.documentElement;
      if (host.parentNode !== home) home.appendChild(host);
    }
    function show(on) { host.style.display = on ? 'block' : 'none'; if (on) { mount(); fit(); } }
    /* an opened panel must be on the screen as a whole */
    function fit() {
      const r = host.getBoundingClientRect(); if (!r.height) return;
      const x = Math.max(0, Math.min(r.left, innerWidth - r.width)), y = Math.max(0, Math.min(r.top, innerHeight - r.height - 8));
      if (Math.abs(x - r.left) > 1 || Math.abs(y - r.top) > 1) { host.style.left = x + 'px'; host.style.top = y + 'px'; host.style.right = 'auto'; }
    }

    function setPos(p) {
      if (!p) return;
      // a position saved on a larger window must not leave the panel off screen
      const w = host.getBoundingClientRect().width || 360;
      host.style.left = Math.max(0, Math.min(p.x, innerWidth - w)) + 'px';
      host.style.top = Math.max(0, Math.min(p.y, innerHeight - 60)) + 'px';
      host.style.right = 'auto';
    }
    let saved = null;
    addEventListener('resize', () => { setPos(saved); fit(); });
    const place = (p) => { saved = p; setPos(p); };

    let wasMini = null;
    let lastKey = '', lastTab = '', prevPresetsOpen = false, prevReport = false;
    let lastS = null, lastV = null;
    const scene = root.PPScene.create();
    /* The panel is written anew on every change. To the eye it should flow: the height glides, new blocks rise in, switches slide. */
    const sig = (e) => e.className.replace(/\b(on|dim|pri|sel|err)\b/g, '').trim() + '|' + (e.dataset.act || '');
    function snap() {
      const b = rootEl.querySelector('.body'), sw = {}; rootEl.querySelectorAll('.sw[data-key]').forEach((e) => { sw[e.dataset.key] = e.classList.contains('on'); });
      return { h: rootEl.offsetHeight, body: !!b, kids: new Set(b ? [...b.children].map(sig) : []), sub: b && b.querySelector('.subh') ? b.querySelector('.subh').textContent : '', sw, over: !!rootEl.querySelector('.over') };
    }
    let grow = null; const EASE = 'cubic-bezier(.23,1,.32,1)';
    function glide(p) {
      try {
        const run = grow && grow.playState === 'running' ? shownH() : p.h; if (grow) grow.cancel();
        const h = rootEl.offsetHeight; if (run && Math.abs(h - run) > 2) { grow = rootEl.animate([{ height: run + 'px' }, { height: h + 'px' }], { duration: 300, easing: EASE }); }
        const b = rootEl.querySelector('.body'), now = b && b.querySelector('.subh') ? b.querySelector('.subh').textContent : '';
        if (b && p.body && now !== p.sub) { const dx = !now || (p.sub && b.querySelector('.nav')) ? -18 : 18; b.animate([{ opacity: 0, transform: `translateX(${dx}px)` }, { opacity: 1, transform: 'none' }], { duration: 240, easing: EASE }); }
        else if (b && p.body) { let n = 0; for (const e of b.children) if (!p.kids.has(sig(e)) && !e.classList.contains('stage')) e.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 30 * n++, easing: EASE, fill: 'backwards' }); }
        for (const e of rootEl.querySelectorAll('.sw[data-key]')) { const on = e.classList.contains('on'); if (e.dataset.key in p.sw && p.sw[e.dataset.key] !== on) e.animate([{ left: on ? '3px' : '19px' }, { left: on ? '19px' : '3px' }], { duration: 180, easing: EASE, pseudoElement: '::after' }); }
        const o = rootEl.querySelector('.over'); if (o && !p.over) o.animate([{ opacity: 0, transform: 'translateY(26px)' }, { opacity: 1, transform: 'none' }], { duration: 320, easing: EASE });
      } catch (e) { /* only looks */ }
    }
    let hSeen = 0; const shownH = () => hSeen;
    function render(S, V) {
      lastS = S; lastV = V;
      scene.setCalm(!motionOn(S)); host.toggleAttribute('data-calm', !motionOn(S));
      if (shadow.querySelector('.stage')) { const m = sceneModel(S, V); if (m) scene.update(m); }
      const focusInside = shadow.activeElement && /INPUT|SELECT/.test(shadow.activeElement.tagName);
      if (focusInside || (held && Date.now() - held < 1000)) return;
      const html = S.minimized ? mini(S, V) : full(S, V);
      hSeen = rootEl.offsetHeight;
      const key = (root.PPI18n ? root.PPI18n.getLang() : 'en') + '|' + html;
      if (key === lastKey) return;
      lastKey = key;
      const scroll = shadow.querySelector('.log') ? shadow.querySelector('.log').scrollTop : 0;
      const oldBody = shadow.querySelector('.body');
      const bodyScroll = oldBody && lastTab === S.tab ? oldBody.scrollTop : 0;
      const tabChanged = lastTab && lastTab !== S.tab;
      lastTab = S.tab;
      const before = snap(); rootEl.innerHTML = html;
      if (root.PPI18n) root.PPI18n.apply(rootEl);
      if (wasMini !== S.minimized) { wasMini = S.minimized; setPos(saved); fit(); }
      const stage = shadow.querySelector('.stage'), model = stage && sceneModel(S, V);
      if (stage) { stage.appendChild(scene.el); if (model) scene.update(model); scene.kick(); }
      const box = shadow.querySelector('.cardbox'); if (box && S.card) box.appendChild(S.card.canvas);
      /* one-shot animations: they run only when the state flips, never on a normal refresh */
      const calm = !motionOn(S);
      const pop = (el, from) => { if (el && !calm && el.animate) { try { el.animate([from, { opacity: 1, transform: 'none' }], { duration: 190, easing: 'cubic-bezier(.2,.8,.2,1)' }); } catch (e) { /* ignore */ } } };
      if (S.presetsOpen && !prevPresetsOpen) pop(shadow.querySelector('.plist'), { opacity: 0, transform: 'translateY(-6px)' });
      if (tabChanged) pop(shadow.querySelector('.body'), { opacity: 0, transform: 'translateY(4px)' });
      if (S.report && !prevReport) pop(shadow.querySelector('.acc'), { opacity: 0, transform: 'translateY(-6px)' });
      prevPresetsOpen = !!S.presetsOpen; prevReport = !!S.report;
      const nb = shadow.querySelector('.body'); if (nb) nb.scrollTop = bodyScroll;
      if (!calm) glide(before);
      const lg = shadow.querySelector('.log'); if (lg) lg.scrollTop = scroll;
    }

    function celebrate(style, text) {
      if (!style || style === 'off') return;
      if (style !== 'retro') { scene.pulse(); return; }
      const dpr = Math.min(2, window.devicePixelRatio || 1), W = innerWidth, H = innerHeight;
      const c = document.createElement('canvas');
      c.width = W * dpr; c.height = H * dpr;
      c.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483646';
      document.body.appendChild(c);
      const g = c.getContext('2d'); g.scale(dpr, dpr);
      const T0 = performance.now(), DUR = 3200;
      const title = root.PPI18n ? root.PPI18n.t('SESSION COMPLETE') : 'SESSION COMPLETE';
      
      function frame(now) {
        const t = now - T0;
        g.clearRect(0, 0, W, H);
        {
          const fade = t < 300 ? t / 300 : t > DUR - 600 ? Math.max(0, (DUR - t) / 600) : 1;
          g.globalAlpha = fade;
          const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, 'rgba(20,0,50,.55)'); bg.addColorStop(1, 'rgba(60,0,70,.55)');
          g.fillStyle = bg; g.fillRect(0, 0, W, H);
          const hz = H * 0.58;
          g.strokeStyle = 'rgba(255,60,200,.75)'; g.lineWidth = 1.5;
          for (let i = -12; i <= 12; i++) { g.beginPath(); g.moveTo(W / 2 + i * 20, hz); g.lineTo(W / 2 + i * 160, H); g.stroke(); }
          const off = (t / 900) % 1;
          for (let i = 0; i < 12; i++) { const k = (i + off) / 12, y = hz + (H - hz) * k * k; g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
          const sun = g.createLinearGradient(0, hz - 140, 0, hz); sun.addColorStop(0, '#ffe066'); sun.addColorStop(1, '#ff2fa8');
          g.fillStyle = sun; g.beginPath(); g.arc(W / 2, hz, 140, Math.PI, 0); g.fill();
          g.fillStyle = 'rgba(20,0,50,.9)'; for (let i = 0; i < 6; i++) g.fillRect(W / 2 - 140, hz - 12 - i * 22, 280, 3 + i * 1.5);
          g.textAlign = 'center'; g.font = 'italic 800 ' + Math.min(64, W / 14) + 'px Inter,Segoe UI,sans-serif';
          const jx = t % 400 < 40 ? (Math.random() - 0.5) * 8 : 0;
          g.fillStyle = 'rgba(0,255,255,.8)'; g.fillText(title, W / 2 - 3 + jx, H * 0.3);
          g.fillStyle = 'rgba(255,0,170,.8)'; g.fillText(title, W / 2 + 3 + jx, H * 0.3);
          g.shadowColor = '#fff'; g.shadowBlur = 24; g.fillStyle = '#fff'; g.fillText(title, W / 2 + jx, H * 0.3); g.shadowBlur = 0;
          if (text) { g.font = '700 ' + Math.min(44, W / 20) + 'px Inter,Segoe UI,sans-serif'; g.fillStyle = '#7dffb0'; g.shadowColor = '#00ff88'; g.shadowBlur = 18; g.fillText(text, W / 2, H * 0.3 + 56); g.shadowBlur = 0; }
          g.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < H; y += 4) g.fillRect(0, y, W, 1.5);
          g.globalAlpha = 1;
        }
        if (t < DUR) requestAnimationFrame(frame); else c.remove();
      }
      requestAnimationFrame(frame);
    }

    return { render, setPos: place, celebrate, mount, show, remove: () => host.remove() };
  }

  /* ---------- views ---------- */
  const CLOSE = '<button class="ib" data-act="hide" title="Hide (the AERA icon in the toolbar brings it back)" aria-label="Hide"><svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17"/></svg></button>';
  function header(S) {
    const acc = S.live.account, set = S.tab === 'settings', open = !S.lic || S.lic.ok;
    return `<div class="hdr"><div class="logo">${MARK}</div><div class="brand">${BRAND}</div>
      ${acc ? `<span class="badge ${acc}">${acc}</span>` : ''}
      <button class="lang" data-act="lang" title="Language" aria-label="Language">${ICON_LANG}</button>
      ${open ? `<button class="ib ${set ? 'on' : ''}" data-act="tab" data-tab="${set ? 'trade' : 'settings'}" title="Settings" aria-label="Settings">${ICON_SET}</button>` : ''}
      <button class="ib" data-act="minimize" title="Minimize" aria-label="Minimize"><svg viewBox="0 0 24 24"><path d="M6 12h12"/></svg></button>${CLOSE}</div>`;
  }

  function mini(S, V) {
    const txt = (S.lic && !S.lic.ok ? 'License' : S.lic && S.lic.trial && !V ? root.PPLicense.describe(S.lic) : V && V.active ? usd(V.stake) : V ? signed(V.pl) : 'Ready') + (lowPayout(S) ? '<svg class="wi" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4L2.8 20h18.4zM12 10v4.5M12 17.4v.1"/></svg>' : '');
    return `<div class="mini hdr"><div class="logo">${MARK}</div><b>${txt}</b><span class="sub" style="flex:1">${S.live.account || ''}</span>
      <button class="ib" data-act="minimize" title="Open" aria-label="Open"><svg viewBox="0 0 24 24"><path d="M8 5h11v11M19 5L6 18"/></svg></button>${CLOSE}</div>`;
  }

  /* ---------- the stage: what the plates and the big number show ---------- */
  /* stakes of the slots still ahead if every one of them loses (the same formula the plan uses) */
  function ahead(S, V) {
    const s = S.session, out = [], p = s.lockedPayout && S.settings.dynamicStaking === false ? s.lockedPayout : S.live.payout;
    let gap = V.gap + V.stake, left = V.slotsLeft - 1;
    while (left >= V.winsLeft && left > 0) { const x = Math.max(root.PPEngine.planStake(gap, V.winsLeft, left, p), s.minStake); out.push(x); gap += x; left--; }
    return out;
  }
  function sceneModel(S, V) {
    const tip = (i, x) => (x > 0 ? (i + 1) + ' \u00B7 ' + usd(x) : String(i + 1));
    if (!S.session) {
      const w = S.worst, seq = w ? w.seq : [];
      return { number: w ? signed(w.profit) : '$0.00', tone: 'n', label: 'Session goal', cur: 0, plates: Array.from({ length: S.settings.slots }, (_, i) => ({ s: w && !i ? 'next' : 'idle', tip: tip(i, seq[i]) })) };
    }
    const done = S.session.trades.filter((t) => t.result !== 'TIE'), n = S.session.slots, p = S.pending;
    const plates = done.map((t, i) => ({ s: t.result === 'WIN' ? 'win' : 'loss', tip: tip(i, t.stake) }));
    if (!V.active) {
      while (plates.length < n) plates.push({ s: 'off', tip: String(plates.length + 1) });
      return { number: signed(V.pl), tone: V.pl < 0 ? 'r' : V.pl > 0 ? 'g' : 'n', label: 'Result', cur: Math.max(0, done.length - 1), end: V.status, plates };
    }
    const now = p ? p.stake : V.stake;
    if (!p) S.ahead = ahead(S, V);      // while a trade runs the balance is already reduced, so the forecast made before it is kept
    plates.push({ s: p ? 'run' : 'next', tip: tip(done.length, now) });
    for (const x of S.ahead || []) if (plates.length < n) plates.push({ s: 'idle', tip: tip(plates.length, x) });
    while (plates.length < n) plates.push({ s: 'idle', tip: String(plates.length + 1) });
    let k = 0;
    if (p && p.openedAt) { const end = p.endAt || p.openedAt + p.expiry * 1000; k = Math.max(0, Math.min(1, (Date.now() - p.openedAt) / Math.max(1, end - p.openedAt))); }
    return { number: usd(now), tone: 'n', label: 'Next stake', cur: done.length, running: !!p, k: Math.round(k * 500) / 500, plates };
  }
  const motionOn = (S) => (S.settings.motion != null ? S.settings.motion : !matchMedia('(prefers-reduced-motion: reduce)').matches);
  const stage = (left, right, cls) => `<div class="stage ${cls || ''}"><div class="cap"><span>${left}</span> ${right || ''}</div></div>`;

  function maskKey(k, hide) {
    if (!k) return '\u2014';
    return hide ? k.slice(0, 5) + '\u2022\u2022\u2022\u2022' + k.slice(-3) : k;
  }

  function licBlock(S, title) {
    const L = S.lic || { ok: false };
    const lp = root.PPLicense;
    const inf = lp ? lp.info() : { lastKey: '' };
    const m = S.licMsg ? `<div class="warn ${S.licMsg.ok ? '' : 'err'}">${esc(S.licMsg.text)}</div>` : '';
    const status = `<div class="st ${L.ok ? 'ok' : 'no'}">${esc(lp ? lp.describe(L) : '—')}</div>${L.ok && !L.life && L.until ? `<div class="sub">until ${new Date(L.until).toLocaleString()}</div>` : ''}`;
    if (L.ok && !L.trial && !S.licEdit)
      return `<div class="lic"><div class="lbl">${title}</div><div class="keyrow"><div class="keybox">${esc(maskKey(inf.lastKey, S.settings.hideId))}</div><button class="sec chg" data-act="licChange">Change</button></div>${status}${m}</div>`;
    return `<div class="lic"><div class="lbl">${title}</div>${status}
      <input id="lickey" type="text" placeholder="PP-XXXX-XXXX-XXXX-XXXX" maxlength="30" autocomplete="off" spellcheck="false">
      <button class="sec pri" data-act="activate">${L.ok && !L.trial ? 'Add key (extends time)' : 'Activate'}</button>
      ${L.ok && !L.trial ? '<button class="sec" data-act="licChange">Cancel</button>' : ''}
      ${(!L.ok || L.trial) && inf.buyUrl ? '<button class="sec buy" data-act="buy">Get a key</button>' : ''}${m}</div>`;
  }

  /* the free session is over: what was done, then two ways to go on */
  function trialOver(S) {
    const seen = new Map();
    for (const x of S.history || []) seen.set(x.id, x);
    if (S.session) seen.set(S.session.id, S.session);
    const list = [...seen.values()].filter((x) => x.trades && x.trades.length).sort((a, b) => (a.startedAt || 0) - (b.startedAt || 0));
    const last = list[list.length - 1], res = last ? last.trades.map((t) => t.result) : [], sum = last ? root.PPEngine.summary(last) : null;
    const live = S.session && root.PPEngine.summary(S.session).status === 'active';
    const beads = last ? `<div class="beads" aria-hidden="true">${res.slice(-9).map((r, i) => `<i class="${r === 'WIN' ? 'w' : r === 'LOSS' ? 'l' : ''}" style="animation-delay:${i * 70}ms"></i>`).join('')}</div>` : '';
    return `<div class="body tover">${beads}<div class="hero"><div class="lbl">Your trial session is over</div>
        <div class="sub">${live ? 'Your session is saved' : sum ? `Session result: ${signed(sum.pl)}` : ''}</div></div>
      <button class="way main" data-act="free"><b>Get a free key</b><span>With a deposit from $100 on a new account</span></button>
      <button class="way" data-act="buy"><b>$67 for lifetime access</b><span>No deposit, any account</span></button>
      ${S.haveKey ? licBlock(S, 'License key') : '<div class="lnks" style="justify-content:center"><button class="lnk" data-act="haveKey">I already have a key</button></div>'}</div>`;
  }

  /* first launch: one field for any key, and where to take the trial one */
  function start(S) {
    const m = S.licMsg && S.licMsg.text ? `<div class="warn ${S.licMsg.ok ? '' : 'err'}">${esc(S.licMsg.text)}</div>` : '';
    return `<div class="body tover"><div class="hero"><div class="lbl">Enter your key</div></div>
      <div class="lic"><input id="lickey" type="text" placeholder="TR-XXXX-XXXX" maxlength="30" autocomplete="off" spellcheck="false"><button class="sec pri" data-act="activate">Start</button>${m}</div>
      <button class="way" data-act="getTrial"><b>Get a trial key</b><span>One session, free</span></button>
      <div class="lnks" style="justify-content:center"><button class="lnk" data-act="free">Full access</button></div></div>`;
  }

  function licenseView(S) {
    const L = S.lic || {};
    if (L.reason === 'trial_over') return trialOver(S);
    if (L.reason === 'no_key') return start(S);
    const sub = L.reason === 'expired' ? 'Your license has expired. Enter a new key to continue.'
      : L.reason === 'clock' ? 'Your system clock was set back. Fix the date and time to continue.'
      : L.reason === 'offline' ? 'The license could not be verified. AERA keeps trying by itself. Check your internet.'
      : L.reason === 'revoked' ? 'This license was blocked. Contact the seller.'
      : L.reason === 'device_limit' || L.reason === 'unknown_device' ? 'This license is not active on this device. Enter your key again.'
      : 'Enter the key you received from the seller to unlock AERA.';
    if (L.reason === 'checking') return '<div class="body"><div class="hero"><div class="lbl">Checking the license\u2026</div></div></div>';
    const back = L.ok ? '<div class="subh"><button class="back" data-act="licOpen" aria-label="Back">${BACK}</button>License</div>' : '';
    return `<div class="body">${back}${L.ok ? '' : `<div class="hero"><div class="lbl">License required</div>`}
      <div class="sub" style="margin-top:6px">${sub}</div>${L.ok ? '' : '</div>'}${licBlock(S, 'License')}
      ${L.ok ? '' : '<div class="sub" style="text-align:center">Telegram: <a class="tg" href="https://t.me/AERA_m" target="_blank" rel="noopener noreferrer">@AERA_m</a></div>'}</div>`;
  }

  function trialBar(S) {
    const L = S.lic;
    if (!L || !L.trial) return '';
    return `<div class="trial"><div class="trl"><span>Free trial: one session</span><button class="tl2" data-act="licOpen">Enter key</button></div></div>`;
  }

  function full(S, V) {
    const foot = `<span>v${VERSION}</span>`;
    if ((S.lic && !S.lic.ok) || S.licOpen) return `${header(S)}${licenseView(S)}<div class="foot">${foot}</div>`;
    return `${header(S)}${trialBar(S)}${S.tab === 'trade' ? tradeTab(S, V) : settingsTab(S)}<div class="foot">${foot}</div>${S.logOpen ? logOverlay(S, V) : ''}${S.card ? cardOverlay(S) : ''}`;
  }

  function cardOverlay(S) {
    const c = S.card;
    return `<div class="over" data-v="${c.v}"><div class="oh"><span>Result card</span><button class="ib" data-act="cardClose" aria-label="Close">\u2715</button></div><div class="ob"><div class="cardbox"></div>
      ${tog(S, 'cardHide', 'Hide the amount', c.hide).replace('data-act="toggle"', 'data-act="cardHide"')}
      <div class="two"><button class="sec" data-act="cardOut" data-how="copy">Copy image</button><button class="sec" data-act="cardOut" data-how="save">Save</button></div>
      <button class="sec" data-act="cardOut" data-how="link">Copy link to AERA</button><div class="sub" style="text-align:center;min-height:1.4em">${c.msg}</div></div></div>`;
  }

  function slotsHtml(states) {
    const n = states.length;
    const cols = n % 7 === 0 ? 7 : n % 6 === 0 ? 6 : n % 5 === 0 ? 5 : Math.ceil(n / 2);
    return `<div class="slots" style="grid-template-columns:repeat(${cols},1fr)">${states.map((s, i) => `<div class="slot ${s}">${i + 1}</div>`).join('')}</div>`;
  }

  const kv = (l, v, c) => `<div><span>${l}</span><b class="${c || ''}">${v}</b></div>`;
  function detailsHtml(S, V) {
    const a = S.live.asset, line = V.active ? `Wins ${V.wins} of ${S.session.winsNeeded} \u00b7 ${V.slotsLeft} left` : `Wins ${V.wins} of ${S.session.winsNeeded} \u00b7 trades ${V.used}`;
    return `<button class="line" data-act="details" title="Session details" aria-expanded="${!!S.detailsOpen}">${line}</button>`
      + (S.detailsOpen ? `<div class="kv">${kv('Balance', usd(V.shownBalance))}${kv('Target', usd(V.shownTarget))}${kv('Result', signed(V.pl), V.pl < 0 ? 'r' : V.pl > 0 ? 'g' : '')}${kv('Payout', S.live.payout != null ? S.live.payout + '%' : '\u2014', lowPayout(S) ? 'r' : '')}${kv('Asset', a ? esc(a.name) : '\u2014')}</div>` : '');
  }

  function logRows(trades, reserved, total) {
    const res = reserved || 0;
    return trades.slice().reverse().map((t, i) => {
      const n = (total || trades.length) - i;
      return `<div class="lr"><span class="n">${n}</span><span class="${t.result}">${t.result}</span><span>${usd(t.stake)}</span>
        <span class="p">${t.result === 'WIN' ? t.payout + '%' : ''}</span><span class="b">${usd(t.balanceAfter - res)}</span></div>`;
    }).join('');
  }

  /* summary shown after "End session" */
  function reportHtml(S) {
    const r = S.report; if (!r) return '';
    return `<div class="acc"><div class="acch" data-act="closeReport"><span>SESSION STATS</span><span>\u2715</span></div>
      <div class="kv">${kv('Start balance', usd(r.startBalance))}${kv('End balance', usd(r.endBalance))}
        ${kv('P/L', signed(r.pl), r.pl < 0 ? 'r' : r.pl > 0 ? 'g' : '')}${kv('Sessions won', r.won + ' / ' + r.sessions)}
        ${kv('Trades', r.trades)}${Math.abs(r.other || 0) >= 0.01 ? kv('Outside sessions', signed(r.other)) : ''}${kv('Ended', clock(r.endedAt))}</div></div>`;
  }

  const lowPayout = (S) => S.live.payout != null && S.live.payout < (Number(S.settings.minPayout) || 0);
  function payoutWarn(S) {
    if (!lowPayout(S)) return '';
    return `<div class="warn">Payout is ${S.live.payout}%, below your ${S.settings.minPayout}%. ${S.better ? 'Higher now' : 'Open the asset list and AERA will show the best one'}${S.better ? `: <b>${esc(S.better.name)}</b> ${S.better.pay}%` : '.'}</div>`;
  }

  function setupWarn(S) {
    const f = S.fields;
    if (!f || (f.amount && f.buy && f.sell)) return '';
    const miss = [!f.amount && 'amount field', !f.buy && 'BUY button', !f.sell && 'SELL button'].filter(Boolean).join(', ');
    return `<div class="warn err">The panel cannot find on this page: ${miss}.</div><button class="sec pri" data-act="wizard">Run setup (3 clicks)</button>`;
  }

  function tradeTab(S, V) {
    if (S.other || (S.wrongAcc && V && (V.active || S.pending))) return guardView(S, V);
    if (!S.session) return plannerView(S);
    return V.active ? activeView(S, V) : finishedView(S, V);
  }

  function presetsHtml(S) {
    const s = S.settings, list = S.presets || [];
    if (!list.length) return '';
    const cur = list.find((p) => p.wins === s.winsNeeded && p.slots === s.slots);
    const names = { recommended: 'Recommended', conservative: 'Conservative', medium: 'Medium', aggressive: 'Aggressive', classic: 'Classic', steady: 'Steady' };
    const tags = { recommended: 'Best balance of profit and safety', conservative: 'Slow and steady', medium: 'More profit, more risk', aggressive: 'Big profit, big risk', classic: 'Longest plan, lowest fail chance', steady: 'A bit more profit, still safe' };
    const terms = (w, n) => `${w} win${w === 1 ? '' : 's'} in ${n} trades`;
    const head = `<button class="pbtn" data-act="presets" aria-expanded="${!!S.presetsOpen}"><b>${cur ? names[cur.id] : 'My plan'}</b><span>${terms(s.winsNeeded, s.slots)}</span><svg viewBox="0 0 24 24"><path d="M5 9l7 7 7-7"/></svg></button>`;
    if (!S.presetsOpen) return head;
    const row = (p) => `<button class="prow ${cur && cur.id === p.id ? 'sel' : ''} ${p.fits ? '' : 'off'}" data-act="preset" data-w="${p.wins}" data-n="${p.slots}" title="${tags[p.id]}" ${p.fits ? '' : 'disabled'}>
      <span><b>${names[p.id]}</b><small>${terms(p.wins, p.slots)}</small></span>${p.fits ? `<em>+${usd(p.profit)}</em><i>${p.fail < 1 ? p.fail.toFixed(2) : p.fail.toFixed(1)}%</i>` : `<em>Needs ${usd(p.minCapital)}</em>`}</button>`;
    return head + `<div class="plist"><div class="phead"><span>Preset</span><span>Goal</span><span>Fail</span></div>${list.map(row).join('')}<div class="pnote">Fail chance at a 50% win rate</div></div>`;
  }

  /* the session belongs to another account, or another tab runs it */
  function guardView(S, V) {
    if (S.other) return `<div class="body"><div class="note">AERA already runs in another tab</div><div class="sub">Two tabs would place trades from the same plan. Continue there, or move the session to this tab.</div>
      <button class="sec pri" data-act="takeover">Continue here</button></div>`;
    return `<div class="body"><div class="note">This session belongs to the ${esc(S.session.account)} account</div><div class="sub">Now ${esc(S.live.account)} is open. Buttons are locked so the stake does not go to the wrong account. Switch back, and the session goes on.</div>
      ${S.pending ? '' : '<button class="sec" data-act="end">End session</button>'}</div>`;
  }

  const pct = (x) => (x * 100 < 1 && x > 0 ? (x * 100).toFixed(2) : (x * 100).toFixed(1)) + '%';
  function plannerView(S) {
    const s = S.settings, w = S.worst, auto = s.targetMode === 'auto', E = root.PPEngine;
    const inp = (k, val, extra) => `<input data-set="${k}" type="number" value="${esc(val)}" ${extra || ''}>`;
    const cell = (label, inner) => `<div class="pc"><label>${label}</label>${inner}</div>`;
    const fail = E.failChance(Math.min(s.winsNeeded, s.slots), s.slots) * 100;
    const caution = w && (w.short || lowPayout(S));
    const notes = !w ? '<div class="warn">Waiting for balance and payout from the page\u2026</div>'
      : w.short ? `<div class="warn err">${usd(w.minCapital)} or more is needed for this plan.</div>` : '';
    const toast = S.msg ? `<div class="warn ${S.msg.kind === 'err' ? 'err' : ''}">${esc(S.msg.text)}</div>` : '';
    const controls = adj ? `<div class="pg">
        ${auto ? cell('Risk amount', `<div class="pin">${inp('targetValue', s.targetValue, 'min="1" max="100" step="1"')}<span>%</span></div>`) : cell('Target profit $', inp('targetValue', s.targetValue, 'min="0.01" step="0.01"'))}
        ${cell('Trades', inp('slots', s.slots, 'min="3" max="20" step="1"'))}${cell('Wins needed', inp('winsNeeded', s.winsNeeded, 'min="1" max="5" step="1"'))}</div>
      ${w ? `<div class="kv">${kv('First stake', usd(w.first))}${kv('Possible loss', usd(w.maxLiquidation))}${kv('Fail chance', (fail < 1 ? fail.toFixed(2) : fail.toFixed(1)) + '%')}</div>` : ''}
      ` : '';
    return `<div class="body">${stage('Session goal')}
      ${reportHtml(S)}
      ${presetsHtml(S)}${controls}
      ${setupWarn(S)}${payoutWarn(S)}${notes}${toast}
      <button class="sec go ${caution ? 'dim' : 'pri'}" data-act="start" ${w && !S.dayBlocked ? '' : 'disabled'}>${S.dayBlocked ? 'Daily loss limit reached' : caution ? 'Start anyway' : 'Start session'}</button>
      <div class="lnks"><button class="lnk" data-act="adj">${adj ? 'Hide controls' : 'Adjust plan'}</button>${S.series ? '<button class="lnk" data-act="end">End session \u00b7 show stats</button>' : ''}<button class="lnk" data-act="log">Session log</button></div></div>`;
  }

  function activeView(S, V) {
    const sess = S.session, p = S.pending, cp = S.settings.compact;
    let msg = '';
    if (V.belowMin) msg = `The plan now calls for ${usd(V.stake)}, below Pocket Option's ${usd(sess.minStake)} minimum. Trading on would break the sequence.`;
    else if (V.tooBig) msg = `The plan calls for ${usd(V.stake)} \u2014 more than is left for this session. Stop here.`;
    else if (V.overCap) msg = `The plan calls for ${usd(V.stake)}, above your ${S.settings.maxStakePct}% stake cap (${usd(V.cap)}). Raise the cap in Settings or end the session.`;
    else if (!V.stake) msg = 'Payout or balance not detected \u2014 open Settings \u2192 Check page.';
    const dis = S.paused || S.busy || p ? 'disabled' : '';
    const left = p && p.openedAt ? Math.max(0, Math.ceil(((p.endAt || p.openedAt + p.expiry * 1000) - Date.now()) / 1000)) : null;
    const state = p ? (left === 0 ? 'Waiting for the result' : p.openedAt ? 'TRADE RUNNING' : 'PLACING TRADE\u2026') : S.paused ? 'Paused' : 'Next stake';
    const count = left ? `<b>${left}S</b>` : '';
    const adjNote = p ? '' : V.bumped ? `<div class="sub">plan ${usd(V.planned)} \u2192 site minimum ${usd(sess.minStake)}</div>` : V.capped ? `<div class="sub">plan ${usd(V.planned)} \u2192 all that is left</div>` : '';
    const amt = cp && V.stake ? ' ' + usd(p ? p.stake : V.stake) : '';
    const endLbl = Math.abs(V.pl) < 0.005 || p ? 'End session' : `End session and ${V.pl > 0 ? 'keep' : 'take'} ${signed(V.pl)}`;
    const buttons = msg && !p ? `<div class="warn err">${esc(msg)}</div>`
      : `<div class="two"><button class="btn buy" data-act="trade" data-side="buy" ${dis}>BUY${amt}${S.settings.hotkeys && !cp ? '<small>Alt \u2191</small>' : ''}</button><button class="btn sell" data-act="trade" data-side="sell" ${dis}>SELL${amt}${S.settings.hotkeys && !cp ? '<small>Alt \u2193</small>' : ''}</button></div>`;
    const ask = p && S.ask ? `<div class="sub">How did this trade close?</div><div class="seg">${[['W', 'Won'], ['L', 'Lost'], ['T', 'Refund']].map(([k, n]) => `<button class="sec" data-act="settle" data-r="${k}">${n}</button>`).join('')}</div>` : '';
    const links = `${ask}<div class="lnks">${p && p.openedAt ? '<button class="lnk" data-act="ask">Trade already closed?</button>' : `<button class="lnk" data-act="end" ${p ? 'disabled' : ''}>${endLbl}</button>`}${cp ? '' : '<button class="lnk" data-act="log">Session log</button>'}</div>`;
    const toast = (S.msg ? `<div class="warn ${S.msg.kind === 'err' ? 'err' : ''}">${esc(S.msg.text)}</div>` : '') + setupWarn(S) + payoutWarn(S);
    if (cp) return `<div class="body">${slotsHtml(V.slotStates)}${toast}${buttons}${p ? `<div class="running"><span>${state}</span> ${count}</div>` : ''}${links}</div>`;
    const ml = S.settings.miniLog && sess.trades.length ? `<div class="log">${logRows(sess.trades.slice(-5), sess.reserved || 0, sess.trades.length)}</div>` : '';
    return `<div class="body">${stage(state, count)}${detailsHtml(S, V)}${adjNote}${toast}${buttons}${links}${ml}</div>`;
  }

  function finishedView(S, V) {
    const sess = S.session, cp = S.settings.compact, trial = S.lic && S.lic.done;
    const note = V.status === 'won' ? 'Target reached' : V.status === 'lost' ? 'All trades used' : '';
    return `<div class="body">${cp ? `<div class="note ${V.pl < 0 ? 'r' : 'g'}">${signed(V.pl)}</div>${slotsHtml(V.slotStates)}` : stage('Stop', '', V.status === 'won' ? 'won' : '') + detailsHtml(S, V)}
      ${note ? `<div class="note" style="text-align:center">${note}</div>` : ''}${payoutWarn(S)}
      ${trial ? '<button class="sec pri" data-act="trialNext">Continue with AERA</button>' : '<button class="sec pri" data-act="start">Repeat Session</button><button class="sec" data-act="end">End session</button>'}
      <div class="lnks">${trial ? '' : '<button class="lnk" data-act="change">Change plan</button>'}<button class="lnk" data-act="card">Share</button>${cp ? '' : '<button class="lnk" data-act="log">Session log</button>'}</div>
      ${!cp && S.settings.miniLog && sess.trades.length ? `<div class="log">${logRows(sess.trades.slice(-5), sess.reserved || 0, sess.trades.length)}</div>` : ''}</div>`;
  }

  function tog(S, key, label, on, info) {
    const open = info && S.info && S.info[key];
    return `<div class="tr"><span class="tl">${label}${info ? `<button class="ibtn" data-act="info" data-key="${key}">i</button>` : ''}</span>
      <button class="sw ${on ? 'on' : ''}" data-act="toggle" data-key="${key}"></button><span class="oo ${on ? 'on' : ''}">${on ? 'On' : 'Off'}</span></div>${open ? `<div class="warn" style="margin:8px 0">${esc(info)}</div>` : ''}`;
  }

  function settingsTab(S) {
    const s = S.settings;
    const inp = (k, type, extra) => `<input data-set="${k}" type="${type}" value="${esc(s[k])}" ${extra || ''}>`;
    const d = S.check;
    const line = (ok, label, val) => `<div class="${ok ? 'ok' : 'no'}">${ok ? '\u2713' : '\u2717'} ${label}${val != null ? ': ' + esc(val) : ''}</div>`;
    const L = S.lic || { ok: false };
    const sec = (title, inner) => `<div class="body"><div class="subh"><button class="back" data-act="subBack" aria-label="Back">${BACK}</button>${title}</div>${inner}</div>`;
    if (sub === 'license') return sec('License', `${licBlock(S, 'License key')}`);
    if (sub === 'prefs') return sec('Look and sound', `<div class="lbl">Celebration</div>
      <div class="seg"><button class="sec ${s.celebration === 'sparkles' ? 'on' : ''}" data-act="celeb" data-v="sparkles">Ring</button><button class="sec ${s.celebration === 'retro' ? 'on' : ''}" data-act="celeb" data-v="retro">Retro Future</button><button class="sec ${s.celebration === 'off' ? 'on' : ''}" data-act="celeb" data-v="off">Off</button></div>
      <div>${tog(S, 'motion', 'Animations', motionOn(S), 'Movement of the orbit and the light. By default this follows the system setting.')}${tog(S, 'sounds', 'Sounds', s.sound !== 'off')}${s.sound !== 'off' ? `<div class="row"><label>Volume %</label>${inp('volume', 'number', 'min="0" max="100" step="5"')}</div>` : ''}${tog(S, 'hideId', 'Hide ID number', !!s.hideId)}${tog(S, 'miniLog', 'Mini log', !!s.miniLog)}
      
      
      ${tog(S, 'compact', 'Compact mode', !!s.compact, 'Strips the trading panel back to the grid and buttons. Mini log switches off. Warnings still show.')}
      </div>`);
    if (sub === 'plan') return sec('Trading plan', `<div><div class="row"><label>Target type<small>Auto = fit all trades into the risk amount</small></label><select data-set="targetMode"><option value="auto" ${s.targetMode === 'auto' ? 'selected' : ''}>Auto</option><option value="percent" ${s.targetMode === 'percent' ? 'selected' : ''}>% of balance</option><option value="fixed" ${s.targetMode === 'fixed' ? 'selected' : ''}>Fixed $</option></select></div>
      <div class="row"><label>Min stake $</label>${inp('minStake', 'number', 'min="0.01" step="0.01"')}</div>
      <div class="row"><label>Daily loss limit, %<small>0 = off</small></label>${inp('dayLossPct', 'number', 'min="0" max="100" step="1"')}</div>
      <div class="row"><label>Max stake cap<small>% of balance, 0 = off</small></label>${inp('maxStakePct', 'number', 'min="0" max="100" step="0.5"')}</div>
      <div class="row"><label>Min payout %</label>${inp('minPayout', 'number', 'min="50" max="100" step="1"')}</div>
      <div class="row"><label>BUY / SELL does</label><select data-set="clickMode"><option value="auto" ${s.clickMode === 'auto' ? 'selected' : ''}>Click on site</option><option value="fill" ${s.clickMode === 'fill' ? 'selected' : ''}>Only fill stake</option></select></div>
      ${tog(S, 'hotkeys', 'Hotkeys', !!s.hotkeys, 'Alt + arrow up = BUY, Alt + arrow down = SELL. A trade opens at once, without a question. Works only while a session is running and the panel is open.')}
      ${tog(S, 'dynamicStaking', 'Dynamic staking', s.dynamicStaking !== false, 'Pocket Option changes an asset\u2019s payout while you trade. With this on, the stakes you have left follow the live payout so the plan stays correct. Your trades and wins do not change. Off = the payout is frozen at the start of the session.')}
      ${tog(S, 'autoContinue', 'Auto continue', !!s.autoContinue, 'Starts the next session automatically a few seconds after one ends in profit, resized to your new balance.')}
      ${tog(S, 'testMode', 'Test mode', !!s.testMode, 'Practice run: nothing is typed or clicked on the site. Trades are simulated (coin flip, with the live payout) on a virtual balance. Turn it on or off only between sessions.')}</div>`);
    if (sub === 'page') return sec('Page setup', `<button class="sec pri" data-act="wizard">Run setup (3 clicks)</button>
      ${S.msg ? `<div class="warn ${S.msg.kind === 'err' ? 'err' : ''}">${esc(S.msg.text)}</div>` : ''}
      <div class="seg">${[['amount', 'Amount'], ['buy', 'BUY'], ['sell', 'SELL']].map(([k, n]) => `<button class="sec ${s.selectors[k] ? 'on' : ''}" data-act="pick" data-key="${k}">${s.selectors[k] ? '\u2713 ' : ''}${n}</button>`).join('')}</div>
      <div class="sub">Saved per website. Or fix one element: press it, then click that element on the site.</div>
      <button class="sec" data-act="check">Check page</button>
      ${d ? `<div class="chk">${line(d.account, 'Account', d.account)}${line(d.balance != null, 'Balance', d.balance)}${line(d.payout != null, 'Payout', d.payout != null ? d.payout + '%' : null)}${line(!!d.asset, 'Asset', d.asset)}${line(d.expiry != null, 'Expiry', d.expiry != null ? d.expiry + 's' : 'not read (fallback used)')}${line(d.amountField, 'Amount field')}${line(d.buyButton, 'Up/Buy button')}${line(d.sellButton, 'Down/Sell button')}</div>` : ''}
      <button class="lnk" style="align-self:center" data-act="info" data-key="support" aria-expanded="${!!(S.info && S.info.support)}">${S.info && S.info.support ? 'Hide' : 'For support'}</button>
      ${S.info && S.info.support ? `<button class="sec" data-act="debug">Copy page report</button>
      <div class="lbl">Selector overrides (optional)</div>
      <div>${['balance', 'amount', 'buy', 'sell', 'asset', 'payout'].map((k) => `<div class="row"><label>${k}</label><input data-set="sel_${k}" type="text" placeholder="CSS selector" value="${esc(s.selectors[k])}"></div>`).join('')}</div>
      <div><div class="row"><label>Expiry fallback (s)</label>${inp('expirySec', 'number', 'min="5" step="1"')}</div>
      <div class="row"><label>Loss detect delay (ms)<small>used until the first payout; then it follows the site</small></label>${inp('lossGraceMs', 'number', 'min="0" max="5000" step="100"')}</div>
      <div class="row"><label>Stake entry<small>Keypad = tap the on-screen digits (mobile site)</small></label><select data-set="amountMode"><option value="auto" ${s.amountMode === 'auto' || !s.amountMode ? 'selected' : ''}>Auto</option><option value="type" ${s.amountMode === 'type' ? 'selected' : ''}>Typing</option><option value="keypad" ${s.amountMode === 'keypad' ? 'selected' : ''}>On-screen keypad</option></select></div></div>` : ''}`);
    return `<div class="body" style="gap:0"><div class="subh"><button class="back" data-act="tab" data-tab="trade" aria-label="Back">${BACK}</button>Settings</div>
      <button class="nav" data-act="sub" data-sub="license"><span>License<small>${L.ok ? (L.trial ? 'Free trial' : 'Active') : 'Not activated'}</small></span>${NEXT}</button>
      <button class="nav" data-act="sub" data-sub="prefs"><span>Look and sound</span>${NEXT}</button>
      <button class="nav" data-act="sub" data-sub="plan"><span>Trading plan</span>${NEXT}</button>
      <button class="nav" data-act="sub" data-sub="page"><span>Page setup</span>${NEXT}</button>
      <button class="lnk" style="align-self:center;margin-top:14px" data-act="reset">Reset all data</button>
      </div>`;
  }

  function logOverlay(S, V) {
    const sess = S.session;
    const hist = S.history.filter((x) => x.trades.length).reverse().slice(0, 15), own = root.PPEngine.ownStats(S.history, S.live.account);
    return `<div class="over"><div class="oh"><span>Session Log</span><button class="ib" data-act="log">\u2715</button></div><div class="ob">
      ${sess ? `<div class="lbl">Current session \u00B7 ${clock(sess.startedAt)}</div><div class="log" style="max-height:none">${sess.trades.length ? logRows(sess.trades, sess.reserved || 0) : '<div class="sub">No trades yet</div>'}</div>` : '<div class="sub">No active session</div>'}
      <div class="two"><button class="sec" data-act="csv">Export CSV</button><button class="sec" data-act="card">Result card</button></div>
      ${own.trades ? `<div class="kv">${kv('Trades you win', pct(own.rate) + ' of ' + own.trades)}${S.live.payout ? kv('Break-even at', pct(1 / (1 + S.live.payout / 100))) : ''}</div>` : ''}
      <div class="lbl">Past sessions</div>
      ${hist.length ? hist.map((x) => { const sm = root.PPEngine.summary(x); return `<div class="lr" style="grid-template-columns:62px 1fr auto"><span class="n">${clock(sm.startedAt)}</span><span class="${sm.pl >= 0 ? 'WIN' : 'LOSS'}">${signed(sm.pl)}</span><span class="b">${sm.wins}/${sm.winsNeeded} wins \u00B7 ${sm.trades} tr</span></div>`; }).join('') : '<div class="sub">Nothing yet</div>'}
    </div></div>`;
  }

  root.PPUI = { create, usd, signed, fmt, clock };
})(typeof self !== 'undefined' ? self : globalThis);
