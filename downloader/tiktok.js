/**
▸ 𝗡𝗮𝗺𝗲 : tiktok.js — downloader + scraper link TikTok: info, daftar format, link media, unduh video/audio/foto
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 𝗡𝗮𝗺𝗲 : tiktok.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://www.tiktok.com/
✦ 𝗡𝗼𝘁𝗲 : Halaman video TikTok (HTML + cookie jar ttwid/tt_chain_token) memuat `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">`
  → `webapp.video-detail.itemInfo.itemStruct`. URL video diambil dari `video.bitrateInfo[].PlayAddr.UrlList`, `video.playAddr`,
  `video.downloadAddr`, audio dari `music.playUrl`. Post foto/slideshow (`/photo/<id>`) dirender JS → diambil via browser
  z2captcha (`browser.openPage` headless) lalu gambarnya di-parse dari slide `photomode-image`. Kalau halaman kena challenge
  atau API detail perlu signature, dipakai z2captcha: `sign.signWeb` (X-Bogus/X-Gnarly/X-Dynosaur) untuk `GET /api/item/detail`.
  Unduh pakai curl (beberapa koneksi paralel untuk foto), video/audio butuh cookie + Referer tiktok.com. Tanpa npm.
  Jangan hapus wm

*𝗙𝗶𝘁𝘂𝗿 :*
- node tiktok.js info <url|id>                 — metadata video/foto (author, stats, music, durasi, cover)
- node tiktok.js formats <url|id>              — semua URL video/audio/foto (bitrate, resolusi, host, index)
- node tiktok.js link <url|id> [opsi]          — URL media siap pakai (default kualitas terbaik)
- node tiktok.js download <url|id> [opsi]      — unduh video (default terbaik), audio, atau semua foto slideshow
- opsi posisional: quality:<n|best> · index:<n> · out:<dir> · name:<file> · audio · images · api · solve · noverify
        cookie:<...> · proxy:<url> · ua:<...> · timeout:<ms>
- output JSON rapi
**/
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFile } = require('child_process');

const author = 'zeprhx';
const defaultUserAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const timeoutMs = 25000;

