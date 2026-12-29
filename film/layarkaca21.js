/**
▸ 𝗡𝗮𝗺𝗲 : layarkaca21.js — scraper situs film LK21 (tv14.lk21official.cc): daftar film, kategori, pencarian, detail, player, download
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 𝗡𝗮𝗺𝗲 : tv14.lk21official.cc
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://tv14.lk21official.cc/
✦ 𝗡𝗼𝘁𝗲 : Cloudflare UAM ("Just a moment...") di tv14.lk21official.cc dan gudangvape.com (API pencarian).
  Clearance `cf_clearance` diselesaikan lewat z2captcha (`solve.uam`), di-cache per host di
  `<tmp>/lk21official-clearance.json` ±20 menit. Listing HTML server-rendered; home halaman 2-5 dari
  `/loadmore-home/page/<n>`. Pencarian: halaman `/search?s=<q>` hanya shell, hasil asli dari
  `https://gudangvape.com/search.php?s=<q>&page=<n>` (JSON). Detail `/slug`: metadata, rating, sinopsis,
  player (iframe langsung), link download (dadadidi.de). Series dialihkan ke dramamu.lk21.de (nontondrama).
  Jangan hapus wm

*𝗙𝗶𝘁𝘂𝗿 :*
- node layarkaca21.js home [page]                          — film terbaru (halaman 1-5)
- node layarkaca21.js search <keyword> [page]              — cari film
- node layarkaca21.js category <slug> [page]               — daftar film per genre (action, drama, horror, dll)
- node layarkaca21.js country <slug> [page]                — daftar film per negara (usa, japan, south-korea, dll)
- node layarkaca21.js year <tahun> [page]                  — daftar film per tahun rilis
- node layarkaca21.js list <populer|rating|latest|release|most-commented> [page] — daftar film urut tertentu
- node layarkaca21.js detail <slug|url> [selftest]        — detail lengkap: metadata, players, download
- node layarkaca21.js help                                — bantuan
- output JSON rapi
**/
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const author = 'zeprhx';
const baseUrl = 'https://tv14.lk21official.cc';
const searchApiBase = 'https://gudangvape.com';
const posterBase = 'https://poster.assetsy.de/wp-content/uploads/';
const defaultUserAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const timeoutMs = 30000;
const clearanceTtlMs = 20 * 60 * 1000;
const clearancePath = path.join(os.tmpdir(), 'lk21official-clearance.json');
const listPaths = {
  'populer': '/populer',
  'rating': '/rating',
  'latest': '/latest',
  'release': '/release',
  'most-commented': '/most-commented',
};

function fail(message) {
  console.log(JSON.stringify({ ok: false, error: message }));
  process.exit(1);
}

function decodeEntities(s) {
  return String(s || '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&hellip;/g, '…')
    .replace(/&raquo;/g, '»')
    .replace(/&laquo;/g, '«')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&rsquo;/g, '’')
    .replace(/&lsquo;/g, '‘')
    .replace(/&ldquo;/g, '“')
    .replace(/&rdquo;/g, '”')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&');
}

