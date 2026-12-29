/**
▸ 𝗡𝗮𝗺𝗲 : ssstik.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://ssstik.io
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- download
**/

const baseUrl = 'https://ssstik.io'
const pagePath = '/id'
const locale = 'id'
const userAgent = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36'
const timeoutMs = 15000

const namedEntities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

function decodeEntities(text) {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (match, code) => {
    if (code[0] === '#') {
      const hex = code[1].toLowerCase() === 'x'
      const value = parseInt(hex ? code.slice(2) : code.slice(1), hex ? 16 : 10)
      return Number.isFinite(value) ? String.fromCodePoint(value) : match
    }
    return namedEntities[code.toLowerCase()] ?? match
  })
}

function cleanText(html) {
  return decodeEntities(html.replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
}

function attr(tag, name) {
  const match = tag.match(new RegExp(`\\b${name}\\s*=\\s*"([^"]*)"`, 'i'))
  return match ? match[1] : ''
}

function extractUrlFromStyle(style) {
  const match = style.match(/url\(\s*['"]?([^'")]+)['"]?\s*\)/i)
  return match ? match[1] : ''
}

function parseMedia(html) {
  const media = { video: null, videoHd: null, mp3: null, slides: [] }
  for (const [tag] of html.matchAll(/<a\b[^>]*>/gi)) {
    const href = attr(tag, 'href')
    if (!href) continue
    const classes = attr(tag, 'class').split(/\s+/)
    if (classes.includes('slide')) media.slides.push(href)
    else if (classes.includes('music') || classes.includes('ssr-btn-mp3')) media.mp3 = media.mp3 || href
    else if (classes.includes('without_watermark_hd')) media.videoHd = media.videoHd || href
    else if (classes.includes('without_watermark')) media.video = media.video || href
  }
  return media
}

function parseResult(html) {
  const media = parseMedia(html)
  const author = html.match(/<div class="ssr-author"[^>]*>[\s\S]*?<h2>([\s\S]*?)<\/h2>/i)
  const caption = html.match(/<p class="ssr-caption">([\s\S]*?)<\/p>/i)
  const duration = html.match(/<span class="ssr-dur">([\s\S]*?)<\/span>/i)
  const statsBlock = html.match(/<div class="ssr-stats">([\s\S]*?)<\/div>/i)
  const statValues = statsBlock ? [...statsBlock[1].matchAll(/<span>([\s\S]*?)<\/span>/gi)].map((m) => cleanText(m[1])) : []

  let avatar = ''
  for (const [tag] of html.matchAll(/<img\b[^>]*>/gi)) {
    if (attr(tag, 'class').split(/\s+/).includes('ssr-ava')) { avatar = attr(tag, 'src'); break }
  }
  if (!avatar) {
    const ring = html.match(/<span class="ssr-ring">\s*<img\b[^>]*>/i)
    if (ring) avatar = attr(ring[0], 'src')
  }

  let cover = ''
  for (const [tag] of html.matchAll(/<div\b[^>]*>/gi)) {
    const classes = attr(tag, 'class').split(/\s+/)
    if (classes.includes('ssr-poster') || classes.includes('ssr-thumb')) {
      cover = extractUrlFromStyle(attr(tag, 'style'))
      if (cover) break
    }
  }

  const result = {
    type: media.slides.length ? 'slides' : 'video',
    author: author ? cleanText(author[1]) : null,
    caption: caption ? cleanText(caption[1]) : null,
    duration: duration ? cleanText(duration[1]) : null
  }
  if (statValues.length) {
    result.stats = { likes: statValues[0] ?? null, comments: statValues[1] ?? null, shares: statValues[2] ?? null }
  }
  if (cover) result.cover = cover
  if (avatar) result.avatar = avatar
  if (media.video) result.video = media.video
  if (media.videoHd) result.videoHd = media.videoHd
  if (media.mp3) result.mp3 = media.mp3
  if (media.slides.length) result.slides = media.slides
  if (!result.video && !result.videoHd && !result.mp3 && !result.slides.length) throw new Error('media tidak ditemukan')
  return result
}

function errorText(html) {
  return cleanText(html.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi, ' '))
}

async function download(url) {
  if (!url) throw new Error('url wajib diisi')
  const input = String(url).trim()
  if (!/^https?:\/\/\S+$/i.test(input)) throw new Error('url tidak valid')
  const pageRes = await fetch(new URL(pagePath, baseUrl), { headers: { 'user-agent': userAgent }, signal: AbortSignal.timeout(timeoutMs) })
  if (!pageRes.ok) throw new Error(`HTTP ${pageRes.status}`)
  const page = await pageRes.text()
  const tt = page.match(/s_tt\s*=\s*['"]([^'"]*)['"]/)?.[1]
  const furl = page.match(/s_furl\s*=\s*['"]([^'"]*)['"]/)?.[1] || 'abc'
  if (!tt) throw new Error('token tt tidak ditemukan')

  const body = new URLSearchParams({ id: input, locale, tt })
  const res = await fetch(new URL(`/${furl}?url=dl`, baseUrl), {
    method: 'POST',
    headers: {
      'user-agent': userAgent,
      'content-type': 'application/x-www-form-urlencoded',
      'hx-request': 'true',
      'hx-target': 'target',
      'hx-current-url': new URL(pagePath, baseUrl).href,
      'hx-trigger': '_gcaptcha_pt',
      origin: baseUrl,
      referer: new URL(pagePath, baseUrl).href
    },
    body,
    signal: AbortSignal.timeout(timeoutMs)
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const html = await res.text()
  const trigger = res.headers.get('hx-trigger') || ''
  if (!trigger.startsWith('ssssuccess')) throw new Error(errorText(html) || trigger || 'gagal')
  return parseResult(html)
}

const commands = { download }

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
