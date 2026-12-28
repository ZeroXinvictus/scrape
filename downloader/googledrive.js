/**
▸ 𝗡𝗮𝗺𝗲 : googledrive.js — scraper + downloader Google Drive: info file, link download langsung, unduh file
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 𝗡𝗮𝗺𝗲 : drive.google.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://drive.google.com/
✦ 𝗡𝗼𝘁𝗲 : Ambil metadata dari halaman view `/file/d/<id>/view` (`window.viewerData.itemJson`: title, mimeType,
  ukuran byte, URL download) + link langsung dari `drive.usercontent.google.com/download?id=<id>&export=download`.
  File besar (>±100MB) memunculkan halaman "Virus scan warning" berisi form `confirm=t` + `uuid` — di-parse lalu
  dipakai untuk request final. Tanpa dependensi npm (curl untuk transfer + redirect). Folder /docs belum didukung.
  Jangan hapus wm

*𝗙𝗶𝘁𝘂𝗿 :*
- node googledrive.js info <url|id>               — metadata file (nama, mime, ukuran, pemilik, link)
- node googledrive.js link <url|id>               — link download langsung (termasuk confirm/uuid kalau kena scan warning)
- node googledrive.js download <url|id> [opsi]    — unduh file ke out:<dir> (default gdrive-out)
- opsi posisional: out:<dir> · name:<file> · cookie:<...> · ua:<ua> · proxy:<url> · timeout:<ms>
- output JSON rapi
**/
'use strict';

const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');

const author = 'zeprhx';
const defaultUserAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const timeoutMs = 30000;
const defaultOutDir = 'gdrive-out';

function fail(message) {
  console.log(JSON.stringify({ ok: false, error: message }));
  process.exit(1);
}

function parseCli(argv) {
  const opts = {
    out: defaultOutDir,
    name: null,
    cookie: process.env.GD_COOKIE || null,
    userAgent: null,
    proxy: process.env.GD_PROXY || null,
    timeout: timeoutMs,
  };
  const positional = [];
  const commands = new Set(['info', 'link', 'download', 'help']);
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const key = arg.toLowerCase();
    if (arg === '-h' || arg === '--help' || key === 'help') { positional.push('help'); continue; }
    if (commands.has(key) && !positional.includes(key)) { positional.push(key); continue; }
    const sep = arg.indexOf(':');
    const colonKey = sep > 0 ? key.slice(0, sep) : null;
    if (colonKey === 'out' || colonKey === 'dir' || colonKey === 'o') { opts.out = arg.slice(sep + 1); continue; }
    if (colonKey === 'name' || colonKey === 'file' || colonKey === 'f') { opts.name = arg.slice(sep + 1); continue; }
    if (colonKey === 'cookie') { opts.cookie = arg.slice(sep + 1); continue; }
    if (colonKey === 'proxy') { opts.proxy = arg.slice(sep + 1); continue; }
    if (colonKey === 'ua' || colonKey === 'useragent') { opts.userAgent = arg.slice(sep + 1); continue; }
    if (colonKey === 'timeout') { opts.timeout = Number(arg.slice(sep + 1)) || timeoutMs; continue; }
    if (positional.length >= 2) {
      // argumen ke-3+: out/name/cookie/proxy/ua/timeout diikuti nilainya
      if (key === 'out' || key === 'dir' || key === 'o') { opts.out = argv[++i] || opts.out; continue; }
      if (key === 'name' || key === 'file' || key === 'f') { opts.name = argv[++i] || null; continue; }
      if (key === 'cookie') { opts.cookie = argv[++i] || null; continue; }
      if (key === 'proxy') { opts.proxy = argv[++i] || null; continue; }
      if (key === 'ua' || key === 'useragent') { opts.userAgent = argv[++i] || null; continue; }
      if (key === 'timeout') { opts.timeout = Number(argv[++i]) || timeoutMs; continue; }
    }
    positional.push(arg);
  }
  return { opts, positional };
}

