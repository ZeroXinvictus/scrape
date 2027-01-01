/**
▸ 𝗡𝗮𝗺𝗲 : ytdlp.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://ytdlp.online
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : untuk menampilkan format, info video, dan mengunduh media lewat web yt-dlp
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- info
- formats
- download
**/

const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

const baseUrl = 'https://ytdlp.online'
const userAgent = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36'

function jobId() {
  return crypto.randomUUID ? crypto.randomUUID() : `job-${Date.now()}`
}

function buildCommand(args, url) {
  return ['yt-dlp', ...args, '-o', '%(title)s.%(ext)s', url].join(' ')
}

function streamUrl(command, source = 'index') {
  const params = new URLSearchParams({
    command,
    job_id: jobId(),
    lang_code: 'id',
    source
  })
  return new URL(`/api/v1/stream?${params}`, baseUrl)
}

function cleanText(line) {
  return line
    .replace(/<[^>]+>/g, '')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim()
}

async function runStream(command) {
  const res = await fetch(streamUrl(command), {
    headers: {
      'user-agent': userAgent,
      accept: 'text/event-stream',
      referer: `${baseUrl}/id/`
    },
    signal: AbortSignal.timeout(120000)
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const body = await res.text()
  const lines = []
  const events = []
  for (const block of body.split('\n\n')) {
    const trimmed = block.trim()
    if (!trimmed) continue
    const event = trimmed.match(/^event: (.+)$/m)?.[1] ?? 'message'
    const data = trimmed.split('\n').filter(x => x.startsWith('data: ')).map(x => x.slice(6)).join('\n')
    if (event === 'close') {
      try { events.push(JSON.parse(data)) } catch { events.push({ raw: data }) }
      continue
    }
    if (!data) continue
    const text = cleanText(data)
    if (text) lines.push(text)
  }
  return { lines, events, raw: body }
}

function parseFileLink(body) {
  const match = body.match(/href="([^"]*\/api\/v1\/file\/[^"]*)"/)
  if (!match) return null
  const raw = match[1].replace(/&amp;/g, '&')
  const name = decodeURIComponent(raw.split('/api/v1/file/')[1] ?? '')
  return { url: new URL(raw, baseUrl).href, filename: name }
}

function extractInfo(lines) {
  const joined = lines.join('\n')
  const id = joined.match(/\[info\] ([^:\s]+):/)?.[1] ?? joined.match(/Extracting URL: .*[?&]v=([\w-]+)/)?.[1] ?? null
  const destination = joined.match(/to "(.+)"/)?.[1] ?? null
  return { id, destination, formatCount: lines.filter(x => /^\d+\s+\w+\s+/.test(x)).length }
}

async function formats(url) {
  if (!url) throw new Error('url wajib diisi')
  const { lines } = await runStream(buildCommand(['-F'], url))
  const rows = lines.filter(x => /^\d+\s+\w+\s+/.test(x))
  if (!rows.length) throw new Error(lines.find(x => /Premium|keanggotaan|tidak didukung/i.test(x)) ?? 'format tidak ditemukan')
  return {
    ...extractInfo(lines),
    count: rows.length,
    formats: rows.map(row => {
      const [id, ext, ...rest] = row.split(/\s+/)
      const resolution = rest.find(x => /^\d+x\d+$/.test(x))
      const audioOnly = /audio only/.test(row)
      return { id, ext, resolution: resolution ?? (audioOnly ? 'audio only' : 'unknown') }
    })
  }
}

async function info(url) {
  if (!url) throw new Error('url wajib diisi')
  const { lines } = await runStream(buildCommand(['-j'], url))
  const jsonLine = lines.find(x => x.startsWith('{') && x.endsWith('}'))
  if (!jsonLine) {
    const note = lines.find(x => /Premium|keanggotaan|tidak didukung/i.test(x))
    throw new Error(note ?? 'metadata tidak ditemukan')
  }
  const parsed = JSON.parse(jsonLine)
  const pick = (list, keys) => list.map(item => Object.fromEntries(keys.map(k => [k, item[k] ?? null])))
  return {
    id: parsed.id ?? null,
    title: parsed.title ?? null,
    uploader: parsed.uploader ?? null,
    channel: parsed.channel ?? null,
    duration: parsed.duration ?? null,
    viewCount: parsed.view_count ?? null,
    likeCount: parsed.like_count ?? null,
    uploadDate: parsed.upload_date ?? null,
    thumbnail: parsed.thumbnail ?? null,
    description: parsed.description ?? null,
    webpageUrl: parsed.webpage_url ?? null,
    formatCount: parsed.formats?.length ?? 0,
    formats: pick(parsed.formats ?? [], ['format_id', 'ext', 'resolution', 'fps', 'vcodec', 'acodec', 'abr', 'vbr', 'filesize', 'format_note']),
    subtitles: Object.keys(parsed.subtitles ?? {})
  }
}

async function download(url, formatArg, outputArg) {
  if (!url) throw new Error('url wajib diisi')
  const selector = typeof formatArg === 'string' && formatArg ? formatArg : 'bestaudio'
  const outDir = typeof outputArg === 'string' && outputArg ? outputArg : '.'
  const { lines, raw, events } = await runStream(buildCommand(['-f', selector], url))
  const link = parseFileLink(raw)
  if (!link) {
    const note = lines.find(x => /Premium|keanggotaan|tidak didukung/i.test(x))
    throw new Error(note ?? 'gagal mengunduh: tautan file tidak ditemukan')
  }
  const res = await fetch(link.url, {
    headers: { 'user-agent': userAgent, referer: `${baseUrl}/id/` },
    redirect: 'follow',
    signal: AbortSignal.timeout(180000)
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const buffer = Buffer.from(await res.arrayBuffer())
  fs.mkdirSync(outDir, { recursive: true })
  const filename = path.basename(link.filename)
  const filePath = path.join(outDir, filename)
  fs.writeFileSync(filePath, buffer)
  return {
    title: filename,
    format: selector,
    path: filePath,
    size: buffer.length,
    contentType: res.headers.get('content-type'),
    events
  }
}

const commands = { info, formats, download }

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
