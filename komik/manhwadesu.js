/**
▸ 𝗡𝗮𝗺𝗲 : manhwadesu.js — scraper situs komik manhwadesu.email: daftar komik, genre, pencarian, detail seri, chapter (gambar)
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 𝗡𝗮𝗺𝗲 : manhwadesu.email
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://manhwadesu.email/
✦ 𝗡𝗼𝘁𝗲 : WordPress (tema mdreader) di belakang Cloudflare UAM ("Just a moment...").
  Clearance `cf_clearance` diselesaikan sekali lewat z2captcha/camoucat (`solve.uam`), di-cache di
  `<tmp>/manhwadesu-clearance.json` dan dipakai ulang sampai kedaluwarsa; bisa juga lewat cookie:<cf_clearance=...> / MWS_COOKIE.
  Listing HTML: `/` (`/page/<n>/`), `/komik/page/<n>/` (`?type=&order=`), `/?s=<q>` (`/search/<q>/page/<n>/`),
  `/genres/<slug>/page/<n>/`. Detail seri `/komik/<slug>/`: metadata + daftar chapter dari `#chapterlist`.
  Chapter `/komik/<slug>-chapter-<n>/`: gambar dari `<script id="md-reader-json">` → `sources[].images`.
  Jangan hapus wm

*𝗙𝗶𝘁𝘂𝗿 :*
- node manhwadesu.js home [page]                          — hero pick + komik update terbaru
- node manhwadesu.js search <keyword> [page]              — cari komik
- node manhwadesu.js genre <slug> [page]                  — daftar komik per genre (adult, romance, milf, dll)
- node manhwadesu.js list [page] [type:<t>] [order:<o>]    — daftar semua komik (type: manga|manhwa|manhua|comic|novel; order: update|latest|popular|title|titlereverse)
- node manhwadesu.js detail <slug|url> [selftest]         — detail seri: metadata, genre, sinopsis, semua chapter, related
- node manhwadesu.js chapter <slug|url> [selftest]        — isi chapter: semua URL gambar per server, prev/next, seri
- opsi: cookie:<cf_clearance=...> [ua:<ua>] · solveproxy:<url>
- node manhwadesu.js help                                 — bantuan
- output JSON rapi
**/
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const author = 'zeprhx';
const baseUrl = 'https://manhwadesu.email';
const defaultUserAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const timeoutMs = 30000;
const clearanceTtlMs = 20 * 60 * 1000;
const clearancePath = path.join(process.env.MWS_CLEARANCE_PATH || os.tmpdir(), 'manhwadesu-clearance.json');

function fail(message) {
  console.log(JSON.stringify({ ok: false, error: message }));
  process.exit(1);
}

