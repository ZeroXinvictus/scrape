/**
▸ 𝗡𝗮𝗺𝗲 : tiktok.js — scraper link TikTok: metadata video + URL media langsung (playAddr, bitrateInfo, music) tanpa unduh
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 𝗡𝗮𝗺𝗲 : tiktok.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://www.tiktok.com/
✦ 𝗡𝗼𝘁𝗲 : Halaman video TikTok (HTML + cookie jar ttwid/tt_chain_token) memuat `<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__">`
  → `webapp.video-detail.itemInfo.itemStruct`. URL video diambil dari `video.bitrateInfo[].PlayAddr.UrlList`, `video.playAddr`,
  `video.downloadAddr`, audio dari `music.playUrl`. Kalau halaman kena challenge (`id="cs"` / "Please wait...") atau API detail
  perlu signature, dipakai z2captcha: `sign.signWeb` (X-Bogus/X-Gnarly/X-Dynosaur) untuk `GET /api/item/detail` dan
  `browser.openPage` (headless) untuk ambil halaman + cookie. Tanpa dependensi selain curl (builtin OS).
  Jangan hapus wm

*𝗙𝗶𝘁𝘂𝗿 :*
- node tiktok.js info <url|id>                    — metadata video (author, stats, music, durasi, cover)
- node tiktok.js formats <url|id>                 — semua URL video/audio (bitrate, resolusi, host, index)
- node tiktok.js link <url|id> [opsi]             — URL media siap pakai (default kualitas terbaik)
- opsi: --quality best|<tinggi, mis. 720> · --audio · --index <n> · --api (coba API detail bertanda tangan z2captcha)
        --solve (paksa solver browser z2captcha) · --cookie "<cookie>" · --user-agent "<ua>" · --proxy <url>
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

function parseArgs(argv) {
  const flags = {};
  const positional = [];
  const valued = new Set(['quality', 'index', 'cookie', 'user-agent', 'proxy', 'timeout']);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg.startsWith('--')) {
      const name = arg.slice(2);
      if (valued.has(name)) {
        if (i + 1 >= argv.length) throw new Error(`opsi --${name} butuh nilai`);
        flags[name] = argv[++i];
      } else {
        flags[name] = true;
      }
    } else {
      positional.push(arg);
    }
  }
  return { flags, positional };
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
  const m = raw.match(/v(?:ideo)?\/(\d{15,20})/) || raw.match(/(?:\/v\/|item_id=|aweme_id=)(\d{15,20})/) || raw.match(/(\d{15,20})/);
  if (!m) throw new Error(`video ID TikTok tidak ditemukan di: ${s}`);
  const videoId = m[1];
  let pageUrl = raw;
  if (!/\/video\/\d{15,20}/.test(pageUrl) && !/\/photo\/\d{15,20}/.test(pageUrl)) {
    pageUrl = `https://www.tiktok.com/@_/video/${videoId}`;
  }
  return { videoId, pageUrl };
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
    await page.waitForTimeout(2500).catch(() => {});
    const html = await page.content();
    const cookies = await page.context().cookies().catch(() => []);
    return { html, cookies };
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

async function loadVideo(input, opts) {
  const { videoId, pageUrl } = await resolveInput(input);
  const notes = [];
  const page = await fetchPageWithCurl(pageUrl, opts);
  let html = page.html;
  let cookies = page.cookies;
  let source = 'page';

  if (isChallenge(html) || opts.solve) {
    notes.push('halaman kena challenge / --solve: pakai browser z2captcha');
    const solved = await fetchPageWithBrowser(pageUrl, { ...opts, cookie: null });
    html = solved.html;
    cookies = solved.cookies;
    source = 'page:browser';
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
        return { videoId, pageUrl, item: parsed.item, cookies, source, notes };
      }
      notes.push(`api --api signed -> HTTP ${api.status} body=${api.hasBody ? 'ada' : 'kosong'}${api.statusMsg ? ' ' + api.statusMsg : ''}; fallback halaman`);
    } catch (err) {
      notes.push(`api --api gagal: ${err.message}`);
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

  if (opts.cookieCtx) {
    opts.cookieCtx.jarWarmed = true;
    opts.cookieCtx.cookieHeader = cookieHeaderFromJar(cookieJarPath()) || null;
  }
  return { videoId, pageUrl, item: parsed.item, cookies, source, notes };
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
      pushUrl(u, {
        source: 'bitrateInfo', gear: b.GearName || null, index: out.length,
        width: pa.Width || v.width || null, height: pa.Height || v.height || null,
        bitrate: b.Bitrate || null, qualityType: b.QualityType ?? null,
        codec: /bytevc1|h265|265/i.test(String(b.GearName || '')) ? 'h265' : null,
        dataSize: pa.DataSize ? Number(pa.DataSize) : null, hostIndex: j,
      });
    }
  }
  pushUrl(v.playAddr, {
    source: 'playAddr', gear: null, index: out.length, width: v.width || null, height: v.height || null,
    bitrate: v.bitrate || null, qualityType: null, codec: v.codecType || null, dataSize: null, hostIndex: 0,
  });
  pushUrl(v.downloadAddr, {
    source: 'downloadAddr', gear: null, index: out.length, width: v.width || null, height: v.height || null,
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
  const pool = urls.filter((u) => !maxHeight || !u.height || u.height <= maxHeight);
  const use = pool.length ? pool : urls;
  use.sort((a, b) => {
    const ah = a.height || 0, bh = b.height || 0;
    if (ah !== bh) return bh - ah;
    return (b.bitrate || 0) - (a.bitrate || 0);
  });
  return use[0];
}

function usage() {
  return [
    'Usage:',
    '  node tiktok.js info <url|id>                    — metadata video',
    '  node tiktok.js formats <url|id>                 — semua URL video + audio',
    '  node tiktok.js link <url|id> [opsi]             — URL media siap pakai',
    '  node tiktok.js --help',
    '',
    'Opsi:',
    '  --quality best|<tinggi>   kualitas video (default best; mis. 720, 1080)',
    '  --index <n>               pilih URL berdasarkan index daftar formats',
    '  --audio                   ambil audio (music.playUrl) saja',
    '  --api                     coba API detail bertanda tangan z2captcha lebih dulu',
    '  --solve                   paksa ambil halaman via browser z2captcha',
    '  --nosign                  jangan coba API bertanda tangan',
    '  --no-verify               lewati cek HEAD + cookie (cookieHeader tetap null)',
    '  --cookie "<cookie>"       cookie header tambahan',
    '  --user-agent "<ua>"       override User-Agent',
    '  --proxy <url>             proxy HTTP/S untuk curl',
    '  --timeout <ms>            timeout fetch halaman (default 25000)',
    '',
    'Contoh:',
    '  node tiktok.js info "https://www.tiktok.com/@tiktok/video/7106594312292453675"',
    '  node tiktok.js formats 7106594312292453675',
    '  node tiktok.js link 7106594312292453675 --quality 720',
    '  node tiktok.js link 7106594312292453675 --audio',
    '  node tiktok.js link 7106594312292453675 --api --quality 1080',
  ].join('\n');
}

async function main() {
  const { flags, positional } = parseArgs(process.argv.slice(2));
  const cmd = positional[0];
  if (!cmd || cmd === '--help' || cmd === '-h' || cmd === 'help') {
    console.log(usage());
    return;
  }
  const target = positional[1];
  if (!target) throw new Error(`argumen url/id kosong untuk perintah ${cmd}`);

  const opts = {
    cookie: flags.cookie || process.env.TT_COOKIE || null,
    userAgent: flags['user-agent'] || null,
    proxy: flags.proxy || process.env.TT_PROXY || null,
    timeout: flags.timeout ? Number(flags.timeout) : timeoutMs,
    solve: Boolean(flags.solve),
    nosign: Boolean(flags.nosign),
    api: Boolean(flags.api),
  };

  const cookieCtx = {};
  opts.cookieCtx = cookieCtx;
  if (cmd === 'info') {
    const { videoId, item, source, pageUrl, notes } = await loadVideo(target, opts);
    console.log(JSON.stringify({
      ok: true, author, mode: 'info', source, url: pageUrl,
      ...(notes.length ? { notes } : {}),
      ...metadata(item, videoId),
    }, null, 2));
    return;
  }

  if (cmd === 'formats') {
    const { videoId, item, source, pageUrl, notes } = await loadVideo(target, opts);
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
    const { videoId, item, source, pageUrl, notes } = await loadVideo(target, opts);
    const videos = videoUrls(item);
    const audios = audioUrls(item);
    const meta = metadata(item, videoId);
    const qualityArg = flags.quality ? String(flags.quality).toLowerCase() : 'best';

    if (flags.audio) {
      if (!audios.length) throw new Error('audio (music.playUrl) tidak tersedia untuk video ini');
      const chosen = audios[0];
      let cookieHeader = null;
      let verified = null;
      if (!flags['no-verify']) {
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
    const chosen = pickVideo(videos, qualityArg, flags.index);
    let cookieHeader = null;
    let verified = null;
    if (!flags['no-verify']) {
      cookieHeader = await fetchCookieHeader(opts);
      cookieCtx.cookieHeader = cookieHeader;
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

  throw new Error(`perintah tidak dikenal: ${cmd} (pakai --help)`);
}

main().catch((err) => fail(err.message));
