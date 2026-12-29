/**
▸ 𝗡𝗮𝗺𝗲 : rayobyte.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://app.rayobyte.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : daftar + verifikasi email + login Rayobyte, ambil free trial 10 MB (residential, rotating ISP, rotating DC, web unblocker), pisah used/unused
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- loop [cycles] [outDir] — siklus: daftar+verifikasi+login → klaim trial → pakai 1 proxy → ulangi
- reg [outDir] — sekali daftar+verifikasi+login, proxy masuk unused
- use [n] [outDir] — pakai n proxy dari unused (tes via ipify), pindah ke used
- list [outDir] — tampilkan proxy used / unused
**/
'use strict';

const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const baseUrl = 'https://app.rayobyte.com';
const apiUrl = `${baseUrl}/api`;
const turnstileConfigUrl = `${apiUrl}/auth/turnstile/config`;
const defaultSitekey = '0x4AAAAAAG8gISHrL8UtfqQL';
const disposeBase = 'https://dispose.lol';
const disposeRemote = `${disposeBase}/_app/remote/1i1fsx0`;
const disposeSitekey = '0x4AAAAAADIVYc8ZvYOIz-Bc';
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const dropmailDomains = ['@mailpwr.com', '@freeml.net', '@spymail.one', '@emltmp.com','@emlpro.com', '@emlhub.com', '@yomail.info'];
const publicProxyListUrls = [
  { url: 'https://raw.githubusercontent.com/proxifly/free-proxy-list/main/proxies/protocols/socks5/data.txt', prefix: '' },
  { url: 'https://raw.githubusercontent.com/proxifly/free-proxy-list/main/proxies/protocols/http/data.txt', prefix: '' },
  { url: 'https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/socks5.txt', prefix: 'socks5://' },
  { url: 'https://raw.githubusercontent.com/monosans/proxy-list/main/proxies/http.txt', prefix: 'http://' },
  { url: 'https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/socks5.txt', prefix: 'socks5://' },
  { url: 'https://raw.githubusercontent.com/TheSpeedX/PROXY-List/master/http.txt', prefix: 'http://' },
];
const defaultOutDir = 'rayobyte-out';
const maxTrialAttempts = 12;
const maxRegisterAttempts = 2;
const maxProxyTestAttempts = 6;
const timeoutMs = 90000;

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function loadZ2() {
  try { return require('z2captcha'); } catch {}
  throw new Error('z2captcha tidak ditemukan; install modul z2captcha (npm i z2captcha)');
}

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

