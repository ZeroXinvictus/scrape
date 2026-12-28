/**
▸ 𝗡𝗮𝗺𝗲 : youtube.js — scraper link YouTube: metadata video + URL media langsung (video/audio/muxed) tanpa unduh
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 𝗡𝗮𝗺𝗲 : youtube.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://www.youtube.com/
✦ 𝗡𝗼𝘁𝗲 : Innertube player API (`POST /youtubei/v1/player`) pakai client ANDROID_VR (fallback: IOS, VISIONOS,
  TVHTML5, WEB, MWEB). Tanpa login, YouTube sering membalas LOGIN_REQUIRED ("Sign in to confirm you're not a bot")
  untuk sebagian video/IP — `info` fallback ke oEmbed, `formats`/`link` melaporkan errornya apa adanya; bisa coba
  client:<nama>, proxy:<url>, atau cookie:<cookie youtube>. Output `link` berisi URL googlevideo langsung (video/audio
  terpisah untuk kualitas >360p, perlu digabung sendiri mis. via ffmpeg). Jangan hapus wm

*𝗙𝗶𝘁𝘂𝗿 :*
- node youtube.js info <url|id>                    — metadata video + ringkasan format
- node youtube.js formats <url|id>                 — daftar lengkap format + URL langsung tiap itag
- node youtube.js link <url|id> [opsi]             — URL media siap pakai (default: video terbaik + audio terpisah)
- opsi posisional: quality:<n|best> · audio · itag:<n> · client:<nama> · proxy:<url> · cookie:<...> · ua:<...> · timeout:<ms>
- output JSON rapi
**/
'use strict';

const { execFile } = require('child_process');

const author = 'zeprhx';
const playerUrl = 'https://www.youtube.com/youtubei/v1/player?prettyPrint=false';
const timeoutMs = 20000;

const clients = [
  {
    name: 'ANDROID_VR',
    context: {
      clientName: 'ANDROID_VR', clientVersion: '1.60.19', androidSdkVersion: 32,
      osName: 'Android', osVersion: '12', deviceMake: 'Oculus', deviceModel: 'Quest 3', hl: 'en', gl: 'US',
    },
    userAgent: 'com.google.android.apps.youtube.vr.oculus/1.60.19 (Linux; U; Android 12; GB) gzip',
  },
  {
    name: 'IOS',
    context: {
      clientName: 'IOS', clientVersion: '21.26.4', deviceMake: 'Apple', deviceModel: 'iPhone16,2',
      osName: 'iPhone', osVersion: '18.3.2.22D82', hl: 'en', gl: 'US',
    },
    userAgent: 'com.google.ios.youtube/21.26.4 (iPhone16,2; U; CPU iOS 18_3_2 like Mac OS X;)',
  },
  {
    name: 'VISIONOS',
    context: {
      clientName: 'VISIONOS', clientVersion: '1.02', deviceMake: 'Apple', deviceModel: 'RealityDevice17,1',
      osName: 'visionOS', osVersion: '26.5.23O471', hl: 'en', gl: 'US',
    },
    userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 15_7_3) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Safari/605.1.15',
  },
  {
    name: 'TVHTML5',
    context: {
      clientName: 'TVHTML5', clientVersion: '5.20260707', deviceMake: 'Samsung', deviceModel: 'UKS9800',
      osName: 'Tizen', osVersion: '2.4.0', hl: 'en', gl: 'US',
    },
    userAgent: 'Mozilla/5.0 (SMART-TV; Linux; Tizen 2.4.0) AppleWebKit/538.1 (KHTML, like Gecko) Version/2.4.0 TV Safari/538.1',
  },
  {
    name: 'WEB',
    context: { clientName: 'WEB', clientVersion: '2.20261222.00.00', hl: 'en', gl: 'US' },
    userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  },
  {
    name: 'MWEB',
    context: { clientName: 'MWEB', clientVersion: '2.20260708.05.00', hl: 'en', gl: 'US' },
    userAgent: 'Mozilla/5.0 (iPad; CPU OS 16_7_10 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1,gzip(gfe)',
  },
];

