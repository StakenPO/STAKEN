// AERA — Cloudflare Worker: приём постбэков Pocket Option, привязка ID аккаунта, выдача ключей, админка.
// Статика (index.html, status.html, admin.html) отдаётся через binding ASSETS.
//
// Схема работы:
//   1. Сайт создаёт click_id и открывает регистрацию Pocket Option со ссылкой, где есть этот click_id.
//   2. Pocket Option шлёт постбэки reg / ftd на /pb (с click_id, trader_id, sumdep).
//      Каждый аккаунт (trader_id) хранится в таблице regs и закрепляется за первым click_id, с которым пришёл.
//      Под одним click_id может быть несколько аккаунтов (клиент создал, забыл, создал новый).
//   3. Клиент на странице статуса вводит ID своего аккаунта (/api/bind). ID должен быть среди аккаунтов,
//      зарегистрированных именно с его click_id. Чужой аккаунт взять нельзя.
//   4. Когда ID подтверждён и депозит этого аккаунта >= MIN_DEPOSIT, клиенту выдаётся ключ (один ключ на click_id).
//      Ключ берётся из пула, а если пул пуст, сервер сам генерирует новый.
//   5. Расширение проверяет ключ на сервере (/api/license/activate и /api/license/check): ключ привязывается
//      к устройствам (не больше MAX_DEVICES), сервер возвращает подписанный токен (ECDSA P-256), который
//      расширение проверяет встроенным публичным ключом. Ключ можно заблокировать или сбросить устройства в админке.

const HEX32 = /^[a-f0-9]{32}$/;
const UID_RE = /^\d{4,15}$/;
const EVENTS_REG = ["reg", "registration"];
const EVENTS_FTD = ["ftd", "deposit"];
let schemaReady = null;

const json = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

function safeEq(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
}

const minDeposit = (env) => Number(env.MIN_DEPOSIT) || 100;
const now = () => Math.floor(Date.now() / 1000);
// Метка источника из ссылки вида /?s=ivan
const SRC_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/;
const cleanSrc = (v) => { const x = String(v || "").toLowerCase().trim(); return SRC_RE.test(x) ? x : null; };

// ---------- Ограничение частоты по IP ----------
// Сам IP не хранится: только хеш и счётчик, старые записи удаляются
async function ipKey(env, req, kind) {
  let ip = req.headers.get("cf-connecting-ip");
  if (!ip) return null;                                   // в Cloudflare заголовок есть всегда
  if (ip.includes(":")) ip = ip.split(":").slice(0, 4).join(":"); // IPv6: вся подсеть /64
  const h = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + "|" + (env.ADMIN_TOKEN || "")));
  return kind + ":" + [...new Uint8Array(h)].slice(0, 12).map((x) => x.toString(16).padStart(2, "0")).join("");
}
async function hit(env, k, secs) {
  if (!k) return 0;
  const t = now();
  const r = await env.DB.prepare(
    `INSERT INTO limits(k,n,t) VALUES(?1,1,?2)
     ON CONFLICT(k) DO UPDATE SET n=CASE WHEN t<=?2-?3 THEN 1 ELSE n+1 END, t=CASE WHEN t<=?2-?3 THEN ?2 ELSE t END RETURNING n`
  ).bind(k, t, secs).all();
  if (Math.random() < 0.02) await env.DB.prepare("DELETE FROM limits WHERE t<?1").bind(t - 86400).run();
  return r.results[0].n;
}
async function readJson(req) {
  const t = await req.text();
  let v = null; try { v = JSON.parse(t); } catch (e) { /* пустой объект */ }
  return v && typeof v === "object" && !Array.isArray(v) ? v : {};
}
const getRow = (env, id) => env.DB.prepare("SELECT * FROM clicks WHERE click_id=?1").bind(id).first();

// ---------- Лицензии: общие функции ----------
const DAY_MS = 86400000;
const KEY_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // 32 символа без похожих (0/O, 1/I)
const DEV_RE = /^[a-f0-9]{32}$/;
const KEY_RE = /^PP[A-Z0-9]{16}$/;
const maxDevices = (env) => Math.max(1, parseInt(env.MAX_DEVICES, 10) || 2);
const autoDays = (env) => { const n = parseInt(env.AUTO_KEY_DAYS, 10); return Number.isFinite(n) && n >= 0 ? n : 0; }; // 0 = навсегда
const ttlMs = (env) => (parseInt(env.LICENSE_TTL_HOURS, 10) || 72) * 3600000;
const parseDays = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 && n <= 3650 ? n : null; };
const normKey = (k) => String(k || "").toUpperCase().replace(/[^A-Z0-9]/g, "");
const fmtKey = (n) => `${n.slice(0, 2)}-${n.slice(2, 6)}-${n.slice(6, 10)}-${n.slice(10, 14)}-${n.slice(14, 18)}`;
const canonKey = (k) => { const n = normKey(k); return KEY_RE.test(n) ? fmtKey(n) : k; };

function genKey() {
  const b = crypto.getRandomValues(new Uint8Array(16));
  let s = "PP";
  for (const x of b) s += KEY_ALPHABET[x % 32];
  return fmtKey(s);
}

// Создаёт новый ключ прямо на сервере и сразу закрепляет его за получателем
async function createKey(env, claimedBy, note, days) {
  for (let i = 0; i < 5; i++) {
    const key = genKey();
    const r = await env.DB.prepare(
      "INSERT OR IGNORE INTO keys(key,added_at,claimed_by,claimed_at,note,days) VALUES(?1,?2,?3,?4,?5,?6) RETURNING key"
    ).bind(key, now(), claimedBy, now(), note, days).all();
    if (r.results && r.results[0]) return key;
  }
  throw new Error("key_generation_failed");
}

const b64u = (buf) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

let signKeyCache = null;
async function getSignKey(env) {
  if (!env.LICENSE_PRIVATE_JWK) return null;
  if (!signKeyCache || signKeyCache.raw !== env.LICENSE_PRIVATE_JWK) {
    const key = await crypto.subtle.importKey(
      "jwk", JSON.parse(env.LICENSE_PRIVATE_JWK), { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]
    );
    signKeyCache = { raw: env.LICENSE_PRIVATE_JWK, key };
  }
  return signKeyCache.key;
}

async function signToken(env, payload) {
  const k = await getSignKey(env);
  if (!k) return null;
  const body = b64u(new TextEncoder().encode(JSON.stringify(payload)));
  const sig = await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, k, new TextEncoder().encode(body));
  return body + "." + b64u(sig);
}

