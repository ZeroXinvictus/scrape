/**
▸ 𝗡𝗮𝗺𝗲 : layarkaca21.js — scraper situs film layarkaca21.co (LK21): daftar film, kategori, pencarian, detail, player, download
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 𝗡𝗮𝗺𝗲 : layarkaca21.co
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://layarkaca21.co/
✦ 𝗡𝗼𝘁𝗲 : WordPress (tema Muvipro) tanpa auth, HTML langsung + endpoint player `POST /wp-admin/admin-ajax.php`
  `action=muvipro_player_content&tab=pN&post_id=<id>` → iframe embed. Tanpa dependensi.
  Pencarian: `/?s=<q>` (halaman >1: `/search/<q>/page/<n>/`); kategori: `/category/<slug>/page/<n>/`.
  Detail berisi metadata film, semua server player, dan link download — jangan hapus wm

*𝗙𝗶𝘁𝘂𝗿 :*
- node layarkaca21.js home [page]                      — film terbaru
- node layarkaca21.js search <keyword> [page]        — cari film
- node layarkaca21.js category <slug> [page]         — daftar film per genre/kategori (movies, serial-tv, drama, horror, dll)
- node layarkaca21.js detail <slug|url> [--selftest] — detail lengkap: metadata, players, download
- node layarkaca21.js --help                         — bantuan
- output JSON rapi
**/
'use strict';

const author = 'zeprhx';
const baseUrl = 'https://layarkaca21.co';
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const timeoutMs = 30000;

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
    .replace(/&amp;/g, '&');
}