function decodeEntities(s) {
  return String(s || '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function runCurl(args, timeout) {
  return new Promise((resolve, reject) => {
    execFile('curl', args, { timeout: timeout || 0, maxBuffer: 64 * 1024 * 1024, encoding: 'utf8' }, (err, stdout, stderr) => {
      if (err) return reject(new Error(String(stderr || err.message || '').trim() || `curl exit ${err.code}`));
      resolve(stdout);
    });
  });
}

function resolveInput(input) {
  const s = String(input || '').trim();
  if (!s) throw new Error('url/id Google Drive kosong');
  if (/^[A-Za-z0-9_-]{20,50}$/.test(s) && !s.includes('/')) return s;
  if (/\/drive\/folders\//.test(s)) throw new Error('link folder Google Drive belum didukung; pakai link file /file/d/<id>');
  const m = s.match(/\/file\/d\/([A-Za-z0-9_-]{20,50})/)
    || s.match(/\/document\/d\/([A-Za-z0-9_-]{20,50})/)
    || s.match(/\/spreadsheets\/d\/([A-Za-z0-9_-]{20,50})/)
    || s.match(/\/presentation\/d\/([A-Za-z0-9_-]{20,50})/)
    || s.match(/[?&](?:id|file_id)=([A-Za-z0-9_-]{20,50})/);
  if (!m) throw new Error(`file ID Google Drive tidak ditemukan di: ${s}`);
  return m[1];
}

function curlBase(opts, timeoutOverride) {
  const t = timeoutOverride === 0 ? 0 : (Number(timeoutOverride) || Number(opts.timeout) || timeoutMs);
  const args = ['-sS', '-L', '-m', String(Math.ceil(t / 1000)),
    '-A', opts.userAgent || defaultUserAgent, '-H', 'Accept-Language: en-US,en;q=0.9'];
  if (opts.proxy) args.push('-x', opts.proxy);
  if (opts.cookie) args.push('-H', `Cookie: ${opts.cookie}`);
  return args;
}

function parseViewerItem(html) {
  const i = String(html || '').indexOf('window.viewerData =');
  if (i < 0) return null;
  const seg = html.slice(i);
  const m = seg.match(/itemJson:\s*(\[)/);
  if (!m) return null;
  const start = m.index + m[0].length - 1;
  let depth = 0;
  let end = -1;
  let inStr = false;
  let esc = false;
  for (let j = start; j < seg.length; j++) {
    const ch = seg[j];
    if (inStr) {
      if (esc) esc = false;
      else if (ch === '\\') esc = true;
      else if (ch === '"') inStr = false;
      continue;
    }
    if (ch === '"') inStr = true;
    else if (ch === '[') depth++;
    else if (ch === ']') {
      depth--;
      if (depth === 0) { end = j + 1; break; }
    }
  }
  if (end < 0) return null;
  try {
    const arr = JSON.parse(seg.slice(start, end));
    return {
      title: arr[1] || null,
      mimeType: arr[11] || null,
      viewUrl: arr[16] || null,
      directUrl: arr[18] || null,
      sizeBytes: arr[25] && arr[25][2] ? Number(arr[25][2]) : null,
      owner: arr[45] || null,
    };
  } catch {
    return null;
  }
}

function parseScanForm(html) {
  const h = String(html || '');
  if (!/download-form|uc-download-link/.test(h)) return null;
  const input = (name) => {
    const m = h.match(new RegExp(`name="${name}"\\s+value="([^"]*)"`)) || h.match(new RegExp(`value="([^"]*)"\\s+name="${name}"`));
    return m ? decodeEntities(m[1]) : null;
  };
  const action = (h.match(/id="download-form"[^>]*action="([^"]+)"/) || h.match(/<form[^>]+action="([^"]+)"[^>]*id="download-form"/) || [])[1]
    || 'https://drive.usercontent.google.com/download';
  const id = input('id');
  const uuid = input('uuid');
  const confirm = input('confirm') || 't';
  const nameMatch = h.match(/class="uc-name-size"[^>]*>\s*<a[^>]*>([\s\S]*?)<\/a>\s*\(([^)]*)\)/);
  const sizeText = nameMatch ? decodeEntities(nameMatch[2]) : null;
  if (!id) return null;
  const params = new URLSearchParams({ id, export: 'download', confirm });
  if (uuid) params.set('uuid', uuid);
  return {
    action: decodeEntities(action),
    id,
    uuid,
    confirm,
    filename: nameMatch ? decodeEntities(nameMatch[1].replace(/<[^>]+>/g, '')).trim() : null,
    sizeText: sizeText ? decodeEntities(sizeText) : null,
    url: `${decodeEntities(action)}?${params.toString()}`,
  };
}

function filenameFromDisposition(value) {
  const s = String(value || '');
  const star = s.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  if (star) { try { return decodeURIComponent(star[1].trim()); } catch {} }
  const plain = s.match(/filename\s*=\s*"?([^";]+)"?/i);
  return plain ? plain[1].trim() : null;
}

function headerValue(rawHeaders, name) {
  const re = new RegExp(`^${name}:\\s*(.*)$`, 'im');
  const m = String(rawHeaders || '').match(re);
  return m ? m[1].trim() : null;
}

async function fetchMeta(id, opts) {
  const viewUrl = `https://drive.google.com/file/d/${id}/view`;
  const html = await runCurl([...curlBase(opts), '-o', '-', viewUrl], (Number(opts.timeout) || timeoutMs) + 10000);
  const item = parseViewerItem(html);
  const ogTitle = (html.match(/property="og:title" content="([^"]*)"/) || [])[1];
  const isDocs = /^application\/vnd\.google-apps\./.test(item?.mimeType || '');
  if (!item && !ogTitle) {
    if (/Sorry, the file you have requested does not exist|404/.test(html)) throw new Error(`file Google Drive tidak ditemukan atau tidak publik: ${id}`);
    throw new Error(`metadata Google Drive tidak terbaca untuk: ${id}`);
  }
  return {
    id,
    title: item?.title || (ogTitle ? decodeEntities(ogTitle) : null),
    mimeType: item?.mimeType || null,
    sizeBytes: item?.sizeBytes ?? null,
    owner: item?.owner || null,
    viewUrl,
    directUrl: item?.directUrl || `https://drive.usercontent.google.com/uc?id=${id}&export=download`,
    isGoogleDocs: isDocs,
  };
}

async function resolveDownload(id, opts, meta) {
  const metaInfo = meta || await fetchMeta(id, opts);
  // Google Docs/Sheets/Slides: pakai endpoint export.
  if (/^application\/vnd\.google-apps\./.test(metaInfo.mimeType || '')) {
    const kind = /spreadsheet/.test(metaInfo.mimeType || '') ? 'spreadsheets' : /presentation/.test(metaInfo.mimeType || '') ? 'presentation' : 'document';
    const fmt = kind === 'spreadsheets' ? 'xlsx' : kind === 'presentation' ? 'pptx' : 'docx';
    const url = `https://docs.google.com/${kind}/d/${id}/export?format=${fmt}`;
    return {
      ...metaInfo,
      downloadUrl: url,
      filename: `${metaInfo.title || id}.${fmt}`,
      sizeText: null,
      confirm: null,
      uuid: null,
      needsConfirm: false,
    };
  }

  const firstUrl = `https://drive.usercontent.google.com/download?id=${id}&export=download`;
  const rawHeaders = await runCurl([...curlBase(opts), '-D', '-', '-o', '/dev/null', '-r', '0-0', firstUrl], 40000).catch(() => '');
  const contentType = headerValue(rawHeaders, 'content-type') || '';
  const disposition = headerValue(rawHeaders, 'content-disposition');
  const contentRange = headerValue(rawHeaders, 'content-range');
  const contentLength = headerValue(rawHeaders, 'content-length');

  if (contentType.includes('text/html')) {
    // Halaman "Virus scan warning" (file besar) — parse form confirm/uuid.
    const page = await runCurl([...curlBase(opts), '-o', '-', firstUrl], 40000);
    const form = parseScanForm(page);
    if (!form) throw new Error('Google Drive membalas halaman HTML tak dikenal (bukan file, bukan form confirm); file mungkin butuh login/izin');
    return {
      ...metaInfo,
      downloadUrl: form.url,
      filename: form.filename || metaInfo.title || id,
      sizeText: form.sizeText || null,
      confirm: form.confirm,
      uuid: form.uuid,
      needsConfirm: true,
    };
  }

  const fromDisp = filenameFromDisposition(disposition);
  let sizeBytes = metaInfo.sizeBytes;
  if (contentRange) {
    const m = contentRange.match(/\/(\d+)$/);
    if (m) sizeBytes = Number(m[1]);
  } else if (contentLength && /^\d+$/.test(contentLength)) {
    sizeBytes = Number(contentLength);
  }
  return {
    ...metaInfo,
    sizeBytes,
    downloadUrl: firstUrl,
    filename: fromDisp || metaInfo.title || id,
    sizeText: null,
    confirm: null,
    uuid: null,
    needsConfirm: false,
  };
}

function sanitizeName(s) {
  return String(s || 'file')
    .replace(/[\\/:*?"<>|\x00-\x1f]/g, '_')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 150) || 'file';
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
    '  node googledrive.js info <url|id>               — metadata file',
    '  node googledrive.js link <url|id>               — link download langsung',
    '  node googledrive.js download <url|id> [opsi]    — unduh file',
    '  node googledrive.js help',
    '',
    'Opsi posisional:',
    '  out:<dir>          folder output (default gdrive-out)',
    '  name:<file>        nama file output (default dari Content-Disposition / judul)',
    '  cookie:<cookie>    cookie header tambahan',
    '  ua:<ua>            override User-Agent',
    '  proxy:<url>        proxy HTTP/S',
    '  timeout:<ms>       timeout request awal (default 30000)',
    '',
    'Contoh:',
    '  node googledrive.js info "https://drive.google.com/file/d/15YYtupM2Qd94c7NDVutBDVKzcwjeh9sa/view?usp=drivesdk"',
    '  node googledrive.js link 15YYtupM2Qd94c7NDVutBDVKzcwjeh9sa',
    '  node googledrive.js download 15YYtupM2Qd94c7NDVutBDVKzcwjeh9sa out:gdrive-out',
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
  const id = resolveInput(target);

  if (cmd === 'info') {
    const meta = await fetchMeta(id, opts);
    console.log(JSON.stringify({
      ok: true, author, mode: 'info',
      id: meta.id,
      title: meta.title,
      filename: meta.title,
      mimeType: meta.mimeType,
      sizeBytes: meta.sizeBytes,
      size: fmtBytes(meta.sizeBytes),
      owner: meta.owner,
      viewUrl: meta.viewUrl,
      directUrl: meta.directUrl,
      isGoogleDocs: meta.isGoogleDocs,
    }, null, 2));
    return;
  }

  if (cmd === 'link') {
    const meta = await fetchMeta(id, opts);
    const dl = await resolveDownload(id, opts, meta);
    console.log(JSON.stringify({
      ok: true, author, mode: 'link',
      id: dl.id,
      title: dl.title,
      filename: dl.filename,
      mimeType: dl.mimeType,
      sizeBytes: dl.sizeBytes,
      size: fmtBytes(dl.sizeBytes),
      sizeText: dl.sizeText,
      owner: dl.owner,
      viewUrl: dl.viewUrl,
      needsConfirm: dl.needsConfirm,
      confirm: dl.confirm,
      uuid: dl.uuid,
      link: dl.downloadUrl,
      headers: {
        'User-Agent': opts.userAgent || defaultUserAgent,
      },
    }, null, 2));
    return;
  }

  if (cmd === 'download') {
    const meta = await fetchMeta(id, opts);
    const dl = await resolveDownload(id, opts, meta);
    const outDir = path.resolve(String(opts.out || defaultOutDir));
    fs.mkdirSync(outDir, { recursive: true });
    const fileName = sanitizeName(opts.name || dl.filename || dl.title || id);
    const outFile = path.join(outDir, fileName);
    process.stderr.write(`mengunduh ${fileName} (${dl.size ? fmtBytes(dl.size) : dl.sizeText || 'ukuran tidak diketahui'})...\n`);
    const args = [...curlBase(opts, 0), '--fail', '--retry', '3', '--retry-delay', '2', '-o', outFile, '-w', '%{http_code} %{content_type} %{size_download}'];
    args.push(dl.downloadUrl);
    // download bisa lama: timeout execFile dilonggarkan (0 = tanpa batas dari sisi node; curl -m 0 juga).
    const out = await runCurl(args, 0).catch(async (err) => {
      // Kalau direct URL gagal (mis. perlu cookie/confirm ulang), coba sekali lagi lewat resolveDownload baru.
      throw err;
    });
    const parts = String(out).trim().split(/\s+/);
    const httpStatus = parseInt(parts[0], 10) || 0;
    const bytes = fs.existsSync(outFile) ? fs.statSync(outFile).size : 0;
    if (!bytes) throw new Error(`gagal mengunduh: HTTP ${httpStatus || '?'}`);
    console.log(JSON.stringify({
      ok: true, author, mode: 'download',
      id: dl.id,
      title: dl.title,
      mimeType: dl.mimeType,
      sizeBytes: bytes,
      size: fmtBytes(bytes),
      file: outFile,
      files: [outFile],
      httpStatus,
      needsConfirm: dl.needsConfirm,
      link: dl.downloadUrl,
    }, null, 2));
    return;
  }

  throw new Error(`perintah tidak dikenal: ${cmd} (pakai help)`);
}

main().catch((err) => fail(err.message));