function fail(message) {
  console.log(JSON.stringify({ ok: false, error: message }));
  process.exit(1);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function parseCli(argv) {
  const opts = {
    quality: 'best',
    index: null,
    out: 'tiktok-out',
    name: null,
    cookie: process.env.TT_COOKIE || null,
    userAgent: null,
    proxy: process.env.TT_PROXY || null,
    timeout: timeoutMs,
    audio: false,
    api: false,
    images: false,
    solve: false,
    verify: true,
  };
  const positional = [];
  const commands = new Set(['info', 'formats', 'link', 'download', 'help']);
  const bareFlags = new Set(['audio', 'images', 'api', 'solve', 'noverify', 'fast']);
  const valuedArgs = new Set(['quality', 'q', 'index', 'idx', 'out', 'dir', 'o', 'name', 'file', 'f', 'cookie', 'proxy', 'ua', 'useragent', 'timeout']);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const key = arg.toLowerCase();
    if (arg === '-h' || key === 'help' || arg === '--help') { positional.push('help'); continue; }
    if (/^https?:\/\//i.test(arg)) { positional.push(arg); continue; }
    if (commands.has(key) && !positional.includes(key)) { positional.push(key); continue; }
    if (bareFlags.has(key)) {
      opts.verify = key === 'noverify' || key === 'fast' ? false : opts.verify;
      if (key === 'audio' || key === 'images' || key === 'api' || key === 'solve') opts[key] = true;
      continue;
    }
    if (/^\d{3,4}p?$/.test(key)) { opts.quality = key; continue; }
    const sep = arg.indexOf(':');
    if (sep > 0 && valuedArgs.has(key.slice(0, sep))) {
      const k = key.slice(0, sep);
      const v = arg.slice(sep + 1);
      if (k === 'quality' || k === 'q') opts.quality = v;
      else if (k === 'index' || k === 'idx') opts.index = v;
      else if (k === 'out' || k === 'dir' || k === 'o') opts.out = v;
      else if (k === 'name' || k === 'file' || k === 'f') opts.name = v;
      else if (k === 'cookie') opts.cookie = v;
      else if (k === 'proxy') opts.proxy = v;
      else if (k === 'ua' || k === 'useragent') opts.userAgent = v;
      else if (k === 'timeout') opts.timeout = Number(v) || timeoutMs;
      continue;
    }
    if (valuedArgs.has(key)) {
      if (i + 1 >= argv.length) throw new Error(`opsi ${arg} butuh nilai`);
      const v = argv[++i];
      if (key === 'quality' || key === 'q') opts.quality = v;
      else if (key === 'index' || key === 'idx') opts.index = v;
      else if (key === 'out' || key === 'dir' || key === 'o') opts.out = v;
      else if (key === 'name' || key === 'file' || key === 'f') opts.name = v;
      else if (key === 'cookie') opts.cookie = v;
      else if (key === 'proxy') opts.proxy = v;
      else if (key === 'ua' || key === 'useragent') opts.userAgent = v;
      else if (key === 'timeout') opts.timeout = Number(v) || timeoutMs;
      continue;
    }
    positional.push(arg);
  }
  return { opts, positional };
}

function runCurl(args, timeout) {
  return new Promise((resolve, reject) => {
    execFile('curl', args, { timeout: timeout || 0, maxBuffer: 64 * 1024 * 1024, encoding: 'utf8' }, (err, stdout, stderr) => {
      if (err) return reject(new Error(String(stderr || err.message || '').trim() || `curl exit ${err.code}`));
      resolve(stdout);
    });
  });
}

function loadZ2() {
  const candidates = [process.env.Z2CAPTCHA_PATH, 'z2captcha', '/home/boxd/.config/opencode/z2captcha'].filter(Boolean);
  for (const candidate of candidates) {
    try { return require(candidate); } catch {}
  }
  return null;
}

async function resolveInput(input) {
  const s = String(input || '').trim();
  if (!s) throw new Error('url/id video kosong');
  if (/^\d{15,20}$/.test(s)) return { videoId: s, pageUrl: `https://www.tiktok.com/@_/video/${s}` };
  let raw = s;
  if (!/^https?:\/\//i.test(raw)) raw = `https://${raw}`;
  // Pendek: vt.tiktok.com / vm.tiktok.com / t.tiktok.com — ikuti redirect dulu.
  if (/^https?:\/\/(vt|vm|t)\.tiktok\.com\//i.test(raw)) {
    try {
      const out = await runCurl(['-sS', '-m', '15', '-I', '-A', defaultUserAgent, raw], 20000);
      const loc = out.split(/\r?\n/).map((l) => l.trim()).find((l) => /^location:/i.test(l));
      if (loc) raw = loc.replace(/^location:\s*/i, '');
    } catch {}
  }
  const photoMatch = raw.match(/\/photo\/(\d{15,20})/);
  const m = raw.match(/v(?:ideo)?\/(\d{15,20})/) || raw.match(/\/photo\/(\d{15,20})/) || raw.match(/(?:\/v\/|item_id=|aweme_id=)(\d{15,20})/) || raw.match(/(\d{15,20})/);
  if (!m) throw new Error(`video ID TikTok tidak ditemukan di: ${s}`);
  const videoId = m[1];
  const kind = photoMatch ? 'photo' : 'video';
  let pageUrl = raw;
  if (!/\/video\/\d{15,20}/.test(pageUrl) && !/\/photo\/\d{15,20}/.test(pageUrl)) {
    pageUrl = `https://www.tiktok.com/@_/video/${videoId}`;
  }
  return { videoId, pageUrl, kind };
}

function extractUniversal(html) {
  const m = String(html || '').match(/<script[^>]+id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>([\s\S]*?)<\/script>/);
  if (!m) return null;
  try { return JSON.parse(m[1]); } catch { return null; }
}

function pickScopeItem(universal) {
  const detail = universal?.__DEFAULT_SCOPE__?.['webapp.video-detail'];
  return {
    statusCode: detail?.statusCode ?? null,
    statusMsg: detail?.statusMsg || null,
    item: detail?.itemInfo?.itemStruct || null,
  };
}

function isChallenge(html) {
  return /id="cs"/.test(html) || /Please wait\.\.\./.test(html) || (!/__UNIVERSAL_DATA_FOR_REHYDRATION__/.test(html) && /challenge|verify|tt-captcha/i.test(html));
}

function cookieJarPath() {
  return path.join(os.tmpdir(), 'tiktok-cookie-jar.txt');
}

async function fetchPageWithCurl(pageUrl, opts) {
  const jar = cookieJarPath();
  const args = ['-sS', '-L', '-m', String(Math.ceil((Number(opts.timeout) || timeoutMs) / 1000)), '-c', jar, '-b', jar,
    '-A', opts.userAgent || defaultUserAgent, '-H', 'Accept-Language: en-US,en;q=0.9',
    '-H', 'Accept: text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8'];
  if (opts.proxy) args.push('-x', opts.proxy);
  if (opts.cookieHeader) args.push('-H', `Cookie: ${opts.cookieHeader}`);
  else if (opts.cookie) args.push('-H', `Cookie: ${opts.cookie}`);
  if (opts.cookieHeader) args.push('-H', `Cookie: ${opts.cookieHeader}`);
  args.push(pageUrl);
  const html = await runCurl(args, (Number(opts.timeout) || timeoutMs) + 10000);
  return { html, cookies: readJar(jar), jar, cookieHeader: cookieHeaderFromJar(jar) };
}

function cookieHeaderFromJar(jar) {
  const lines = fs.existsSync(jar) ? fs.readFileSync(jar, 'utf8').split(/\r?\n/) : [];
  const kv = [];
  for (const line of lines) {
    if (!line) continue;
    const httpOnly = line.startsWith('#HttpOnly_');
    if (line.startsWith('#') && !httpOnly) continue;
    const p = (httpOnly ? line.slice('#HttpOnly_'.length) : line).split('\t');
    if (p.length >= 7) kv.push(`${p[5]}=${p[6]}`);
  }
  return kv.join('; ');
}

async function fetchCookieHeader(opts) {
  if (opts.cookieCtx && opts.cookieCtx.cookieHeader) return opts.cookieCtx.cookieHeader;
  const jar = cookieJarPath();
  if (opts.cookieCtx && opts.cookieCtx.jarWarmed && fs.existsSync(jar)) {
    const fromJar = cookieHeaderFromJar(jar);
    if (fromJar) { opts.cookieCtx.cookieHeader = fromJar; return fromJar; }
  }
  const warm = await fetchPageWithCurl('https://www.tiktok.com/', opts);
  const fromJar = cookieHeaderFromJar(jar);
  if (opts.cookieCtx) { opts.cookieCtx.jarWarmed = true; opts.cookieCtx.cookieHeader = fromJar; }
  return fromJar || (warm.cookies || []).map((c) => `${c.name}=${c.value}`).join('; ');
}

async function verifyLink(url, opts) {
  const cookieHeader = opts.cookieCtx?.cookieHeader || await fetchCookieHeader(opts);
  if (!cookieHeader) return { ok: false, status: null, error: 'tanpa cookie' };
  const args = ['-sS', '-m', '15', '-I', '-o', '/dev/null', '-w', '%{http_code}',
    '-A', opts.userAgent || defaultUserAgent, '-H', `Referer: https://www.tiktok.com/`,
    '-H', `Cookie: ${cookieHeader}`];
  if (opts.proxy) args.push('-x', opts.proxy);
  args.push(url);
  try {
    const out = await runCurl(args, 20000);
    const status = parseInt(String(out).trim().split(/\s+/).pop(), 10) || 0;
    return { ok: status >= 200 && status < 400, status };
  } catch (err) {
    return { ok: false, status: null, error: err.message.slice(0, 80) };
  }
}

function readJar(file) {
  try {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    const cookies = [];
    for (const line of lines) {
      if (!line) continue;
      const h = line.startsWith('#HttpOnly_');
      if (line.startsWith('#') && !h) continue;
      const parts = (h ? line.slice('#HttpOnly_'.length) : line).split('\t');
      if (parts.length >= 7) cookies.push({ name: parts[5], value: parts[6] });
    }
    return cookies;
  } catch { return []; }
}

async function fetchPageWithBrowser(pageUrl, opts) {
  const z2 = loadZ2();
  if (!z2 || !z2.browser) throw new Error('halaman kena challenge dan z2captcha tidak ditemukan; set Z2CAPTCHA_PATH atau pakai --cookie "<cookie>"');
  const page = await z2.browser.openPage({
    url: pageUrl,
    headless: true,
    timeout: 90000,
    userAgent: opts.userAgent || defaultUserAgent,
    ...(opts.proxy ? { proxy: opts.proxy } : {}),
  });
  try {
    let apiItem = null;
    page.on('response', async (res) => {
      try {
        if (!/\/api\/item\/detail/.test(res.url())) return;
        const text = await res.text();
        if (!text || text.length < 20) return;
        const j = JSON.parse(text);
        const it = j?.itemInfo?.itemStruct;
        if (it && !apiItem) apiItem = it;
      } catch {}
    });
    await page.waitForTimeout(3500).catch(() => {});
    // reload sekali supaya response /api/item/detail (yang di-sign JS halaman) ikut tertangkap.
    if (!apiItem) {
      await page.reload({ waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {});
      await page.waitForTimeout(3500).catch(() => {});
    }
    const html = await page.content();
    const cookies = await page.context().cookies().catch(() => []);
    let dom = null;
    try {
      dom = await page.evaluate(() => {
        const meta = (sel) => { const e = document.querySelector(sel); return e ? e.getAttribute('content') : null; };
        const imgs = [...document.querySelectorAll('img')].map((i) => i.src).filter((s) => /photomode-image|tos-.*-i-photomode/.test(s));
        const slides = [...document.querySelectorAll('.swiper-slide')].map((el) => ({
          idx: el.getAttribute('data-swiper-slide-index'),
          dup: el.classList.contains('swiper-slide-duplicate'),
          img: (el.querySelector('img') || {}).src || null,
        })).filter((x) => x.img && !x.dup);
        return {
          url: location.href,
          title: meta('meta[property="og:title"]'),
          desc: meta('meta[property="og:description"]'),
          images: imgs,
          slides,
          videoSrc: (document.querySelector('video') || {}).currentSrc || null,
        };
      });
    } catch {}
    return { html, cookies, dom, apiItem };
  } finally {
    try { if (typeof z2.closeBrowsers === 'function') await z2.closeBrowsers(); } catch {}
  }
}

async function fetchApiDetail(videoId, cookies, opts) {
  const z2 = loadZ2();
  if (!z2 || !z2.sign || typeof z2.sign.signWeb !== 'function') {
    throw new Error('z2captcha.sign.signWeb tidak tersedia; set Z2CAPTCHA_PATH');
  }
  const ua = opts.userAgent || defaultUserAgent;
  const cmap = Object.fromEntries((cookies || []).map((c) => [c.name, c.value]));
  const query = [
    'aid=1988', 'app_language=en', 'app_name=tiktok_web', 'browser_language=en-US', 'browser_name=Mozilla',
    'browser_online=true', 'browser_platform=Win32', 'browser_version=5.0%20%28Windows%29', 'channel=tiktok_web',
    'cookie_enabled=true', 'device_platform=web_pc', 'focus_state=true', 'from=0', 'history_len=1',
    'is_fullscreen=false', 'is_page_visible=true', 'os=windows', 'priority_region=US', 'referer=&region=US',
    'screen_height=1080', 'screen_width=1920', 'tz_name=America%2FNew_York', 'webcast_language=en',
    `itemId=${videoId}`,
  ].join('&');
  const signed = z2.sign.signWeb(query, { msToken: cmap.msToken || '', ua, env: {} });
  const url = `https://www.tiktok.com/api/item/detail/?${signed.signedQuery}`;
  const cookieHeader = [
    cmap.ttwid ? `ttwid=${cmap.ttwid}` : null,
    cmap.tt_chain_token ? `tt_chain_token=${cmap.tt_chain_token}` : null,
    cmap.tt_csrf_token ? `tt_csrf_token=${cmap.tt_csrf_token}` : null,
    cmap.msToken ? `msToken=${cmap.msToken}` : null,
    opts.cookie || null,
  ].filter(Boolean).join('; ');
  const args = ['-sS', '-m', '20', '-w', '\n__TT_HTTP__%{http_code}', '-A', ua,
    '-H', `Referer: https://www.tiktok.com/@_/video/${videoId}`,
    '-H', 'Accept: application/json, text/plain, */*',
    '-H', `Cookie: ${cookieHeader}`,
    '-H', `X-Dynosaur: ${signed.dynosaur}`,
    '-H', `X-Gnarly: ${signed.gnarly}`];
  if (opts.proxy) args.push('-x', opts.proxy);
  args.push(url);
  const out = await runCurl(args, 30000);
  const idx = out.lastIndexOf('\n__TT_HTTP__');
  const text = idx >= 0 ? out.slice(0, idx) : out;
  const status = idx >= 0 ? parseInt(out.slice(idx + 12), 10) || 0 : 0;
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch {}
  return {
    status,
    hasBody: Boolean(text),
    statusCode: data?.statusCode ?? null,
    statusMsg: data?.statusMessage || data?.statusMsg || null,
    item: data?.itemInfo?.itemStruct || null,
    signed: { hasDynosaur: Boolean(signed.dynosaur), hasGnarly: Boolean(signed.gnarly), hasXbogus: Boolean(signed.xbogus) },
  };
}

function photoFromItem(item, videoId, pageUrl) {
  const ip = item?.imagePost;
  if (!ip || !Array.isArray(ip.images) || !ip.images.length) return null;
  const images = [];
  for (const [i, im] of ip.images.entries()) {
    const urls = im?.imageURL?.urlList || [];
    const url = urls[0];
    if (!url) continue;
    images.push({ index: i, url, width: im.imageWidth || null, height: im.imageHeight || null });
  }
  if (!images.length) return null;
  const a = item.author || {};
  return {
    kind: 'photo',
    id: item.id || videoId,
    url: pageUrl,
    title: (item.desc || '').split('\n')[0].slice(0, 150) || null,
    desc: item.desc || '',
    author: { uniqueId: a.uniqueId || null, nickname: a.nickname || null, verified: Boolean(a.verified) },
    stats: item.stats || null,
    music: item.music ? { title: item.music.title || null, author: item.music.authorName || null, playUrl: item.music.playUrl || null } : null,
    images,
  };
}

function photoFromHtml(html, videoId, pageUrl) {
  const parts = String(html || '').split(/<div class="swiper-slide/);
  const byIdx = new Map();
  for (const part of parts.slice(1)) {
    const idxMatch = part.slice(0, 200).match(/data-swiper-slide-index="(\d+)"/);
    const imgMatch = part.slice(0, 2500).match(/src="([^"]*(?:photomode-image|i-photomode)[^"]*)"/);
    if (!idxMatch || !imgMatch) continue;
    if (part.slice(0, 160).includes('duplicate')) continue;
    const idx = Number(idxMatch[1]);
    if (!byIdx.has(idx)) byIdx.set(idx, decodeEntities(imgMatch[1]));
  }
  const titleMatch = String(html || '').match(/property="og:title" content="([^"]*)"/);
  const descMatch = String(html || '').match(/property="og:description" content="([^"]*)"/);
  const images = [...byIdx.entries()].sort((a, b) => a[0] - b[0]).map(([index, url]) => ({ index, url }));
  if (!images.length) {
    const seen = [];
    for (const m of String(html || '').matchAll(/<img[^>]+src="([^"]*(?:photomode-image|i-photomode)[^"]*)"/g)) {
      const u = decodeEntities(m[1]);
      if (!seen.includes(u)) seen.push(u);
    }
    seen.forEach((url, index) => images.push({ index, url }));
  }
  return {
    kind: 'photo',
    id: videoId,
    url: pageUrl,
    title: titleMatch ? decodeEntities(titleMatch[1]) : null,
    desc: descMatch ? decodeEntities(descMatch[1]) : null,
    images,
  };
}

function decodeEntities(s) {
  return String(s || '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>');
}

function photoFromDom(dom, videoId, pageUrl) {
  const images = [];
  const useSlides = Array.isArray(dom?.slides) && dom.slides.length;
  if (useSlides) {
    const sorted = [...dom.slides].sort((a, b) => Number(a.idx ?? 0) - Number(b.idx ?? 0));
    for (const s of sorted) {
      if (!images.some((x) => x.url === s.img)) images.push({ index: images.length, url: s.img });
    }
  } else {
    for (const u of dom?.images || []) {
      if (!images.some((x) => x.url === u)) images.push({ index: images.length, url: u });
    }
  }
  return {
    kind: 'photo',
    id: videoId,
    url: pageUrl,
    title: dom?.title || null,
    desc: dom?.desc || null,
    images,
  };
}

async function loadVideo(input, opts) {
  const { videoId, pageUrl, kind } = await resolveInput(input);
  const notes = [];
  const page = await fetchPageWithCurl(pageUrl, opts);
  let html = page.html;
  let cookies = page.cookies;
  let source = 'page';
  let dom = null;
  let apiItemSolved = null;

  const photoInHtml = kind === 'photo' && /(?:photomode-image|i-photomode)/.test(html);

  if (kind === 'photo' && !photoInHtml) {
    // Post foto/slideshow dirender JS (tanpa itemStruct di HTML) → pakai browser z2captcha.
    notes.push('post foto: render via browser z2captcha');
    const solved = await fetchPageWithBrowser(pageUrl, { ...opts, cookie: null });
    html = solved.html;
    cookies = solved.cookies;
    dom = solved.dom;
    apiItemSolved = solved.apiItem || null;
    source = 'page:browser';
  } else if (isChallenge(html) || opts.solve) {
    notes.push('halaman kena challenge / solve: pakai browser z2captcha');
    const solved = await fetchPageWithBrowser(pageUrl, { ...opts, cookie: null });
    html = solved.html;
    cookies = solved.cookies;
    dom = solved.dom;
    apiItemSolved = solved.apiItem || null;
    source = 'page:browser';
  }

  if (kind === 'photo') {
    let apiItem = dom?.apiItem || apiItemSolved || null;
    let photo = null;
    if (apiItem) {
      photo = photoFromItem(apiItem, videoId, pageUrl);
      if (photo) source = source + '+api';
    }
    if (!photo) {
      const fromDom = dom ? photoFromDom(dom, videoId, pageUrl) : null;
      const fromHtml = photoInHtml || /photomode-image/.test(html) ? photoFromHtml(html, videoId, pageUrl) : null;
      photo = (fromDom && fromDom.images.length >= (fromHtml?.images.length || 0)) ? fromDom : fromHtml;
    }
    if (!photo || !photo.images.length) {
      throw new Error(`foto TikTok tidak ditemukan (${videoId})`);
    }
    if (opts.cookieCtx) {
      opts.cookieCtx.jarWarmed = true;
      opts.cookieCtx.cookieHeader = cookieHeaderFromJar(cookieJarPath()) || null;
    }
    return { videoId, pageUrl, kind: 'photo', photo, item: apiItem || null, cookies, source, notes };
  }

  let universal = extractUniversal(html);
  let parsed = universal ? pickScopeItem(universal) : { statusCode: null, statusMsg: null, item: null };

  if (opts.api) {
    try {
      const api = await fetchApiDetail(videoId, cookies, opts);
      if (api.item) {
        parsed = { statusCode: api.statusCode, statusMsg: api.statusMsg, item: api.item };
        source = 'api:item/detail:z2sign';
        notes.push(`api signed X-Dynosaur=${api.signed.hasDynosaur} X-Gnarly=${api.signed.hasGnarly} X-Bogus=${api.signed.hasXbogus}`);
        if (opts.cookieCtx) {
          opts.cookieCtx.jarWarmed = true;
          opts.cookieCtx.cookieHeader = cookieHeaderFromJar(cookieJarPath()) || null;
        }
        return { videoId, pageUrl, kind: 'video', item: parsed.item, cookies, source, notes };
      }
      notes.push(`api signed -> HTTP ${api.status} body=${api.hasBody ? 'ada' : 'kosong'}${api.statusMsg ? ' ' + api.statusMsg : ''}; fallback halaman`);
    } catch (err) {
      notes.push(`api signed gagal: ${err.message}`);
    }
  }

  if ((!parsed.item || parsed.statusCode !== 0) && !opts.nosign) {
    try {
      const api = await fetchApiDetail(videoId, cookies, opts);
      if (api.item) {
        parsed = { statusCode: api.statusCode, statusMsg: api.statusMsg, item: api.item };
        source = 'api:item/detail:z2sign';
        notes.push(`api signed X-Dynosaur=${api.signed.hasDynosaur} X-Gnarly=${api.signed.hasGnarly} X-Bogus=${api.signed.hasXbogus}`);
      } else if (api.status !== 200 || !api.hasBody) {
        notes.push(`api item/detail signed -> HTTP ${api.status} body=${api.hasBody ? 'ada' : 'kosong'}`);
      }
    } catch (err) {
      notes.push(`api signed gagal: ${err.message}`);
    }
  }

  if (!parsed.item) {
    if (parsed.statusCode === 10204 || /doesn't exist/i.test(String(parsed.statusMsg))) {
      throw new Error(`video TikTok tidak ada / dihapus (${videoId})${parsed.statusMsg ? `: ${parsed.statusMsg}` : ''}`);
    }
    throw new Error(`data video TikTok tidak ditemukan (${videoId})${parsed.statusMsg ? `: ${parsed.statusMsg}` : ''}`);
  }

  // Post foto bisa datang lewat URL /video/<id> (link dari feed/tag) — imagePost lebih banyak dari video kosong → jalur foto.
  if (parsed.item.imagePost && Array.isArray(parsed.item.imagePost.images) && parsed.item.imagePost.images.length) {
    const photo = photoFromItem(parsed.item, videoId, pageUrl);
    if (photo && photo.images.length) {
      if (opts.cookieCtx) {
        opts.cookieCtx.jarWarmed = true;
        opts.cookieCtx.cookieHeader = cookieHeaderFromJar(cookieJarPath()) || null;
      }
      return { videoId, pageUrl, kind: 'photo', photo, item: parsed.item, cookies, source, notes };
    }
  }

  if (opts.cookieCtx) {
    opts.cookieCtx.jarWarmed = true;
    opts.cookieCtx.cookieHeader = cookieHeaderFromJar(cookieJarPath()) || null;
  }
  return { videoId, pageUrl, kind: 'video', item: parsed.item, cookies, source, notes };
}

function videoUrls(item) {
  const v = item.video || {};
  const out = [];
  const pushUrl = (url, meta) => {
    if (!url || typeof url !== 'string') return;
    const clean = url.replace(/&amp;/g, '&');
    if (out.some((x) => x.url === clean)) return;
    const host = (() => { try { return new URL(clean).hostname; } catch { return null; } })();
    out.push({ ...meta, url: clean, host });
  };
  for (const [i, b] of (v.bitrateInfo || []).entries()) {
    const pa = b.PlayAddr || {};
    const urls = Array.isArray(pa.UrlList) ? pa.UrlList : [];
    for (const [j, u] of urls.entries()) {
      const gear = String(b.GearName || '');
      const qm = gear.match(/(?:_|^)(\d{3,4})(?:_|$)/);
      const shortSide = Math.min(Number(pa.Width || v.width || 0) || 0, Number(pa.Height || v.height || 0) || 0) || null;
      pushUrl(u, {
        source: 'bitrateInfo', gear: b.GearName || null, index: out.length,
        width: pa.Width || v.width || null, height: pa.Height || v.height || null,
        qualityLabel: qm ? `${qm[1]}p` : (shortSide ? `${shortSide}p` : null),
        bitrate: b.Bitrate || null, qualityType: b.QualityType ?? null,
        codec: /bytevc1|h265|265/i.test(gear) ? 'h265' : null,
        dataSize: pa.DataSize ? Number(pa.DataSize) : null, hostIndex: j,
      });
    }
  }
  const shortSide = Math.min(Number(v.width || 0) || 0, Number(v.height || 0) || 0) || null;
  pushUrl(v.playAddr, {
    source: 'playAddr', gear: null, index: out.length, width: v.width || null, height: v.height || null,
    qualityLabel: shortSide ? `${shortSide}p` : null,
    bitrate: v.bitrate || null, qualityType: null, codec: v.codecType || null, dataSize: null, hostIndex: 0,
  });
  pushUrl(v.downloadAddr, {
    source: 'downloadAddr', gear: null, index: out.length, width: v.width || null, height: v.height || null,
    qualityLabel: shortSide ? `${shortSide}p` : null,
    bitrate: v.bitrate || null, qualityType: null, codec: v.codecType || null, dataSize: null, hostIndex: 0,
  });
  return out;
}

function audioUrls(item) {
  const m = item.music || {};
  const out = [];
  const add = (url, source) => {
    if (!url) return;
    const clean = String(url).replace(/&amp;/g, '&');
    if (out.some((x) => x.url === clean)) return;
    out.push({
      source, index: out.length, title: m.title || null, author: m.authorName || null,
      duration: m.duration ? Number(m.duration) : null, original: Boolean(m.original),
      url: clean, host: (() => { try { return new URL(clean).hostname; } catch { return null; } })(),
    });
  };
  add(m.playUrl, 'music.playUrl');
  return out;
}

function metadata(item, videoId) {
  const a = item.author || {};
  const s = item.stats || {};
  const s2 = item.statsV2 || {};
  const v = item.video || {};
  const m = item.music || {};
  return {
    id: item.id || videoId,
    desc: item.desc || '',
    title: (item.desc || '').split('\n')[0].slice(0, 150) || `TikTok ${videoId}`,
    createdAt: item.createTime ? new Date(item.createTime * 1000).toISOString() : null,
    author: { uniqueId: a.uniqueId || null, nickname: a.nickname || null, verified: Boolean(a.verified), avatar: a.avatarLarger || a.avatarMedium || null },
    stats: {
      playCount: Number(s.playCount ?? s2.playCount ?? 0) || 0,
      diggCount: Number(s.diggCount ?? s2.diggCount ?? 0) || 0,
      commentCount: Number(s.commentCount ?? s2.commentCount ?? 0) || 0,
      shareCount: Number(s.shareCount ?? s2.shareCount ?? 0) || 0,
      collectCount: Number(s.collectCount ?? s2.collectCount ?? 0) || 0,
    },
    durationSeconds: v.duration ? Number(v.duration) : null,
    width: v.width || null,
    height: v.height || null,
    aspectRatio: v.ratio || null,
    cover: v.cover || null,
    dynamicCover: v.dynamicCover || null,
    music: { title: m.title || null, author: m.authorName || null, original: Boolean(m.original), duration: m.duration ? Number(m.duration) : null, playUrl: m.playUrl || null },
    challenges: (item.challenges || []).map((c) => c.title).filter(Boolean),
    duetEnabled: Boolean(item.duetEnabled),
    stitchEnabled: Boolean(item.stitchEnabled),
  };
}

function pickVideo(urls, qualityArg, indexArg) {
  if (indexArg !== undefined) {
    const n = Number(indexArg);
    if (!Number.isInteger(n) || n < 0 || n >= urls.length) throw new Error(`--index tidak valid: ${indexArg} (0..${urls.length - 1})`);
    return urls[n];
  }
  const maxHeight = qualityArg === 'best' ? null : parseInt(qualityArg, 10);
  if (qualityArg !== 'best' && (!Number.isInteger(maxHeight) || maxHeight <= 0)) {
    throw new Error(`--quality tidak valid: ${qualityArg} (pakai best atau angka tinggi, mis. 720)`);
  }
  const labelNum = (u) => {
    const m = String(u.qualityLabel || '').match(/(\d+)/);
    if (m) return Number(m[1]);
    const s = Math.min(Number(u.width || 0) || 0, Number(u.height || 0) || 0);
    return s ? Math.min(s, 2160) : 0;
  };
  if (maxHeight) {
    // --quality N: kualitas terbaik yang label/tinggi pendeknya <= N (mis. 720 → 720p, bukan 1080p).
    const under = urls.filter((u) => labelNum(u) && labelNum(u) <= maxHeight);
    if (under.length) {
      under.sort((a, b) => labelNum(b) - labelNum(a) || (b.bitrate || 0) - (a.bitrate || 0));
      return under[0];
    }
  }
  const use = [...urls];
  use.sort((a, b) => labelNum(b) - labelNum(a) || (b.height || 0) - (a.height || 0) || (b.bitrate || 0) - (a.bitrate || 0));
  return use[0];
}

function sanitizeName(s) {
  return String(s || 'tiktok')
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 110) || 'tiktok';
}

function fmtBytes(n) {
  if (!n && n !== 0) return null;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  if (n < 1024 * 1024 * 1024) return `${(n / 1024 / 1024).toFixed(1)} MB`;
  return `${(n / 1024 / 1024 / 1024).toFixed(2)} GB`;
}

function usage() {
  return [
    'Usage:',
    '  node tiktok.js info <url|id>                 — metadata video/foto',
    '  node tiktok.js formats <url|id>              — semua URL video + audio + foto',
    '  node tiktok.js link <url|id> [opsi]          — URL media siap pakai',
    '  node tiktok.js download <url|id> [opsi]      — unduh video (default terbaik) / audio / semua foto',
    '  node tiktok.js help',
    '',
    'Opsi posisional:',
    '  quality:<n|best>   kualitas video (default best; mis. 720, 1080)',
    '  index:<n>          pilih URL berdasarkan index daftar formats',
    '  out:<dir>          folder output download (default tiktok-out)',
    '  name:<file>        nama file output tanpa ekstensi',
    '  audio              unduh/ambil audio (music.playUrl) saja',
    '  images             khusus post foto: unduh/ambil gambar slideshow saja',
    '  api                coba API detail bertanda tangan z2captcha lebih dulu',
    '  solve              paksa ambil halaman via browser z2captcha',
    '  noverify           lewati cek HEAD + cookie',
    '  cookie:<cookie>    cookie header tambahan',
    '  ua:<ua>            override User-Agent',
    '  proxy:<url>        proxy HTTP/S untuk curl',
    '  timeout:<ms>       timeout fetch halaman (default 25000)',
    '',
    'Contoh:',
    '  node tiktok.js info "https://www.tiktok.com/@tiktok/video/7106594312292453675"',
    '  node tiktok.js formats 7106594312292453675',
    '  node tiktok.js link 7106594312292453675 quality:720',
    '  node tiktok.js link 7106594312292453675 audio',
    '  node tiktok.js link 7106594312292453675 api quality:1080',
    '  node tiktok.js download 7106594312292453675 quality:1080 out:tiktok-out',
    '  node tiktok.js download 7106594312292453675 audio',
    '  node tiktok.js download "https://www.tiktok.com/@urmom12338383/photo/7708179715105754398" out:tiktok-out',
  ].join('\n');
}

async function main() {
  const { opts, positional } = parseCli(process.argv.slice(2));
  const cmd = positional[0];
  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    console.log(usage());
    return;
  }
  const target = positional[1];
  if (!target) throw new Error(`argumen url/id kosong untuk perintah ${cmd}`);
  if (cmd !== 'info' && cmd !== 'formats' && cmd !== 'link' && cmd !== 'download') {
    throw new Error(`perintah tidak dikenal: ${cmd} (pakai help)`);
  }

  const cookieCtx = {};
  opts.cookieCtx = cookieCtx;
  if (cmd === 'info') {
    const loaded = await loadVideo(target, opts);
    if (loaded.kind === 'photo') {
      const p = loaded.photo;
      const m = p.title ? p.title.match(/^(.*\S)\s+on TikTok$/) : null;
      const authorId = (() => { const x = p.url.match(/tiktok\.com\/@([^/]+)\/(?:photo|video)/); return x ? x[1] : null; })();
      const ap = p.author || { uniqueId: authorId || null, nickname: m ? m[1] : null };
      console.log(JSON.stringify({
        ok: true, author, mode: 'info', kind: 'photo', source: loaded.source, url: p.url,
        ...(loaded.notes.length ? { notes: loaded.notes } : {}),
        id: p.id,
        title: p.desc ? p.desc.split('\n')[0].slice(0, 150) : (m ? m[1] : p.id),
        desc: p.desc || '',
        authorProfile: { uniqueId: ap.uniqueId || null, nickname: ap.nickname || (m ? m[1] : null), verified: ap.verified ?? null },
        ...(p.stats ? { stats: p.stats } : {}),
        ...(p.music ? { music: p.music } : {}),
        imageCount: p.images.length,
        images: p.images,
      }, null, 2));
      return;
    }
    const { videoId, item, source, pageUrl, notes } = loaded;
    console.log(JSON.stringify({
      ok: true, author, mode: 'info', source, url: pageUrl,
      ...(notes.length ? { notes } : {}),
      ...metadata(item, videoId),
    }, null, 2));
    return;
  }

  if (cmd === 'formats') {
    const loaded = await loadVideo(target, opts);
    if (loaded.kind === 'photo') {
      const p = loaded.photo;
      console.log(JSON.stringify({
        ok: true, author, mode: 'formats', kind: 'photo', source: loaded.source, url: p.url,
        ...(loaded.notes.length ? { notes: loaded.notes } : {}),
        video: { id: p.id, title: p.desc ? p.desc.split('\n')[0].slice(0, 150) : p.id, author: null },
        imageCount: p.images.length,
        images: p.images,
      }, null, 2));
      return;
    }
    const { videoId, item, source, pageUrl, notes } = loaded;
    const videos = videoUrls(item);
    const audios = audioUrls(item);
    console.log(JSON.stringify({
      ok: true, author, mode: 'formats', source, url: pageUrl,
      ...(notes.length ? { notes } : {}),
      video: { id: videoId, title: metadata(item, videoId).title, author: item.author?.uniqueId || null },
      videoCount: videos.length, audioCount: audios.length,
      videos, audios,
    }, null, 2));
    return;
  }

  if (cmd === 'link') {
    const loaded = await loadVideo(target, opts);
    if (loaded.kind === 'photo') {
      const p = loaded.photo;
      const idxArg = opts.index !== null && opts.index !== undefined ? Number(opts.index) : null;
      const images = p.images.map((im) => ({ ...im }));
      const verified = [];
      let cookieHeader = null;
      if (opts.verify) {
        cookieHeader = await fetchCookieHeader(opts);
        cookieCtx.cookieHeader = cookieHeader;
        for (const im of images) verified.push({ index: im.index, ...(await verifyLink(im.url, opts)) });
      }
      const chosen = idxArg !== null ? images[idxArg] : null;
      if (idxArg !== null && !chosen) throw new Error(`index tidak valid: ${opts.index} (0..${images.length - 1})`);
      console.log(JSON.stringify({
        ok: true, author, mode: 'link', kind: 'photo', source: loaded.source, url: p.url,
        ...(loaded.notes.length ? { notes: loaded.notes } : {}),
        video: { id: p.id, title: p.desc ? p.desc.split('\n')[0].slice(0, 150) : p.id, author: null },
        imageCount: images.length,
        images,
        chosen: chosen ? chosen : undefined,
        link: chosen ? chosen.url : undefined,
        verified: verified.length ? verified : null,
        cookieHeader: cookieHeader || null,
      }, null, 2));
      return;
    }
    const { videoId, item, source, pageUrl, notes } = loaded;
    const videos = videoUrls(item);
    const audios = audioUrls(item);
    const meta = metadata(item, videoId);
    const qualityArg = String(opts.quality || 'best').toLowerCase();

    if (opts.audio) {
      if (!audios.length) throw new Error('audio (music.playUrl) tidak tersedia untuk video ini');
      const chosen = audios[0];
      let cookieHeader = null;
      let verified = null;
      if (opts.verify) {
        cookieHeader = await fetchCookieHeader(opts);
        cookieCtx.cookieHeader = cookieHeader;
        verified = await verifyLink(chosen.url, opts);
      }
      console.log(JSON.stringify({
        ok: true, author, mode: 'link', source, url: pageUrl, kind: 'audio',
        ...(notes.length ? { notes } : {}),
        video: { id: meta.id, title: meta.title, author: meta.author.uniqueId, durationSeconds: meta.durationSeconds },
        audio: chosen, link: chosen.url, verified, cookieHeader: cookieHeader || null,
      }, null, 2));
      return;
    }

    if (!videos.length) throw new Error('URL video tidak ditemukan di item TikTok ini');
    const chosen = pickVideo(videos, qualityArg, opts.index ?? undefined);
    let cookieHeader = null;
    let verified = null;
    if (opts.verify) {
      cookieHeader = await fetchCookieHeader(opts);
      cookieCtx.cookieHeader = cookieHeader;
      verified = await verifyLink(chosen.url, opts);
    }
    console.log(JSON.stringify({
      ok: true, author, mode: 'link', source, url: pageUrl, kind: 'video',
      ...(notes.length ? { notes } : {}),
      video: { id: meta.id, title: meta.title, author: meta.author.uniqueId, durationSeconds: meta.durationSeconds },
      format: chosen,
      link: chosen.url,
      audio: audios[0] || null,
      verified,
      cookieHeader: cookieHeader || null,
    }, null, 2));
    return;
  }

  if (cmd === 'download') {
    const loaded = await loadVideo(target, opts);
    const outDir = path.resolve(String(opts.out || 'tiktok-out'));
    fs.mkdirSync(outDir, { recursive: true });
    const started = Date.now();

    if (loaded.kind === 'photo') {
      const p = loaded.photo;
      const baseName = sanitizeName(opts.name || `${p.id}`);
      const slug = sanitizeName((p.title || p.desc || p.id).split('\n')[0]).slice(0, 70) || p.id;
      const files = [];
      const urls = p.images;
      let next = 0;
      let failed = 0;
      const workers = Math.min(6, urls.length);
      const worker = async () => {
        while (next < urls.length) {
          const im = urls[next++];
          const file = path.join(outDir, `${slug} [${p.id}] - ${String(im.index + 1).padStart(2, '0')}.jpg`);
          try {
            const args = ['-sS', '-m', '45', '-A', opts.userAgent || defaultUserAgent, '-o', file, im.url];
            if (opts.proxy) args.push('-x', opts.proxy);
            await runCurl(args, 60000);
            files.push({ index: im.index, file, bytes: fs.statSync(file).size });
          } catch (err) {
            failed++;
            files.push({ index: im.index, error: err.message.slice(0, 120) });
          }
        }
      };
      await Promise.all(Array.from({ length: workers }, () => worker()));
      files.sort((a, b) => a.index - b.index);
      const okFiles = files.filter((f) => f.file);
      if (!okFiles.length) throw new Error('semua gambar gagal diunduh');
      console.log(JSON.stringify({
        ok: true, author, mode: 'download', kind: 'photo', source: loaded.source, url: p.url,
        ...(loaded.notes.length ? { notes: loaded.notes } : {}),
        video: { id: p.id, title: p.desc ? p.desc.split('\n')[0].slice(0, 150) : p.id, author: null },
        images: p.images.length, downloaded: okFiles.length, failed,
        outDir, files,
        durationMs: Date.now() - started,
      }, null, 2));
      if (failed) process.exitCode = 1;
      return;
    }

    const { videoId, item, source, pageUrl, notes } = loaded;
    const videos = videoUrls(item);
    const audios = audioUrls(item);
    const meta = metadata(item, videoId);
    if (opts.audio && opts.images) throw new Error('audio dan images tidak bisa digabung');
    const cookieHeader = await fetchCookieHeader(opts);
    const baseName = sanitizeName(opts.name || `${meta.title || videoId} [${videoId}]`);
    const totalBytes = { sum: 0 };

    if (opts.audio) {
      if (!audios.length) throw new Error('audio (music.playUrl) tidak tersedia untuk video ini');
      const chosen = audios[0];
      const outFile = path.join(outDir, `${baseName}.m4a`);
      process.stderr.write(`mengunduh audio (${chosen.title || 'music'})...\n`);
      const args = ['-sS', '-L', '--fail', '-m', '120', '-A', opts.userAgent || defaultUserAgent,
        '-H', 'Referer: https://www.tiktok.com/', '-H', `Cookie: ${cookieHeader}`, '-o', outFile];
      if (opts.proxy) args.push('-x', opts.proxy);
      args.push(chosen.url);
      await runCurl(args, 130000);
      const bytes = fs.statSync(outFile).size;
      console.log(JSON.stringify({
        ok: true, author, mode: 'download', kind: 'audio', source, url: pageUrl,
        ...(notes.length ? { notes } : {}),
        video: { id: meta.id, title: meta.title, author: meta.author.uniqueId, durationSeconds: meta.durationSeconds },
        download: { itag: null, container: 'm4a', bytes, size: fmtBytes(bytes), file: outFile, files: [outFile] },
        durationMs: Date.now() - started,
      }, null, 2));
      return;
    }

    if (!videos.length) throw new Error('URL video tidak ditemukan di item TikTok ini');
    const qualityArg = String(opts.quality || 'best').toLowerCase();
    const chosen = pickVideo(videos, qualityArg, opts.index ?? undefined);
    const outFile = path.join(outDir, `${baseName}.mp4`);
    process.stderr.write(`mengunduh video ${chosen.height || '?'}p ${chosen.bitrate ? Math.round(chosen.bitrate / 1000) + 'k' : ''} (${chosen.source})...\n`);
    const args = ['-sS', '-L', '--fail', '--retry', '3', '--retry-delay', '2', '-m', '600',
      '-A', opts.userAgent || defaultUserAgent, '-H', 'Referer: https://www.tiktok.com/',
      '-H', `Cookie: ${cookieHeader}`, '-o', outFile];
    if (opts.proxy) args.push('-x', opts.proxy);
    args.push(chosen.url);
    await runCurl(args, 620000);
    const bytes = fs.statSync(outFile).size;
    console.log(JSON.stringify({
      ok: true, author, mode: 'download', kind: 'video', source, url: pageUrl,
      ...(notes.length ? { notes } : {}),
      video: { id: meta.id, title: meta.title, author: meta.author.uniqueId, durationSeconds: meta.durationSeconds },
      download: {
        format: { ...chosen, url: undefined },
        container: 'mp4', bytes, size: fmtBytes(bytes), file: outFile, files: [outFile],
      },
      audio: audios[0] || null,
      durationMs: Date.now() - started,
    }, null, 2));
    return;
  }

  throw new Error(`perintah tidak dikenal: ${cmd} (pakai help)`);
}

main().catch((err) => fail(err.message));
