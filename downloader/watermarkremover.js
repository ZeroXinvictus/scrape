/**
▸ 𝗡𝗮𝗺𝗲 : watermarkremover.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://tiktok-video-no-watermark2.p.rapidapi.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- info
- download
**/

const fs = require('fs')
const path = require('path')

const baseUrl = 'https://tiktok-video-no-watermark2.p.rapidapi.com/'
const rapidApiKey = '87e5d5c53fmsh440dc3cffafb83fp108581jsn78489ea4faa9'
const rapidApiHost = 'tiktok-video-no-watermark2.p.rapidapi.com'
const timeoutMs = 30000

function parseArgs(args) {
  const opts = { hd: false, out: 'watermarkremover-out', name: null }
  const positional = []
  for (const arg of args) {
    if (arg === 'hd' || arg === 'hd:1') opts.hd = true
    else if (arg === 'hd:0') opts.hd = false
    else if (arg.startsWith('out:')) opts.out = arg.slice(4)
    else if (arg.startsWith('name:')) opts.name = arg.slice(5)
    else positional.push(arg)
  }
  return { positional, opts }
}

function validateUrl(url) {
  if (!url) throw new Error('url wajib diisi')
  const input = String(url).trim()
  if (!/^https?:\/\/\S+$/i.test(input)) throw new Error('url tidak valid')
  return input
}

async function fetchData(url, hd) {
  const input = validateUrl(url)
  const res = await fetch(baseUrl, {
    method: 'POST',
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      'x-rapidapi-key': rapidApiKey,
      'x-rapidapi-host': rapidApiHost
    },
    body: new URLSearchParams({ url: input, hd: hd ? '1' : '0' }),
    signal: AbortSignal.timeout(timeoutMs)
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const json = await res.json()
  if (json.code !== 0 || !json.data) throw new Error(json.msg || `kode ${json.code}`)
  return json.data
}

function normalize(data) {
  const author = data.author || {}
  const music = data.music_info || {}
  return {
    id: data.id ?? null,
    awemeId: data.aweme_id ?? null,
    region: data.region ?? null,
    title: data.title ?? null,
    duration: data.duration ?? null,
    createTime: data.create_time ?? null,
    cover: data.cover ?? null,
    originCover: data.origin_cover ?? null,
    dynamicCover: data.ai_dynamic_cover ?? null,
    video: data.play ?? null,
    videoWatermark: data.wmplay ?? null,
    size: data.size ?? null,
    sizeWatermark: data.wm_size ?? null,
    music: data.music ?? null,
    musicInfo: {
      id: music.id ?? null,
      title: music.title ?? null,
      author: music.author ?? null,
      album: music.album ?? null,
      duration: music.duration ?? null,
      cover: music.cover ?? null,
      play: music.play ?? null
    },
    author: {
      id: author.id ?? null,
      uniqueId: author.unique_id ?? null,
      nickname: author.nickname ?? null,
      avatar: author.avatar ?? null
    },
    stats: {
      play: data.play_count ?? null,
      digg: data.digg_count ?? null,
      comment: data.comment_count ?? null,
      share: data.share_count ?? null,
      download: data.download_count ?? null,
      collect: data.collect_count ?? null
    }
  }
}

async function info(url, ...args) {
  const { opts } = parseArgs(args)
  const data = await fetchData(url, opts.hd)
  return normalize(data)
}

function safeName(value) {
  return String(value).replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').replace(/\s+/g, ' ').trim().slice(0, 100) || 'video'
}

async function download(url, ...args) {
  const { opts } = parseArgs(args)
  const data = await fetchData(url, opts.hd)
  const media = data.play || data.wmplay
  if (!media) throw new Error('url video tidak ditemukan')
  const outDir = path.resolve(opts.out)
  fs.mkdirSync(outDir, { recursive: true })
  const baseName = safeName(opts.name || data.id || Date.now())
  const file = path.join(outDir, `${baseName.replace(/\.mp4$/i, '')}.mp4`)
  const res = await fetch(media, { signal: AbortSignal.timeout(120000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const buffer = Buffer.from(await res.arrayBuffer())
  fs.writeFileSync(file, buffer)
  return {
    file,
    bytes: buffer.length,
    hd: opts.hd,
    video: media,
    meta: normalize(data)
  }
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