function fail(message) {
  console.log(JSON.stringify({ ok: false, error: message }));
  process.exit(1);
}

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function parseCli(argv) {
  const opts = {
    itag: null,
    quality: 'best',
    client: null,
    proxy: process.env.YT_PROXY || null,
    cookie: process.env.YT_COOKIE || null,
    userAgent: null,
    timeout: timeoutMs,
    audio: false,
  };
  const positional = [];
  const commands = new Set(['info', 'formats', 'link', 'help']);
  const bareFlags = new Set(['audio']);
  const valuedArgs = new Set(['itag', 'quality', 'q', 'client', 'proxy', 'cookie', 'ua', 'useragent', 'timeout']);
  const assign = (k, v) => {
    if (v === undefined) return false;
    if (k === 'itag') opts.itag = v;
    else if (k === 'quality' || k === 'q') opts.quality = v;
    else if (k === 'client') opts.client = v;
    else if (k === 'proxy') opts.proxy = v;
    else if (k === 'cookie') opts.cookie = v;
    else if (k === 'ua' || k === 'useragent') opts.userAgent = v;
    else if (k === 'timeout') opts.timeout = Number(v) || timeoutMs;
    else return false;
    return true;
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    const key = arg.toLowerCase();
    if (arg === '-h' || arg === '--help' || key === 'help') { positional.push('help'); continue; }
    if (/^https?:\/\//i.test(arg)) { positional.push(arg); continue; }
    if (commands.has(key) && !positional.includes(key)) { positional.push(key); continue; }
    if (bareFlags.has(key)) { opts[key] = true; continue; }
    const sep = arg.indexOf(':');
    if (sep > 0 && assign(key.slice(0, sep), arg.slice(sep + 1))) continue;
    if (valuedArgs.has(key)) {
      if (i + 1 >= argv.length) throw new Error(`opsi ${arg} butuh nilai`);
      assign(key, argv[++i]);
      continue;
    }
    positional.push(arg);
  }
  return { opts, positional };
}

function resolveVideoId(input) {
  const s = String(input || '').trim();
  if (!s) throw new Error('url/id video kosong');
  if (/^[A-Za-z0-9_-]{11}$/.test(s)) return s;
  let url;
  try {
    url = new URL(/^https?:\/\//i.test(s) ? s : `https://${s}`);
  } catch {
    throw new Error(`url/id video tidak valid: ${s}`);
  }
  const host = url.hostname.replace(/^www\.|^m\.|^music\./i, '').toLowerCase();
  let id = null;
  if (host === 'youtu.be') id = url.pathname.split('/').filter(Boolean)[0];
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    if (url.pathname === '/watch') id = url.searchParams.get('v');
    else {
      const m = url.pathname.match(/^\/(?:embed|shorts|live|v)\/([A-Za-z0-9_-]{11})/);
      if (m) id = m[1];
    }
  }
  if (!id || !/^[A-Za-z0-9_-]{11}$/.test(id)) throw new Error(`video ID tidak ditemukan di: ${s}`);
  return id;
}

function pickClient(name) {
  if (!name) return clients;
  const found = clients.find((c) => c.name.toLowerCase() === String(name).toLowerCase());
  if (!found) throw new Error(`client tidak dikenal: ${name} (pilihan: ${clients.map((c) => c.name).join(', ')})`);
  return [found, ...clients.filter((c) => c !== found)];
}

function runCurl(args, timeout) {
  return new Promise((resolve, reject) => {
    execFile('curl', args, { timeout, maxBuffer: 64 * 1024 * 1024, encoding: 'utf8' }, (err, stdout, stderr) => {
      if (err) {
        const msg = String(stderr || err.message || '').trim();
        return reject(new Error(msg || `curl exit ${err.code}`));
      }
      resolve(stdout);
    });
  });
}

async function curlPlayer(videoId, client, opts = {}) {
  const args = ['-sS', '-L', '-m', String(Math.max(1, Math.ceil((Number(opts.timeout) || timeoutMs) / 1000)))];
  if (opts.proxy) args.push('-x', opts.proxy);
  const marker = '\n__YT_HTTP__';
  args.push('-X', 'POST', playerUrl);
  args.push('-H', 'Content-Type: application/json');
  args.push('-H', `User-Agent: ${opts.userAgent || client.userAgent}`);
  args.push('-H', 'Accept-Language: en-US,en;q=0.9');
  if (opts.cookie) args.push('-H', `Cookie: ${opts.cookie}`);
  args.push('--data-raw', JSON.stringify({ context: { client: client.context }, videoId, contentCheckOk: true, racyCheckOk: true }));
  args.push('-w', marker + '%{http_code}');
  const out = await runCurl(args, (Number(opts.timeout) || timeoutMs) + 5000);
  const idx = out.lastIndexOf(marker);
  const text = idx >= 0 ? out.slice(0, idx) : out;
  const status = idx >= 0 ? parseInt(out.slice(idx + marker.length), 10) || 0 : 0;
  if (status && status !== 200) throw new Error(`HTTP ${status} player API: ${text.slice(0, 120)}`);
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`respon player API bukan JSON: ${text.slice(0, 120)}`);
  }
  return data;
}

