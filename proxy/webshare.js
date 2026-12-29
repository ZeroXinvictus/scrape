/**
▸ 𝗡𝗮𝗺𝗲 : webshare.js — daftar + login Webshare pakai email dispose.lol, klaim 10 proxy gratis, pisah used/unused
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 𝗡𝗮𝗺𝗲 : webshare.io
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://www.webshare.io/
✦ 𝗡𝗼𝘁𝗲 : Register lewat dashboard.webshare.io/register (reCAPTCHA invisible dijawab vision), email dari
  dispose.lol (outlook, butuh Turnstile z2captcha), lalu token dari POST /register/ dipakai ke
  proxy.webshare.io/api/v2 (profile, subscription/plan, proxy/list). Proxy hasil klaim diuji lewat ipify
  (dipakai) lalu dipindah dari unused.txt ke used.txt. Vision ambil dari config opencode (provider zurihost)
  untuk sementara. Jangan hapus wm

*𝗙𝗶𝘁𝘂𝗿 :*
- node webshare.js loop [cycles] [outDir]   — siklus: regis+login 1 email → klaim 10 proxy → pakai 1 proxy → ulangi
- node webshare.js reg [outDir]             — sekali regis+login+klaim, proxy masuk unused
- node webshare.js use [n] [outDir]         — pakai n proxy dari unused (tes via ipify), pindah ke used
- node webshare.js list [outDir]            — tampilkan proxy used / unused
- output JSON rapi
**/
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const author = 'zeprhx';
const baseUrl = 'https://dashboard.webshare.io';
const apiUrl = 'https://proxy.webshare.io/api/v2';
const disposeBase = 'https://dispose.lol';
const disposeRemote = `${disposeBase}/_app/remote/1i1fsx0`;
const disposeSitekey = '0x4AAAAAADIVYc8ZvYOIz-Bc';
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const webshareUa = 'WebshareDashboard/3255603305';
const dropmailDomains = ['@mailpwr.com', '@freeml.net', '@spymail.one', '@emltmp.com', '@emlpro.com', '@emlhub.com', '@yomail.info'];
const defaultOutDir = 'webshare-out';

function fail(message) {
  console.log(JSON.stringify({ ok: false, error: message }));
  process.exit(1);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function loadZ2() {
  try { return require('z2captcha'); } catch {}
  throw new Error('z2captcha tidak ditemukan; install modul z2captcha (npm i z2captcha)');
}

function readJsonc(file) {
  const raw = fs.readFileSync(file, 'utf8');
  let result = '';
  let inString = false;
  let escaped = false;
  for (let i = 0; i < raw.length; i++) {
    const c = raw[i];
    if (inString) {
      result += c;
      if (escaped) escaped = false;
      else if (c === '\\') escaped = true;
      else if (c === '"') inString = false;
      continue;
    }
    if (c === '"') { inString = true; result += c; continue; }
    if (c === '/' && raw[i + 1] === '/') {
      while (i < raw.length && raw[i] !== '\n') i++;
      result += '\n';
      continue;
    }
    result += c;
  }
  return JSON.parse(result);
}

function visionConfig() {
  const config = {};
  try {
    const cfg = readJsonc(path.join(os.homedir(), '.config/opencode/opencode.jsonc'));
    const settings = (cfg.providers?.zurihost || cfg.provider?.zurihost)?.settings;
    if (settings) {
      if (settings.apiKey) config.apikey = settings.apiKey;
      if (settings.baseURL) config.baseUrl = settings.baseURL;
      if (settings.model) config.model = settings.model;
    }
  } catch {}
  if (!config.model) config.model = 'cbai/deepseek-v4.1-flash';
  return config;
}

function loadVision() {
  loadZ2();
  let vision = null;
  try { vision = require(path.join(path.dirname(require.resolve('z2captcha')), 'lib/source/vision')); } catch {}
  if (!vision) throw new Error('modul vision z2captcha tidak ditemukan');
  return { vision, config: visionConfig() };
}

// ---------- dispose.lol temp mail ----------

function fnv1a(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h += (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24);
  }
  return (h >>> 0).toString(16);
}

function dropmailToken() {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let r = '';
  for (let i = 0; i < 16; i++) r += chars[Math.floor(Math.random() * chars.length)];
  const d = new Date();
  const pad = (n) => (n < 10 ? '0' + n : '' + n);
  const rp = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + r;
  return `website_${rp}_${fnv1a(rp + 'tm_graphql_secret_2026')}`;
}

