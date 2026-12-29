/**
▸ 𝗡𝗮𝗺𝗲 : x.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://x.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : scraper pencarian X/Twitter lewat Nitter: tweet, penulis, teks, media, statistik, pagination
✦ 𝗡𝗼𝘁𝗲 : Pencarian X/Twitter lewat frontend Nitter xcopy.uk karena x.com/search butuh login; error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- search
**/

const baseUrl = 'https://x.com'
const nitterUrl = 'https://xcopy.uk'
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const filters = ['tweets', 'top', 'media']

async function request(url) {
  let lastError
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'user-agent': userAgent,
          'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
          'accept-language': 'en-US,en;q=0.9'
        },
        signal: AbortSignal.timeout(30000)
      })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.text()
    } catch (error) {
      lastError = error
      if (attempt < 3) await new Promise(resolve => setTimeout(resolve, 1500 * attempt))
    }
  }
  throw lastError
}

function decodeEntities(text) {
  return String(text || '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&hellip;/g, '…')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

function textOf(html) {
  return decodeEntities(String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function parseCount(value) {
  const raw = String(value || '').trim().replace(/,/g, '')
  if (!raw) return 0
  const match = raw.match(/^([\d.]+)\s*([KMB])?$/i)
  if (!match) return 0
  const multipliers = { k: 1000, m: 1000000, b: 1000000000 }
  return Math.round(Number(match[1]) * (multipliers[String(match[2] || '').toLowerCase()] || 1))
}

function parseTweet(block) {
  const linkMatch = block.match(/<a class="tweet-link" href="([^"]+)"/) || block.match(/href="(\/[^"]+\/status\/\d+)/)
  if (!linkMatch) return null
  const href = decodeEntities(linkMatch[1]).replace(/#m$/, '')
  let pathname
  try {
    pathname = new URL(href, nitterUrl).pathname
  } catch {
    return null
  }
  const parts = pathname.split('/').filter(Boolean)
  const username = decodeEntities((block.match(/data-username="([^"]*)"/) || [])[1] || parts[0] || '') || null
  const fullname = decodeEntities((block.match(/<a class="fullname"[^>]*title="([^"]*)"/) || [])[1] || '').trim() || null
  const displayUsername = decodeEntities((block.match(/<a class="username"[^>]*title="@([^"]*)"/) || [])[1] || username || '').trim() || null
  const avatar = decodeEntities((block.match(/<img class="avatar[^"]*" src="([^"]+)"/) || [])[1] || '') || null
  const dateTitle = decodeEntities((block.match(/<span class="tweet-date">[\s\S]*?<a[^>]*title="([^"]*)"/) || [])[1] || '').trim()
  const date = dateTitle ? new Date(dateTitle.replace(/\s*·\s*/, ' ')) : null
  const createdAt = date && !Number.isNaN(date.getTime()) ? date.toISOString() : null
  const contentMatch = block.match(/<div class="tweet-content media-body"[^>]*>([\s\S]*?)<\/div>/)
  const text = contentMatch ? textOf(contentMatch[1]) : ''
  const stats = { replies: 0, retweets: 0, likes: 0, views: 0 }
  for (const match of block.matchAll(/<div class="icon-container">\s*<span class="icon-([a-z-]+)"[^>]*><\/span>([\s\S]*?)<\/div>/g)) {
    const key = { comment: 'replies', retweet: 'retweets', heart: 'likes', views: 'views' }[match[1]]
    if (key) stats[key] = parseCount(textOf(match[2]))
  }
  const media = []
  const seen = new Set()
  for (const match of block.matchAll(/<a class="still-image" href="([^"]+)"/g)) {
    const url = decodeEntities(match[1])
    if (!seen.has(url)) {
      seen.add(url)
      media.push({ type: 'image', url })
    }
  }
  for (const match of block.matchAll(/<(?:video|source)[^>]+src="([^"]+)"/g)) {
    const url = decodeEntities(match[1])
    if (!seen.has(url)) {
      seen.add(url)
      media.push({ type: 'video', url })
    }
  }
  return {
    id: parts[2] || null,
    author: {
      username: displayUsername || username,
      name: fullname,
      avatar
    },
    text,
    url: `${baseUrl}${pathname}`,
    nitterUrl: new URL(pathname, nitterUrl).href,
    createdAt,
    createdAtText: dateTitle || null,
    replies: stats.replies,
    retweets: stats.retweets,
    likes: stats.likes,
    views: stats.views,
    media
  }
}

function parseSearch(html, pageUrl) {
  const error = html.match(/<div class="error-panel">([\s\S]*?)<\/div>/)
  const starts = [...html.matchAll(/<div class="timeline-item\b/g)].map((match) => match.index)
  const items = []
  for (let i = 0; i < starts.length; i++) {
    const start = starts[i]
    const nextStart = i + 1 < starts.length ? starts[i + 1] : html.length
    const showMoreIndex = html.indexOf('<div class="show-more"', start)
    const end = Math.min(nextStart, showMoreIndex >= 0 ? showMoreIndex : html.length)
    const tweet = parseTweet(html.slice(start, end))
    if (tweet) items.push(tweet)
  }
  if (!items.length && error) throw new Error(textOf(error[1]) || 'pencarian X gagal')
  const showMore = html.match(/<div class="show-more">\s*<a href="([^"]+)"/)
  const nextUrl = showMore ? new URL(decodeEntities(showMore[1]), pageUrl).href : null
  const nextCursor = nextUrl ? new URL(nextUrl).searchParams.get('cursor') : null
  return { items, nextUrl, nextCursor }
}

async function search(query, page = 1, filter = 'tweets') {
  const keyword = String(query || '').trim()
  if (!keyword) throw new Error('query wajib diisi')
  const pageNumber = Number(page || 1)
  if (!Number.isInteger(pageNumber) || pageNumber < 1) throw new Error(`page tidak valid: ${page}`)
  const mode = String(filter || 'tweets').toLowerCase()
  if (!filters.includes(mode)) throw new Error(`filter tidak valid: ${filters.join(', ')}`)
  let url = `${nitterUrl}/search?${new URLSearchParams({ f: mode, q: keyword })}`
  let parsed
  for (let current = 1; current <= pageNumber; current++) {
    const html = await request(url)
    parsed = parseSearch(html, url)
    if (current < pageNumber) {
      if (!parsed.nextUrl) throw new Error(`halaman ${current + 1} tidak tersedia`)
      url = parsed.nextUrl
    }
  }
  return {
    query: keyword,
    filter: mode,
    page: pageNumber,
    url,
    count: parsed.items.length,
    nextCursor: parsed.nextCursor,
    items: parsed.items
  }
}

const commands = { search }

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
