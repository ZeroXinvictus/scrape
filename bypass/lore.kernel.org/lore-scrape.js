/**
▸ 𝗡𝗮𝗺𝗲 : lore-scrape.js — scraper lore.kernel.org (daftar inbox, feed Atom, pencarian, email mentah)
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 𝗡𝗮𝗺𝗲 : lore.kernel.org
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://lore.kernel.org/
✦ 𝗡𝗼𝘁𝗲 : public-inbox v2 di belakang Anubis v1.28.2 proof-of-work (hashx wasm, difficulty 20), tanpa deps.
  Gate: `<script id="anubis_challenge">` → wasm `/baseline/hashx.wasm` (WebAssembly in-process) →
  `/.within.website/x/cmd/anubis/api/pass-challenge?id=..&response=..&nonce=..&redir=..&elapsedTime=..`;
  cookie `techaro.lol-anubis-auth-*` dipakai ulang. Endpoint data: GET / + /?o=200 (daftar inbox),
  GET /<inbox>/new.atom (feed), GET /<inbox>/?q=<query>&x=A (search), GET /<inbox>/<message-id>/raw (email).

*𝗙𝗶𝘁𝘂𝗿 :*
- node lore-scrape.js inboxes [outDir]                   — daftar semua inbox (semua halaman)
- node lore-scrape.js inbox <inbox> [outDir]            — 25 post terbaru inbox (Atom)
- node lore-scrape.js search <inbox> <query> [outDir]  — cari pesan di inbox (Atom)
- node lore-scrape.js raw <inbox> <messageId> [outDir] — unduh email mentah (.eml + JSON header/body)
- node lore-scrape.js --help                            — bantuan
- output JSON rapi
**/
'use strict';

const fs = require('fs');
const path = require('path');

const author = 'zeprhx';
const site = 'https://lore.kernel.org';
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const maxInboxPages = 50;

function fail(message) {
  console.log(JSON.stringify({ ok: false, error: message }));
  process.exit(1);
}