async function dropmailGql(token, query, variables) {
  const res = await fetch(`https://dropmail.me/api/graphql/${token}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(30000),
  });
  const data = await res.json().catch(() => null);
  if (!data) throw new Error(`dropmail HTTP ${res.status}`);
  if (data.errors) throw new Error(data.errors[0].message || 'dropmail error');
  return data.data;
}

async function createDropmailInbox() {
  let lastErr;
  for (let i = 0; i < 25; i++) {
    try {
      const token = dropmailToken();
      const data = await dropmailGql(token, 'mutation {introduceSession {id, addresses {address}}}');
      const session = data.introduceSession;
      const email = session.addresses[0].address;
      if (dropmailDomains.some((d) => email.endsWith(d))) return { token, sid: session.id, email };
    } catch (err) {
      lastErr = err;
      await sleep(1500);
    }
  }
  throw lastErr || new Error('gagal membuat inbox dropmail');
}

async function waitDropmailLink(inbox, pattern, timeoutMs = 120000) {
  const rx = pattern instanceof RegExp ? pattern : new RegExp(pattern);
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const data = await dropmailGql(inbox.token, 'query($id:ID!){session(id:$id){mails{id text}}}', { id: inbox.sid });
    const mails = (data.session && data.session.mails) || [];
    for (const m of mails) {
      const match = String(m.text || '').match(rx);
      if (match) return match[0];
    }
    await sleep(2000);
  }
  throw new Error('link tidak diterima di inbox dropmail');
}

function resolveShape(arr, idx) {
  const shape = arr[idx];
  if (!shape || typeof shape !== 'object' || Array.isArray(shape)) return shape;
  const result = {};
  for (const [k, v] of Object.entries(shape)) {
    const val = arr[v];
    if (Array.isArray(val)) result[k] = val.map((x) => (typeof x === 'number' && arr[x] && typeof arr[x] === 'object' ? resolveShape(arr, x) : x));
    else if (val && typeof val === 'object') result[k] = resolveShape(arr, v);
    else result[k] = val;
  }
  return result;
}

class DisposeMail {
  constructor() {
    this.cookies = new Map();
  }

  cookieHeader() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  async fetch(url, init = {}) {
    const headers = { 'User-Agent': userAgent, ...(init.headers || {}) };
    if (this.cookies.size) headers.Cookie = this.cookieHeader();
    const res = await fetch(url, { redirect: 'manual', ...init, headers, signal: AbortSignal.timeout(60000) });
    const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    for (const raw of setCookies) {
      const kv = raw.split(';')[0];
      const i = kv.indexOf('=');
      if (i > 0) this.cookies.set(kv.slice(0, i), kv.slice(i + 1));
    }
    return res;
  }

  parseRemote(data, text) {
    if (!data || data.type === 'error') throw new Error((data && data.error && data.error.message) || 'dispose error');
    if (data.type !== 'result') throw new Error(`dispose response tidak valid: ${String(text).slice(0, 120)}`);
    try { return JSON.parse(data.result); } catch { return data.result; }
  }

  async remoteGet(name, args) {
    let url = `${disposeRemote}/${name}`;
    if (args !== undefined) url += `?payload=${encodeURIComponent(Buffer.from(JSON.stringify(args)).toString('base64'))}`;
    const res = await this.fetch(url, { headers: { Accept: 'application/json', Referer: `${disposeBase}/`, Origin: disposeBase } });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch {}
    if (!data) throw new Error(`dispose HTTP ${res.status} bukan JSON: ${text.slice(0, 80)}`);
    if (!res.ok) throw new Error((data.error && data.error.message) || `dispose HTTP ${res.status}`);
    return this.parseRemote(data, text);
  }

  async remotePost(name, args) {
    const payload = Buffer.from(JSON.stringify(args)).toString('base64');
    const res = await this.fetch(`${disposeRemote}/${name}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', Referer: `${disposeBase}/`, Origin: disposeBase },
      body: JSON.stringify({ payload, refreshes: [] }),
    });
    const text = await res.text();
    let data = null;
    try { data = JSON.parse(text); } catch {}
    if (!data) throw new Error(`dispose HTTP ${res.status} bukan JSON: ${text.slice(0, 80)}`);
    if (!res.ok) throw new Error((data.error && data.error.message) || `dispose HTTP ${res.status}`);
    return this.parseRemote(data, text);
  }

  async login() {
    const inbox = await createDropmailInbox();
    const res = await this.fetch(`${disposeBase}/api/auth/sign-in/magic-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Origin: disposeBase, Referer: `${disposeBase}/login`, Accept: 'application/json' },
      body: JSON.stringify({ email: inbox.email, callbackURL: '/' }),
    });
    if (!res.ok) throw new Error(`magic link gagal: HTTP ${res.status}`);
    const link = await waitDropmailLink(inbox, /https:\/\/dispose\.lol\/api\/auth\/magic-link\/verify[^\s]+/);
    let url = link;
    for (let i = 0; i < 8; i++) {
      const r = await this.fetch(url, { headers: { Accept: 'text/html,application/xhtml+xml' } });
      const loc = r.headers.get('location');
      if (!loc || r.status < 300 || r.status >= 400) break;
      url = new URL(loc, url).toString();
    }
    return inbox.email;
  }

  async createMailbox() {
    const z2 = loadZ2();
    const turnstile = await z2.solve.turnstile({
      url: `${disposeBase}/`,
      sitekey: disposeSitekey,
      timeout: 90000,
      headless: true,
      humanize: true,
    });
    if (!turnstile || !turnstile.token) throw new Error('turnstile dispose gagal: token kosong');
    const args = [{ type: 1, username: -1, domain: -1, turnstileToken: 2 }, 'outlook', turnstile.token];
    const arr = await this.remotePost('createMailbox', args);
    const result = {};
    if (Array.isArray(arr)) {
      const shape = arr[0] || {};
      for (const [k, v] of Object.entries(shape)) {
        if (typeof v === 'number' && v >= 0 && v < arr.length) result[k] = arr[v];
      }
    }
    return result;
  }

  async getMailboxInfoOnce() {
    const arr = await this.remoteGet('getMailboxMessages', [{ assignmentId: -1 }]);
    if (!Array.isArray(arr)) return { address: null, mailboxKey: null };
    return {
      address: typeof arr[1] === 'string' ? arr[1] : null,
      mailboxKey: typeof arr[2] === 'string' && /^[0-9a-f-]{36}$/i.test(arr[2]) ? arr[2] : null,
    };
  }
}

async function disposeInbox() {
  const mail = new DisposeMail();
  await mail.login();
  const created = await mail.createMailbox();
  let info = { address: created.address || null, mailboxKey: null };
  for (let i = 0; i < 12; i++) {
    await sleep(1500);
    const once = await mail.getMailboxInfoOnce().catch(() => null);
    if (once && once.mailboxKey) { info = { address: once.address || info.address, mailboxKey: once.mailboxKey }; break; }
  }
  if (!info.address) throw new Error('gagal membuat mailbox dispose');
  return info;
}

// ---------- webshare reCAPTCHA grid (vision) ----------

function parseGrid(value) {
  const src = Array.isArray(value) ? value : Array.isArray(value?.picks) ? value.picks : Array.isArray(value?.tiles) ? value.tiles : [];
  const seen = new Set();
  const out = [];
  for (const item of src) {
    let row;
    let col;
    if (Array.isArray(item)) { row = Number(item[0]); col = Number(item[1]); }
    else if (item && typeof item === 'object') { row = Number(item.row ?? item.r); col = Number(item.col ?? item.c); }
    else if (typeof item === 'number' && item >= 1 && item <= 64) { row = Math.ceil(item / 4); col = ((item - 1) % 4) + 1; }
    if (!Number.isInteger(row) || !Number.isInteger(col) || row < 1 || col < 1) continue;
    const key = `${row},${col}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push([row, col]);
  }
  return out;
}