async function playerRequest(videoId, client, opts = {}) {
  const body = {
    context: { client: client.context },
    videoId,
    contentCheckOk: true,
    racyCheckOk: true,
  };
  const headers = {
    'Content-Type': 'application/json',
    'User-Agent': opts.userAgent || client.userAgent,
    'Accept-Language': 'en-US,en;q=0.9',
  };
  if (opts.cookie) headers['Cookie'] = opts.cookie;
  const timeout = Number(opts.timeout) || timeoutMs;

  if (opts.proxy) {
    let lastErr;
    for (let attempt = 1; attempt <= 2; attempt++) {
      try { return await curlPlayer(videoId, client, opts); } catch (err) { lastErr = err; if (attempt < 2) await sleep(500); }
    }
    throw lastErr;
  }

  let res;
  for (let attempt = 1; attempt <= 2; attempt++) {
    try {
      res = await fetch(playerUrl, {
        method: 'POST',
        headers,
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(timeout),
      });
      break;
    } catch (err) {
      if (attempt === 2) throw new Error(`gagal menghubungi YouTube: ${err.message}`);
      await sleep(500);
    }
  }
  const text = await res.text();
  if (!res.ok) throw new Error(`HTTP ${res.status} player API: ${text.slice(0, 120)}`);
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error(`respon player API bukan JSON: ${text.slice(0, 120)}`);
  }
  return data;
}

function allFormats(data) {
  const sd = data.streamingData || {};
  return [...(sd.formats || []), ...(sd.adaptiveFormats || [])];
}

function classify(f) {
  const mime = String(f.mimeType || '');
  const kind = mime.startsWith('audio/') ? 'audio' : 'video';
  const muxed = kind === 'video' && Boolean(f.audioQuality || f.audioChannels);
  const container = mime.startsWith('audio/mp4') || mime.startsWith('video/mp4') ? 'mp4'
    : mime.startsWith('audio/webm') || mime.startsWith('video/webm') ? 'webm' : 'other';
  const codecMatch = mime.match(/codecs="([^"]+)"/);
  return {
    itag: f.itag,
    type: muxed ? 'muxed' : kind,
    container,
    codec: codecMatch ? codecMatch[1] : null,
    quality: muxed ? (f.qualityLabel || f.quality) : (kind === 'audio' ? f.audioQuality : (f.qualityLabel || f.quality)),
    width: f.width || null,
    height: f.height || null,
    fps: f.fps || null,
    bitrate: f.bitrate || null,
    contentLength: f.contentLength ? Number(f.contentLength) : null,
    approxDurationMs: f.approxDurationMs ? Number(f.approxDurationMs) : null,
    hasAudio: muxed,
    directUrl: Boolean(f.url),
    signatureCipher: Boolean(f.signatureCipher),
    url: f.url || null,
  };
}

function summarizeFormats(fs) {
  const list = fs.map(classify);
  const video = list.filter((f) => f.type === 'video' && f.directUrl).map((f) => f.height).filter(Boolean);
  const muxed = list.filter((f) => f.type === 'muxed' && f.directUrl).map((f) => f.height).filter(Boolean);
  const audio = list.filter((f) => f.type === 'audio' && f.directUrl);
  return {
    total: list.length,
    direct: list.filter((f) => f.directUrl).length,
    videoHeights: [...new Set(video)].sort((a, b) => b - a),
    muxedHeights: [...new Set(muxed)].sort((a, b) => b - a),
    audioCount: audio.length,
    bestAudioBitrate: audio.length ? Math.max(...audio.map((f) => f.bitrate || 0)) : null,
  };
}

