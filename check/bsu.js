/**
▸ 𝗡𝗮𝗺𝗲 : bsu.js — scraper cek NIK Bantuan Subsidi Upah (BSU) bsu.kemnaker.go.id
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 𝗡𝗮𝗺𝗲 : bsu.kemnaker.go.id
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://bsu.kemnaker.go.id/
✦ 𝗡𝗼𝘁𝗲 : situs Kemnaker di belakang Cloudflare (IP data center kena 403 "Sorry, you have been blocked").
  Form Cek NIK: POST /api/cek-nik JSON {nik, captcha_token} → {status, message};
  status: DITETAPKAN | BELUM_DITETAPKAN | UNAVAILABLE | ERROR. Captcha: Cloudflare Turnstile
  (sitekey dari form `data-turnstile-site-key`), token diselesaikan lewat z2captcha v1.0.9/camoucat;
  proxy Indonesia dipakai otomatis dari proxyscrape saat IP diblokir (atau proxy:<url> / BSU_PROXY).

*𝗙𝗶𝘁𝘂𝗿 :*
- node bsu.js [info] [outDir]           — scrape halaman BSU (program, besaran, syarat, langkah, FAQ, captcha)
- node bsu.js cek <nik> [outDir]       — cek NIK penerima BSU (Turnstile → POST /api/cek-nik)
- node bsu.js help                   — bantuan
- opsi posisional: proxy:<url> · solveproxy:<url> · token:<token> · noautoproxy · timeout:<ms>
- output JSON rapi
**/
'use strict';

const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const author = 'zeprhx';
const site = 'https://bsu.kemnaker.go.id';
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const nikPattern = /^\d{16}$/;
const defaultSitekey = '0x4AAAAAAGrI6EcSRGDDneY_';
const proxySource = 'https://api.proxyscrape.com/v2/?request=displayproxies&protocol=http&country=ID&timeout=5000';
const solveTimeoutMs = 120000;

function fail(message) {
  console.log(JSON.stringify({ ok: false, error: message }));
  process.exit(1);
}

