/**
▸ 𝗡𝗮𝗺𝗲 : codeku-scrape.js — scraper CodeShare codeku.zarofficial.me (snippet kode, readme, metadata)
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 𝗡𝗮𝗺𝗲 : codeku.zarofficial.me
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://codeku.zarofficial.me/
✦ 𝗡𝗼𝘁𝗲 : API publik tanpa auth: GET /api/snippets → { snippets: [{ slug, title, description, language,
  code, readme, tags, createdAt, updatedAt }] }. Tanpa dependensi; tiap snippet disimpan sebagai
  <slug>.<ext>, <slug>.md, <slug>.json + index.json.

*𝗙𝗶𝘁𝘂𝗿 :*
- node codeku-scrape.js [baseUrl] [outDir]  — scrape semua snippet dan simpan ke outDir (default codeku-out)
- output JSON rapi
**/
'use strict';

const fs = require('fs');
const path = require('path');

const author = 'zeprhx';
const defaultBase = 'https://codeku.zarofficial.me';
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const extByLang = {
  javascript: 'js', typescript: 'ts', python: 'py', php: 'php', html: 'html', css: 'css',
  sql: 'sql', json: 'json', bash: 'sh', shell: 'sh', go: 'go', rust: 'rs', java: 'java',
  c: 'c', cpp: 'cpp', csharp: 'cs', ruby: 'rb', lua: 'lua', yaml: 'yaml', markdown: 'md',
};

function fail(message) {
  console.log(JSON.stringify({ ok: false, error: message }));
  process.exit(1);
}

function safeName(s) {
  return String(s).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80) || 'unnamed';
}

async function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function getJson(url, tries = 3) {
  let lastErr;
  for (let attempt = 1; attempt <= tries; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { 'Accept': 'application/json', 'User-Agent': userAgent, 'Referer': new URL(url).origin + '/' },
        signal: AbortSignal.timeout(30000),
      });
      const text = await res.text();
      if (!res.ok) {
        if ((res.status === 429 || res.status >= 500) && attempt < tries) {
          await sleep(500 * attempt);
          continue;
        }
        throw new Error(`HTTP ${res.status} ${url}: ${text.slice(0, 200)}`);
      }
      return JSON.parse(text);
    } catch (err) {
      lastErr = err;
      if (attempt < tries) await sleep(500 * attempt);
    }
  }
  throw lastErr;
}

async function main() {
  const base = (process.argv[2] || defaultBase).replace(/\/+$/, '');
  const outDir = path.resolve(process.argv[3] || 'codeku-out');

  let listResp;
  try {
    listResp = await getJson(base + '/api/snippets');
  } catch (err) {
    fail(err.message);
  }

  const snippets = Array.isArray(listResp && listResp.snippets) ? listResp.snippets : [];
  fs.mkdirSync(outDir, { recursive: true });

  const index = [];
  for (const s of snippets) {
    const slug = safeName(s.slug);
    const ext = extByLang[String(s.language || '').toLowerCase()] || 'txt';
    const files = {};
    if (typeof s.code === 'string') {
      files.code = path.join(outDir, `${slug}.${ext}`);
      fs.writeFileSync(files.code, s.code, 'utf8');
    }
    if (typeof s.readme === 'string' && s.readme.trim()) {
      files.readme = path.join(outDir, `${slug}.md`);
      fs.writeFileSync(files.readme, s.readme, 'utf8');
    }
    files.meta = path.join(outDir, `${slug}.json`);
    fs.writeFileSync(files.meta, JSON.stringify(s, null, 2), 'utf8');
    index.push({
      slug: s.slug, title: s.title, description: s.description, language: s.language,
      tags: s.tags || [], createdAt: s.createdAt, updatedAt: s.updatedAt,
      codeBytes: Buffer.byteLength(s.code || ''), readmeBytes: Buffer.byteLength(s.readme || ''),
      files,
    });
  }

  const indexPath = path.join(outDir, 'index.json');
  fs.writeFileSync(indexPath, JSON.stringify({ site: base, count: index.length, snippets: index }, null, 2), 'utf8');

  console.log(JSON.stringify({ ok: true, author, site: base, outDir, index: indexPath, count: index.length, snippets: index }, null, 2));
}

main().catch((err) => fail(err.message));