function captureTracks(data) {
  const tracks = data.captions?.playerCaptionsTracklistRenderer?.captionTracks || [];
  return tracks.map((t) => ({
    language: t.languageCode || null,
    kind: t.kind || 'manual',
    name: (t.name?.simpleText || (t.name?.runs || []).map((r) => r.text).join('')) || null,
    autoGenerated: t.kind === 'asr',
  }));
}

function extractMetadata(data, videoId) {
  const vd = data.videoDetails || {};
  const status = data.playabilityStatus || {};
  const thumbs = vd.thumbnail?.thumbnails || [];
  return {
    id: vd.videoId || videoId,
    title: vd.title || null,
    channel: vd.author || null,
    channelId: vd.channelId || null,
    durationSeconds: vd.lengthSeconds ? Number(vd.lengthSeconds) : null,
    viewCount: vd.viewCount ? Number(vd.viewCount) : null,
    keywords: vd.keywords || [],
    description: vd.shortDescription || null,
    isLive: Boolean(vd.isLiveContent),
    thumbnail: thumbs.length ? thumbs[thumbs.length - 1].url : `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
    playability: { status: status.status || null, reason: status.reason || null },
    captions: captureTracks(data),
  };
}

async function fetchOembed(videoId) {
  try {
    const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${videoId}`)}&format=json`, {
      headers: { 'User-Agent': clients[0].userAgent },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return null;
    const d = await res.json();
    return {
      id: videoId,
      title: d.title || null,
      channel: d.author_name || null,
      channelId: null,
      durationSeconds: null,
      viewCount: null,
      keywords: [],
      description: null,
      isLive: false,
      thumbnail: d.thumbnail_url || `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
      playability: { status: 'UNKNOWN', reason: null },
      captions: [],
      oembed: { provider: d.provider_name || 'YouTube', width: d.width || null, height: d.height || null },
    };
  } catch {
    return null;
  }
}

function buildGateError(videoId, tried, loginRequired, lastReason, opts) {
  const parts = [];
  if (loginRequired) {
    parts.push(`YouTube menolak permintaan (LOGIN_REQUIRED${lastReason ? `: ${lastReason}` : ''}) untuk video ${videoId}`);
    parts.push('coba client:<nama>, proxy:<url>, atau cookie:<cookie youtube> (cookie penuh dari browser yang login)');
  } else {
    parts.push(`tidak ada format dengan url langsung untuk video ${videoId}${lastReason ? ` (${lastReason})` : ''}`);
    if (opts.client) parts.push(`client dipaksa: ${opts.client}; coba tanpa client`);
  }
  parts.push(`dicoba: ${tried.map((t) => `${t.client}${t.status ? `=${t.status}` : t.error ? '=ERR' : ''}`).join(', ')}`);
  return parts.join('; ');
}

async function resolvePlayer(videoId, opts = {}) {
  const tried = [];
  let loginRequired = false;
  let lastReason = null;
  for (const client of pickClient(opts.client)) {
    let data;
    try {
      data = await playerRequest(videoId, client, opts);
    } catch (err) {
      tried.push({ client: client.name, error: err.message });
      continue;
    }
    const status = data.playabilityStatus || {};
    const fs = allFormats(data);
    const direct = fs.filter((f) => f.url);
    if (status.status === 'OK' && direct.length) {
      return { data, fs, client: client.name };
    }
    tried.push({
      client: client.name,
      status: status.status || null,
      reason: status.reason || null,
      formats: fs.length,
      direct: direct.length,
    });
    if (status.status === 'LOGIN_REQUIRED') {
      loginRequired = true;
      lastReason = status.reason || lastReason;
    } else if (status.reason) {
      lastReason = status.reason;
    }
  }
  return { error: buildGateError(videoId, tried, loginRequired, lastReason, opts) };
}

function cleanFormat(meta) {
  const { url, ...rest } = meta;
  return rest;
}