function decodeEntities(s) {
  return String(s)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

function stripTags(html) {
  return decodeEntities(String(html).replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function parseCli(argv) {
  const params = {
    proxy: '',
    solveProxy: '',
    token: '',
    noAutoProxy: false,
    timeout: solveTimeoutMs,
  };
  const positional = [];
  const valued = new Set(['proxy', 'solveproxy', 'token', 'timeout']);
  const bare = new Set(['noautoproxy']);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const key = arg.toLowerCase();
    if (arg === '-h' || arg === '--help' || key === 'help') { positional.push('help'); continue; }
    if (bare.has(key)) { params.noAutoProxy = true; continue; }
    const sep = arg.indexOf(':');
    const ck = sep > 0 ? key.slice(0, sep) : null;
    const vv = sep > 0 ? arg.slice(sep + 1) : null;
    if (ck === 'proxy') { params.proxy = vv; continue; }
    if (ck === 'solveproxy') { params.solveProxy = vv; continue; }
    if (ck === 'token') { params.token = vv; continue; }
    if (ck === 'timeout') { params.timeout = Number(vv) || solveTimeoutMs; continue; }
    if (positional.length >= 2 && valued.has(key)) {
      if (i + 1 >= argv.length) throw new Error(`opsi ${arg} butuh nilai`);
      const v = argv[++i];
      if (key === 'proxy') params.proxy = v;
      else if (key === 'solveproxy') params.solveProxy = v;
      else if (key === 'token') params.token = v;
      else if (key === 'timeout') params.timeout = Number(v) || solveTimeoutMs;
      continue;
    }
    positional.push(arg);
  }
  return { params, positional };
}

function isCloudflareBlock(res) {
  if (!res || res.status === 200) return false;
  const text = String(res.text || '');
  return /Attention Required! \| Cloudflare|Sorry, you have been blocked|You are unable to access|Just a moment\.\.\.|cf-chl|challenge-platform|challenges\.cloudflare\.com/i.test(text);
}

function runCurl(args, timeoutMs) {
  return new Promise((resolve, reject) => {
    execFile('curl', args, { timeout: timeoutMs + 3000, maxBuffer: 32 * 1024 * 1024, encoding: 'utf8' }, (err, stdout, stderr) => {
      if (err) return reject(new Error((stderr || err.message || '').trim() || `curl exit ${err.code}`));
      resolve(stdout);
    });
  });
}

async function curlRequest(url, { method = 'GET', headers = {}, body, proxy, timeoutMs = 30000 } = {}) {
  const marker = '\n__BSU_HTTP__';
  const args = ['-sS', '--compressed', '-L', '-A', userAgent, '-X', method, '-m', String(Math.max(1, Math.ceil(timeoutMs / 1000)))];
  if (proxy) args.push('-x', proxy);
  for (const [key, value] of Object.entries(headers)) args.push('-H', `${key}: ${value}`);
  if (body !== undefined) args.push('--data-raw', body);
  args.push('-w', marker + '%{http_code}|%{content_type}', url);
  const out = await runCurl(args, timeoutMs);
  const idx = out.lastIndexOf(marker);
  const raw = idx >= 0 ? out.slice(0, idx) : out;
  const meta = idx >= 0 ? out.slice(idx + marker.length) : '';
  const sep = meta.indexOf('|');
  const status = sep >= 0 ? parseInt(meta.slice(0, sep), 10) || 0 : 0;
  const contentType = sep >= 0 ? meta.slice(sep + 1) : '';
  return { status, contentType, text: raw, via: proxy ? `proxy ${proxy}` : 'direct' };
}

async function directRequest(url, { method = 'GET', headers = {}, body, timeoutMs = 30000 } = {}) {
  const res = await fetch(url, {
    method,
    headers: { 'User-Agent': userAgent, ...headers },
    body,
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
  });
  const text = await res.text();
  return { status: res.status, contentType: res.headers.get('content-type') || '', text, via: 'direct' };
}

async function discoverProxies() {
  try {
    const res = await directRequest(proxySource, { timeoutMs: 20000 });
    if (res.status !== 200) return [];
    return [...new Set(res.text.split(/\r?\n/).map((s) => s.trim()).filter((s) => /^(\d{1,3}\.){3}\d{1,3}:\d+$/.test(s)))];
  } catch {
    return [];
  }
}

async function proxyFirstSuccess(url, requestOpts = {}, timeoutMs = 12000) {
  const candidates = await discoverProxies();
  if (!candidates.length) return null;
  const poolSize = Math.min(12, candidates.length);
  let next = 0;
  let done = 0;
  let settled = false;
  return new Promise((resolve) => {
    const worker = async () => {
      while (!settled && next < candidates.length) {
        const proxy = `http://${candidates[next++]}`;
        try {
          const res = await curlRequest(url, { ...requestOpts, proxy, timeoutMs });
          if (res.status > 0 && !isCloudflareBlock(res)) {
            if (!settled) { settled = true; resolve({ res, proxy }); }
            return;
          }
        } catch {}
      }
      done++;
      if (done === poolSize && !settled) resolve(null);
    };
    for (let i = 0; i < poolSize; i++) worker();
  });
}

async function fetchPage(opts) {
  const explicit = opts.proxy || process.env.BSU_PROXY || process.env.HTTPS_PROXY || process.env.HTTP_PROXY || '';
  if (explicit) {
    try {
      const res = await curlRequest(site + '/', { proxy: explicit, timeoutMs: 20000 });
      if (res.status === 200 && !isCloudflareBlock(res)) return { html: res.text, proxy: explicit };
    } catch {}
  }
  try {
    const res = await directRequest(site + '/', { timeoutMs: 20000 });
    if (res.status === 200) return { html: res.text, proxy: '' };
    if (!isCloudflareBlock(res)) throw new Error(`GET ${site}/ HTTP ${res.status}`);
  } catch (err) {
    if (!/fetch failed|timeout|aborted/i.test(err.message)) throw err;
  }
  if (opts.noAutoProxy && !explicit) throw new Error('Cloudflare memblokir IP ini; pakai proxy:<url> atau set BSU_PROXY');
  const found = await proxyFirstSuccess(site + '/', {}, 12000);
  if (!found) throw new Error('Cloudflare memblokir IP ini dan tidak ada proxy yang jalan; pakai proxy:<url>');
  if (found.res.status !== 200) throw new Error(`GET ${site}/ via proxy ${found.proxy} HTTP ${found.res.status}`);
  return { html: found.res.text, proxy: found.proxy };
}

function parsePage(html) {
  const pick = (re) => { const m = html.match(re); return m ? (m[1] ?? m[0]) : ''; };
  const section = (id) => pick(new RegExp(`<section[^>]*id="${id}"[^>]*>([\\s\\S]*?)<\\/section>`, 'i'));
  const listItems = (block) => [...block.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => stripTags(m[1])).filter(Boolean);

  const content = section('content1');
  const syaratBlock = section('syarat');
  const disclaimerBlock = pick(/<div class="disclaimer">([\s\S]*?)<\/div>\s*<\/div>\s*<\/section>/i) || (syaratBlock.match(/<div class="disclaimer">([\s\S]*?)<\/div>/i) || [''])[0];
  const pengecekan = section('pengecekan');
  const faqBlock = section('faq');
  const formBlock = pick(/<form id="cekNikForm"[^>]*>/i);
  const title = stripTags(pick(/<title>([\s\S]*?)<\/title>/i));
  const hero = pick(/<div class="hero-text"[^>]*>\s*<h1>([\s\S]*?)<\/h1>/i);
  const tagline = stripTags(pick(/<div class="hero-text"[^>]*>\s*<h1>[\s\S]*?<\/h1>\s*<p>([\s\S]*?)<\/p>/i));
  const program = [...content.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => stripTags(m[1])).filter(Boolean);
  const besaranMatch = stripTags(content).match(/Rp\s?[\d.]+(?:,-)?/i);
  const faq = [];
  const faqRe = /<details[^>]*>\s*<summary>([\s\S]*?)<\/summary>\s*<div class="faq-answer">([\s\S]*?)<\/div>\s*<\/details>/gi;
  let fm;
  while ((fm = faqRe.exec(faqBlock)) !== null) {
    faq.push({ q: stripTags(fm[1]), a: stripTags(fm[2]) });
  }
  const langkah = [...pengecekan.matchAll(/<div class="cek-list-title">([\s\S]*?)<\/div>/gi)].map((m) => stripTags(m[1])).filter(Boolean);
  const references = [...new Set([...html.matchAll(/href="(https:\/\/[^"]*kemnaker\.go\.id[^"]*)"/gi)].map((m) => m[1]))];

  const attr = (src, name) => { const m = src.match(new RegExp(`${name}="([^"]*)"`, 'i')); return m ? decodeEntities(m[1]).trim() : ''; };

  return {
    title,
    heading: stripTags(hero),
    tagline,
    program,
    besaran: besaranMatch ? besaranMatch[0] : '',
    syarat: listItems(syaratBlock),
    disclaimer: stripTags(disclaimerBlock),
    langkah,
    faq,
    captcha: {
      provider: attr(formBlock, 'data-captcha-provider'),
      turnstileSiteKey: attr(formBlock, 'data-turnstile-site-key'),
      altchaChallengeUrl: attr(formBlock, 'data-altcha-challenge-url') || '/api/captcha/challenge',
      endpoint: attr(formBlock, 'action') || '/api/cek-nik',
      method: 'POST',
      payload: '{ nik, captcha_token }',
    },
    references,
  };
}

function loadZ2() {
  const candidates = [process.env.Z2CAPTCHA_PATH, 'z2captcha', '/home/boxd/.config/opencode/z2captcha'].filter(Boolean);
  for (const candidate of candidates) {
    try { return require(candidate); } catch {}
  }
  throw new Error('z2captcha tidak ditemukan; set Z2CAPTCHA_PATH atau pakai token:<token>');
}

async function solveTurnstile(sitekey, proxy) {
  const z2 = loadZ2();
  try {
    const result = await z2.solve.turnstile({
      url: site + '/',
      sitekey,
      headless: 'virtual',
      timeout: solveTimeoutMs,
      ...(proxy ? { proxy } : {}),
    });
    if (!result || !result.token) throw new Error('token turnstile kosong');
    return result;
  } finally {
    try { if (typeof z2.closeBrowsers === 'function') await z2.closeBrowsers(); } catch {}
  }
}

async function postCekNik(nik, token, opts, preferredProxy) {
  const body = JSON.stringify({ nik, captcha_token: token });
  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
    Origin: site,
    Referer: site + '/',
  };
  const endpoint = site + '/api/cek-nik';
  const requestOpts = { method: 'POST', headers, body };
  if (preferredProxy) {
    try {
      const res = await curlRequest(endpoint, { ...requestOpts, proxy: preferredProxy, timeoutMs: 30000 });
      if (!isCloudflareBlock(res)) return res;
    } catch {}
  }
  try {
    const res = await directRequest(endpoint, { ...requestOpts, timeoutMs: 30000 });
    if (!isCloudflareBlock(res)) return res;
  } catch (err) {
    if (!/fetch failed|timeout|aborted/i.test(err.message)) throw err;
  }
  if (opts.noAutoProxy) throw new Error('Cloudflare memblokir POST /api/cek-nik; pakai proxy:<url> atau set BSU_PROXY');
  const found = await proxyFirstSuccess(endpoint, requestOpts, 15000);
  if (!found) throw new Error('Cloudflare memblokir POST /api/cek-nik dan tidak ada proxy yang jalan; pakai proxy:<url>');
  return found.res;
}

async function main() {
  const cli = parseCli(process.argv.slice(2));
  const mode = cli.positional[0] || 'info';
  if (mode === 'help' || mode === '--help' || mode === '-h') {
    console.log(JSON.stringify({
      ok: true, author, site, usage: [
        'node bsu.js [info] [outDir]',
        'node bsu.js cek <nik> [outDir]',
        'node bsu.js help',
      ], options: ['proxy:<url>', 'solveproxy:<url>', 'token:<token>', 'noautoproxy', 'timeout:<ms>'],
    }, null, 2));
    return;
  }
  const opts = {
    proxy: cli.params.proxy,
    solveProxy: cli.params.solveProxy,
    token: cli.params.token,
    noAutoProxy: cli.params.noAutoProxy,
    timeout: cli.params.timeout,
  };

  if (mode === 'info') {
    const outDir = path.resolve(cli.positional[1] || 'bsu-out');
    const { html, proxy } = await fetchPage(opts);
    const data = parsePage(html);
    fs.mkdirSync(outDir, { recursive: true });
    const htmlFile = path.join(outDir, 'bsu-info.html');
    const jsonFile = path.join(outDir, 'bsu-info.json');
    fs.writeFileSync(htmlFile, html, 'utf8');
    fs.writeFileSync(jsonFile, JSON.stringify({ site, ...data }, null, 2), 'utf8');
    console.log(JSON.stringify({ ok: true, author, site, mode, proxy: proxy || 'direct', outDir, files: { html: htmlFile, json: jsonFile }, ...data }, null, 2));
    return;
  }

  if (mode === 'cek') {
    const nik = String(cli.positional[1] || '').trim();
    if (!nikPattern.test(nik)) throw new Error('Format NIK tidak valid. Harap masukkan 16 digit angka NIK.');
    const outDir = path.resolve(cli.positional[2] || 'bsu-out');
    const { html, proxy } = await fetchPage(opts);
    const page = parsePage(html);
    const sitekey = page.captcha.turnstileSiteKey || defaultSitekey;

    let token = opts.token;
    let solveInfo = null;
    if (!token) {
      let solved;
      try {
        solved = await solveTurnstile(sitekey, opts.solveProxy || '');
      } catch (err) {
        if (opts.solveProxy || opts.noAutoProxy) throw err;
        const fallbackProxy = proxy || '';
        if (!fallbackProxy) throw err;
        solved = await solveTurnstile(sitekey, fallbackProxy);
      }
      token = solved.token;
      solveInfo = { durationMs: solved.durationMs, timings: solved.timings || null };
    }

    const res = await postCekNik(nik, token, opts, opts.proxy || proxy);
    let body;
    try { body = JSON.parse(res.text); } catch { body = null; }

    if (res.status >= 400) {
      const message = (body && body.message) || res.text.slice(0, 200) || `HTTP ${res.status}`;
      throw new Error(`cek-nik HTTP ${res.status}: ${message}`);
    }
    if (!body || typeof body !== 'object') throw new Error(`respons /api/cek-nik bukan JSON (HTTP ${res.status})`);

    const result = {
      ok: true,
      author,
      site,
      mode,
      nik,
      status: body.status || null,
      message: body.message || null,
      response: body,
      httpStatus: res.status,
      proxy: res.via,
      turnstile: { sitekey, solved: !opts.token, tokenLength: token.length, ...(solveInfo || {}) },
      checkedAt: new Date().toISOString(),
    };
    fs.mkdirSync(outDir, { recursive: true });
    const jsonFile = path.join(outDir, `cek-${nik}.json`);
    fs.writeFileSync(jsonFile, JSON.stringify(result, null, 2), 'utf8');
    console.log(JSON.stringify({ ...result, outDir, files: { json: jsonFile } }, null, 2));
    return;
  }

  throw new Error(`unknown mode: ${mode} (use info | cek)`);
}

main().catch((err) => fail(err.message));