function decodeEntities(s) {
  return String(s)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function safeName(s) {
  return String(s).replace(/[^a-zA-Z0-9_.@-]/g, '_').slice(0, 120) || 'unnamed';
}

class LoreClient {
  constructor(base = site) {
    this.base = base.replace(/\/+$/, '');
    this.jar = new Map();
    this.challengesSolved = 0;
    this.wasmCache = new Map();
  }

  cookieHeader() {
    return [...this.jar].map(([k, v]) => `${k}=${v}`).join('; ');
  }

  absorb(res) {
    const cookies = typeof res.headers.getSetCookie === 'function' ? res.headers.getSetCookie() : [];
    for (const c of cookies) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      if (i > 0) this.jar.set(pair.slice(0, i), pair.slice(i + 1));
    }
  }

  parseChallenge(html) {
    const m = html.match(/<script id="anubis_challenge" type="application\/json">([\s\S]*?)<\/script>/);
    if (!m) return null;
    try { return JSON.parse(m[1]); } catch { return null; }
  }

  parseMeta(html, id) {
    const re = new RegExp(`<script id="${id}" type="application/json">([\\s\\S]*?)<\\/script>`);
    const m = html.match(re);
    if (!m) return null;
    try { return JSON.parse(m[1]); } catch { return null; }
  }

  async fetchWasm(version, basePrefix) {
    const key = version + '|' + basePrefix;
    if (this.wasmCache.has(key)) return this.wasmCache.get(key);
    const url = `${this.base}${basePrefix}/.within.website/x/cmd/anubis/static/wasm/baseline/hashx.wasm?cacheBuster=${encodeURIComponent(version)}`;
    const res = await fetch(url, { headers: { 'User-Agent': userAgent } });
    if (!res.ok) throw new Error(`anubis wasm HTTP ${res.status}`);
    const buf = Buffer.from(await res.arrayBuffer());
    this.wasmCache.set(key, buf);
    return buf;
  }

  async solveAnubis(challenge, html, redirUrl) {
    const rules = challenge.rules || {};
    if (rules.algorithm !== 'hashx' && rules.algorithm !== 'sha256') {
      throw new Error(`unsupported anubis algorithm: ${rules.algorithm}`);
    }
    const version = this.parseMeta(html, 'anubis_version') || 'v1.28.2';
    const basePrefix = this.parseMeta(html, 'anubis_base_prefix') || '';
    const started = Date.now();
    const imports = { anubis: { anubis_update_nonce: () => {} } };
    let result;
    if (rules.algorithm === 'hashx') {
      const wasmBuf = await this.fetchWasm(version, basePrefix);
      const { instance } = await WebAssembly.instantiate(wasmBuf, imports);
      const ex = instance.exports;
      const data = Buffer.from(challenge.challenge.randomData, 'hex');
      const ptr = ex.data_ptr();
      new Uint8Array(ex.memory.buffer, ptr, data.length).set(data);
      ex.set_data_length(data.length);
      const nonce = ex.anubis_work(rules.difficulty, 0, 1);
      const hptr = ex.result_hash_ptr();
      const hsize = ex.result_hash_size();
      const hash = Buffer.from(new Uint8Array(ex.memory.buffer, hptr, hsize)).toString('hex');
      result = { hash, nonce };
    } else {
      const crypto = require('crypto');
      const target = '0'.repeat(rules.difficulty);
      let nonce = 0;
      let hash = '';
      while (!hash.startsWith(target)) {
        hash = crypto.createHash('sha256').update(challenge.challenge.randomData + nonce).digest('hex');
        nonce++;
      }
      result = { hash, nonce: nonce - 1 };
    }
    const elapsed = Math.max(1000, Date.now() - started);
    const q = new URLSearchParams({
      id: challenge.challenge.id, response: result.hash, nonce: String(result.nonce),
      redir: redirUrl, elapsedTime: String(elapsed),
    });
    const passUrl = `${this.base}${basePrefix}/.within.website/x/cmd/anubis/api/pass-challenge?${q}`;
    const passRes = await fetch(passUrl, {
      headers: { 'User-Agent': userAgent, Cookie: this.cookieHeader() },
      redirect: 'manual',
    });
    this.absorb(passRes);
    await passRes.arrayBuffer();
    this.challengesSolved++;
    if (passRes.status >= 400) throw new Error(`anubis pass-challenge HTTP ${passRes.status}`);
  }

  async get(pathname, { accept, timeoutMs = 120000, solves = 2 } = {}) {
    const url = pathname.startsWith('http') ? pathname : this.base + pathname;
    for (let attempt = 0; attempt <= solves; attempt++) {
      const res = await fetch(url, {
        headers: { 'User-Agent': userAgent, ...(accept ? { Accept: accept } : {}), ...(this.jar.size ? { Cookie: this.cookieHeader() } : {}) },
        redirect: 'manual',
        signal: AbortSignal.timeout(timeoutMs),
      });
      this.absorb(res);
      const buf = Buffer.from(await res.arrayBuffer());
      const text = buf.toString('utf8');
      const challenge = this.parseChallenge(text);
      if (challenge) {
        if (attempt === solves) throw new Error('anubis challenge did not clear after solving');
        await this.solveAnubis(challenge, text, url);
        continue;
      }
      if (res.status >= 300 && res.status < 400) {
        const loc = res.headers.get('location');
        if (!loc) throw new Error(`redirect without location (HTTP ${res.status})`);
        return this.get(new URL(loc, url).toString(), { accept, timeoutMs, solves });
      }
      return { status: res.status, headers: res.headers, buf, text, url };
    }
    throw new Error('unreachable');
  }
}

function parseAtom(xml) {
  const entries = [];
  const chunks = xml.split('<entry>').slice(1);
  for (const chunk of chunks) {
    const body = chunk.slice(0, chunk.indexOf('</entry>') >= 0 ? chunk.indexOf('</entry>') : chunk.length);
    const pick = (re) => { const m = body.match(re); return m ? decodeEntities(m[1]).trim() : null; };
    const authorBlock = (body.match(/<author>([\s\S]*?)<\/author>/) || [])[1] || '';
    const name = (authorBlock.match(/<name>([\s\S]*?)<\/name>/) || [])[1];
    const email = (authorBlock.match(/<email>([\s\S]*?)<\/email>/) || [])[1];
    const link = (body.match(/<link\s[\s\S]*?href="([^"]+)"/) || [])[1] || null;
    const contentMatch = body.match(/<pre[^>]*>([\s\S]*)<\/pre>/);
    entries.push({
      title: pick(/<title>([\s\S]*?)<\/title>/),
      author: name ? decodeEntities(name).trim() : null,
      email: email ? decodeEntities(email).trim() : null,
      updated: pick(/<updated>([\s\S]*?)<\/updated>/),
      id: pick(/<id>([\s\S]*?)<\/id>/),
      url: link,
      content: contentMatch ? decodeEntities(contentMatch[1]).replace(/\n$/, '') : null,
    });
  }
  return entries;
}