async function solveGridRound(page, frame, vision, config) {
  const info = await frame.evaluate(() => {
    const table = document.querySelector('table');
    if (!table) return { table: false };
    const rows = [...table.rows].filter((r) => r.getBoundingClientRect().height > 0);
    const cols = rows[0] ? [...rows[0].querySelectorAll('td')].filter((c) => c.getBoundingClientRect().width > 0).length : 0;
    const desc = document.querySelector('.rc-imageselect-desc-no-canonical, .rc-imageselect-desc-wrapper');
    return {
      table: true,
      rows: rows.length,
      cols,
      instruction: (desc ? desc.innerText : document.body.innerText).replace(/\s+/g, ' ').trim().slice(0, 120),
    };
  }).catch(() => null);
  if (!info || !info.table || !info.rows || !info.cols) return false;
  const png = Buffer.from(await frame.locator('table').first().screenshot({ type: 'jpeg', quality: 85 }));
  const prompt = `Grid captcha ${info.cols} kolom x ${info.rows} baris. Instruksi: "${info.instruction}". ` +
    'Sebutkan isi tiap sel lalu pilih SEMUA sel yang cocok target (termasuk bagian kecil atau terpotong di tepi). ' +
    'Balas hanya JSON {"picks":[[row,col],...]} 1-based; [] kalau tidak ada target.';
  let picks = [];
  for (let attempt = 0; attempt < 3 && !picks.length; attempt++) {
    const ans = await vision.withConfig(config, () => vision.askJson([png], attempt ? `${prompt} PERIKSA ULANG: jangan kosong jika ada target.` : prompt)).catch(() => null);
    picks = parseGrid(ans);
  }
  const cells = frame.locator('table td').filter({ visible: true });
  for (const [row, col] of picks) {
    const idx = (row - 1) * info.cols + (col - 1);
    if (idx < 0 || idx >= info.rows * info.cols) continue;
    await cells.nth(idx).click({ timeout: 3000 }).catch(() => {});
    await sleep(170);
  }
  await sleep(300);
  if (!picks.length) {
    const skip = frame.locator('#recaptcha-skip-button').first();
    if (await skip.count().catch(() => 0)) await skip.click().catch(() => {});
  } else {
    const verify = frame.locator('#recaptcha-verify-button').first();
    if (await verify.count().catch(() => 0)) await verify.click().catch(() => {});
  }
  return true;
}