function textOf(html) {
  return decodeEntities(String(html || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function absoluteUrl(value, base = baseUrl) {
  if (!value) return null;
  try {
    return new URL(decodeEntities(value), `${base}/`).href;
  } catch {
    return null;
  }
}

function slugFromUrl(url) {
  try {
    return new URL(url).pathname.replace(/^\/+|\/+$/g, '').split('/').pop() || null;
  } catch {
    return String(url || '').replace(/^\/+|\/+$/g, '') || null;
  }
}

function parsePage(value) {
  const n = Number(value || 1);
  if (!Number.isInteger(n) || n < 1) throw new Error(`halaman tidak valid: ${value}`);
  return n;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function loadClearanceMap() {
  try {
    const data = JSON.parse(fs.readFileSync(clearancePath, 'utf8'));
    return data && typeof data === 'object' ? data : {};
  } catch {
    return {};
  }
}

function getClearance(origin) {
  const entry = loadClearanceMap()[origin];
  if (!entry || !entry.cookieHeader || !entry.userAgent) return null;
  if (Date.now() - Number(entry.solvedAt || 0) > clearanceTtlMs) return null;
  return entry;
}

function saveClearance(origin, entry) {
  const map = loadClearanceMap();
  map[origin] = entry;
  try {
    fs.writeFileSync(clearancePath, JSON.stringify(map), { mode: 0o600 });
  } catch {}
}

function loadZ2() {
  try {
    return require('z2captcha');
  } catch {
    throw new Error('z2captcha tidak ditemukan; install modul z2captcha (npm i z2captcha) di project ini');
  }
}

async function solveClearance(url) {
  const z2 = loadZ2();
  try {
    const result = await z2.solve.uam({ url, headless: true, timeout: 90000 });
    const cookieHeader = result && (result.cookieHeader || (Array.isArray(result.cookies) ? result.cookies.map((c) => `${c.name}=${c.value}`).join('; ') : ''));
    if (!result || !cookieHeader) throw new Error('clearance Cloudflare kosong');
    const entry = {
      cookieHeader,
      userAgent: result.userAgent || defaultUserAgent,
      solvedAt: Date.now(),
    };
    saveClearance(new URL(url).origin, entry);
    return entry;
  } finally {
    try { if (typeof z2.closeBrowsers === 'function') await z2.closeBrowsers(); } catch {}
  }
}

function isChallenge(status, body, headers) {
  if (headers && typeof headers.get === 'function' && headers.get('cf-mitigated') === 'challenge') return true;
  if (status === 403 || status === 503) return true;
  return /Just a moment\.\.\.|challenges\.cloudflare\.com|cf-mitigated|Attention Required! \| Cloudflare|Enable JavaScript and cookies to continue/i.test(String(body || ''));
}

async function fetchOnce(url, headers, clearance) {
  const finalHeaders = {
    'User-Agent': (clearance && clearance.userAgent) || defaultUserAgent,
    'Accept-Language': 'en-US,en;q=0.5',
    ...headers,
  };
  if (clearance && clearance.cookieHeader) finalHeaders.Cookie = clearance.cookieHeader;
  const res = await fetch(url, {
    headers: finalHeaders,
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
  });
  return {
    status: res.status,
    ok: res.ok,
    headers: res.headers,
    text: await res.text(),
    url: res.url || url,
  };
}

async function request(url, options = {}) {
  const headers = options.json
    ? {
        'Accept': 'application/json, text/plain, */*',
        'Referer': `${baseUrl}/search`,
        'Sec-Fetch-Dest': 'empty',
        'Sec-Fetch-Mode': 'cors',
        'Sec-Fetch-Site': 'cross-site',
      }
    : {
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
        'Sec-Fetch-Dest': 'document',
        'Sec-Fetch-Mode': 'navigate',
        'Sec-Fetch-Site': 'none',
        'Upgrade-Insecure-Requests': '1',
      };
  const tries = 3;
  let clearance = getClearance(new URL(url).origin);
  let lastErr;
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      const res = await fetchOnce(url, headers, clearance);
      if (isChallenge(res.status, res.text, res.headers)) {
        clearance = await solveClearance(url);
        const retry = await fetchOnce(url, headers, clearance);
        if (isChallenge(retry.status, retry.text, retry.headers)) {
          throw new Error(`Cloudflare challenge belum lolos (HTTP ${retry.status}) ${url}`);
        }
        if (!retry.ok) throw new Error(`HTTP ${retry.status} ${url}`);
        return retry.text;
      }
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status} ${url}`);
        if ((res.status === 429 || res.status >= 500) && attempt < tries) {
          lastErr = err;
          await sleep(700 * attempt);
          continue;
        }
        throw err;
      }
      return res.text;
    } catch (err) {
      lastErr = err;
      const retryable = /^HTTP (429|5\d\d) /.test(err.message) || /fetch failed|ECONN|ETIMEDOUT|aborted|timeout/i.test(err.message);
      if (retryable && attempt < tries) {
        await sleep(700 * attempt);
        continue;
      }
      break;
    }
  }
  throw lastErr;
}

function parsePagination(html, fallbackPage = 1) {
  const ul = (html.match(/<ul[^>]*class="[^"]*\bpagination\b[^"]*"[^>]*>([\s\S]*?)<\/ul>/) || [])[1];
  if (!ul) return { current: fallbackPage, total: fallbackPage, next: null };
  const nums = [];
  for (const m of ul.matchAll(/<a[^>]*href="[^"]*\/page\/(\d+)"[^>]*>([\s\S]*?)<\/a>/g)) {
    const n = Number(m[1]);
    if (n > 0) nums.push(n);
  }
  const active = ul.match(/<li[^>]*class="[^"]*\bactive\b[^"]*"[^>]*>[\s\S]*?<a[^>]*>([\s\S]*?)<\/a>/);
  const activeNum = active ? Number(textOf(active[1])) : 0;
  if (activeNum > 0) nums.push(activeNum);
  const current = activeNum || fallbackPage;
  const total = Math.max(current, ...nums);
  return { current, total, next: current < total ? current + 1 : null };
}

function parseListing(html, page = 1) {
  let area = String(html || '');
  const gridIdx = area.indexOf('<div class="gallery-grid"');
  if (gridIdx >= 0) area = area.slice(gridIdx);
  const cuts = ['<nav class="pagination-wrapper"', '<div id="filter-overlay"']
    .map((needle) => area.indexOf(needle))
    .filter((idx) => idx >= 0);
  if (cuts.length) area = area.slice(0, Math.min(...cuts));

  const items = [];
  for (const match of area.matchAll(/<article[\s\S]*?<\/article>/g)) {
    const a = match[0];
    const link = a.match(/<a[^>]+href="([^"]+)"[^>]*itemprop="url"/) || a.match(/<a[^>]+href="([^"]+)"/);
    if (!link) continue;
    const url = absoluteUrl(link[1]);
    if (!url) continue;
    const h3 = (a.match(/<h3[^>]*class="poster-title"[^>]*>([\s\S]*?)<\/h3>/) || [])[1];
    const alt = (a.match(/<img[^>]+alt="([^"]*)"/) || [])[1];
    const yearText = (a.match(/<span[^>]*class="year"[^>]*>([\s\S]*?)<\/span>/) || [])[1];
    const cleanTitle = h3 ? textOf(h3) : (alt ? decodeEntities(alt).replace(/\s*\(\d{4}\)\s*$/, '') : null);
    const title = alt ? decodeEntities(alt).trim() : (yearText ? `${cleanTitle} (${textOf(yearText)})` : cleanTitle);

    let poster = (a.match(/<img[^>]+data-src="([^"]+)"/) || [])[1]
      || (a.match(/<img[^>]+src="([^"]+)"/) || [])[1]
      || (a.match(/<source[^>]+data-srcset="([^"]+)"/) || [])[1]
      || (a.match(/<source[^>]+srcset="([^"]+)"/) || [])[1]
      || null;
    if (poster) poster = decodeEntities(poster.trim().split(/\s+/)[0]);

    const ratingValue = (a.match(/itemprop="ratingValue"[^>]*>([^<]+)</) || [])[1];
    const ratingCount = (a.match(/itemprop="ratingCount"[^>]*content="([^"]+)"/) || a.match(/itemprop="ratingCount"[^>]*>([^<]+)</) || [])[1];
    const quality = textOf((a.match(/<span[^>]*class="label[^"]*"[^>]*>([\s\S]*?)<\/span>/) || [])[1]);
    const duration = textOf((a.match(/<span[^>]*class="duration"[^>]*>([\s\S]*?)<\/span>/) || [])[1]);
    const episode = textOf((a.match(/<span[^>]*class="episode[^"]*"[^>]*>([\s\S]*?)<\/span>/) || [])[1]);
    const isComplete = /class="[^"]*\bepisode\b[^"]*\bcomplete\b/.test(a);
    const genresText = decodeEntities((a.match(/<meta itemprop="genre" content="([^"]*)"/) || [])[1] || '');
    const genres = genresText ? genresText.split(',').map((s) => s.trim()).filter(Boolean) : [];

    items.push({
      title,
      slug: slugFromUrl(url),
      url,
      type: episode || /^S\.\d+$/i.test(duration) ? 'series' : 'movie',
      year: yearText && /^\d{4}$/.test(textOf(yearText)) ? Number(textOf(yearText)) : null,
      rating: ratingValue ? Number(ratingValue) : null,
      ratingCount: ratingCount ? Number(ratingCount) : null,
      quality: quality || null,
      duration: duration || null,
      episode: episode || null,
      isComplete,
      genres,
      poster,
    });
  }
  return { items, pagination: parsePagination(html, page) };
}

function parseDetail(html, url) {
  const redirectLink = html.match(/<a[^>]*id="openNow"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
  if (redirectLink) {
    const rawTitle = textOf((html.match(/<title>([\s\S]*?)<\/title>/) || [])[1]);
    return {
      redirect: {
        type: 'nontondrama',
        title: rawTitle.replace(/^Mengalihkan ke\s+(?:nontondrama\s+)?/i, '') || null,
        url: decodeEntities(redirectLink[1]),
      },
    };
  }

  const title = textOf((html.match(/<div class="movie-info">\s*<h1>([\s\S]*?)<\/h1>/) || html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]);
  const postId = Number((html.match(/<div class="main-player"[^>]*data-post_id="(\d+)"/) || html.match(/data-post-id="(\d+)"/) || [])[1]) || null;
  const poster = decodeEntities((html.match(/<meta property="og:image" content="([^"]+)"/) || [])[1] || '').trim() || null;

  const ratingValue = (html.match(/class="rating-number"[^>]*data-base-rating="([^"]+)"/) || html.match(/class="rating-number"[^>]*>([^<]+)</) || [])[1];
  const ratingCount = (html.match(/class="rating-users"[^>]*data-base-votes="([^"]+)"/) || [])[1];

  const tagBlock = (html.match(/<div class="tag-list">([\s\S]*?)<\/div>/) || [])[1] || '';
  const genres = [...tagBlock.matchAll(/<a href="\/genre\/[^"]*">([\s\S]*?)<\/a>/g)].map((m) => textOf(m[1])).filter(Boolean);
  const countries = [...tagBlock.matchAll(/<a href="\/country\/[^"]*">([\s\S]*?)<\/a>/g)].map((m) => textOf(m[1])).filter(Boolean);

  const infoBlock = (html.match(/<div class="info-tag">([\s\S]*?)<\/div>\s*(?:<div class="tag-list">|<div class="movie-action">)/) || [])[1] || '';
  const infoTags = [...infoBlock.matchAll(/<span>([\s\S]*?)<\/span>/g)].map((m) => textOf(m[1])).filter(Boolean);
  const resolution = infoTags.find((t) => /^\d{3,4}p$/i.test(t)) || null;
  const duration = infoTags.find((t) => /^\d+\s*[hm]/i.test(t)) || null;
  const quality = infoTags.find((t) => t !== resolution && t !== duration) || null;

  const synopsisRaw = (html.match(/<div class="synopsis[^"]*">([\s\S]*?)<\/div>/) || [])[1] || '';
  const synopsis = synopsisRaw ? textOf(synopsisRaw) : null;

  const detailBlock = (html.match(/<div class="detail hidden">([\s\S]*?)<\/div>/) || [])[1] || '';
  const meta = {};
  const linkMeta = {};
  for (const m of detailBlock.matchAll(/<p>\s*<span>([\s\S]*?)<\/span>([\s\S]*?)<\/p>/g)) {
    const label = textOf(m[1]).replace(/:$/, '').toLowerCase();
    const raw = m[2];
    const links = [...raw.matchAll(/<a[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
      .map((x) => ({ name: textOf(x[2]), url: absoluteUrl(x[1]) }))
      .filter((x) => x.name);
    if (links.length) linkMeta[label] = links;
    meta[label] = links.length ? links.map((x) => x.name).join(', ') : textOf(raw);
  }

  const players = [];
  const playerList = (html.match(/<ul id="player-list">([\s\S]*?)<\/ul>/) || [])[1] || '';
  for (const m of playerList.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/g)) {
    const attrs = m[1];
    const playerUrl = decodeEntities((attrs.match(/data-url="([^"]+)"/) || attrs.match(/href="([^"]+)"/) || [])[1] || '');
    if (!playerUrl) continue;
    const server = decodeEntities((attrs.match(/data-server="([^"]+)"/) || [])[1] || textOf(m[2])).toLowerCase();
    players.push({
      server,
      url: playerUrl,
      embed: playerUrl,
      active: /class="[^"]*\bactive\b/.test(attrs),
    });
  }
  const defaultIframe = decodeEntities((html.match(/<iframe id="main-player"[^>]+src="([^"]+)"/) || [])[1] || '') || null;

  const actionBlock = (html.match(/<div class="movie-action">([\s\S]*?)<\/div>/) || [])[1] || '';
  const downloads = [];
  for (const m of actionBlock.matchAll(/<a[^>]*href="([^"]+)"[^>]*title="([^"]*)"[^>]*>/g)) {
    if (!/download/i.test(m[2])) continue;
    downloads.push({
      label: 'DOWNLOAD',
      title: decodeEntities(m[2]).trim(),
      url: decodeEntities(m[1]),
    });
  }

  return {
    title,
    slug: slugFromUrl(url),
    url,
    postId,
    poster,
    rating: {
      value: ratingValue ? Number(ratingValue) : null,
      count: ratingCount ? Number(ratingCount) : null,
    },
    synopsis,
    genres,
    countries,
    quality,
    resolution,
    duration,
    release: meta.release || null,
    updatedAt: meta.updated || null,
    subtitle: (linkMeta.subtitle || []).map((x) => x.name),
    director: (linkMeta.sutradara || []).map((x) => x.name),
    cast: (linkMeta['bintang film'] || []).map((x) => x.name),
    votes: meta.votes ? Number(meta.votes) : null,
    players,
    defaultPlayer: defaultIframe ? { embed: defaultIframe } : null,
    downloads,
  };
}

function resolveDetailUrl(arg) {
  const s = String(arg || '').trim();
  if (!s) throw new Error('slug/url detail kosong');
  if (/^https?:\/\//i.test(s)) return s.replace(/\/+$/, '') || s;
  if (s.startsWith('/')) return baseUrl + s.replace(/\/+$/, '');
  return `${baseUrl}/${s.replace(/^\/+|\/+$/g, '')}`;
}

function usage() {
  return [
    'Usage:',
    '  node layarkaca21.js home [page]',
    '  node layarkaca21.js search <keyword> [page]',
    '  node layarkaca21.js category <slug> [page]',
    '  node layarkaca21.js country <slug> [page]',
    '  node layarkaca21.js year <tahun> [page]',
    '  node layarkaca21.js list <populer|rating|latest|release|most-commented> [page]',
    '  node layarkaca21.js detail <slug|url> [selftest]',
    '  node layarkaca21.js help',
    '',
    'Contoh:',
    '  node layarkaca21.js home',
    '  node layarkaca21.js home 2',
    '  node layarkaca21.js search death 1',
    '  node layarkaca21.js category action 2',
    '  node layarkaca21.js country usa 1',
    '  node layarkaca21.js year 2026 1',
    '  node layarkaca21.js list populer 1',
    '  node layarkaca21.js detail death-has-no-master-2027 selftest',
  ].join('\n');
}

async function listingCommand(mode, extra, page, pathPrefix) {
  const url = `${baseUrl}${pathPrefix}${page > 1 ? `/page/${page}` : ''}`;
  const html = await request(url);
  const { items, pagination } = parseListing(html, page);
  const heading = textOf((html.match(/<title>([\s\S]*?)<\/title>/) || [])[1]);
  return {
    ok: true,
    author,
    mode,
    ...extra,
    url,
    page,
    title: heading || null,
    count: items.length,
    pagination,
    items,
  };
}

async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0];

  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    console.log(usage());
    return;
  }

  if (cmd === 'home') {
    const page = parsePage(argv[1]);
    const url = page === 1 ? `${baseUrl}/` : `${baseUrl}/loadmore-home/page/${page}`;
    const html = await request(url);
    const { items } = parseListing(html, page);
    console.log(JSON.stringify({
      ok: true,
      author,
      mode: 'home',
      url,
      page,
      count: items.length,
      pagination: { current: page, total: 5, next: page < 5 ? page + 1 : null },
      items,
    }, null, 2));
    return;
  }

  if (cmd === 'search') {
    const keyword = String(argv[1] || '').trim();
    if (!keyword) throw new Error('keyword kosong');
    const page = parsePage(argv[2]);
    const apiUrl = `${searchApiBase}/search.php?s=${encodeURIComponent(keyword)}&page=${page}`;
    const text = await request(apiUrl, { json: true });
    let data;
    try { data = JSON.parse(text); } catch { throw new Error(`respon pencarian bukan JSON: ${apiUrl}`); }
    if (data && data.error) throw new Error(String(data.error));
    const rawItems = Array.isArray(data && data.data) ? data.data : Array.isArray(data && data.items) ? data.items : [];
    const total = Number((data && (data.totalPages || data.total_pages)) || 1) || 1;
    const items = rawItems.map((x) => {
      const title = x.title || '';
      const year = x.year ? Number(x.year) : null;
      return {
        title: title || null,
        slug: x.slug || null,
        url: x.slug ? `${baseUrl}/${x.slug}` : null,
        type: x.type || null,
        year,
        rating: x.rating !== undefined && x.rating !== null && x.rating !== '' ? Number(x.rating) : null,
        quality: x.quality || null,
        runtime: x.runtime || null,
        season: x.season || null,
        episode: x.episode || null,
        isComplete: Number(x.is_complete) === 1,
        poster: x.poster ? new URL(String(x.poster).replace(/^\/+/, ''), posterBase).href : null,
      };
    });
    console.log(JSON.stringify({
      ok: true,
      author,
      mode: 'search',
      keyword,
      url: `${baseUrl}/search?s=${encodeURIComponent(keyword)}`,
      apiUrl,
      page,
      count: items.length,
      pagination: { current: page, total, next: page < total ? page + 1 : null },
      items,
    }, null, 2));
    return;
  }

  if (cmd === 'category') {
    const slug = String(argv[1] || '').trim().replace(/^\/+|\/+$/g, '');
    if (!slug) throw new Error('slug kategori kosong');
    const page = parsePage(argv[2]);
    const payload = await listingCommand('category', { category: slug }, page, `/genre/${encodeURIComponent(slug)}`);
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  if (cmd === 'country') {
    const slug = String(argv[1] || '').trim().replace(/^\/+|\/+$/g, '');
    if (!slug) throw new Error('slug negara kosong');
    const page = parsePage(argv[2]);
    const payload = await listingCommand('country', { country: slug }, page, `/country/${encodeURIComponent(slug)}`);
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  if (cmd === 'year') {
    const year = String(argv[1] || '').trim();
    if (!/^\d{4}$/.test(year)) throw new Error(`tahun tidak valid: ${year || '(kosong)'}`);
    const page = parsePage(argv[2]);
    const payload = await listingCommand('year', { year: Number(year) }, page, `/year/${year}`);
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  if (cmd === 'list') {
    const sort = String(argv[1] || '').trim().toLowerCase();
    if (!sort) throw new Error(`daftar urut kosong (${Object.keys(listPaths).join('|')})`);
    if (!listPaths[sort]) throw new Error(`daftar urut tidak dikenal: ${sort} (${Object.keys(listPaths).join('|')})`);
    const page = parsePage(argv[2]);
    const payload = await listingCommand('list', { sort }, page, listPaths[sort]);
    console.log(JSON.stringify(payload, null, 2));
    return;
  }

  if (cmd === 'detail') {
    const url = resolveDetailUrl(argv[1]);
    const html = await request(url);
    const detail = parseDetail(html, url);
    if (detail.redirect) {
      console.log(JSON.stringify({ ok: true, author, mode: 'detail', url, redirect: detail.redirect }, null, 2));
      return;
    }
    if (argv.includes('selftest')) {
      if (!detail.title || !detail.players.length) throw new Error('selftest: detail tidak lengkap');
      if (!detail.players.some((p) => p.embed)) throw new Error('selftest: tidak ada embed player');
      if (!detail.poster) throw new Error('selftest: poster kosong');
    }
    console.log(JSON.stringify({ ok: true, author, mode: 'detail', ...detail }, null, 2));
    return;
  }

  throw new Error(`perintah tidak dikenal: ${cmd} (pakai help)`);
}

main().catch((err) => fail(err.message));