// ---------- Схема БД (создаётся и обновляется автоматически) ----------
// clicks: одна строка на click_id (ключ, введённый клиентом ID, число попыток).
// regs:   одна строка на аккаунт Pocket Option (trader_id), с click_id, с которым он пришёл (может быть NULL).
function ensureSchema(env) {
  if (!schemaReady) {
    schemaReady = (async () => {
      const hadRegs = await env.DB.prepare("SELECT 1 AS x FROM sqlite_master WHERE type='table' AND name='regs'").first();
      await env.DB.batch([
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS clicks(
          click_id TEXT PRIMARY KEY, created_at INTEGER, reg_at INTEGER, ftd_at INTEGER,
          trader_id TEXT, dep REAL DEFAULT 0, key TEXT, uid TEXT, bind_n INTEGER DEFAULT 0)`),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS keys(
          key TEXT PRIMARY KEY, added_at INTEGER, claimed_by TEXT, claimed_at INTEGER, note TEXT)`),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS events(
          ts INTEGER, event TEXT, click_id TEXT, trader_id TEXT, dep REAL, result TEXT)`),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS regs(
          trader_id TEXT PRIMARY KEY, click_id TEXT, reg_at INTEGER, ftd_at INTEGER, dep REAL DEFAULT 0)`),
        env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_regs_click ON regs(click_id)`),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS activations(
          key TEXT, device TEXT, first_at INTEGER, last_at INTEGER, PRIMARY KEY(key, device))`),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS limits(k TEXT PRIMARY KEY, n INTEGER, t INTEGER)`),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS trials(id TEXT PRIMARY KEY, used INTEGER DEFAULT 0, first_at INTEGER)`),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS trial_keys(
          key TEXT PRIMARY KEY, cid TEXT UNIQUE, created_at INTEGER, net TEXT, src TEXT, device TEXT, started_at INTEGER)`),
        env.DB.prepare(`CREATE INDEX IF NOT EXISTS idx_trial_net ON trial_keys(net, created_at)`),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS sources(src TEXT PRIMARY KEY, title TEXT, created_at INTEGER)`),
        env.DB.prepare(`CREATE TABLE IF NOT EXISTS hits(
          day INTEGER, src TEXT, visits INTEGER DEFAULT 0, downloads INTEGER DEFAULT 0, demos INTEGER DEFAULT 0, finishes INTEGER DEFAULT 0, PRIMARY KEY(day, src))`),
      ]);
      const hinfo = await env.DB.prepare("PRAGMA table_info(hits)").all();
      const hhave = new Set((hinfo.results || []).map((r) => r.name));
      for (const c of ["demos", "finishes"]) if (!hhave.has(c)) await env.DB.prepare(`ALTER TABLE hits ADD COLUMN ${c} INTEGER DEFAULT 0`).run();
      // Если таблица clicks создана старой версией Worker, добавляем новые столбцы
      const info = await env.DB.prepare("PRAGMA table_info(clicks)").all();
      const have = new Set((info.results || []).map((r) => r.name));
      if (!have.has("uid")) await env.DB.prepare("ALTER TABLE clicks ADD COLUMN uid TEXT").run();
      if (!have.has("bind_n")) await env.DB.prepare("ALTER TABLE clicks ADD COLUMN bind_n INTEGER DEFAULT 0").run();
      if (!have.has("src")) await env.DB.prepare("ALTER TABLE clicks ADD COLUMN src TEXT").run();
      // Лицензии: столбцы в keys и таблица устройств
      const kinfo = await env.DB.prepare("PRAGMA table_info(keys)").all();
      const khave = new Set((kinfo.results || []).map((r) => r.name));
      if (!khave.has("days")) await env.DB.prepare("ALTER TABLE keys ADD COLUMN days INTEGER").run();
      if (!khave.has("until")) await env.DB.prepare("ALTER TABLE keys ADD COLUMN until INTEGER").run();
      if (!khave.has("activated_at")) await env.DB.prepare("ALTER TABLE keys ADD COLUMN activated_at INTEGER").run();
      if (!khave.has("revoked")) await env.DB.prepare("ALTER TABLE keys ADD COLUMN revoked INTEGER DEFAULT 0").run();
      // Один раз переносим аккаунты из старой схемы (trader_id/dep лежали прямо в clicks)
      if (!hadRegs) {
        await env.DB.batch([
          env.DB.prepare(
            `INSERT OR IGNORE INTO regs(trader_id,click_id,reg_at,ftd_at,dep)
             SELECT trader_id, CASE WHEN click_id LIKE 't:%' THEN NULL ELSE click_id END, reg_at, ftd_at, COALESCE(dep,0)
             FROM clicks WHERE trader_id IS NOT NULL AND trader_id!=''`
          ),
          env.DB.prepare("DELETE FROM clicks WHERE click_id LIKE 't:%'"),
        ]);
      }
    })().catch((e) => { schemaReady = null; throw e; });
  }
  return schemaReady;
}

// ---------- Ключи ----------
// Тот же формат, что проверяет расширение: PP + 16 букв или цифр (дефисы и пробелы не важны)
const SQL_NORM = "REPLACE(REPLACE(UPPER(key),'-',''),' ','')";
const SQL_VALID = `LENGTH(${SQL_NORM})=18 AND ${SQL_NORM} LIKE 'PP%' AND ${SQL_NORM} NOT GLOB '*[^A-Z0-9]*'`;

// Атомарно забираем свободный ключ из пула
async function claimKey(env, claimedBy, note) {
  const r = await env.DB.prepare(
    `UPDATE keys SET claimed_by=?1, claimed_at=?2, note=?3
     WHERE key=(SELECT key FROM keys WHERE claimed_by IS NULL AND COALESCE(revoked,0)=0 AND ${SQL_VALID} ORDER BY added_at, key LIMIT 1)
     RETURNING key`
  ).bind(claimedBy, now(), note).all();
  return r.results && r.results[0] ? r.results[0].key : null;
}

const releaseKey = (env, key) =>
  env.DB.prepare("UPDATE keys SET claimed_by=NULL, claimed_at=NULL, note=NULL WHERE key=?1").bind(key).run();