async function waitDropmailLink(inbox, pattern, timeoutMsWait = 120000) {
  const rx = pattern instanceof RegExp ? pattern : new RegExp(pattern);
  const deadline = Date.now() + timeoutMsWait;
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
      timeout: timeoutMs,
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

  parseMessageList(arr) {
    if (!Array.isArray(arr)) return { address: null, mailboxKey: null, messages: [] };
    const address = typeof arr[1] === 'string' ? arr[1] : null;
    const mailboxKey = typeof arr[2] === 'string' && /^[0-9a-f-]{36}$/i.test(arr[2]) ? arr[2] : null;
    const ids = Array.isArray(arr[3]) ? arr[3] : [];
    const messages = ids.map((idx) => {
      if (typeof idx !== 'number' || !arr[idx] || typeof arr[idx] !== 'object') return null;
      const msg = resolveShape(arr, idx);
      const sender = msg.sender || '';
      return { id: msg.id || null, sender, from: sender, subject: msg.subject || '' };
    }).filter(Boolean);
    return { address, mailboxKey, messages };
  }

  async getMessages(mailboxKey, assignmentId = 1) {
    const arr = await this.remoteGet('getMailboxMessages', [{ assignmentId }, mailboxKey]);
    return this.parseMessageList(arr);
  }

  async getMessage(id, mailboxKey) {
    const args = [{ id: 1, assignmentId: 2, refresh: 3 }, id, mailboxKey, true];
    const arr = await this.remotePost('getMailboxMessage', args);
    if (!Array.isArray(arr)) return null;
    let shapeIdx = -1;
    for (let i = 1; i < arr.length; i++) {
      const el = arr[i];
      if (el && typeof el === 'object' && !Array.isArray(el) && ('subject' in el) && ('htmlBodySrcdoc' in el || 'textBody' in el)) { shapeIdx = i; break; }
    }
    if (shapeIdx < 0) return null;
    const detail = resolveShape(arr, shapeIdx);
    return {
      id: detail.id || null,
      from: detail.fromLabel || detail.from || '',
      subject: detail.subject || '',
      textBody: detail.textBody || '',
      htmlBody: detail.htmlBodySrcdoc || '',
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
  if (!info.address || !info.mailboxKey) throw new Error('gagal membuat mailbox dispose');
  return { mail, ...info };
}

function randomPassword() {
  return `Rahasia${Math.random().toString(36).slice(2, 10)}!A9`;
}

function curlText(url, proxy, timeoutSec = 8, insecure = false) {
  return new Promise((resolve) => {
    const args = ['-sS', '-m', String(timeoutSec)];
    if (insecure) args.push('-k');
    if (proxy) args.push('-x', proxy);
    args.push(url);
    execFile('curl', args, { timeout: (timeoutSec + 3) * 1000, encoding: 'utf8' }, (err, stdout) => {
      if (err) return resolve(null);
      resolve(String(stdout || '').trim() || null);
    });
  });
}

function curlStatus(url, proxy, timeoutSec = 12) {
  return new Promise((resolve) => {
    execFile('curl', ['-sS', '-m', String(timeoutSec), '-A', userAgent, '-o', '/dev/null', '-w', '%{http_code}', '-x', proxy, url], { timeout: (timeoutSec + 3) * 1000, encoding: 'utf8' }, (err, stdout) => {
      if (err) return resolve(null);
      resolve(String(stdout || '').trim());
    });
  });
}

async function pickPublicProxy() {
  const seen = new Set();
  for (const source of publicProxyListUrls) {
    const res = await fetch(source.url, { headers: { 'User-Agent': userAgent }, signal: AbortSignal.timeout(30000) }).catch(() => null);
    if (!res || !res.ok) continue;
    const text = await res.text();
    for (const line of text.split(/\r?\n/)) {
      const s = line.trim();
      if (/^(socks5|http):\/\//.test(s)) seen.add(s);
      else if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(s) && source.prefix) seen.add(source.prefix + s);
    }
  }
  const all = [...seen];
  if (!all.length) throw new Error('daftar proxy publik tidak tersedia');
  for (let i = all.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [all[i], all[j]] = [all[j], all[i]];
  }
  const candidates = all.slice(0, 300);
  for (let i = 0; i < candidates.length; i += 40) {
    const batch = candidates.slice(i, i + 40);
    const results = await Promise.all(batch.map(async (proxy) => ({ proxy, code: await curlStatus(`${baseUrl}/auth/register`, proxy, 12) })));
    const hit = results.find((r) => r.code && /^[23]/.test(r.code));
    if (hit) return hit.proxy;
  }
  throw new Error('tidak ada proxy publik yang hidup');
}

async function turnstileSitekey() {
  const res = await fetch(turnstileConfigUrl, { headers: { 'User-Agent': userAgent, Accept: 'application/json' }, signal: AbortSignal.timeout(15000) }).catch(() => null);
  if (!res || !res.ok) return defaultSitekey;
  const data = await res.json().catch(() => null);
  return data && typeof data.siteKey === 'string' && data.siteKey ? data.siteKey : defaultSitekey;
}

async function solveTurnstile(action) {
  const z2 = loadZ2();
  const sitekey = await turnstileSitekey();
  const url = `${baseUrl}/auth/${action === 'signup' ? 'register' : 'login'}`;
  const solved = await z2.solve.turnstile({ url, sitekey, action, timeout: 120000, headless: true });
  if (!solved || !solved.token) throw new Error(`turnstile ${action} gagal: token kosong`);
  try { await z2.closeBrowsers?.(); } catch {}
  return solved.token;
}

async function openRayobytePage(token, proxy) {
  const z2 = loadZ2();
  const options = { headless: true, os: 'macos', fingerprintPreset: false };
  if (proxy) options.proxy = proxy;
  const browser = await z2.browser.openBrowser(options);
  const context = await browser.newContext();
  await context.route('**/challenges.cloudflare.com/turnstile/v0/api.js*', (route) => route.fulfill({
    status: 200,
    contentType: 'application/javascript',
    body: `window.turnstile={render:function(el,opts){setTimeout(function(){opts.callback(${JSON.stringify(token)});},300);return 'stub-id';},remove:function(){},reset:function(){}};`,
  }));
  const page = await context.newPage();
  page.setDefaultTimeout(timeoutMs);
  return { browser, page };
}

async function signupOnce(proxy) {
  const inbox = await disposeInbox();
  const password = randomPassword();
  const token = await solveTurnstile('signup');
  const { browser, page } = await openRayobytePage(token, proxy);
  try {
    let signup = null;
    page.on('response', async (r) => {
      try {
        if (r.url() === `${apiUrl}/users/signup-alt` && r.request().method() === 'POST') {
          signup = { status: r.status(), body: await r.text() };
        }
      } catch {}
    });
    await page.goto(`${baseUrl}/auth/register`, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
    await page.waitForTimeout(6000);
    await page.locator('#register-email').fill(inbox.address);
    await page.locator('input[type="password"]').first().fill(password);
    const button = page.locator('button:has-text("Sign Up"), button:has-text("Create free account"), button[type="submit"]').first();
    await button.click({ timeout: 15000 });
    for (let i = 0; i < 40 && !signup; i++) await sleep(1000);
    if (!signup) throw new Error('tidak ada respons POST /api/users/signup-alt (timeout)');
    let data = null;
    try { data = JSON.parse(signup.body); } catch {}
    if (signup.status !== 200 || !data || data.status !== 'SUCCESS') {
      const detail = data && data.error ? data.error : signup.body.slice(0, 160);
      throw new Error(`signup HTTP ${signup.status}: ${detail}`);
    }
    return { inbox, password, trialVariant: data.trialVariant || null, proxy };
  } finally {
    await browser.close().catch(() => {});
  }
}

function cookieHeader(jar) {
  return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join('; ');
}

async function fetchWithCookies(jar, url, init = {}) {
  const headers = { 'User-Agent': userAgent, Accept: 'text/html,application/xhtml+xml', ...(init.headers || {}) };
  if (jar.size) headers.Cookie = cookieHeader(jar);
  const res = await fetch(url, { redirect: 'manual', ...init, headers, signal: AbortSignal.timeout(45000) });
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
  for (const raw of setCookies) {
    const kv = raw.split(';')[0];
    const i = kv.indexOf('=');
    if (i > 0) jar.set(kv.slice(0, i), kv.slice(i + 1));
  }
  return res;
}

async function verifyEmail(inbox, mailboxKey, email) {
  const deadline = Date.now() + 180000;
  let message = null;
  while (Date.now() < deadline && !message) {
    const list = await inbox.getMessages(mailboxKey).catch(() => null);
    if (list && list.messages.length) {
      for (const item of list.messages) {
        if (/rayobyte/i.test(item.from) || /rayobyte/i.test(item.subject)) {
          const full = await inbox.getMessage(item.id, mailboxKey).catch(() => null);
          if (full) { message = full; break; }
        }
      }
    }
    if (!message) await sleep(3000);
  }
  if (!message) throw new Error(`email verifikasi tidak diterima di ${email}`);
  const links = [...String(message.htmlBody || '').matchAll(/href="([^"]+)"/g)].map((m) => m[1].replace(/&amp;/g, '&'));
  let verified = false;
  for (const rawLink of links) {
    const jar = new Map();
    let url = rawLink;
    for (let hop = 0; hop < 12 && !verified; hop++) {
      const res = await fetchWithCookies(jar, url).catch(() => null);
      if (!res) break;
      if (/verified=1|[?&]success=true|[?&]code=success/.test(res.url)) {
        verified = true;
        await res.text().catch(() => {});
        break;
      }
      const loc = res.headers.get('location');
      if (loc && res.status >= 300 && res.status < 400) {
        url = new URL(loc, url).toString();
        continue;
      }
      const body = await res.text().catch(() => '');
      const stateMatch = body.match(/name="state" value="([^"]*)"/);
      if (res.status === 200 && stateMatch && /method="POST"/i.test(body)) {
        const post = await fetchWithCookies(jar, url, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded', Referer: url },
          body: new URLSearchParams({ state: stateMatch[1], action: 'default' }).toString(),
        }).catch(() => null);
        if (post) {
          const postLoc = post.headers.get('location') || '';
          const postBody = await post.text().catch(() => '');
          if (/verified=1|[?&]success=true|[?&]code=success/i.test(postLoc) || /email was verified/i.test(postBody)) verified = true;
        }
      }
      break;
    }
    if (verified) break;
  }
  if (!verified) throw new Error('link verifikasi Rayobyte tidak ditemukan di email');
  return true;
}

async function waitLoginCode(inbox, mailboxKey, email, timeoutMsWait = 120000) {
  const deadline = Date.now() + timeoutMsWait;
  while (Date.now() < deadline) {
    const list = await inbox.getMessages(mailboxKey).catch(() => null);
    const messages = (list && list.messages) || [];
    for (const item of messages) {
      if (!/rayobyte/i.test(item.from) && !/rayobyte/i.test(item.subject)) continue;
      if (/confirm your email/i.test(item.subject)) continue;
      const full = await inbox.getMessage(item.id, mailboxKey).catch(() => null);
      if (!full) continue;
      const html = String(full.htmlBody || '');
      const otp = html.match(/class="[^"]*otp[^"]*"[^>]*>\s*(\d{6})\s*</i);
      const text = `${full.subject} ${full.textBody || ''} ${html.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;|&#\d+;|&#x[0-9a-f]+;/gi, ' ')}`;
      const fallback = text.match(/\b(\d{6})\b/);
      const code = (otp && otp[1]) || (fallback && fallback[1]);
      if (code) return code;
      await sleep(3000);
    }
    await sleep(3000);
  }
  throw new Error(`kode login tidak diterima di ${email}`);
}

async function loginAccount(email, password, proxy, inbox, mailboxKey) {
  const token = await solveTurnstile('login');
  const { browser, page } = await openRayobytePage(token, proxy);
  try {
    let login = null;
    let challenge = null;
    page.on('response', async (r) => {
      try {
        const url = r.url();
        const method = r.request().method();
        if (url === `${apiUrl}/users/login` && method === 'POST') {
          login = { status: r.status(), body: await r.text() };
        }
        if (url === `${apiUrl}/users/login/challenge/verify` && method === 'POST') {
          challenge = { status: r.status(), body: await r.text() };
        }
      } catch {}
    });
    await page.goto(`${baseUrl}/auth/login`, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
    await page.waitForTimeout(5000);
    await page.locator('#login-email').fill(email);
    await page.locator('#login-password').fill(password);
    await page.evaluate(() => {
      const b = [...document.querySelectorAll('button')].find((x) => x.innerText.trim() === 'Log In');
      if (b) b.click();
    });
    for (let i = 0; i < 40 && !login; i++) await sleep(1000);
    if (!login) throw new Error('tidak ada respons POST /api/users/login (timeout)');
    let data = null;
    try { data = JSON.parse(login.body); } catch {}
    if (login.status === 200 && data && data.status === 'SUCCESS' && data.token) return data;
    if (login.status === 200 && data && data.status === 'CHALLENGE' && data.challenge) {
      if (!inbox || !mailboxKey) throw new Error('login butuh kode email tapi inbox tidak tersedia');
      const ch = data.challenge;
      if (!Array.isArray(ch.methods) || !ch.methods.includes('email_code')) {
        throw new Error(`login challenge tidak didukung: ${JSON.stringify(ch.methods || [])}`);
      }
      const code = await waitLoginCode(inbox, mailboxKey, email);
      const length = Number(ch.codeLength) || code.length;
      for (let i = 0; i < length; i++) {
        const box = page.locator(`[data-testid="code-input-${i}"]`);
        await box.waitFor({ state: 'visible', timeout: 30000 });
        await box.fill(code[i]);
        await sleep(150);
      }
      for (let i = 0; i < 40 && !challenge; i++) await sleep(1000);
      let vdata = null;
      if (challenge) {
        try { vdata = JSON.parse(challenge.body); } catch {}
      }
      if (challenge && challenge.status !== 200) {
        throw new Error(`login challenge HTTP ${challenge.status}: ${challenge.body.slice(0, 160)}`);
      }
      if (vdata && vdata.status === 'SUCCESS' && vdata.token) return vdata;
      const stored = await page.evaluate(() => {
        try { return localStorage.getItem('user'); } catch { return null; }
      }).catch(() => null);
      if (stored) {
        try {
          const user = JSON.parse(stored);
          if (user && user.token) return user;
        } catch {}
      }
      throw new Error(`login challenge gagal: ${challenge ? challenge.body.slice(0, 160) : 'tidak ada respons verify (timeout)'}`);
    }
    throw new Error(`login HTTP ${login.status}: ${login.body.slice(0, 160)}`);
  } finally {
    await browser.close().catch(() => {});
  }
}

async function fetchAccountInfo(token) {
  const res = await fetch(`${apiUrl}/users/info`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json', 'User-Agent': userAgent },
    signal: AbortSignal.timeout(30000),
  });
  const text = await res.text();
  let data = null;
  try { data = JSON.parse(text); } catch {}
  if (!res.ok || !data || data.status !== 'SUCCESS' || !data.data) throw new Error(`users/info HTTP ${res.status}: ${text.slice(0, 160)}`);
  return data.data;
}

function buildProxies(info) {
  const secondary = info.secondaryServices || {};
  const sources = [
    { type: 'residential', item: info },
    { type: 'isp', item: secondary.isp },
    { type: 'dc', item: secondary.dc },
    { type: 'wu', item: secondary.wu },
  ];
  const out = [];
  for (const { type, item } of sources) {
    if (!item) continue;
    const username = item.login || (type === 'residential' ? info.login : info.login ? `${info.login}-${type}` : null);
    const password = item.proxyPass || info.proxyPass;
    const host = item.proxyHost || info.proxyHost;
    const port = item.proxyPort || info.proxyPort;
    if (!username || !password || !host || !port) continue;
    out.push({
      type,
      username,
      password,
      host,
      port,
      url: `http://${username}:${password}@${host}:${port}`,
      status: item.proxyUserStatus || null,
      balanceKb: typeof item.trafficBalanceKb === 'number' ? item.trafficBalanceKb : null,
      balance: item.trafficBalanceString || null,
    });
  }
  return out;
}

async function registerAccountOnce() {
  const attempts = [];
  let chosen = null;
  try {
    chosen = await signupOnce(null);
    attempts.push({ proxy: null, email: chosen.inbox.address, trialVariant: chosen.trialVariant, error: null });
  } catch (err) {
    attempts.push({ proxy: null, email: null, trialVariant: null, error: err.message });
  }
  if (!chosen || chosen.trialVariant !== 'trial') {
    let lastVariant = chosen ? chosen.trialVariant : null;
    let ok = null;
    for (let i = 0; i < maxTrialAttempts && !ok; i++) {
      const proxy = await pickPublicProxy().catch(() => null);
      if (!proxy) continue;
      process.stderr.write(`[trial ${i + 1}/${maxTrialAttempts}] daftar lewat ${proxy}...\n`);
      let attempt;
      try {
        attempt = await signupOnce(proxy);
      } catch (err) {
        process.stderr.write(`[trial ${i + 1}/${maxTrialAttempts}] gagal: ${err.message.split('\n')[0]}\n`);
        attempts.push({ proxy, email: null, trialVariant: null, error: err.message });
        continue;
      }
      process.stderr.write(`[trial ${i + 1}/${maxTrialAttempts}] ${attempt.inbox.address} trialVariant=${attempt.trialVariant}\n`);
      attempts.push({ proxy, email: attempt.inbox.address, trialVariant: attempt.trialVariant, error: null });
      lastVariant = attempt.trialVariant || lastVariant;
      if (attempt.trialVariant === 'trial') ok = attempt;
    }
    if (!ok) throw new Error(`akun tidak dapat free trial (trialVariant=${lastVariant}); ganti jaringan/IP lalu ulangi`);
    chosen = ok;
  }
  const email = chosen.inbox.address;
  await verifyEmail(chosen.inbox.mail, chosen.inbox.mailboxKey, email);
  let login = null;
  let loginError = null;
  for (let i = 0; i < 3 && !login; i++) {
    try {
      login = await loginAccount(email, chosen.password, null, chosen.inbox.mail, chosen.inbox.mailboxKey);
    } catch (err) {
      loginError = err;
      await sleep(3000);
    }
  }
  if (!login) throw loginError;
  const info = await fetchAccountInfo(login.token);
  const proxies = buildProxies(info);
  const active = proxies;
  if (!active.length) throw new Error('tidak ada kredensial proxy di akun');
  return {
    email,
    password: chosen.password,
    token: login.token,
    proxy: chosen.proxy,
    info,
    proxies,
    activeProxies: active,
    attempts,
  };
}

async function registerAccount() {
  let lastError;
  for (let i = 0; i < maxRegisterAttempts; i++) {
    try {
      return await registerAccountOnce();
    } catch (err) {
      lastError = err;
      process.stderr.write(`[daftar gagal ${i + 1}/${maxRegisterAttempts}] ${err.message}\n`);
      await sleep(2000);
    }
  }
  throw lastError;
}

async function testProxy(proxy, timeoutSec = 25) {
  const url = proxy.type === 'wu' ? 'https://ipinfo.io/json' : 'https://api.ipify.org?format=json';
  let lastError = 'curl gagal / timeout';
  for (let i = 0; i < maxProxyTestAttempts; i++) {
    const out = await curlText(url, proxy.url, timeoutSec, proxy.type === 'wu');
    if (out) {
      try {
        const data = JSON.parse(out);
        if (data && data.ip) return { ok: true, ip: data.ip };
        lastError = 'respon bukan JSON';
      } catch {
        lastError = 'respon bukan JSON';
      }
    }
    if (i < maxProxyTestAttempts - 1) await sleep(20000);
  }
  return { ok: false, error: lastError };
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

function accountSummary(account) {
  const info = account.info;
  return {
    id: info.id || null,
    email: account.email,
    login: info.login || null,
    verified: info.emailVerified ?? null,
    trialVariant: info.trialVariant || null,
    trialGrant: info.trialGrant || null,
    proxyStatus: info.proxyUserStatus || null,
    trafficBalance: info.trafficBalanceString || null,
  };
}

async function reg(outDir = defaultOutDir) {
  const dir = outDir || defaultOutDir;
  const account = await registerAccount();
  const { state, paths } = loadState(dir);
  const added = registerProxies(state, account.activeProxies);
  state.accounts.push({
    email: account.email,
    password: account.password,
    token: account.token,
    userId: account.info.id || null,
    login: account.info.login || null,
    trialVariant: account.info.trialVariant || null,
    trialGrant: account.info.trialGrant || null,
    proxies: account.proxies,
    claimedAt: new Date().toISOString(),
  });
  saveState(dir, state);
  return {
    outDir: paths.dir,
    account: accountSummary(account),
    signupProxy: account.proxy || null,
    claimed: account.activeProxies.length,
    fresh: added.length,
    unused: state.unused.length,
    used: state.used.length,
    proxies: added,
  };
}

async function use(countArg = '1', outDirArg = defaultOutDir) {
  let count = 1;
  let outDir = defaultOutDir;
  if (typeof countArg === 'string') {
    if (/^\d+$/.test(countArg)) {
      count = Number(countArg);
      if (outDirArg) outDir = outDirArg;
    } else {
      outDir = countArg;
    }
  } else {
    count = Number(countArg) || 1;
    if (outDirArg) outDir = outDirArg;
  }
  const { state, paths } = loadState(outDir);
  if (!state.unused.length) throw new Error('unused kosong; jalankan reg dulu');
  const used = await useProxies(state, count);
  saveState(outDir, state);
  return {
    outDir: paths.dir,
    used: used.map((x) => ({ type: x.type, url: x.url, ip: x.ip, ok: x.ok, error: x.error })),
    remainingUnused: state.unused.length,
    totalUsed: state.used.length,
  };
}

async function list(outDir = defaultOutDir) {
  const { state, paths } = loadState(outDir);
  return {
    outDir: paths.dir,
    usedCount: state.used.length,
    unusedCount: state.unused.length,
    accounts: state.accounts.length,
    used: state.used,
    unused: state.unused,
  };
}

async function loop(cycleArg = '1', outDirArg = defaultOutDir) {
  const numeric = /^\d+$/.test(String(cycleArg));
  const cycles = numeric ? Number(cycleArg) : 1;
  const outDir = numeric ? (outDirArg || defaultOutDir) : (cycleArg || defaultOutDir);
  const summary = [];
  for (let cycle = 1; cycle <= cycles; cycle++) {
    process.stderr.write(`[siklus ${cycle}/${cycles}] regis + verifikasi + login...\n`);
    const account = await registerAccount();
    const { state } = loadState(outDir);
    const fresh = registerProxies(state, account.activeProxies);
    state.accounts.push({
      email: account.email,
      password: account.password,
      token: account.token,
      userId: account.info.id || null,
      login: account.info.login || null,
      trialVariant: account.info.trialVariant || null,
      trialGrant: account.info.trialGrant || null,
      proxies: account.proxies,
      claimedAt: new Date().toISOString(),
    });
    saveState(outDir, state);
    const used = await useProxies(state, 1);
    saveState(outDir, state);
    summary.push({
      cycle,
      email: account.email,
      account: accountSummary(account),
      signupProxy: account.proxy || null,
      claimed: account.activeProxies.length,
      fresh: fresh.length,
      used: used[0] || null,
      unused: state.unused.length,
      totalUsed: state.used.length,
    });
    process.stderr.write(`[siklus ${cycle}] akun ${account.email} → ${account.activeProxies.length} proxy, dipakai 1, sisa unused ${state.unused.length}\n`);
  }
  return { cycles, outDir: statePaths(outDir).dir, summary };
}

const commands = { loop, reg, use, list };

async function main([command, ...args]) {
  if (!Object.hasOwn(commands, command)) throw new Error(`pakai: ${Object.keys(commands).join(', ')}`);
  const result = await commands[command](...args);
  console.log(JSON.stringify({ status: true, result }, null, 2));
}

if (require.main === module) {
  main(process.argv.slice(2)).catch(error => {
    console.log(JSON.stringify({ status: false, message: error.message }, null, 2));
    process.exitCode = 1;
  });
}

module.exports = commands;