function parseInboxPage(html) {
  const items = [];
  const re = /\*\s+(\d{4}-\d{2}-\d{2})\s+(\d{1,2}:\d{2})\s+-\s+<a\s*\n?href="([^"]+)">([^<]+)<\/a>\s*\n\s*([^\n]*)\n/g;
  let m;
  while ((m = re.exec(html)) !== null) {
    const slug = m[3].replace(/\/+$/, '');
    items.push({
      slug,
      name: decodeEntities(m[4]).trim(),
      description: decodeEntities(m[5]).trim(),
      lastActivity: `${m[1]} ${m[2]}`,
      url: `${site}/${slug}/`,
    });
  }
  return items;
}

function parseRawMail(raw) {
  let text = raw;
  const mboxFrom = text.match(/^From [^\n]*\n/);
  if (mboxFrom) text = text.slice(mboxFrom[0].length);
  const sep = text.search(/\r?\n\r?\n/);
  const headerBlock = sep >= 0 ? text.slice(0, sep) : text;
  const body = sep >= 0 ? text.slice(sep).replace(/^\r?\n\r?\n/, '') : '';
  const headers = {};
  let currentKey = null;
  for (const line of headerBlock.split(/\r?\n/)) {
    if (/^[ \t]/.test(line) && currentKey) {
      headers[currentKey] += ' ' + line.trim();
    } else {
      const idx = line.indexOf(':');
      if (idx > 0) {
        currentKey = line.slice(0, idx).trim().toLowerCase();
        headers[currentKey] = headers[currentKey] ? headers[currentKey] + ' ' + line.slice(idx + 1).trim() : line.slice(idx + 1).trim();
      }
    }
  }
  return {
    headers,
    from: headers.from || null,
    to: headers.to || null,
    cc: headers.cc || null,
    subject: headers.subject || null,
    date: headers.date || null,
    messageId: headers['message-id'] || null,
    inReplyTo: headers['in-reply-to'] || null,
    references: headers.references || null,
    bodyBytes: Buffer.byteLength(body),
    body,
  };
}

async function scrapeInboxes(client, outDir) {
  const pages = [];
  const seen = new Map();
  let next = '/';
  for (let page = 0; page < maxInboxPages && next; page++) {
    const res = await client.get(next, { accept: 'text/html' });
    if (res.status !== 200) throw new Error(`inbox listing HTTP ${res.status} at ${next}`);
    pages.push(next);
    for (const item of parseInboxPage(res.text)) if (!seen.has(item.slug)) seen.set(item.slug, item);
    const m = res.text.match(/<a\s*\n?href="([^"]+)"\s*\n?rel=next>/);
    next = m ? decodeEntities(m[1]) : null;
    if (next) await new Promise((r) => setTimeout(r, 300));
  }
  const inboxes = [...seen.values()];
  const outFile = path.join(outDir, 'inboxes.json');
  fs.writeFileSync(outFile, JSON.stringify({ site, count: inboxes.length, pages, inboxes }, null, 2), 'utf8');
  return { files: { inboxes: outFile }, count: inboxes.length, pages: pages.length };
}

async function scrapeInbox(client, inbox, outDir) {
  const slug = safeName(inbox);
  const res = await client.get(`/${encodeURIComponent(inbox)}/new.atom`, { accept: 'application/atom+xml' });
  if (res.status !== 200) throw new Error(`inbox feed HTTP ${res.status}`);
  const entries = parseAtom(res.text);
  const atomFile = path.join(outDir, `${slug}.atom`);
  const jsonFile = path.join(outDir, `${slug}.json`);
  fs.writeFileSync(atomFile, res.text, 'utf8');
  fs.writeFileSync(jsonFile, JSON.stringify({ site, inbox, feed: `${site}/${inbox}/new.atom`, count: entries.length, entries }, null, 2), 'utf8');
  return { files: { atom: atomFile, json: jsonFile }, count: entries.length, inbox };
}