async function solveRecaptchaLoop(page, vision, config, done, timeoutMs = 120000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline && !done()) {
    const bframe = page.frames().find((f) => f.url().includes('/recaptcha/') && f.url().includes('/bframe'));
    if (bframe) {
      const solved = await solveGridRound(page, bframe, vision, config).catch(() => false);
      if (solved) { await sleep(4500); continue; }
      // tidak ada tabel: mungkin checkbox anchor
      const aframe = page.frames().find((f) => f.url().includes('/recaptcha/') && f.url().includes('/anchor'));
      if (aframe) {
        const box = aframe.locator('#recaptcha-anchor').first();
        if (await box.count().catch(() => 0)) await box.click({ timeout: 3000 }).catch(() => {});
      }
    }
    await sleep(1500);
  }
}

// ---------- webshare register + API ----------

function randomPassword() {
  return `Rahasia${Math.random().toString(36).slice(2, 10)}!A9`;
}

async function apiGet(token, endpoint) {
  const res = await fetch(`${apiUrl}${endpoint}`, {
    headers: {
      Authorization: `Token ${token}`,
      'X-Webshare-User-Agent': webshareUa,
      'User-Agent': userAgent,
      Accept: 'application/json',
    },
    signal: AbortSignal.timeout(30000),
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch {}
  if (!res.ok) throw new Error(`webshare API ${endpoint} HTTP ${res.status}: ${text.slice(0, 120)}`);
  return data;
}

async function registerAccount(vision, config) {
  const z2 = loadZ2();
  const inbox = await disposeInbox();
  const password = randomPassword();
  const page = await z2.browser.openPage({ url: `${baseUrl}/register`, headless: true, timeout: 60000 });
  try {
    await page.waitForTimeout(3500);
    let regRes = null;
    page.on('response', async (r) => {
      if (/\/register\/?$/.test(r.url()) && r.request().method() === 'POST') {
        try { regRes = { status: r.status(), body: await r.text() }; } catch {}
      }
    });
    await page.fill('#email-input', inbox.address);
    await page.fill('#password-input', password);
    const tos = await page.$('[data-testid="tos-checkbox"]');
    if (tos) await tos.click().catch(() => {});
    await page.click('[data-testid="signup-button"]').catch(() => {});
    await page.waitForTimeout(5000);
    await solveRecaptchaLoop(page, vision, config, () => Boolean(regRes), 120000);
    await page.waitForTimeout(2000);
    if (!regRes) throw new Error('tidak ada respons POST /register/ (captcha gagal / timeout)');
    if (regRes.status !== 200) throw new Error(`register HTTP ${regRes.status}: ${regRes.body.slice(0, 160)}`);
    let data = null;
    try { data = JSON.parse(regRes.body); } catch {}
    if (!data || !data.token) throw new Error(`token register kosong: ${regRes.body.slice(0, 160)}`);
    return { email: inbox.address, password, token: data.token, mailboxKey: inbox.mailboxKey };
  } finally {
    try { await z2.closeBrowsers?.(); } catch {}
  }
}

async function claimProxies(token) {
  const profile = await apiGet(token, '/profile/').catch(() => null);
  const planResp = await apiGet(token, '/subscription/plan/');
  const plan = planResp && Array.isArray(planResp.results) ? planResp.results[0] : null;
  const listResp = await apiGet(token, '/proxy/list/?mode=direct&page=1&page_size=25');
  const proxies = (listResp && listResp.results ? listResp.results : []).map((p) => ({
    address: p.proxy_address,
    port: p.port,
    username: p.username,
    password: p.password,
    country: p.country_code || null,
    valid: Boolean(p.valid),
    url: `http://${p.username}:${p.password}@${p.proxy_address}:${p.port}`,
  }));
  return {
    account: profile ? { id: profile.id, email: profile.email, verified: profile.is_email_verified } : null,
    plan: plan ? { id: plan.id, status: plan.status, type: plan.proxy_type, count: plan.proxy_count, bandwidthLimit: plan.bandwidth_limit } : null,
    proxies,
  };
}

// ---------- proxy test / state ----------

function testProxy(proxy, timeoutMs = 20000) {
  return new Promise((resolve) => {
    execFile('curl', ['-sS', '-m', String(Math.ceil(timeoutMs / 1000)), '-x', proxy.url, 'https://api.ipify.org?format=json'], { timeout: timeoutMs + 5000, encoding: 'utf8' }, (err, stdout) => {
      if (err) return resolve({ ok: false, error: String(err.message || '').slice(0, 100) });
      try {
        const data = JSON.parse(stdout.trim());
        resolve({ ok: Boolean(data.ip), ip: data.ip || null });
      } catch {
        resolve({ ok: false, error: 'respon bukan JSON' });
      }
    });
  });
}

function statePaths(outDir) {
  const dir = path.resolve(outDir || defaultOutDir);
  return {
    dir,
    state: path.join(dir, 'state.json'),
    used: path.join(dir, 'used.txt'),
    unused: path.join(dir, 'unused.txt'),
    accounts: path.join(dir, 'accounts.json'),
  };
}

function loadState(outDir) {
  const p = statePaths(outDir);
  let state = { used: [], unused: [], accounts: [] };
  try { state = JSON.parse(fs.readFileSync(p.state, 'utf8')); } catch {}
  state.used = state.used || [];
  state.unused = state.unused || [];
  state.accounts = state.accounts || [];
  return { state, paths: p };
}

function saveState(outDir, state) {
  const p = statePaths(outDir);
  fs.mkdirSync(p.dir, { recursive: true });
  fs.writeFileSync(p.state, JSON.stringify(state, null, 2), 'utf8');
  fs.writeFileSync(p.unused, state.unused.map((x) => x.url).join('\n') + (state.unused.length ? '\n' : ''), 'utf8');
  fs.writeFileSync(p.used, state.used.map((x) => `${x.url} | ip=${x.ip || '-'} | usedAt=${x.usedAt || '-'}`).join('\n') + (state.used.length ? '\n' : ''), 'utf8');
  fs.writeFileSync(p.accounts, JSON.stringify(state.accounts, null, 2), 'utf8');
  return p;
}

function addAccount(state, account) {
  state.accounts.push(account);
}

function registerProxies(state, proxies) {
  const known = new Set([...state.used, ...state.unused].map((x) => x.url));
  const fresh = [];
  for (const proxy of proxies) {
    if (known.has(proxy.url)) continue;
    known.add(proxy.url);
    fresh.push(proxy);
    state.unused.push(proxy);
  }
  return fresh;
}

async function useProxies(state, count) {
  const picked = state.unused.slice(0, Math.max(0, count));
  const used = [];
  for (const proxy of picked) {
    const res = await testProxy(proxy);
    const idx = state.unused.findIndex((x) => x.url === proxy.url);
    if (idx >= 0) state.unused.splice(idx, 1);
    const entry = { ...proxy, ip: res.ip || null, ok: res.ok, error: res.error || null, usedAt: new Date().toISOString() };
    state.used.push(entry);
    used.push(entry);
  }
  return used;
}

// ---------- CLI ----------

function parseCli(argv) {
  const positional = [];
  for (const arg of argv) {
    if (arg === '-h' || arg === '--help') { positional.push('help'); continue; }
    positional.push(arg);
  }
  return positional;
}

function usage() {
  return [
    'Usage:',
    '  node webshare.js loop [cycles] [outDir]   — regis+login → klaim 10 proxy → pakai 1 → ulangi',
    '  node webshare.js reg [outDir]             — sekali regis+login+klaim',
    '  node webshare.js use [n] [outDir]         — pakai n proxy dari unused (tes via ipify)',
    '  node webshare.js list [outDir]            — lihat proxy used / unused',
    '  node webshare.js help',
  ].join('\n');
}

async function main() {
  const args = parseCli(process.argv.slice(2));
  const cmd = args[0];
  if (!cmd || cmd === 'help') {
    console.log(usage());
    return;
  }

  if (cmd === 'reg') {
    const outDir = args[1] || defaultOutDir;
    const { vision, config } = loadVision();
    const account = await registerAccount(vision, config);
    const claimed = await claimProxies(account.token);
    const { state, paths } = loadState(outDir);
    const fresh = registerProxies(state, claimed.proxies);
    addAccount(state, { email: account.email, password: account.password, token: account.token, accountId: claimed.account?.id || null, claimedAt: new Date().toISOString(), proxyCount: claimed.proxies.length });
    saveState(outDir, state);
    console.log(JSON.stringify({
      ok: true, author, mode: 'reg', outDir: paths.dir,
      account: { id: claimed.account?.id || null, email: account.email, verified: claimed.account?.verified ?? null },
      plan: claimed.plan,
      claimed: claimed.proxies.length, fresh: fresh.length,
      unused: state.unused.length, used: state.used.length,
      proxies: fresh,
    }, null, 2));
    return;
  }

  if (cmd === 'use') {
    let count = 1;
    let outDir = defaultOutDir;
    if (args[1] !== undefined) {
      if (/^\d+$/.test(args[1])) { count = Number(args[1]); if (args[2]) outDir = args[2]; }
      else outDir = args[1];
    }
    const { state, paths } = loadState(outDir);
    if (!state.unused.length) throw new Error('unused kosong; jalankan reg dulu');
    const used = await useProxies(state, count);
    saveState(outDir, state);
    console.log(JSON.stringify({
      ok: true, author, mode: 'use', outDir: paths.dir,
      used: used.map((x) => ({ url: x.url, ip: x.ip, ok: x.ok, error: x.error })),
      remainingUnused: state.unused.length, totalUsed: state.used.length,
    }, null, 2));
    return;
  }

  if (cmd === 'list') {
    const outDir = args[1] || defaultOutDir;
    const { state, paths } = loadState(outDir);
    console.log(JSON.stringify({
      ok: true, author, mode: 'list', outDir: paths.dir,
      usedCount: state.used.length, unusedCount: state.unused.length,
      accounts: state.accounts.length,
      used: state.used, unused: state.unused,
    }, null, 2));
    return;
  }

  if (cmd === 'loop') {
    const cycles = args[1] !== undefined && /^\d+$/.test(args[1]) ? Number(args[1]) : 1;
    const outDir = (args[1] !== undefined && /^\d+$/.test(args[1]) ? args[2] : args[1]) || defaultOutDir;
    const { vision, config } = loadVision();
    const summary = [];
    for (let cycle = 1; cycle <= cycles; cycle++) {
      process.stderr.write(`[siklus ${cycle}/${cycles}] regis + login...\n`);
      const account = await registerAccount(vision, config);
      const claimed = await claimProxies(account.token);
      const { state } = loadState(outDir);
      const fresh = registerProxies(state, claimed.proxies);
      addAccount(state, { email: account.email, password: account.password, token: account.token, accountId: claimed.account?.id || null, claimedAt: new Date().toISOString(), proxyCount: claimed.proxies.length });
      const used = await useProxies(state, 1);
      saveState(outDir, state);
      summary.push({ cycle, email: account.email, accountId: claimed.account?.id || null, claimed: claimed.proxies.length, fresh: fresh.length, used: used[0] || null, unused: state.unused.length, totalUsed: state.used.length });
      process.stderr.write(`[siklus ${cycle}] akun ${account.email} → ${claimed.proxies.length} proxy, dipakai 1, sisa unused ${state.unused.length}\n`);
    }
    console.log(JSON.stringify({ ok: true, author, mode: 'loop', cycles, outDir: statePaths(outDir).dir, summary }, null, 2));
    return;
  }

  throw new Error(`perintah tidak dikenal: ${cmd} (pakai help)`);
}

main().catch((err) => fail(err.message));