function textOf(html) {
  return decodeEntities(String(html || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function request(url, options = {}, tries = 3) {
  let lastErr;
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      const res = await fetch(url, {
        ...options,
        headers: {
          'User-Agent': userAgent,
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'Accept-Language': 'id-ID,id;q=0.9,en;q=0.8',
          ...(options.headers || {}),
        },
        signal: AbortSignal.timeout(timeoutMs),
      });
      const text = await res.text();
      if (!res.ok) {
        const err = new Error(`HTTP ${res.status} ${url}`);
        if ((res.status === 429 || res.status >= 500) && attempt < tries) {
          lastErr = err;
          await sleep(600 * attempt);
          continue;
        }
        throw err;
      }
      return text;
    } catch (err) {
      lastErr = err;
      if (attempt < tries && !/^HTTP /.test(err.message)) await sleep(600 * attempt);
      else if (attempt >= tries) break;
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

function resolveDetailUrl(arg) {
  const s = String(arg || '').trim();
  if (!s) throw new Error('slug/url detail kosong');
  if (/^https?:\/\//i.test(s)) return s;
  if (s.startsWith('/')) return baseUrl + s;
  return `${baseUrl}/${s.replace(/^\/+|\/+$/g, '')}/`;
}

function parsePagination(html) {
  const ul = (html.match(/<ul[^>]*class=['"][^'"]*page-numbers[^'"]*['"][^>]*>([\s\S]*?)<\/ul>/) || [])[1] || '';
  const current = (ul.match(/<span[^>]*aria-current="page"[^>]*>([^<]*)<\/span>/) || [])[1];
  let next = null;
  let total = 0;
  for (const tag of ul.match(/<a[^>]*>[\s\S]*?<\/a>/g) || []) {
    const href = (tag.match(/href=["']([^"']+)["']/) || [])[1];
    const cls = (tag.match(/class=["']([^"']+)["']/) || [])[1] || '';
    const n = Number(textOf(tag).replace(/,/g, ''));
    if (/\bnext\b/.test(cls) && href) next = decodeEntities(href);
    if (Number.isInteger(n) && n > 0) total = Math.max(total, n);
  }
  return {
    current: current ? Number(current) : 1,
    total: total || (current ? Number(current) : 1),
    next,
  };
}

function parseListing(html) {
  const items = [];
  const articles = html.match(/<article[\s\S]*?<\/article>/g) || [];
  for (const a of articles) {
    const link = a.match(/<h2[^>]*class="entry-title"[^>]*>\s*<a href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/);
    if (!link) continue;
    const url = decodeEntities(link[1]);
    const title = textOf(link[2]);
    const img = a.match(/<img[^>]+src="([^"]+)"/);
    const quality = (a.match(/class="gmr-quality-item[^"]*"[^>]*>\s*<a[^>]*>([^<]*)<\/a>/) || [])[1];
    const catsBlock = (a.match(/<div class="gmr-movie-on">([\s\S]*?)<\/div>/) || [])[1] || '';
    const categories = [...catsBlock.matchAll(/rel="category tag">([^<]+)</g)].map((m) => decodeEntities(m[1]).trim());
    const country = (catsBlock.match(/itemprop="contentLocation"[\s\S]*?<a[^>]*>([^<]+)<\/a>/) || [])[1];
    const year = (title.match(/\((\d{4})\)\s*$/) || [])[1] || null;
    items.push({
      title,
      slug: slugFromUrl(url),
      url,
      year: year ? Number(year) : null,
      poster: img ? decodeEntities(img[1]) : null,
      quality: quality ? decodeEntities(quality).trim() : null,
      categories,
      country: country ? decodeEntities(country).trim() : null,
    });
  }
  return { items, pagination: parsePagination(html) };
}

function parseDetail(html, url) {
  const h1 = html.match(/<h1[^>]*class="entry-title"[^>]*>([\s\S]*?)<\/h1>/);
  const title = h1 ? textOf(h1[1]) : textOf((html.match(/<title>([\s\S]*?)<\/title>/) || [])[1]);
  const postIdMatch = html.match(/id="muvipro_player_content_id"[^>]*data-id="(\d+)"/) || html.match(/id="post-(\d+)"/);
  const postId = postIdMatch ? Number(postIdMatch[1]) : null;

  const fig = (html.match(/<figure class="pull-left">([\s\S]*?)<\/figure>/) || [])[1] || '';
  let poster = null;
  if (fig) {
    const srcset = (fig.match(/srcset="([^"]+)"/) || [])[1];
    if (srcset) {
      const entries = srcset.split(',').map((s) => s.trim().split(/\s+/)).filter((e) => e[0]);
      entries.sort((a, b) => parseInt(b[1] || '0', 10) - parseInt(a[1] || '0', 10));
      poster = entries[0] ? entries[0][0] : null;
    }
    if (!poster) poster = (fig.match(/<img[^>]+src="([^"]+)"/) || [])[1] || null;
  }
  if (!poster) poster = (html.match(/<meta property="og:image" content="([^"]+)"/) || [])[1] || null;

  const ratingValue = (html.match(/itemprop="ratingValue">([^<]+)/) || [])[1];
  const ratingCount = (html.match(/itemprop="ratingCount">([^<]+)/) || [])[1];
  const publishedAt = (html.match(/<time[^>]*class="entry-date published"[^>]*datetime="([^"]+)"/) || [])[1] || null;
  const updatedAt = (html.match(/<time[^>]*class="updated"[^>]*datetime="([^"]+)"/) || [])[1] || null;

  const descBlock = (html.match(/itemprop="description">([\s\S]*?)<div class="clearfix content-moviedata">/) || [])[1] || '';
  const synopsis = textOf(descBlock) || null;

  const meta = {};
  const linkish = {};
  for (const m of html.matchAll(/<div class="gmr-moviedata[^"]*">\s*<strong>([^<]+?):\s*<\/strong>([\s\S]*?)<\/div>/g)) {
    const label = m[1].trim().toLowerCase();
    const raw = m[2];
    const links = [...raw.matchAll(/<a[^>]*href="([^"]+)"[^>]*>([^<]+)<\/a>/g)].map((x) => ({ name: decodeEntities(x[2]).trim(), url: decodeEntities(x[1]) }));
    if (links.length) linkish[label] = links;
    meta[label] = textOf(raw);
  }

  const tabs = [];
  const tabBlock = (html.match(/<ul[^>]+id="gmr-tab"[^>]*>([\s\S]*?)<\/ul>/) || [])[1] || '';
  for (const m of tabBlock.matchAll(/<a[^>]+href="#(p\d+)"[^>]*>([^<]+)<\/a>/g)) {
    tabs.push({ tab: m[1], server: decodeEntities(m[2]).trim() });
  }

  const downloads = [];
  const dlStart = html.search(/<div[^>]+id="download"/);
  if (dlStart >= 0) {
    const dlHtml = html.slice(dlStart, dlStart + 20000);
    for (const m of dlHtml.matchAll(/<a[^>]+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)) {
      const label = textOf(m[2]);
      if (!/^Download Link/i.test(label) && !/download/i.test(label)) continue;
      const titleAttr = (m[0].match(/title="([^"]*)"/) || [])[1];
      downloads.push({ label, title: titleAttr ? decodeEntities(titleAttr) : null, url: decodeEntities(m[1]) });
    }
  }

  const categories = (linkish.genre || []).map((x) => x.name);
  const detailUrl = url || ((html.match(/<meta property="og:url" content="([^"]+)"/) || [])[1] || null);

  return {
    title,
    slug: detailUrl ? slugFromUrl(detailUrl) : null,
    url: detailUrl,
    postId,
    poster: poster ? decodeEntities(poster) : null,
    rating: {
      value: ratingValue ? Number(ratingValue) : null,
      count: ratingCount ? Number(ratingCount) : null,
    },
    synopsis,
    categories,
    quality: (meta.quality || null),
    year: (meta.year || null),
    duration: (meta.duration || null),
    country: (meta.country || null),
    release: (meta.release || null),
    language: (meta.language || null),
    director: (linkish.director || []).map((x) => x.name),
    cast: (linkish.cast || []).map((x) => x.name),
    postAuthor: (meta.by || null),
    postedAt: publishedAt || (meta['posted on'] || null),
    updatedAt,
    views: (meta.views || null),
    tagline: (meta.tagline || null),
    tabs,
    downloads,
  };
}

async function fetchPlayers(detailUrl, postId, tabs) {
  if (!postId || !tabs.length) return [];
  const ajaxUrl = `${baseUrl}/wp-admin/admin-ajax.php`;
  const results = [];
  for (const t of tabs) {
    const body = `action=muvipro_player_content&tab=${encodeURIComponent(t.tab)}&post_id=${postId}`;
    const html = await request(ajaxUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
        'X-Requested-With': 'XMLHttpRequest',
        'Origin': baseUrl,
        'Referer': detailUrl,
      },
      body,
    });
    const iframe = html.match(/<iframe[^>]+src=["']([^"']+)["']/i);
    results.push({
      tab: t.tab,
      server: t.server,
      embed: iframe ? decodeEntities(iframe[1]) : null,
    });
  }
  return results;
}

function usage() {
  return [
    'Usage:',
    '  node layarkaca21.js home [page]',
    '  node layarkaca21.js search <keyword> [page]',
    '  node layarkaca21.js category <slug> [page]',
    '  node layarkaca21.js detail <slug|url> [--selftest]',
    '  node layarkaca21.js --help',
    '',
    'Contoh:',
    '  node layarkaca21.js home',
    '  node layarkaca21.js search samawa 1',
    '  node layarkaca21.js category movies 2',
    '  node layarkaca21.js detail samawa-2025',
  ].join('\n');
}

function parsePage(value) {
  const n = Number(value || 1);
  if (!Number.isInteger(n) || n < 1) throw new Error(`halaman tidak valid: ${value}`);
  return n;
}

async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0];

  if (!cmd || cmd === '--help' || cmd === '-h' || cmd === 'help') {
    console.log(usage());
    return;
  }

  if (cmd === 'home') {
    const page = parsePage(argv[1]);
    const url = page > 1 ? `${baseUrl}/page/${page}/` : `${baseUrl}/`;
    const html = await request(url);
    const { items, pagination } = parseListing(html);
    console.log(JSON.stringify({ ok: true, author, mode: 'home', url, page, count: items.length, pagination, items }, null, 2));
    return;
  }

  if (cmd === 'search') {
    const keyword = (argv[1] || '').trim();
    if (!keyword) throw new Error('keyword kosong');
    const page = parsePage(argv[2]);
    const url = page > 1
      ? `${baseUrl}/search/${encodeURIComponent(keyword)}/page/${page}/`
      : `${baseUrl}/?s=${encodeURIComponent(keyword)}`;
    const html = await request(url);
    const { items, pagination } = parseListing(html);
    console.log(JSON.stringify({ ok: true, author, mode: 'search', keyword, url, page, count: items.length, pagination, items }, null, 2));
    return;
  }

  if (cmd === 'category') {
    const slug = (argv[1] || '').trim().replace(/^\/+|\/+$/g, '');
    if (!slug) throw new Error('slug kategori kosong');
    const page = parsePage(argv[2]);
    const url = page > 1
      ? `${baseUrl}/category/${encodeURIComponent(slug)}/page/${page}/`
      : `${baseUrl}/category/${encodeURIComponent(slug)}/`;
    const html = await request(url);
    const { items, pagination } = parseListing(html);
    const heading = (html.match(/<title>([\s\S]*?)<\/title>/) || [])[1];
    console.log(JSON.stringify({
      ok: true, author, mode: 'category', category: slug, url, page,
      title: heading ? textOf(heading) : null,
      count: items.length, pagination, items,
    }, null, 2));
    return;
  }

  if (cmd === 'detail') {
    const url = resolveDetailUrl(argv[1]);
    const html = await request(url);
    const detail = parseDetail(html, url);
    if (!detail.postId && !detail.tabs.length) throw new Error(`bukan halaman detail film: ${url}`);
    const players = await fetchPlayers(url, detail.postId, detail.tabs);
    if (argv.includes('--selftest')) {
      if (!detail.title || !detail.postId || !detail.tabs.length) throw new Error('selftest: detail tidak lengkap');
      if (players.length !== detail.tabs.length) throw new Error('selftest: jumlah player tidak cocok');
      if (!players.some((p) => p.embed)) throw new Error('selftest: tidak ada embed player');
    }
    console.log(JSON.stringify({
      ok: true, author, mode: 'detail', url,
      ...detail,
      players,
    }, null, 2));
    return;
  }

  throw new Error(`perintah tidak dikenal: ${cmd} (pakai --help)`);
}

main().catch((err) => fail(err.message));
