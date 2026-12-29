/**
▸ 𝗡𝗮𝗺𝗲 : instagram.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://www.instagram.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
✦ 𝗡𝗼𝘁𝗲 : Halaman post publik (`/<p|reel>/<shortcode>/`) baru mengembalikan data kalau header mirip browser
  lengkap (`Accept`, `Sec-Fetch-*`). Data ada di `<script type="application/json" data-sjs>` →
  `xig_polaris_media.if_not_gated_logged_out` (`image_versions2.candidates`, `video_versions[]`,
  `video_dash_manifest`, `carousel_media[]`). Tanpa login, tanpa dependensi npm. Jangan hapus wm

*𝗙𝗶𝘁𝘂𝗿 :*
- info <url>                 — metadata post (author, caption, tipe, statistik, musik)
- download <url>             — metadata + semua URL media langsung (video, audio, kualitas video, gambar, slide carousel)
- output JSON rapi
**/

const baseUrl = 'https://www.instagram.com'
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
const timeoutMs = 15000
const browserHeaders = {
  'user-agent': userAgent,
  accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
  'accept-language': 'en-US,en;q=0.9',
  'sec-ch-ua': '"Chromium";v="126", "Not)A;Brand";v="24", "Google Chrome";v="126"',
  'sec-ch-ua-mobile': '?0',
  'sec-ch-ua-platform': '"Windows"',
  'sec-fetch-dest': 'document',
  'sec-fetch-mode': 'navigate',
  'sec-fetch-site': 'none',
  'sec-fetch-user': '?1',
  'upgrade-insecure-requests': '1'
}