async function scrapeSearch(client, inbox, query, outDir) {
  const slug = safeName(inbox);
  const q = new URLSearchParams({ q: query, x: 'A' });
  const res = await client.get(`/${encodeURIComponent(inbox)}/?${q}`, { accept: 'application/atom+xml' });
  if (res.status !== 200) throw new Error(`search HTTP ${res.status}`);
  const entries = parseAtom(res.text);
  const atomFile = path.join(outDir, `search-${slug}-${safeName(query)}.atom`);
  const jsonFile = path.join(outDir, `search-${slug}-${safeName(query)}.json`);
  fs.writeFileSync(atomFile, res.text, 'utf8');
  fs.writeFileSync(jsonFile, JSON.stringify({ site, inbox, query, searchUrl: `${site}/${inbox}/?q=${encodeURIComponent(query)}&x=A`, count: entries.length, entries }, null, 2), 'utf8');
  return { files: { atom: atomFile, json: jsonFile }, count: entries.length, inbox, query };
}

async function scrapeRaw(client, inbox, messageId, outDir) {
  const slug = safeName(inbox);
  const mid = safeName(messageId);
  const res = await client.get(`/${encodeURIComponent(inbox)}/${encodeURIComponent(messageId)}/raw`, { accept: 'text/plain' });
  if (res.status !== 200) throw new Error(`raw message HTTP ${res.status}`);
  const parsed = parseRawMail(res.text);
  const emlFile = path.join(outDir, `${slug}-${mid}.eml`);
  const jsonFile = path.join(outDir, `${slug}-${mid}.json`);
  fs.writeFileSync(emlFile, res.text, 'utf8');
  fs.writeFileSync(jsonFile, JSON.stringify({ site, inbox, messageId, url: res.url, ...parsed }, null, 2), 'utf8');
  return {
    files: { eml: emlFile, json: jsonFile },
    inbox, messageId, subject: parsed.subject, from: parsed.from, date: parsed.date,
    bodyBytes: parsed.bodyBytes,
  };
}

async function main() {
  const argv = process.argv.slice(2);
  const mode = argv[0] || 'inboxes';
  const client = new LoreClient(site);
  try {
    if (mode === '--help' || mode === '-h' || mode === 'help') {
      console.log(JSON.stringify({
        ok: true, author, site, usage: [
          'node lore-scrape.js inboxes [outDir]',
          'node lore-scrape.js inbox <inbox> [outDir]',
          'node lore-scrape.js search <inbox> <query> [outDir]',
          'node lore-scrape.js raw <inbox> <messageId> [outDir]',
          'node lore-scrape.js --help',
        ],
      }, null, 2));
      return;
    }
    const usage = {
      inboxes: 'lore-scrape.js inboxes [outDir]',
      inbox: 'lore-scrape.js inbox <inbox> [outDir]',
      search: 'lore-scrape.js search <inbox> <query> [outDir]',
      raw: 'lore-scrape.js raw <inbox> <messageId> [outDir]',
    };
    if (!usage[mode]) throw new Error(`unknown mode: ${mode} (use inboxes | inbox | search | raw)`);
    const required = { inboxes: 0, inbox: 1, search: 2, raw: 2 }[mode];
    if (argv.length - 1 < required) throw new Error(`usage: ${usage[mode]}`);
    const outDir = path.resolve(argv[1 + required] || 'lore-out');
    fs.mkdirSync(outDir, { recursive: true });
    let out;
    if (mode === 'inboxes') {
      out = await scrapeInboxes(client, outDir);
    } else if (mode === 'inbox') {
      out = await scrapeInbox(client, argv[1], outDir);
    } else if (mode === 'search') {
      out = await scrapeSearch(client, argv[1], argv[2], outDir);
    } else {
      out = await scrapeRaw(client, argv[1], argv[2], outDir);
    }
    console.log(JSON.stringify({ ok: true, author, site, mode, outDir, challengesSolved: client.challengesSolved, ...out }, null, 2));
  } catch (err) {
    fail(err.message);
  }
}

main().catch((err) => fail(err.message));
