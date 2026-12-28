/*
Nama : Spotify Downloader
Creator : ZarOfficial
Base : https://spotdl(.)cc 
Sumber : https://whatsapp.com/channel/0029VbEvcAm8KMqoItJ4Rn3N
Note : engror? Info aja nnti di sekrep ulang
*/

const BASE_URL = 'https://spotdl.cc';

const BASE_HEADERS = {
  'accept': '*/*',
  'accept-language': 'en-US,en;q=0.9,id;q=0.8',
  'referer': `${BASE_URL}/`,
  'sec-ch-ua': '"Google Chrome";v="159", "Not/A)Brand";v="8", "Chromium";v="159"',
  'sec-ch-ua-mobile': '?1',
  'sec-ch-ua-platform': '"Android"',
  'sec-fetch-dest': 'empty',
  'sec-fetch-mode': 'cors',
  'sec-fetch-site': 'same-origin',
  'user-agent': 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Mobile Safari/537.36'
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function parseJsonResponse(res, stepName) {
  const raw = await res.text();
  if (!res.ok) {
    throw new Error(`[${stepName}] HTTP ${res.status}: ${raw.slice(0, 200)}`);
  }
  try {
    return JSON.parse(raw);
  } catch {
    throw new Error(`[${stepName}] Response bukan JSON valid: ${raw.slice(0, 200)}`);
  }
}

async function getTrackInfo(spotifyUrl) {
  if (!spotifyUrl || typeof spotifyUrl !== 'string') {
    throw new Error('URL Spotify wajib diisi.');
  }

  const res = await fetch(`${BASE_URL}/api/info`, {
    method: 'POST',
    headers: {
      ...BASE_HEADERS,
      'origin': BASE_URL,
      'content-type': 'application/json'
    },
    body: JSON.stringify({ url: spotifyUrl.trim() })
  });

  const info = await parseJsonResponse(res, 'INFO');
  if (!info.id || !info.title) {
    throw new Error('Info lagu tidak ditemukan atau format response berubah.');
  }

  return info;
}

async function createDownloadJob(info, bitrate = '320') {
  const res = await fetch(`${BASE_URL}/api/download/track`, {
    method: 'POST',
    headers: {
      ...BASE_HEADERS,
      'origin': BASE_URL,
      'content-type': 'application/json'
    },
    body: JSON.stringify({
      title: info.title,
      artist: info.artist,
      album: info.album,
      cover_url: info.cover_url,
      id: info.id,
      duration_ms: info.duration_ms,
      bitrate: String(bitrate),
      background: true
    })
  });

  return parseJsonResponse(res, 'CREATE_JOB');
}

async function checkJobStatus(jobId) {
  const res = await fetch(
    `${BASE_URL}/api/download/track/status?job_id=${encodeURIComponent(jobId)}`,
    {
      method: 'GET',
      headers: {
        ...BASE_HEADERS,
        'cache-control': 'no-cache',
        'pragma': 'no-cache'
      }
    }
  );

  return parseJsonResponse(res, 'STATUS');
}

/**
 * Flow: POST /api/info -> POST /api/download/track -> GET status polling -> Full /api/file/... URL
 * @param {string} spotifyUrl - URL track Spotify
 * @param {object} [options]
 * @param {string|number} [options.bitrate='320'] - Bitrate MP3
 * @param {number} [options.pollInterval=3000] - Jeda polling (ms)
 * @param {number} [options.maxAttempts=80] - Batas percobaan (80 x 3s = 4 menit)
 * @param {function} [options.onProgress] - Callback opsional tiap kali cek status
 */
async function spotifyDl(spotifyUrl, options = {}) {
  const {
    bitrate = '320',
    pollInterval = 3000,
    maxAttempts = 80,
    onProgress
  } = options;

  // 1. Ambil metadata lagu
  const info = await getTrackInfo(spotifyUrl);
  if (info.type && info.type !== 'track') {
    throw new Error(`Tipe "${info.type}" belum didukung oleh endpoint /api/download/track.`);
  }

  // 2. Buat job download
  const job = await createDownloadJob(info, bitrate);
  let finalData = null;

  if (job.status === 'ready' && job.download_url) {
    finalData = job;
  } else {
    if (!job.job_id) {
      throw new Error(`Gagal mendapatkan job_id: ${JSON.stringify(job)}`);
    }

    // 3. Polling status sampai "ready"
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      await sleep(pollInterval);

      const statusRes = await checkJobStatus(job.job_id);
      if (typeof onProgress === 'function') {
        onProgress({ attempt, maxAttempts, status: statusRes.status, job_id: job.job_id });
      }

      if (statusRes.status === 'ready' && statusRes.download_url) {
        finalData = statusRes;
        break;
      }

      if (statusRes.status === 'failed' || statusRes.status === 'error') {
        throw new Error(statusRes.message || statusRes.error || `Job gagal diproses (${statusRes.status}).`);
      }
    }

    if (!finalData) {
      throw new Error(`Timeout: convert lagu melewati ${(pollInterval * maxAttempts) / 1000} detik.`);
    }
  }

  // 4. Gabungkan path relatif (/api/file/...) jadi URL utuh
  const fullDownloadUrl = new URL(finalData.download_url, BASE_URL).href;

  return {
    status: true,
    creator: 'ZarOfficial',
    result: {
      type: info.type,
      id: info.id,
      title: info.title,
      artist: info.artist,
      artists: info.artists,
      album: info.album,
      duration: info.duration,
      duration_ms: info.duration_ms,
      cover_url: info.cover_url,
      audio_preview_url: info.audio_preview_url,
      spotify_url: info.spotify_url,
      search_query: info.search_query,
      bitrate: String(bitrate),
      job_id: job.job_id || null,
      filename: finalData.filename || `${info.artist} - ${info.title}.mp3`,
      download_path: finalData.download_url,
      download_url: fullDownloadUrl
    }
  };
}

module.exports = {
  spotifyDl,
  getTrackInfo,
  createDownloadJob,
  checkJobStatus
};