function pickVideo(fs, maxHeight) {
  const videos = fs
    .map((f) => ({ raw: f, meta: classify(f) }))
    .filter((x) => x.meta.directUrl && x.meta.type === 'video');
  if (!videos.length) return null;
  const within = videos.filter((x) => !maxHeight || (x.meta.height && x.meta.height <= maxHeight));
  const pool = within.length ? within : videos;
  pool.sort((a, b) => {
    const ah = a.meta.height || 0;
    const bh = b.meta.height || 0;
    if (ah !== bh) return bh - ah;
    const ac = a.meta.container === 'mp4' ? 1 : 0;
    const bc = b.meta.container === 'mp4' ? 1 : 0;
    if (ac !== bc) return bc - ac;
    return (b.meta.bitrate || 0) - (a.meta.bitrate || 0);
  });
  return pool[0];
}

function pickAudio(fs) {
  const audios = fs
    .map((f) => ({ raw: f, meta: classify(f) }))
    .filter((x) => x.meta.directUrl && x.meta.type === 'audio');
  if (!audios.length) return null;
  audios.sort((a, b) => {
    const ac = a.meta.container === 'mp4' ? 1 : 0;
    const bc = b.meta.container === 'mp4' ? 1 : 0;
    if (ac !== bc) return bc - ac;
    return (b.meta.bitrate || 0) - (a.meta.bitrate || 0);
  });
  return audios[0];
}

function pickMuxed(fs, maxHeight) {
  const muxed = fs
    .map((f) => ({ raw: f, meta: classify(f) }))
    .filter((x) => x.meta.directUrl && x.meta.type === 'muxed');
  if (!muxed.length) return null;
  const within = muxed.filter((x) => !maxHeight || (x.meta.height && x.meta.height <= maxHeight));
  const pool = within.length ? within : muxed;
  pool.sort((a, b) => (b.meta.height || 0) - (a.meta.height || 0) || (b.meta.bitrate || 0) - (a.meta.bitrate || 0));
  return pool[0];
}