function decodeEntities(s) {
  return String(s || '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#038;/g, '&').replace(/&#8217;/g, "'").replace(/&amp;/g, '&');
}

function textOf(html) {
  return decodeEntities(String(html || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

function firstMatch(re, s, index = 1) {
  const m = String(s || '').match(re);
  return m ? decodeEntities(m[index]).trim() : null;
}

function parseCli(argv) {
  const opts = {
    cookie: process.env.MWS_COOKIE || null,
    userAgent: process.env.MWS_USER_AGENT || null,
    solveProxy: null,
    type: '',
    order: '',
    selftest: false,
  };
  const positional = [];
  const bare = new Set(['selftest']);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const key = arg.toLowerCase();
    if (arg === '-h' || arg === '--help' || key === 'help') { positional.push('help'); continue; }
    if (bare.has(key)) { opts[key] = true; continue; }
    const sep = arg.indexOf(':');
    const ck = sep > 0 ? key.slice(0, sep) : null;
    const assign = (k, v) => {
      if (k === 'cookie') { opts.cookie = v; return true; }
      if (k === 'type') { opts.type = v; return true; }
      if (k === 'order') { opts.order = v; return true; }
      if (k === 'ua' || k === 'useragent') { opts.userAgent = v; return true; }
      if (k === 'solveproxy') { opts.solveProxy = v; return true; }
      if (k === 'page') { positional.push(v); return true; }
      return false;
    };
    if (ck && assign(ck, arg.slice(sep + 1))) continue;
    if (positional.length >= 2 && ['cookie', 'type', 'order', 'ua', 'solveproxy'].includes(key)) {
      if (i + 1 >= argv.length) throw new Error(`opsi ${arg} butuh nilai`);
      assign(key, argv[++i]);
      continue;
    }
    positional.push(arg);
  }
  return { opts, positional };
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function savedUserAgent() {
  try {
    const data = JSON.parse(fs.readFileSync(clearancePath, 'utf8'));
    return data && data.userAgent ? data.userAgent : null;
  } catch {
    return null;
  }
}

function loadClearance() {
  try {
    const data = JSON.parse(fs.readFileSync(clearancePath, 'utf8'));
    if (!data || !data.cookieHeader || !data.userAgent) return null;
    if (Date.now() - Number(data.solvedAt || 0) > clearanceTtlMs) return null;
    return data;
  } catch {
    return null;
  }
}

function saveClearance(data) {
  try {
    fs.writeFileSync(clearancePath, JSON.stringify(data), { mode: 0o600 });
  } catch {}
}

function loadZ2() {
  const candidates = [process.env.Z2CAPTCHA_PATH, 'z2captcha', '/home/boxd/.config/opencode/z2captcha'].filter(Boolean);
  for (const candidate of candidates) {
    try { return require(candidate); } catch {}
  }
  throw new Error('z2captcha tidak ditemukan; set Z2CAPTCHA_PATH atau pakai cookie:<cf_clearance=...>');
}

function isChallenge(status, body) {
  if (status === 403 || status === 503) return true;
  return /Just a moment\.\.\.|challenges\.cloudflare\.com|cf-mitigated|Attention Required! \| Cloudflare/i.test(String(body || ''));
}

async function solveClearance(opts) {
  const z2 = loadZ2();
  try {
    const result = await z2.solve.uam({
      url: `${baseUrl}/`,
      headless: true,
      timeout: 90000,
      ...(opts['solve-proxy'] ? { proxy: opts['solve-proxy'] } : {}),
    });
    if (!result || !result.cookieHeader) throw new Error('clearance Cloudflare kosong');
    const clearance = {
      cookieHeader: result.cookieHeader,
      userAgent: result.userAgent || defaultUserAgent,
      solvedAt: Date.now(),
    };
    saveClearance(clearance);
    return clearance;
  } finally {
    try { if (typeof z2.closeBrowsers === 'function') await z2.closeBrowsers(); } catch {}
  }
}

async function fetchOnce(url, headers) {
  const res = await fetch(url, {
    headers: {
      'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
      'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8',
      ...headers,
    },
    redirect: 'follow',
    signal: AbortSignal.timeout(timeoutMs),
  });
  return { status: res.status, ok: res.ok, text: await res.text(), url: res.url || url };
}

async function request(url, opts = {}, tries = 3) {
  let clearance = opts.cookie
    ? { cookieHeader: opts.cookie, userAgent: opts.userAgent || savedUserAgent() || defaultUserAgent, solvedAt: Date.now() }
    : loadClearance();
  let lastErr;
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      const headers = { 'User-Agent': (clearance && clearance.userAgent) || defaultUserAgent };
      if (clearance && clearance.cookieHeader) headers['Cookie'] = clearance.cookieHeader;
      const res = await fetchOnce(url, headers);
      if (isChallenge(res.status, res.text)) {
        if (opts.cookie) throw new Error(`Cloudflare menolak cookie yang diberikan (HTTP ${res.status}) ${url}`);
        clearance = await solveClearance(opts);
        const retry = await fetchOnce(url, { 'User-Agent': clearance.userAgent, 'Cookie': clearance.cookieHeader });
        if (isChallenge(retry.status, retry.text)) throw new Error(`Cloudflare challenge belum lolos (HTTP ${retry.status}) ${url}`);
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
      if (/^HTTP /.test(err.message) || /Cloudflare/.test(err.message)) throw err;
      if (attempt < tries) await sleep(700 * attempt);
    }
  }
  throw lastErr;
}

function slugFromUrl(url) {
  try {
    return new URL(url).pathname.replace(/^\/+|\/+$/g, '').split('/').pop();
  } catch {
    return String(url || '').replace(/^\/+|\/+$/g, '');
  }
}

function resolveUrl(arg, kind) {
  const s = String(arg || '').trim();
  if (!s) throw new Error(`slug/url ${kind} kosong`);
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith('/')) return baseUrl + s;
  const clean = s.replace(/^\/+|\/+$/g, '');
  if (kind === 'detail') {
    if (clean.startsWith('komik/')) return `${baseUrl}/${clean}/`;
    return `${baseUrl}/komik/${clean}/`;
  }
  if (kind === 'chapter') {
    if (/^komik\//.test(clean)) return `${baseUrl}/${clean}/`;
    if (/-chapter-\d+/i.test(clean)) return `${baseUrl}/${clean}/`;
    return `${baseUrl}/${clean}/`;
  }
  return `${baseUrl}/${clean}/`;
}

function parsePage(value) {
  const n = Number(value || 1);
  if (!Number.isInteger(n) || n < 1) throw new Error(`halaman tidak valid: ${value}`);
  return n;
}

function parsePagination(html, pageHint) {
  const nav = (html.match(/<nav[^>]*class="[^"]*md-pager[^"]*"[^>]*>([\s\S]*?)<\/nav>/) || [])[1];
  const block = nav || (html.match(/<div class="pagination">([\s\S]*?)<\/div>/) || [])[1] || '';
  let current = null;
  let next = null;
  let last = 0;
  for (const tag of block.match(/<a[^>]*>[\s\S]*?<\/a>|<span[^>]*>[\s\S]*?<\/span>/g) || []) {
    const href = firstMatch(/href="([^"]+)"/, tag);
    const cls = firstMatch(/class="([^"]+)"/, tag) || '';
    if (/aria-current="page"|current/.test(tag)) {
      const n = Number(textOf(tag).replace(/,/g, ''));
      if (Number.isInteger(n) && n > 0) current = n;
    }
    if (/\bdots\b/.test(cls)) continue;
    const n = Number(textOf(tag).replace(/,/g, ''));
    if (Number.isInteger(n) && n > 0) last = Math.max(last, n);
    if (/\bnext\b/.test(cls) && href) next = href;
  }
  if (!block) {
    const hpage = (html.match(/<div class="hpage">([\s\S]*?)<\/div>/) || [])[1] || '';
    for (const tag of hpage.match(/<a[^>]*>[\s\S]*?<\/a>/g) || []) {
      const href = firstMatch(/href="([^"]+)"/, tag);
      const cls = firstMatch(/class="([^"]+)"/, tag) || '';
      if (/\br\b/.test(cls) && href) next = decodeEntities(href);
    }
    const laman = html.match(/<title>[^<]*?Laman\s+(\d+)\s+dari\s+(\d+)/);
    if (laman) {
      if (!current) current = Number(laman[1]);
      last = Number(laman[2]);
    }
    const pageTitle = firstMatch(/<title>[^<]*?Laman\s+\d+\s+dari\s+(\d+)/, html);
    if (pageTitle) last = Math.max(last, Number(pageTitle));
  }
  const lamanTotal = html.match(/<title>[^<]*?Laman\s+(\d+)\s+dari\s+(\d+)/);
  if (lamanTotal) {
    if (!current) current = Number(lamanTotal[1]);
    last = Math.max(last, Number(lamanTotal[2]));
  }
  let resolvedNext = next ? new URL(decodeEntities(next), baseUrl).href : null;
  if (resolvedNext && pageHint && /[?&]page=\d+/.test(resolvedNext)) {
    resolvedNext = resolvedNext.replace(/([?&]page=)\d+/, `$1${Number(pageHint) + 1}`);
  }
  return {
    current: current || pageHint || 1,
    total: last || null,
    next: resolvedNext,
  };
}