// ---------- Главная логика: состояние и выдача ключа ----------
// Состояния: none, need_uid, uid_wait, mismatch, uid_ok, low, taken, dup, empty, key
//   uid_wait: по этому click_id ещё не было ни одной регистрации, ждём постбэк
//   mismatch: регистрации по click_id есть, но введённого ID среди них нет (опечатка или постбэк ещё не пришёл)
//   taken:    аккаунт уже закреплён за другим click_id
async function tryIssue(env, clickId) {
  const min = minDeposit(env);
  const me = await getRow(env, clickId);
  if (!me) return { key: null, state: "none", uid: null, dep: 0, reg: false, ftd: false };

  const cnt = await env.DB.prepare("SELECT COUNT(*) AS n FROM regs WHERE click_id=?1").bind(clickId).first();
  const base = { uid: me.uid || null, dep: 0, reg: !!(cnt && cnt.n > 0), ftd: false };

  let acct = me.uid ? await env.DB.prepare("SELECT * FROM regs WHERE trader_id=?1").bind(me.uid).first() : null;
  if (acct && !acct.click_id) {
    // Постбэк пришёл без click_id: закрепляем аккаунт за тем, кто ввёл этот ID первым
    await env.DB.prepare("UPDATE regs SET click_id=?1 WHERE trader_id=?2 AND click_id IS NULL").bind(clickId, me.uid).run();
    acct = await env.DB.prepare("SELECT * FROM regs WHERE trader_id=?1").bind(me.uid).first();
  }
  const mine = acct && acct.click_id === clickId ? acct : null;
  if (mine) { base.reg = true; base.dep = mine.dep || 0; base.ftd = !!mine.ftd_at; }

  if (me.key) return { ...base, key: me.key, state: "key" };
  if (!me.uid) return { ...base, key: null, state: "need_uid" };
  if (!acct) return { ...base, key: null, state: base.reg ? "mismatch" : "uid_wait" };
  if (!mine) return { ...base, key: null, state: "taken" };

  if (base.dep < min) return { ...base, key: null, state: base.ftd ? "low" : "uid_ok" };

  const dup = await env.DB.prepare(
    "SELECT 1 AS x FROM clicks WHERE uid=?1 AND key IS NOT NULL AND click_id!=?2 LIMIT 1"
  ).bind(me.uid, clickId).first();
  if (dup) return { ...base, key: null, state: "dup" };

  const prev = await env.DB.prepare("SELECT key FROM keys WHERE claimed_by=?1 LIMIT 1").bind(clickId).first();
  let key = prev ? prev.key : null;
  const fresh = !key;
  if (fresh) key = (await claimKey(env, clickId, "auto")) || (await createKey(env, clickId, "auto", autoDays(env)));
  if (!key) return { ...base, key: null, state: "empty" };

  const upd = await env.DB.prepare("UPDATE clicks SET key=?1 WHERE click_id=?2 AND key IS NULL RETURNING key")
    .bind(key, clickId).all();
  if (!upd.results || !upd.results[0]) {
    // Параллельный запрос уже выдал ключ этому клику: возвращаем лишний в пул
    if (fresh) await releaseKey(env, key);
    const again = await getRow(env, clickId);
    return { ...base, key: again && again.key, state: again && again.key ? "key" : "empty" };
  }
  return { ...base, key, state: "key" };
}