function usage() {
  return [
    'Usage:',
    '  node youtube.js info <url|id>                    — metadata + ringkasan format',
    '  node youtube.js formats <url|id>                 — semua format + URL langsung',
    '  node youtube.js link <url|id> [opsi]             — URL video/audio siap pakai',
    '  node youtube.js help',
    '',
    'Opsi posisional:',
    '  quality:<n|best>   kualitas video (default best; mis. 720, 1080)',
    '  audio              ambil audio saja',
    '  itag:<n>           pilih format berdasarkan itag',
    '  client:<nama>      ANDROID_VR | IOS | VISIONOS | TVHTML5 | WEB | MWEB',
    '  proxy:<url>        proxy HTTP/S untuk request player',
    '  cookie:<cookie>    cookie header YouTube (untuk video yang kena bot check)',
    '  ua:<ua>            override User-Agent',
    '  timeout:<ms>       timeout request player (default 20000)',
    '',
    'Contoh:',
    '  node youtube.js info dQw4w9WgXcQ',
    '  node youtube.js link "https://youtu.be/dQw4w9WgXcQ"',
    '  node youtube.js link dQw4w9WgXcQ quality:720',
    '  node youtube.js link dQw4w9WgXcQ audio',
    '  node youtube.js link dQw4w9WgXcQ itag:18',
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
  const videoId = resolveVideoId(target);

  if (cmd === 'info') {
    const resolved = await resolvePlayer(videoId, opts);
    if (!resolved.data) {
      const oe = await fetchOembed(videoId);
      if (!oe) throw new Error(resolved.error);
      console.log(JSON.stringify({
        ok: true,
        author,
        mode: 'info',
        note: resolved.error,
        source: 'oembed',
        ...oe,
        formats: null,
      }, null, 2));
      return;
    }
    const data = resolved.data;
    console.log(JSON.stringify({
      ok: true,
      author,
      mode: 'info',
      source: `player:${resolved.client}`,
      ...extractMetadata(data, videoId),
      formats: summarizeFormats(resolved.fs),
    }, null, 2));
    return;
  }

  if (cmd === 'formats') {
    const resolved = await resolvePlayer(videoId, opts);
    if (!resolved.data) throw new Error(resolved.error);
    const data = resolved.data;
    const list = allFormats(data).map(classify);
    console.log(JSON.stringify({
      ok: true,
      author,
      mode: 'formats',
      source: `player:${resolved.client}`,
      video: { id: videoId, title: data.videoDetails?.title || null },
      count: list.length,
      formats: list,
    }, null, 2));
    return;
  }

  if (cmd === 'link') {
    if (opts.audio && opts.itag) throw new Error('audio dan itag tidak bisa digabung');
    const resolved = await resolvePlayer(videoId, opts);
    if (!resolved.data) throw new Error(resolved.error);
    const data = resolved.data;
    const fsList = resolved.fs;
    const meta = extractMetadata(data, videoId);

    const qualityArg = String(opts.quality || 'best').toLowerCase();
    const maxHeight = qualityArg === 'best' ? null : parseInt(qualityArg, 10);
    if (qualityArg !== 'best' && (!Number.isInteger(maxHeight) || maxHeight <= 0)) {
      throw new Error(`quality tidak valid: ${opts.quality} (pakai best atau angka tinggi, mis. 720)`);
    }

    let videoPick = null;
    let audioPick = null;
    let mode;

    if (opts.audio) {
      audioPick = pickAudio(fsList);
      if (!audioPick) throw new Error('tidak ada format audio langsung (url) untuk video ini');
      mode = 'audio';
    } else if (opts.itag) {
      const itag = Number(opts.itag);
      if (!Number.isInteger(itag)) throw new Error(`itag tidak valid: ${opts.itag}`);
      const found = fsList.find((f) => Number(f.itag) === itag);
      if (!found) throw new Error(`itag ${itag} tidak ada di daftar format`);
      const wrapped = { raw: found, meta: classify(found) };
      if (!wrapped.meta.directUrl) throw new Error(`itag ${itag} tidak punya url langsung (signatureCipher/URL tidak tersedia)`);
      if (wrapped.meta.type === 'video') {
        videoPick = wrapped;
        audioPick = pickAudio(fsList);
        mode = audioPick ? 'adaptive' : 'video';
      } else {
        audioPick = wrapped;
        if (wrapped.meta.type === 'muxed') videoPick = wrapped;
        mode = wrapped.meta.type === 'muxed' ? 'muxed' : 'video';
      }
    } else {
      const video = pickVideo(fsList, maxHeight);
      const muxed = pickMuxed(fsList, maxHeight);
      const audio = pickAudio(fsList);
      const videoHeight = video?.meta.height || 0;
      const muxedHeight = muxed?.meta.height || 0;
      if (video && audio && (!muxed || videoHeight > muxedHeight || maxHeight)) {
        videoPick = video;
        audioPick = audio;
        mode = 'adaptive';
      } else if (muxed) {
        videoPick = muxed;
        mode = 'muxed';
      } else if (video) {
        videoPick = video;
        audioPick = audio;
        mode = audioPick ? 'adaptive' : 'video';
      }
      if (!videoPick) throw new Error('tidak ada format yang bisa diambil (semua tanpa url langsung)');
    }

    const videoOut = videoPick
      ? { ...cleanFormat(videoPick.meta), url: videoPick.raw.url }
      : null;
    const audioOut = audioPick
      ? { ...cleanFormat(audioPick.meta), url: audioPick.raw.url }
      : null;

    console.log(JSON.stringify({
      ok: true,
      author,
      mode: 'link',
      source: `player:${resolved.client}`,
      video: {
        id: meta.id,
        title: meta.title,
        channel: meta.channel,
        durationSeconds: meta.durationSeconds,
      },
      selection: mode,
      needsMerge: mode === 'adaptive',
      mergeHint: mode === 'adaptive'
        ? 'video-only + audio terpisah; gabung dengan ffmpeg -i video -i audio -c copy out'
        : null,
      videoFormat: videoOut,
      audioFormat: audioOut,
      videoUrl: videoOut ? videoOut.url : null,
      audioUrl: audioOut ? audioOut.url : null,
      url: mode === 'adaptive'
        ? (videoOut ? videoOut.url : null)
        : (audioOut ? audioOut.url : (videoOut ? videoOut.url : null)),
    }, null, 2));
    return;
  }

  throw new Error(`perintah tidak dikenal: ${cmd} (pakai help)`);
}

main().catch((err) => fail(err.message));