function parseCard(article) {
  const link = article.match(/<a class="md-card-title" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
  if (!link) return null;
  const url = decodeEntities(link[1]);
  const img = firstMatch(/data-lazy-src="([^"]+)"/, article) || firstMatch(/<img[^>]+src="([^"]+)"/, article);
  const genresBlock = (article.match(/<div class="md-card-genres">([\s\S]*?)<\/div>/) || [])[1] || '';
  const genres = [...genresBlock.matchAll(/<a[^>]*href="[^"]*\/genres\/([^/"]+)\/"[^>]*>([^<]+)<\/a>/g)].map((m) => decodeEntities(m[2]).trim());
  const chapters = [...article.matchAll(/<a class="md-ch" href="([^"]+)"><span>([^<]+)<\/span><time>([^<]*)<\/time>/g)].map((m) => ({
    title: decodeEntities(m[2]).trim(),
    url: decodeEntities(m[1]),
    age: decodeEntities(m[3]).trim() || null,
  }));
  return {
    title: textOf(link[2]),
    slug: slugFromUrl(url),
    url,
    type: firstMatch(/fa-layer-group"><\/i>\s*([^<]+)<\/span>/, article) || firstMatch(/md-flag[^"]*" title="([^"]+)"/, article),
    status: firstMatch(/<span class="md-pst-[^"]*"><i[^>]*><\/i>\s*([^<]+)<\/span>/, article) || firstMatch(/<span class="md-badge[^"]*">([^<]+)<\/span>/, article),
    rating: (() => { const r = firstMatch(/<span class="md-rate"><i[^>]*><\/i>\s*([^<]+)<\/span>/, article); return r ? Number(r) : null; })(),
    chaptersCount: firstMatch(/fa-list-ul"><\/i>\s*([^<]+)<\/span>/, article),
    views: firstMatch(/<span><i class="far fa-eye"><\/i>\s*([^<]+)<\/span>/, article),
    synopsis: firstMatch(/<p class="md-card-excerpt">([\s\S]*?)<\/p>/, article),
    poster: img || null,
    genres,
    latestChapters: chapters,
  };
}

function parseCards(html) {
  const articles = html.match(/<article class="md-card"[\s\S]*?<\/article>/g) || [];
  return articles.map(parseCard).filter(Boolean);
}

function parseHero(html) {
  const slides = html.match(/<article class="md-slide[\s\S]*?<\/article>/g) || [];
  return slides.map((s) => {
    const link = s.match(/<h3 class="md-slide-title"><a href="([^"]+)">([\s\S]*?)<\/a><\/h3>/);
    if (!link) return null;
    const url = decodeEntities(link[1]);
    const genres = [...s.matchAll(/class="md-tag md-tag-ghost" href="[^"]*\/genres\/([^/"]+)\/"[^>]*>([^<]+)<\/a>/g)].map((m) => decodeEntities(m[2]).trim());
    return {
      title: textOf(link[2]),
      slug: slugFromUrl(url),
      url,
      type: firstMatch(/md-tag-type">([^<]+)</, s),
      status: firstMatch(/md-tag-st[^"]*">([^<]+)</, s),
      rating: (() => { const r = firstMatch(/md-tag-rate"><i[^>]*><\/i>\s*([^<]+)</, s); return r ? Number(r) : null; })(),
      genres,
      synopsis: firstMatch(/<p class="md-slide-syn">([\s\S]*?)<\/p>/, s),
      poster: firstMatch(/data-lazy-src="([^"]+)"/, s) || firstMatch(/data-bg="([^"]+)"/, s) || firstMatch(/<img[^>]+src="(https?:\/\/[^"]+)"/, s),
    };
  }).filter(Boolean);
}

function parseChapters(html) {
  const start = html.indexOf('id="chapterlist"');
  if (start < 0) return [];
  const end = html.indexOf('</ul>', start);
  const block = html.slice(start, end < 0 ? start + 200000 : end);
  const chapters = [];
  for (const m of block.matchAll(/<li data-num="(\d+)"(?: data-id="(\d+)")?[^>]*>[\s\S]*?<a href="([^"]+)">([\s\S]*?)<\/a>[\s\S]*?<\/li>/g)) {
    const inner = m[4];
    chapters.push({
      number: Number(m[1]),
      chapterId: m[2] ? Number(m[2]) : null,
      title: textOf((inner.match(/<span class="chapternum">([\s\S]*?)<\/span>/) || [])[1]) || `Chapter ${m[1]}`,
      url: decodeEntities(m[3]),
      updatedAt: firstMatch(/<time[^>]*datetime="([^"]+)"/, inner),
      isNew: /md-new/.test(inner),
    });
  }
  return chapters;
}

function parseDetail(html, url) {
  const title = textOf((html.match(/<h1 class="md-sh-title[^"]*"[^>]*>([\s\S]*?)<\/h1>/) || [])[1]) || textOf((html.match(/<title>([\s\S]*?)<\/title>/) || [])[1]);
  const poster = firstMatch(/<div class="md-sh-cover"[\s\S]*?<img[^>]+src="([^"]+)"/, html) || firstMatch(/<meta property="og:image" content="([^"]+)"/, html);
  const type = firstMatch(/<div class="md-sh-tags">[\s\S]*?<a class="md-pill"[^>]*>([^<]+)<\/a>/, html);
  const status = firstMatch(/md-pill-st[^"]*"><i[^>]*><\/i>\s*([^<]+)</, html);
  const ratingValue = firstMatch(/itemprop="ratingValue" content="([^"]+)"/, html) || firstMatch(/md-pill-rate"><i[^>]*><\/i>\s*([^<]+)</, html);
  const ratingCount = firstMatch(/itemprop="ratingCount" content="([^"]+)"/, html);
  const views = firstMatch(/class="ts-views-count">([^<]+)</, html);
  const synopsis = textOf((html.match(/<div class="md-syn[^"]*" itemprop="description">([\s\S]*?)<\/div>/) || [])[1]) || textOf((html.match(/<p class="md-sh-syn">([\s\S]*?)<\/p>/) || [])[1]);
  const genresBlock = (html.match(/<div class="md-sh-genres">([\s\S]*?)<\/div>/) || [])[1] || '';
  const genres = [...genresBlock.matchAll(/href="[^"]*\/genres\/([^/"]+)\/"[^>]*>([^<]+)<\/a>/g)].map((m) => ({ slug: m[1], name: decodeEntities(m[2]).trim() }));
  const dl = {};
  const dlBlock = (html.match(/<dl class="md-dl">([\s\S]*?)<\/dl>/) || [])[1] || '';
  for (const m of dlBlock.matchAll(/<div><dt>([\s\S]*?)<\/dt><dd>([\s\S]*?)<\/dd><\/div>/g)) {
    const label = textOf(m[1]).toLowerCase();
    const value = textOf(m[2]);
    const dt = firstMatch(/datetime="([^"]+)"/, m[2]);
    if (label) dl[label] = { value, datetime: dt };
  }
  const chapters = parseChapters(html);
  const miripStart = html.indexOf('id="mdPaneMirip"');
  const miripEnd = miripStart >= 0 ? html.indexOf('</section>', miripStart) : -1;
  const related = miripStart >= 0 ? parseCards(html.slice(miripStart, miripEnd < 0 ? miripStart + 50000 : miripEnd)) : [];
  const firstChapterUrl = firstMatch(/class="md-btn md-btn-accent md-btn-lg md-start" href="([^"]+)"/, html);
  const latestChapterUrl = firstMatch(/class="md-btn md-btn-soft md-btn-lg" href="([^"]+)"/, html);
  return {
    title,
    slug: slugFromUrl(url),
    url: (html.match(/<meta property="og:url" content="([^"]+)"/) || [])[1] || url,
    poster: poster || null,
    type: type || dl.tipe?.value || null,
    status: status || null,
    rating: { value: ratingValue ? Number(ratingValue) : null, count: ratingCount ? Number(ratingCount) : null },
    views: views || null,
    synopsis: synopsis || null,
    genres,
    author: dl.author?.value || firstMatch(/<p class="md-sh-by"><i[^>]*><\/i>\s*oleh\s*<strong>([^<]+)<\/strong>/, html),
    artist: dl.artist?.value || null,
    released: dl.rilis?.value || null,
    postedBy: dl.diposting?.value || null,
    updatedAt: dl.update?.datetime || null,
    chaptersCount: chapters.length,
    firstChapterUrl: firstChapterUrl ? decodeEntities(firstChapterUrl) : (chapters[chapters.length - 1]?.url || null),
    latestChapterUrl: latestChapterUrl ? decodeEntities(latestChapterUrl) : (chapters[0]?.url || null),
    chapters,
    related,
  };
}

function parseChapter(html, url) {
  const readerJson = (html.match(/<script[^>]+id="md-reader-json"[^>]*>([\s\S]*?)<\/script>/) || [])[1];
  if (!readerJson) throw new Error(`bukan halaman chapter: ${url}`);
  const data = JSON.parse(readerJson);
  const readerData = (html.match(/<script[^>]+id="md-reader-data"[^>]*>([\s\S]*?)<\/script>/) || [])[1];
  const meta = readerData ? JSON.parse(readerData) : {};
  const history = meta.history || {};
  const title = textOf((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]) || meta.title || textOf((html.match(/<title>([\s\S]*?)<\/title>/) || [])[1]);
  const seriesUrl = firstMatch(/class="md-rcard-title" href="([^"]+)"/, html);
  const seriesTitle = textOf(firstMatch(/class="md-rcard-title" href="[^"]*">([\s\S]*?)<\/a>/, html));
  const chapterLabel = firstMatch(/<span class="md-rcard-ch">([^<]+)</, html);
  const numberMatch = String(title || chapterLabel || '').match(/chapter\s+([0-9.]+)/i);
  const publishedAt = firstMatch(/"datePublished":"([^"]+)"/, html);
  const updatedAt = firstMatch(/"dateModified":"([^"]+)"/, html);
  const prevLink = firstMatch(/<a class="ch-prev-btn[^"]*"[^>]*href="([^"]+)"/, html);
  const nextLink = firstMatch(/<a class="ch-next-btn[^"]*"[^>]*href="([^"]+)"/, html);
  const cleanLink = (v) => (v && /^https?:\/\//i.test(v) ? v : null);
  const prevUrl = data.prevUrl || cleanLink(prevLink);
  const nextUrl = data.nextUrl || cleanLink(nextLink);
  const sources = (data.sources || []).map((s) => ({
    source: s.source,
    count: Array.isArray(s.images) ? s.images.length : 0,
    images: s.images || [],
  }));
  return {
    title,
    slug: slugFromUrl(url),
    url: (html.match(/<meta property="og:url" content="([^"]+)"/) || [])[1] || url,
    chapterId: meta.chapter_id || null,
    chapter: numberMatch ? Number(numberMatch[1]) : null,
    chapterLabel: chapterLabel || null,
    postId: data.post_id || null,
    series: {
      title: history.manga_title || seriesTitle || null,
      slug: seriesUrl ? slugFromUrl(seriesUrl) : null,
      url: seriesUrl ? decodeEntities(seriesUrl) : null,
    },
    prevUrl,
    nextUrl,
    publishedAt,
    updatedAt,
    imageCount: sources[0]?.count || 0,
    sources,
  };
}

function usage() {
  return [
    'Usage:',
    '  node manhwadesu.js home [page]',
    '  node manhwadesu.js search <keyword> [page]',
    '  node manhwadesu.js genre <slug> [page]',
    '  node manhwadesu.js list [page] [type:<t>] [order:<o>]',
    '  node manhwadesu.js detail <slug|url> [selftest]',
    '  node manhwadesu.js chapter <slug|url> [selftest]',
    '  node manhwadesu.js help',
    '',
    'Opsi posisional:',
    '  cookie:<cf_clearance=...>   pakai clearance Cloudflare sendiri',
    '  ua:<ua>                     UA pasangan cookie (default: UA solver / Chrome)',
    '  solveproxy:<url>            proxy untuk solver UAM',
    '  type:<t>                    manga|manhwa|manhua|comic|novel (mode list)',
    '  order:<o>                   update|latest|popular|title|titlereverse (mode list)',
    '',
    'Contoh:',
    '  node manhwadesu.js home',
    '  node manhwadesu.js search love 1',
    '  node manhwadesu.js genre adult 2',
    '  node manhwadesu.js list 1 type:manhwa order:popular',
    '  node manhwadesu.js detail love-quest',
    '  node manhwadesu.js chapter love-quest-chapter-46',
  ].join('\n');
}

async function main() {
  const { opts: parsed, positional } = parseCli(process.argv.slice(2));
  const cmd = positional[0];

  if (!cmd || cmd === 'help' || cmd === '--help' || cmd === '-h') {
    console.log(usage());
    return;
  }

  const opts = {
    cookie: parsed.cookie,
    userAgent: parsed.userAgent,
    'solve-proxy': parsed.solveProxy,
  };

  if (cmd === 'home') {
    const page = parsePage(positional[1]);
    const url = page > 1 ? `${baseUrl}/page/${page}/` : `${baseUrl}/`;
    const html = await request(url, opts);
    const items = parseCards(html);
    const hero = page === 1 ? parseHero(html) : [];
    console.log(JSON.stringify({ ok: true, author, mode: 'home', url, page, count: items.length, pagination: parsePagination(html), hero, items }, null, 2));
    return;
  }

  if (cmd === 'search') {
    const keyword = (positional[1] || '').trim();
    if (!keyword) throw new Error('keyword kosong');
    const page = parsePage(positional[2]);
    const url = page > 1
      ? `${baseUrl}/search/${encodeURIComponent(keyword)}/page/${page}/`
      : `${baseUrl}/?s=${encodeURIComponent(keyword)}`;
    const html = await request(url, opts);
    const items = parseCards(html);
    console.log(JSON.stringify({ ok: true, author, mode: 'search', keyword, url, page, count: items.length, pagination: parsePagination(html), items }, null, 2));
    return;
  }

  if (cmd === 'genre') {
    const slug = (positional[1] || '').trim().replace(/^\/+|\/+$/g, '');
    if (!slug) throw new Error('slug genre kosong');
    const page = parsePage(positional[2]);
    const url = page > 1
      ? `${baseUrl}/genres/${encodeURIComponent(slug)}/page/${page}/`
      : `${baseUrl}/genres/${encodeURIComponent(slug)}/`;
    const html = await request(url, opts);
    const items = parseCards(html);
    const heading = firstMatch(/<h1[^>]*>([\s\S]*?)<\/h1>/, html);
    console.log(JSON.stringify({ ok: true, author, mode: 'genre', genre: slug, heading, url, page, count: items.length, pagination: parsePagination(html), items }, null, 2));
    return;
  }

  if (cmd === 'list') {
    const page = parsePage(positional[1]);
    const type = parsed.type || '';
    const order = parsed.order || '';
    const query = [];
    if (type || order) {
      query.push(`page=${page}`);
      if (type) query.push(`type=${encodeURIComponent(type)}`);
      if (order) query.push(`order=${encodeURIComponent(order)}`);
      const url = `${baseUrl}/komik/?${query.join('&')}`;
      const html = await request(url, opts);
      const items = parseCards(html);
      console.log(JSON.stringify({ ok: true, author, mode: 'list', type: type || null, order: order || null, url, page, count: items.length, pagination: parsePagination(html, page), items }, null, 2));
      return;
    }
    const url = page > 1 ? `${baseUrl}/komik/page/${page}/` : `${baseUrl}/komik/`;
    const html = await request(url, opts);
    const items = parseCards(html);
    console.log(JSON.stringify({ ok: true, author, mode: 'list', type: null, order: null, url, page, count: items.length, pagination: parsePagination(html, page), items }, null, 2));
    return;
  }

  if (cmd === 'detail') {
    const arg = (positional[1] || '').trim();
    if (!/^https?:\/\//i.test(arg) && /^komik\//.test(arg) && !/\/komik\/[^/]+\/?$/.test(arg)) throw new Error(`pakai perintah chapter untuk URL chapter: ${arg}`);
    const url = resolveUrl(arg, 'detail');
    const html = await request(url, opts);
    const detail = parseDetail(html, url);
    if (!/class="md-series|md-sh-title/.test(html)) throw new Error(`bukan halaman detail seri: ${url}`);
    if (parsed.selftest) {
      if (!detail.title || !detail.chapters.length) throw new Error('selftest: detail tidak lengkap');
      if (!detail.genres.length) throw new Error('selftest: genre kosong');
    }
    console.log(JSON.stringify({ ok: true, author, mode: 'detail', url, ...detail }, null, 2));
    return;
  }

  if (cmd === 'chapter') {
    const url = resolveUrl(positional[1], 'chapter');
    const html = await request(url, opts);
    const chapter = parseChapter(html, url);
    if (parsed.selftest) {
      if (!chapter.title || !chapter.imageCount) throw new Error('selftest: chapter tanpa gambar');
      if (!chapter.series.url) throw new Error('selftest: seri tidak terbaca');
    }
    console.log(JSON.stringify({ ok: true, author, mode: 'chapter', url, ...chapter }, null, 2));
    return;
  }

  throw new Error(`perintah tidak dikenal: ${cmd} (pakai help)`);
}

main().catch((err) => fail(err.message));