// ---------- Постбэк от Pocket Option ----------
async function handlePostback(url, env) {
  if (!env.PB_TOKEN) return new Response("server not configured", { status: 500 });
  const q = url.searchParams;
  if (!safeEq(q.get("token") || "", env.PB_TOKEN)) return new Response("forbidden", { status: 403 });

  const ev = (q.get("event") || "").toLowerCase();
  const clickId = (q.get("click_id") || q.get("clickid") || q.get("subid") || q.get("sub_id1") || "").toLowerCase().trim();
  const trader = (q.get("trader_id") || q.get("uid") || "").replace(/[\s#]/g, "").slice(0, 64);
  const dep = parseFloat(q.get("sumdep") || q.get("amount") || "0") || 0;
  const t = now();

  let result;
  const isReg = EVENTS_REG.includes(ev);
  const isFtd = EVENTS_FTD.includes(ev);
  const target = HEX32.test(clickId) ? clickId : null;

  if (!isReg && !isFtd) result = "unknown_event";
  else if (!trader) result = "no_trader";
  else {
    const row = await env.DB.prepare("SELECT * FROM regs WHERE trader_id=?1").bind(trader).first();
    if (row && row.click_id && target && row.click_id !== target) {
      result = "trader_mismatch"; // аккаунт уже закреплён за другим click_id: игнорируем
    } else {
      const cid = (row && row.click_id) || target; // может быть null, если Pocket Option не прислал click_id
      if (cid) await env.DB.prepare("INSERT OR IGNORE INTO clicks(click_id,created_at) VALUES(?1,?2)").bind(cid, t).run();
      if (isReg) {
        await env.DB.prepare(
          `INSERT INTO regs(trader_id,click_id,reg_at) VALUES(?1,?2,?3)
           ON CONFLICT(trader_id) DO UPDATE SET click_id=COALESCE(click_id,?2), reg_at=COALESCE(reg_at,?3)`
        ).bind(trader, cid, t).run();
        result = "reg_saved" + (cid ? "" : ":no_click_id");
      } else {
        await env.DB.prepare(
          `INSERT INTO regs(trader_id,click_id,reg_at,ftd_at,dep) VALUES(?1,?2,?3,?3,?4)
           ON CONFLICT(trader_id) DO UPDATE SET click_id=COALESCE(click_id,?2), reg_at=COALESCE(reg_at,?3),
           ftd_at=COALESCE(ftd_at,?3), dep=MAX(COALESCE(dep,0),?4)`
        ).bind(trader, cid, t, dep).run();
        result = cid ? "ftd_saved:" + (await tryIssue(env, cid)).state : "ftd_saved:no_click_id";
      }
    }
  }

  await env.DB.prepare("INSERT INTO events(ts,event,click_id,trader_id,dep,result) VALUES(?1,?2,?3,?4,?5,?6)")
    .bind(t, ev, clickId.slice(0, 40), trader, dep, result).run();
  if (Math.random() < 0.05) await env.DB.prepare("DELETE FROM events WHERE ts<?1").bind(t - 30 * 86400).run();
  return new Response("ok");
}

// ---------- Статус для сайта ----------
const publicView = (r, min) => ({ state: r.state, uid: r.uid, reg: r.reg, ftd: r.ftd, dep: r.dep, min, key: r.key });

async function handleStatus(url, env) {
  const c = (url.searchParams.get("c") || "").toLowerCase();
  if (!HEX32.test(c)) return json({ error: "bad_id" }, 400);
  return json(publicView(await tryIssue(env, c), minDeposit(env)));
}

// ---------- Нажатие «Зарегистрироваться» ----------
// Тело: click_id или click_id.метка. Первая метка клиента не перезаписывается
async function handleClick(req, env) {
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  const [id, tag] = (await req.text()).slice(0, 80).toLowerCase().trim().split(".");
  if (!HEX32.test(id)) return json({ ok: false, error: "bad_id" }, 400);
  if ((await hit(env, await ipKey(env, req, "click"), 600)) > 60) return json({ ok: false, error: "too_many" }, 429);
  await env.DB.prepare(
    `INSERT INTO clicks(click_id,created_at,bind_n,src) VALUES(?1,?2,0,?3)
     ON CONFLICT(click_id) DO UPDATE SET src=COALESCE(src,?3)`
  ).bind(id, now(), cleanSrc(tag)).run();
  return json({ ok: true });
}

// ---------- Заходы, пробы панели на сайте и скачивания по меткам ----------
const HITS = { visit: "visits", download: "downloads", demo: "demos", finish: "finishes" };
// Только счётчики по дням: ни IP, ни других данных о посетителе здесь нет
async function handleHit(req, env) {
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  const [kind, tag] = (await req.text()).slice(0, 60).toLowerCase().trim().split(".");
  const col = Object.hasOwn(HITS, kind) ? HITS[kind] : null;
  if (!col) return json({ ok: false, error: "bad_kind" }, 400);
  if ((await hit(env, await ipKey(env, req, "hit"), 600)) > 60) return json({ ok: false, error: "too_many" }, 429);
  await env.DB.prepare(
    `INSERT INTO hits(day,src,${col}) VALUES(?1,?2,1) ON CONFLICT(day,src) DO UPDATE SET ${col}=COALESCE(${col},0)+1`
  ).bind(Math.floor(now() / 86400), cleanSrc(tag) || "").run();
  return json({ ok: true });
}

// ---------- Клиент вводит ID своего аккаунта ----------
// Вводить можно любой аккаунт, зарегистрированный с этим click_id, и менять ID до выдачи ключа.
// Нельзя взять аккаунт, закреплённый за другим click_id.
async function handleBind(req, env) {
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  const body = await readJson(req);
  const c = String(body.c || "").toLowerCase().trim();
  const uid = String(body.uid || "").replace(/\D/g, "");
  if (!HEX32.test(c)) return json({ ok: false, error: "bad_id" }, 400);
  if (!UID_RE.test(uid)) return json({ ok: false, error: "bad_uid" }, 400);
  // Лимит на click_id обходится созданием новых click_id, поэтому есть ещё лимит на IP
  if ((await hit(env, await ipKey(env, req, "bind"), 3600)) > 20) return json({ ok: false, error: "too_many" }, 429);

  await env.DB.prepare("INSERT OR IGNORE INTO clicks(click_id,created_at,bind_n) VALUES(?1,?2,0)").bind(c, now()).run();
  const me = await getRow(env, c);
  if (me.key) return json({ ok: true, ...publicView(await tryIssue(env, c), minDeposit(env)) });
  if ((me.bind_n || 0) >= 15) return json({ ok: false, error: "too_many" }, 429);
  const acct = await env.DB.prepare("SELECT click_id FROM regs WHERE trader_id=?1").bind(uid).first();
  if (acct && acct.click_id && acct.click_id !== c) return json({ ok: false, error: "uid_taken" }, 409);
  await env.DB.prepare("UPDATE clicks SET uid=?1, bind_n=COALESCE(bind_n,0)+1 WHERE click_id=?2").bind(uid, c).run();
  return json({ ok: true, ...publicView(await tryIssue(env, c), minDeposit(env)) });
}

// ---------- Проверка ключа расширением ----------
const CORS = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "POST, OPTIONS",
  "access-control-allow-headers": "content-type",
};
const jsonL = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

// create=true: активация (может занять новое устройство). create=false: проверка уже активированного устройства.
async function licenseAuth(env, rawKey, device, create) {
  const norm = normKey(rawKey);
  if (!KEY_RE.test(norm)) return { status: 400, body: { ok: false, error: "bad_key" } };
  if (!DEV_RE.test(device)) return { status: 400, body: { ok: false, error: "bad_device" } };
  if (!env.LICENSE_PRIVATE_JWK) return { status: 500, body: { ok: false, error: "not_configured" } };

  let row = (await env.DB.prepare("SELECT * FROM keys WHERE key=?1").bind(fmtKey(norm)).first())
    || (await env.DB.prepare(`SELECT * FROM keys WHERE ${SQL_NORM}=?1 LIMIT 1`).bind(norm).first());
  if (!row) return { status: 404, body: { ok: false, error: "invalid_key" } };
  if (row.revoked) return { status: 403, body: { ok: false, error: "revoked" } };

  const t = Date.now();
  const days = row.days == null ? autoDays(env) : row.days;
  const limit = { status: 403, body: { ok: false, error: "device_limit", max: maxDevices(env) } };
  if (row.activated_at != null && row.until && row.until <= t) return { status: 403, body: { ok: false, error: "expired" } };
  const act = await env.DB.prepare("SELECT 1 AS x FROM activations WHERE key=?1 AND device=?2").bind(row.key, device).first();
  if (!act) {
    if (!create) return { status: 403, body: { ok: false, error: "unknown_device" } };
    // Проверка лимита и запись одним запросом: два одновременных запроса не займут одно и то же место
    const ins = await env.DB.prepare(
      `INSERT INTO activations(key,device,first_at,last_at)
       SELECT ?1,?2,?3,?3 WHERE (SELECT COUNT(*) FROM activations WHERE key=?1) < ?4
       ON CONFLICT(key,device) DO UPDATE SET last_at=?3 RETURNING key`
    ).bind(row.key, device, t, maxDevices(env)).all();
    if (!ins.results || !ins.results[0]) return limit;
  } else {
    await env.DB.prepare("UPDATE activations SET last_at=?1 WHERE key=?2 AND device=?3").bind(t, row.key, device).run();
  }

  // Срок отсчитывается с первой активации. Если на устройстве уже есть другой действующий ключ, время складывается
  if (row.activated_at == null) {
    let until = 0;
    if (days > 0) {
      const cur = await env.DB.prepare(
        `SELECT MAX(k.until) AS u FROM activations a JOIN keys k ON k.key=a.key
         WHERE a.device=?1 AND k.key!=?2 AND k.revoked=0 AND k.until>?3`
      ).bind(device, row.key, t).first();
      until = Math.max(t, (cur && cur.u) || 0) + days * DAY_MS;
    }
    await env.DB.prepare("UPDATE keys SET activated_at=?1, until=?2 WHERE key=?3 AND activated_at IS NULL").bind(t, until, row.key).run();
    row = await env.DB.prepare("SELECT * FROM keys WHERE key=?1").bind(row.key).first();
  }
  const life = !row.until;
  if (!life && row.until <= t) return { status: 403, body: { ok: false, error: "expired" } };

  const payload = { v: 1, d: device, life, until: life ? 0 : row.until, iat: t, exp: t + ttlMs(env) };
  const token = await signToken(env, payload);
  return { status: 200, body: { ok: true, token, life, until: payload.until, days } };
}

// ---------- Пробная сессия ----------
// Ключ TR-XXXX-XXXX человек берёт на сайте: один на браузер, не больше TRIALS_PER_NET на сеть за 30 дней.
// Бесплатно одна сессия. used: 0..TRIAL_MS, каждая сделка добавляет часть, законченная сессия заполняет счёт целиком
// (версии до 1.10 так же записывали миллисекунды). Счёт хранит сервер. id: номер установки расширения и метка в хранилище сайта Pocket Option (она переживает
// переустановку), поэтому новая установка продолжает старый счёт, а второй ключ тому же человеку сессию не добавит.
const TRIAL_MS = 5 * 60000;
const TRIAL_RE = /^TR[A-Z0-9]{8}$/;
const trialsPerNet = (env) => Math.max(1, parseInt(env.TRIALS_PER_NET, 10) || 5);

async function trialView(env, cid) {
  const r = await env.DB.prepare(
    "SELECT k.key AS key, k.started_at AS started, COALESCE((SELECT used FROM trials t WHERE t.id=k.device),0) AS used FROM trial_keys k WHERE k.cid=?1"
  ).bind(cid).first();
  return r ? { ok: true, key: r.key, started: !!r.started, over: r.used >= TRIAL_MS } : null;
}

// Кнопка «Попробовать» на сайте. c: номер посетителя (тот же, с которым он потом пойдёт регистрироваться)
async function handleTrialKey(req, env) {
  if (req.method !== "POST") return json({ ok: false, error: "method" }, 405);
  if (req.headers.get("sec-fetch-site") === "cross-site") return json({ ok: false, error: "origin" }, 403);
  const body = await readJson(req), cid = String(body.c || "").toLowerCase();
  if (!HEX32.test(cid)) return json({ ok: false, error: "bad_id" }, 400);
  if ((await hit(env, await ipKey(env, req, "trial"), 600)) > 40) return json({ ok: false, error: "too_many" }, 429);
  const have = await trialView(env, cid);
  if (have) return json(have);
  const net = await ipKey(env, req, "net"), t = now();
  for (let i = 0; i < 4; i++) {
    const b = crypto.getRandomValues(new Uint8Array(8)), c = [...b].map((x) => KEY_ALPHABET[x % 32]).join("");
    // Проверка лимита и запись одним запросом
    await env.DB.prepare(
      `INSERT INTO trial_keys(key,cid,created_at,net,src) SELECT ?1,?2,?3,?4,?5
       WHERE ?4 IS NULL OR (SELECT COUNT(*) FROM trial_keys WHERE net=?4 AND created_at>?3-2592000) < ?6
       ON CONFLICT DO NOTHING`
    ).bind(`TR-${c.slice(0, 4)}-${c.slice(4)}`, cid, t, net, cleanSrc(body.s), trialsPerNet(env)).run();
    const made = await trialView(env, cid);
    if (made) return json(made);
  }
  return json({ ok: false, error: "trial_net" }, 403);
}

// Запрос расширения: с ключом (человек его ввёл) или без (продолжить уже начатый счёт)
async function handleTrial(env, req, body) {
  const ids = [...new Set((Array.isArray(body.ids) ? body.ids : []).slice(0, 2).map((x) => String(x).toLowerCase()))].filter((x) => DEV_RE.test(x));
  if (!ids.length) return { status: 400, body: { ok: false, error: "bad_device" } };
  const used = Math.min(Math.max(Math.round(Number(body.used)) || 0, 0), TRIAL_MS), t = now();
  const marks = (from) => ids.map((_, i) => `?${i + from}`).join(",");
  if (body.key) {
    if ((await hit(env, await ipKey(env, req, "tkey"), 600)) > 30) return { status: 429, body: { ok: false, error: "too_many" } };
    const n = normKey(body.key);
    if (!TRIAL_RE.test(n)) return { status: 400, body: { ok: false, error: "bad_key" } };
    const key = `TR-${n.slice(2, 6)}-${n.slice(6)}`;
    const got = await env.DB.prepare(
      `UPDATE trial_keys SET device=COALESCE(device,?2), started_at=COALESCE(started_at,?3)
       WHERE key=?1 AND (device IS NULL OR device IN (${marks(4)})) RETURNING key`
    ).bind(key, ids[0], t, ...ids).all();
    if (!got.results[0]) {
      const real = await env.DB.prepare("SELECT 1 AS x FROM trial_keys WHERE key=?1").bind(key).first();
      return { status: 403, body: { ok: false, error: real ? "trial_taken" : "invalid_key" } };
    }
  }
  const old = await env.DB.prepare(`SELECT MAX(used) AS used, COUNT(*) AS n FROM trials WHERE id IN (${marks(1)})`).bind(...ids).first();
  if (!old.n && !body.key) return { status: 403, body: { ok: false, error: "need_key" } };
  const max = Math.max(used, old.used || 0);
  for (const id of ids) {
    await env.DB.prepare("INSERT INTO trials(id,used,first_at) VALUES(?1,?2,?3) ON CONFLICT(id) DO UPDATE SET used=MAX(used,?2)").bind(id, max, t).run();
  }
  return { status: 200, body: { ok: true, used: max, limit: TRIAL_MS } };
}

async function handleLicense(req, url, env) {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  if (req.method !== "POST") return jsonL({ ok: false, error: "method" }, 405);
  if (url.pathname === "/api/license/trial") {
    const r = await handleTrial(env, req, await readJson(req));
    return jsonL(r.body, r.status);
  }
  const create = url.pathname === "/api/license/activate";
  if (!create && url.pathname !== "/api/license/check") return jsonL({ ok: false, error: "not_found" }, 404);
  const body = await readJson(req);
  const r = await licenseAuth(env, body.key, String(body.device || "").toLowerCase(), create);
  return jsonL(r.body, r.status);
}

// ---------- Админка ----------
// Какие ключи пула затронуть: {all:true} весь пул, {invalid:true} только с неверным форматом, иначе {keys:[...]}
async function poolTargets(env, body) {
  if (body.all || body.invalid) {
    const rows = (await env.DB.prepare("SELECT key FROM keys WHERE claimed_by IS NULL").all()).results || [];
    let list = rows.map((r) => r.key);
    if (body.invalid && !body.all) list = list.filter((k) => !KEY_RE.test(normKey(k)));
    return list;
  }
  return [...new Set((Array.isArray(body.keys) ? body.keys : []).map(String))].slice(0, 5000);
}

async function handleAdmin(req, url, env) {
  if (!env.ADMIN_TOKEN) return json({ error: "ADMIN_TOKEN not set" }, 500);
  const auth = (req.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  // 10 неверных токенов за 15 минут: этот IP ждёт (даже с верным токеном, иначе перебор не остановить)
  const lk = await ipKey(env, req, "admin");
  const fails = lk ? await env.DB.prepare("SELECT n,t FROM limits WHERE k=?1").bind(lk).first() : null;
  if (fails && fails.n >= 10 && fails.t > now() - 900) return json({ error: "too_many" }, 429);
  if (!safeEq(auth, env.ADMIN_TOKEN)) { if (auth) await hit(env, lk, 900); return json({ error: "unauthorized" }, 401); }
  const path = url.pathname.replace("/api/admin/", "");

  if (path === "overview" && req.method === "GET") {
    const stats = await env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM keys WHERE claimed_by IS NULL) AS free,
              (SELECT COUNT(*) FROM keys WHERE claimed_by IS NOT NULL) AS used,
              (SELECT COUNT(*) FROM regs) AS regs,
              (SELECT COUNT(*) FROM regs WHERE ftd_at IS NOT NULL) AS ftds,
              (SELECT COUNT(*) FROM clicks WHERE key IS NOT NULL) AS issued,
              (SELECT COUNT(*) FROM activations) AS activations`
    ).first();
    const day = now() - 30 * 86400;
    const funnel = await env.DB.prepare(
      `SELECT (SELECT COUNT(*) FROM clicks WHERE uid IS NOT NULL) AS bound,
              (SELECT COUNT(*) FROM clicks WHERE created_at>=?1) AS clicks30,
              (SELECT COUNT(*) FROM clicks c WHERE c.key IS NULL AND EXISTS(SELECT 1 FROM regs r WHERE r.click_id=c.click_id AND r.ftd_at IS NOT NULL)) AS stuck,
              (SELECT COUNT(*) FROM keys WHERE claimed_by IS NOT NULL AND COALESCE(revoked,0)=0 AND until>?2*1000 AND until<=(?2+7*86400)*1000) AS soon,
              (SELECT COUNT(*) FROM regs WHERE reg_at>=?1) AS regs30,
              (SELECT COUNT(*) FROM regs WHERE ftd_at>=?1) AS ftds30,
              (SELECT COALESCE(SUM(dep),0) FROM regs WHERE ftd_at>=?1) AS dep30,
              (SELECT COUNT(*) FROM keys WHERE activated_at>=?1*1000) AS act30,
              (SELECT COUNT(*) FROM activations WHERE last_at>=(?2-86400)*1000) AS online24,
              (SELECT COUNT(*) FROM keys WHERE claimed_by IS NOT NULL AND activated_at IS NULL AND COALESCE(revoked,0)=0) AS idle`
    ).bind(day, now()).first();
    // seen: заходы с того дня, когда сайт начал считать пробы панели, иначе доля была бы занижена
    const site = await env.DB.prepare(
      `SELECT COALESCE(SUM(visits),0) AS visits, COALESCE(SUM(downloads),0) AS downloads, COALESCE(SUM(demos),0) AS demos, COALESCE(SUM(finishes),0) AS finishes,
              COALESCE(SUM(CASE WHEN day>=(SELECT MIN(day) FROM hits WHERE demos>0) THEN visits END),0) AS seen
       FROM hits WHERE day>=?1`
    ).bind(Math.floor(day / 86400)).first();
    // Пробные ключи за 30 дней: взяли, запустили, прошли сессию, потом получили полный ключ (по регистрации или на том же устройстве)
    const trial = await env.DB.prepare(
      `SELECT COUNT(*) AS taken, COUNT(k.started_at) AS started,
              COALESCE(SUM(EXISTS(SELECT 1 FROM trials t WHERE t.id=k.device AND t.used>=?2)),0) AS over,
              COALESCE(SUM(k.started_at IS NOT NULL AND (EXISTS(SELECT 1 FROM clicks c WHERE c.click_id=k.cid AND c.key IS NOT NULL)
                OR EXISTS(SELECT 1 FROM activations a WHERE a.device=k.device))),0) AS got
       FROM trial_keys k WHERE k.created_at>=?1`
    ).bind(day, TRIAL_MS).first();
    const lastEvent = await env.DB.prepare("SELECT MAX(ts) AS ts FROM events").first();
    return json({
      min: minDeposit(env), maxDevices: maxDevices(env), autoDays: autoDays(env), ttlHours: ttlMs(env) / 3600000,
      signing: !!env.LICENSE_PRIVATE_JWK, postbacks: !!env.PB_TOKEN, lastEvent: lastEvent && lastEvent.ts, stats, funnel, site, trial, trialsPerNet: trialsPerNet(env),
    });
  }

  if (req.method === "GET" && (path === "keys" || path === "clicks" || path === "events")) {
    const sp = url.searchParams;
    const limit = Math.min(Math.max(parseInt(sp.get("limit"), 10) || 50, 1), 500);
    const offset = Math.max(parseInt(sp.get("offset"), 10) || 0, 0);
    const raw = (sp.get("q") || "").trim().slice(0, 100).replace(/^@/, "");
    const like = "%" + raw.replace(/[\\%_]/g, "\\$&") + "%";
    const st = sp.get("state") || "";
    const page = async (from, where, args, cols, order) => {
      const w = where.length ? " WHERE " + where.join(" AND ") : "";
      const n = await env.DB.prepare(`SELECT COUNT(*) AS n FROM ${from}${w}`).bind(...args).first();
      const rows = await env.DB.prepare(`SELECT ${cols} FROM ${from}${w} ORDER BY ${order} LIMIT ${limit} OFFSET ${offset}`).bind(...args).all();
      return { matched: n.n, items: rows.results };
    };

    if (path === "keys") {
      const where = ["k.claimed_by IS NOT NULL"], args = [];
      if (raw) {
        args.push(like, "%" + (normKey(raw) || "-") + "%");
        where.push("(k.note LIKE ?1 ESCAPE '\\' OR k.claimed_by LIKE ?1 ESCAPE '\\' OR REPLACE(k.key,'-','') LIKE ?2 OR c.uid LIKE ?1 ESCAPE '\\' OR EXISTS(SELECT 1 FROM regs r WHERE r.click_id=k.claimed_by AND r.trader_id LIKE ?1 ESCAPE '\\'))");
      }
      const t = Date.now();
      const S = {
        blocked: "k.revoked=1",
        new: "COALESCE(k.revoked,0)=0 AND k.activated_at IS NULL",
        expired: `COALESCE(k.revoked,0)=0 AND k.activated_at IS NOT NULL AND k.until>0 AND k.until<=${t}`,
        active: `COALESCE(k.revoked,0)=0 AND k.activated_at IS NOT NULL AND (COALESCE(k.until,0)=0 OR k.until>${t})`,
        soon: `COALESCE(k.revoked,0)=0 AND k.until>${t} AND k.until<=${t + 7 * DAY_MS}`,
      };
      if (Object.hasOwn(S, st)) where.push(S[st]);
      const r = await page("keys k LEFT JOIN clicks c ON c.click_id=k.claimed_by", where, args,
        `k.key AS key, k.claimed_by AS claimed_by, k.claimed_at AS claimed_at, k.note AS note, k.days AS days, k.until AS until,
         k.revoked AS revoked, k.activated_at AS activated_at,
         COALESCE(c.uid,(SELECT group_concat(trader_id, ', ') FROM regs r WHERE r.click_id=k.claimed_by)) AS uid,
         (SELECT COUNT(*) FROM activations a WHERE a.key=k.key) AS devs,
         (SELECT MAX(last_at) FROM activations a WHERE a.key=k.key) AS seen`, "k.claimed_at DESC, k.key");
      const total = await env.DB.prepare("SELECT COUNT(*) AS n FROM keys WHERE claimed_by IS NOT NULL").first();
      return json({ total: total.n, ...r });
    }

    if (path === "clicks") {
      const where = [], args = [];
      if (raw) {
        args.push(like);
        where.push("(c.click_id LIKE ?1 ESCAPE '\\' OR c.uid LIKE ?1 ESCAPE '\\' OR c.key LIKE ?1 ESCAPE '\\' OR EXISTS(SELECT 1 FROM regs r WHERE r.click_id=c.click_id AND r.trader_id LIKE ?1 ESCAPE '\\'))");
      }
      const has = (x) => `EXISTS(SELECT 1 FROM regs r WHERE r.click_id=c.click_id${x})`;
      const S = { nodep: `c.key IS NULL AND ${has("")} AND NOT ${has(" AND r.ftd_at IS NOT NULL")}`, stuck: `c.key IS NULL AND ${has(" AND r.ftd_at IS NOT NULL")}`, key: "c.key IS NOT NULL" };
      if (Object.hasOwn(S, st)) where.push(S[st]);
      return json(await page("clicks c", where, args,
        `c.click_id AS click_id, c.created_at AS created_at, c.uid AS uid, c.key AS key, c.src AS src,
         (SELECT MIN(reg_at) FROM regs r WHERE r.click_id=c.click_id) AS reg_at,
         (SELECT MIN(ftd_at) FROM regs r WHERE r.click_id=c.click_id) AS ftd_at,
         (SELECT group_concat(trader_id, ', ') FROM regs r WHERE r.click_id=c.click_id) AS trader_id,
         (SELECT MAX(dep) FROM regs r WHERE r.click_id=c.click_id) AS dep`,
        "COALESCE((SELECT MAX(COALESCE(ftd_at,reg_at)) FROM regs r WHERE r.click_id=c.click_id), c.created_at) DESC, c.click_id"));
    }

    const where = raw ? ["(click_id LIKE ?1 ESCAPE '\\' OR trader_id LIKE ?1 ESCAPE '\\' OR result LIKE ?1 ESCAPE '\\')"] : [];
    return json(await page("events", where, raw ? [like] : [], "*", "ts DESC"));
  }

  if (path === "sources" && req.method === "GET") {
    // Люди, пришедшие за период, и чем это закончилось к сегодняшнему дню. days=0: за всё время
    const days = Math.min(Math.max(parseInt(url.searchParams.get("days"), 10) || 0, 0), 3650);
    const from = days ? now() - days * 86400 : 0;
    const got = await env.DB.prepare(
      `SELECT COALESCE(c.src,'') AS src, COUNT(DISTINCT c.click_id) AS clicks, COUNT(r.trader_id) AS regs, COUNT(r.ftd_at) AS ftds,
              COALESCE(SUM(r.dep),0) AS dep, COUNT(DISTINCT c.key) AS keys
       FROM clicks c LEFT JOIN regs r ON r.click_id=c.click_id WHERE COALESCE(c.created_at,0)>=?1 GROUP BY 1`
    ).bind(from).all();
    const hits = await env.DB.prepare("SELECT src, SUM(visits) AS visits, SUM(downloads) AS downloads, SUM(COALESCE(demos,0)) AS demos FROM hits WHERE day>=?1 GROUP BY src").bind(Math.floor(from / 86400)).all();
    const tr = await env.DB.prepare("SELECT COALESCE(src,'') AS src, COUNT(*) AS trials FROM trial_keys WHERE created_at>=?1 GROUP BY 1").bind(from).all();
    const own = await env.DB.prepare("SELECT src,title,created_at FROM sources").all();
    const m = new Map(), row = (k) => { if (!m.has(k)) m.set(k, { src: k, title: null, saved: false, visits: 0, demos: 0, downloads: 0, trials: 0, clicks: 0, regs: 0, ftds: 0, dep: 0, keys: 0 }); return m.get(k); };
    for (const x of own.results) Object.assign(row(x.src), { title: x.title, saved: true });
    for (const x of hits.results) Object.assign(row(x.src), { visits: x.visits, downloads: x.downloads, demos: x.demos });
    for (const x of tr.results) Object.assign(row(x.src), x);
    for (const x of got.results) Object.assign(row(x.src), x);
    const items = [...m.values()].sort((a, b) => b.ftds - a.ftds || b.regs - a.regs || b.clicks - a.clicks || b.visits - a.visits || (a.src < b.src ? -1 : 1));
    return json({ total: items.length, items: items.slice(0, 300) });
  }

  if (path === "pool" && req.method === "GET") {
    // Пул: свободные (не выданные) ключи. Фильтры: q (часть ключа), term (all | auto | число дней), bad=1 (только неверный формат)
    const sp = url.searchParams;
    const q = normKey(sp.get("q") || "");
    const term = sp.get("term") || "all";
    const limit = Math.min(Math.max(parseInt(sp.get("limit"), 10) || 100, 1), 500);
    const offset = Math.max(parseInt(sp.get("offset"), 10) || 0, 0);
    const all = (await env.DB.prepare("SELECT key, added_at, days, note, activated_at FROM keys WHERE claimed_by IS NULL ORDER BY added_at, key").all()).results || [];
    const byTerm = {}; let bad = 0;
    for (const r of all) {
      const t = r.days == null ? "auto" : String(r.days);
      byTerm[t] = (byTerm[t] || 0) + 1;
      r.valid = KEY_RE.test(normKey(r.key));
      if (!r.valid) bad++;
    }
    let list = all;
    if (q) list = list.filter((r) => normKey(r.key).includes(q));
    if (term !== "all") list = list.filter((r) => (r.days == null ? "auto" : String(r.days)) === term);
    if (sp.get("bad") === "1") list = list.filter((r) => !r.valid);
    return json({ total: all.length, matched: list.length, bad, byTerm, autoDays: autoDays(env), items: list.slice(offset, offset + limit) });
  }

  if (req.method !== "POST") return json({ error: "method" }, 405);
  const body = await readJson(req);

  if (path === "sources/add") {
    const src = cleanSrc(body.src), title = String(body.title || "").trim().slice(0, 60);
    if (!src) return json({ ok: false, error: "bad_src" }, 400);
    const made = await env.DB.prepare("INSERT OR IGNORE INTO sources(src,title,created_at) VALUES(?1,?2,?3) RETURNING src").bind(src, title || src, now()).all();
    return made.results[0] ? json({ ok: true, src }) : json({ ok: false, error: "src_exists" }, 409);
  }

  if (path === "sources/delete") {
    // Убирает метку из списка. Собранная статистика остаётся
    await env.DB.prepare("DELETE FROM sources WHERE src=?1").bind(String(body.src || "")).run();
    return json({ ok: true });
  }

  if (path === "keys/add") {
    // Добавить готовые ключи в пул. days: на сколько дней ключ (0 = навсегда); не указано = как у автоключей
    const days = parseDays(body.days);
    const list = [...new Set((Array.isArray(body.keys) ? body.keys : []).map((k) => String(k).trim()).filter((k) => k.length >= 3 && k.length <= 500).map(canonKey))].slice(0, 2000);
    const stmts = [];
    for (let i = 0; i < list.length; i += 30) {
      const chunk = list.slice(i, i + 30);
      const ph = chunk.map((_, j) => `(?${j * 3 + 1},?${j * 3 + 2},?${j * 3 + 3})`).join(",");
      const args = chunk.flatMap((k) => [k, now(), days]);
      stmts.push(env.DB.prepare(
        `INSERT INTO keys(key,added_at,days) VALUES ${ph}
         ON CONFLICT(key) DO UPDATE SET days=excluded.days WHERE keys.claimed_by IS NULL AND keys.activated_at IS NULL`
      ).bind(...args));
    }
    if (stmts.length) await env.DB.batch(stmts);
    return json({ ok: true, submitted: list.length });
  }

  if (path === "keys/generate" || path === "keys/take") {
    // Создать новые ключи на сервере (для себя, тестеров, покупателей)
    const count = path === "keys/take" ? 1 : Math.min(Math.max(parseInt(body.count, 10) || 1, 1), 200);
    const days = parseDays(body.days);
    const note = String(body.note || "manual").slice(0, 200);
    const keys = [];
    for (let i = 0; i < count; i++) keys.push(await createKey(env, "manual", note, days == null ? autoDays(env) : days));
    return json({ ok: true, key: keys[0], keys });
  }

  if (path === "keys/grant") {
    const id = String(body.click_id || "").toLowerCase().trim();
    if (!HEX32.test(id)) return json({ ok: false, error: "bad_click_id" }, 400);
    await env.DB.prepare("INSERT OR IGNORE INTO clicks(click_id,created_at) VALUES(?1,?2)").bind(id, now()).run();
    const c = await getRow(env, id);
    if (c && c.key) return json({ ok: true, key: c.key, already: true });
    const prev = await env.DB.prepare("SELECT key FROM keys WHERE claimed_by=?1 LIMIT 1").bind(id).first();
    const key = prev ? prev.key : (await claimKey(env, id, "manual-grant")) || (await createKey(env, id, "manual-grant", autoDays(env)));
    const upd = await env.DB.prepare("UPDATE clicks SET key=?1 WHERE click_id=?2 AND key IS NULL RETURNING key").bind(key, id).all();
    if (upd.results && upd.results[0]) return json({ ok: true, key });
    const again = await getRow(env, id);
    if (again.key !== key) await releaseKey(env, key);
    return json({ ok: true, key: again.key, already: true });
  }

  if (path === "keys/revoke") {
    // Заблокировать или разблокировать ключ. Расширение узнает об этом при ближайшей проверке (около 5 минут)
    const key = String(body.key || "");
    const r = await env.DB.prepare("UPDATE keys SET revoked=?1 WHERE key=?2 RETURNING key").bind(body.revoked ? 1 : 0, key).all();
    return json({ ok: !!(r.results && r.results[0]) });
  }

  if (path === "keys/reset") {
    // Освободить все устройства ключа (клиент сменил компьютер)
    const key = String(body.key || "");
    await env.DB.prepare("DELETE FROM activations WHERE key=?1").bind(key).run();
    return json({ ok: true });
  }

  // ---------- Управление пулом ----------
  if (path === "pool/delete") {
    // Удалить из пула ключи: {keys:[...]} выбранные, {invalid:true} только с неверным форматом, {all:true} весь пул. Выданные ключи не затрагиваются
    const list = await poolTargets(env, body);
    const cnt = async () => (await env.DB.prepare("SELECT COUNT(*) AS n FROM keys WHERE claimed_by IS NULL").first()).n;
    const before = await cnt();
    const stmts = [];
    for (let i = 0; i < list.length; i += 50) {
      const c = list.slice(i, i + 50);
      const ph = c.map((_, j) => `?${j + 1}`).join(",");
      stmts.push(env.DB.prepare(`DELETE FROM activations WHERE key IN (${ph}) AND key IN (SELECT key FROM keys WHERE claimed_by IS NULL)`).bind(...c));
      stmts.push(env.DB.prepare(`DELETE FROM keys WHERE claimed_by IS NULL AND key IN (${ph})`).bind(...c));
    }
    if (stmts.length) await env.DB.batch(stmts);
    return json({ ok: true, deleted: before - (await cnt()) });
  }

  if (path === "pool/update") {
    // Изменить срок у ключей пула (только не активированных). days: число, 0 = навсегда, пусто = как у автоключей
    let days = null;
    if (body.days !== undefined && body.days !== null && body.days !== "") {
      days = parseDays(body.days);
      if (days == null) return json({ ok: false, error: "bad_days" }, 400);
    }
    const list = await poolTargets(env, body);
    const stmts = [];
    for (let i = 0; i < list.length; i += 50) {
      const c = list.slice(i, i + 50);
      const ph = c.map((_, j) => `?${j + 2}`).join(",");
      stmts.push(env.DB.prepare(`UPDATE keys SET days=?1 WHERE claimed_by IS NULL AND activated_at IS NULL AND key IN (${ph})`).bind(days, ...c));
    }
    if (stmts.length) await env.DB.batch(stmts);
    return json({ ok: true, submitted: list.length });
  }

  if (path === "pool/generate") {
    // Создать новые ключи сразу в пул (они ждут клиентов, выдаются первыми)
    const count = Math.min(Math.max(parseInt(body.count, 10) || 1, 1), 500);
    let days = null;
    if (body.days !== undefined && body.days !== null && body.days !== "") {
      days = parseDays(body.days);
      if (days == null) return json({ ok: false, error: "bad_days" }, 400);
    }
    const note = String(body.note || "").slice(0, 200) || null;
    const made = new Set();
    while (made.size < count) made.add(genKey());
    const list = [...made];
    const stmts = [];
    for (let i = 0; i < list.length; i += 20) {
      const c = list.slice(i, i + 20);
      const ph = c.map((_, j) => `(?${j * 4 + 1},?${j * 4 + 2},?${j * 4 + 3},?${j * 4 + 4})`).join(",");
      stmts.push(env.DB.prepare(`INSERT OR IGNORE INTO keys(key,added_at,note,days) VALUES ${ph}`).bind(...c.flatMap((k) => [k, now(), note, days])));
    }
    await env.DB.batch(stmts);
    return json({ ok: true, keys: list });
  }

  if (path === "keys/extend") {
    // Срок выданного ключа. Не активирован: заменяет срок (0 = навсегда). Активирован: добавляет дни к текущему сроку (0 = сделать бессрочным)
    const key = String(body.key || "");
    const d = parseDays(body.days);
    if (d == null) return json({ ok: false, error: "bad_days" }, 400);
    const row = await env.DB.prepare("SELECT * FROM keys WHERE key=?1").bind(key).first();
    if (!row) return json({ ok: false, error: "not_found" }, 404);
    if (row.activated_at == null) {
      await env.DB.prepare("UPDATE keys SET days=?1 WHERE key=?2").bind(d, key).run();
      return json({ ok: true, mode: "plan", days: d });
    }
    if (d === 0) {
      await env.DB.prepare("UPDATE keys SET until=0 WHERE key=?1").bind(key).run();
      return json({ ok: true, mode: "life" });
    }
    if (!row.until) return json({ ok: false, error: "already_lifetime" });
    const until = Math.max(Date.now(), row.until) + d * DAY_MS;
    await env.DB.prepare("UPDATE keys SET until=?1 WHERE key=?2").bind(until, key).run();
    return json({ ok: true, mode: "add", until });
  }

  if (path === "keys/note") {
    const key = String(body.key || "");
    const r = await env.DB.prepare("UPDATE keys SET note=?1 WHERE key=?2 RETURNING key").bind(String(body.note || "").slice(0, 200), key).all();
    return json({ ok: !!(r.results && r.results[0]) });
  }

  return json({ error: "not_found" }, 404);
}

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const p = url.pathname;
    try {
      if (p === "/pb" || p === "/api/click" || p === "/api/hit" || p === "/api/trial" || p === "/api/status" || p === "/api/bind" || p.startsWith("/api/admin/") || p.startsWith("/api/license/")) {
        await ensureSchema(env);
        if (p.startsWith("/api/license/")) return await handleLicense(req, url, env);
        if (p === "/pb") return await handlePostback(url, env);
        if (p === "/api/click") return await handleClick(req, env);
        if (p === "/api/hit") return await handleHit(req, env);
        if (p === "/api/trial") return await handleTrialKey(req, env);
        if (p === "/api/status") return await handleStatus(url, env);
        if (p === "/api/bind") return await handleBind(req, env);
        return await handleAdmin(req, url, env);
      }
    } catch (e) {
      console.error(p, (e && e.stack) || e);               // подробности только в журнале Cloudflare
      return json({ error: "server_error" }, 500);
    }
    return env.ASSETS.fetch(req);
  },
};