function parseShortcode(input) {
  if (!input) throw new Error('url wajib diisi')
  const text = String(input).trim()
  if (/^[A-Za-z0-9_-]{9,}$/.test(text)) return text
  if (!/^https?:\/\//i.test(text)) throw new Error('url tidak valid')
  if (/instagram\.com\/(?:stories|highlights)\//i.test(text)) throw new Error('story/highlight Instagram butuh login, tidak didukung tanpa session')
  const match = text.match(/instagram\.com\/(?:[^/]+\/)?(?:p|reel|reels|tv)\/([A-Za-z0-9_-]+)/i)
    || text.match(/instagr\.am\/(?:p|reel|tv)\/([A-Za-z0-9_-]+)/i)
  if (!match) throw new Error('url post Instagram tidak valid')
  return match[1]
}

function collectMedia(node, found) {
  if (!node || typeof node !== 'object') return
  if (Array.isArray(node)) {
    for (const item of node) collectMedia(item, found)
    return
  }
  if (node.xig_polaris_media) found.push(node.xig_polaris_media)
  for (const value of Object.values(node)) collectMedia(value, found)
}

function extractMedia(html, shortcode) {
  const found = []
  for (const match of html.matchAll(/<script\b[^>]*\bdata-sjs\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    if (!/type\s*=\s*["']application\/json["']/i.test(match[0].slice(0, match[0].indexOf('>')))) continue
    try {
      collectMedia(JSON.parse(match[1]), found)
    } catch {}
  }
  for (const raw of found) {
    const media = raw.if_not_gated_logged_out || raw
    if (!media || media.code !== shortcode) continue
    if (!media.pk || !media.user) continue
    return media
  }
  throw new Error('post tidak ditemukan atau tidak dapat diakses')
}

function bestImage(item) {
  const candidates = item?.image_versions2?.candidates || []
  if (!candidates.length) return item?.display_uri || null
  return [...candidates].sort((a, b) => (b.width || 0) * (b.height || 0) - (a.width || 0) * (a.height || 0))[0].url || null
}

function videoList(item) {
  const seen = new Set()
  const list = []
  for (const version of item?.video_versions || []) {
    if (!version?.url || seen.has(version.url)) continue
    seen.add(version.url)
    list.push({ type: version.type ?? null, url: version.url })
  }
  return list
}

function attr(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i'))
  return match ? match[1] : ''
}

function decodeEntities(text) {
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
}

function parseDash(manifest) {
  const result = { audios: [], videoQualities: [] }
  if (!manifest) return result
  for (const set of manifest.match(/<AdaptationSet\b[\s\S]*?<\/AdaptationSet>/gi) || []) {
    const setTag = set.match(/<AdaptationSet\b[^>]*>/i)?.[0] || ''
    const contentType = attr(setTag, 'contentType')
    if (contentType !== 'audio' && contentType !== 'video') continue
    for (const rep of set.match(/<Representation\b[\s\S]*?<\/Representation>/gi) || []) {
      const repTag = rep.match(/<Representation\b[^>]*>/i)?.[0] || ''
      const baseUrlMatch = rep.match(/<BaseURL>([\s\S]*?)<\/BaseURL>/i)
      if (!baseUrlMatch) continue
      const entry = {
        url: decodeEntities(baseUrlMatch[1].trim()),
        codecs: attr(repTag, 'codecs') || null,
        mimeType: attr(repTag, 'mimeType') || null,
        bandwidth: Number(attr(repTag, 'bandwidth')) || null,
        sizeBytes: Number(attr(repTag, 'FBContentLength')) || null
      }
      if (contentType === 'audio') {
        result.audios.push(entry)
      } else {
        result.videoQualities.push({
          quality: attr(repTag, 'FBQualityLabel') || null,
          width: Number(attr(repTag, 'width')) || null,
          height: Number(attr(repTag, 'height')) || null,
          ...entry
        })
      }
    }
  }
  result.audios.sort((a, b) => (b.bandwidth || 0) - (a.bandwidth || 0))
  result.videoQualities.sort((a, b) => (b.height || 0) - (a.height || 0) || (b.bandwidth || 0) - (a.bandwidth || 0))
  return result
}

function attachMedia(item, target) {
  const videos = videoList(item)
  if (videos.length) {
    target.video = videos[0].url
    target.videos = videos
  }
  const dash = parseDash(item.video_dash_manifest)
  if (dash.audios.length) {
    const { url, ...audioInfo } = dash.audios[0]
    target.audio = url
    target.audioInfo = audioInfo
  }
  if (dash.videoQualities.length) target.videoQualities = dash.videoQualities
  return target
}

function musicInfo(item) {
  const asset = item?.clips_metadata?.music_info?.music_asset_info
  if (!asset) return null
  return { title: asset.title ?? null, artist: asset.display_artist ?? null }
}

function summarize(item, shortcode) {
  const user = item.user || {}
  const info = {
    type: item.media_type === 8 ? 'carousel' : item.media_type === 2 ? 'video' : 'image',
    shortcode,
    url: `${baseUrl}/p/${shortcode}/`,
    pk: item.pk || null,
    author: {
      username: user.username || null,
      fullName: user.full_name || null,
      verified: Boolean(user.is_verified),
      private: Boolean(user.is_private),
      avatar: user.profile_pic_url || user.profile_image_uri || null,
      profileUrl: user.username ? `${baseUrl}/${user.username}/` : null
    },
    caption: item.caption?.text ?? null,
    takenAt: item.taken_at ? new Date(item.taken_at * 1000).toISOString() : null,
    timestamp: item.taken_at ?? null,
    width: item.original_width ?? null,
    height: item.original_height ?? null,
    stats: {
      likes: item.like_count ?? null,
      comments: item.comment_count ?? null
    },
    thumbnail: bestImage(item)
  }
  const music = musicInfo(item)
  if (music) info.music = music
  return info
}

async function loadPost(input) {
  const shortcode = parseShortcode(input)
  const res = await fetch(`${baseUrl}/p/${shortcode}/`, {
    headers: browserHeaders,
    signal: AbortSignal.timeout(timeoutMs)
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const html = await res.text()
  const item = extractMedia(html, shortcode)
  return { shortcode, item }
}

async function info(url) {
  const { shortcode, item } = await loadPost(url)
  return summarize(item, shortcode)
}

async function download(url) {
  const { shortcode, item } = await loadPost(url)
  const result = summarize(item, shortcode)
  if (result.type === 'carousel') {
    result.slides = (item.carousel_media || []).map((slide) => {
      if (slide.media_type === 2) {
        return attachMedia(slide, { type: 'video', thumbnail: bestImage(slide) })
      }
      return { type: 'image', image: bestImage(slide) }
    })
  } else if (result.type === 'video') {
    attachMedia(item, result)
  } else {
    result.image = bestImage(item)
  }
  return result
}

const commands = { info, download }

async function main([command, ...args]) {
  if (!Object.hasOwn(commands, command)) throw new Error(`pakai: ${Object.keys(commands).join(', ')}`)
  const result = await commands[command](...args)
  console.log(JSON.stringify({ status: true, result }, null, 2))
}

if (require.main === module) {
  main(process.argv.slice(2)).catch(error => {
    console.log(JSON.stringify({ status: false, message: error.message }, null, 2))
    process.exitCode = 1
  })
}

module.exports = commands
