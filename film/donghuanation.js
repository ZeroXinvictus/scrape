/**
▸ 𝗡𝗮𝗺𝗲 : donghuanation.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://donghuanation.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : cari, detail, episode, stream, dan komentar donghua
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- search
- detail
- episodes
- stream
- comments
**/

const baseUrl = 'https://donghuanation.com'
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

function decodeEntities(s) {
  return String(s || '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&amp;/g, '&')
}

function textOf(html) {
  return decodeEntities(String(html || '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim()
}

function abs(url) {
  if (!url) return null
  const u = decodeEntities(url)
  return u.startsWith('http') ? u : new URL(u, baseUrl).href
}

async function request(path, options = {}) {
  const res = await fetch(new URL(path, baseUrl), {
    ...options,
    headers: { 'user-agent': userAgent, ...options.headers },
    signal: AbortSignal.timeout(20000)
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res
}

async function json(path) {
  const res = await request(path, { headers: { accept: 'application/json' } })
  return res.json()
}

function slugFromHref(href) {
  const watch = /\/watch\/(.+)-episode-(\d+)$/.exec(href || '')
  if (watch) return { slug: watch[1], episode: Number(watch[2]) }
  const series = /\/anime\/([^/?#]+)$/.exec(href || '')
  if (series) return { slug: series[1], episode: null }
  return null
}

function matchAll(re, html) {
  const out = []
  let m
  while ((m = re.exec(html)) !== null) out.push(m)
  return out
}

async function search(query, page = 1) {
  if (!query) throw new Error('query wajib diisi')
  const params = new URLSearchParams({ q: query })
  const path = Number(page) > 1 ? `/search/page/${Number(page)}?${params}` : `/search?${params}`
  const html = await (await request(path)).text()

  const total = Number(textOf((html.match(/re-results-count">([\s\S]*?)<\/div>/) || [])[1]).replace(/\D/g, '')) || 0
  const pages = Number((/Page \d+ of (\d+)/.exec(textOf((html.match(/re-results-page-info">([\s\S]*?)<\/div>/) || [])[1])) || [])[1]) || 1

  const results = []
  for (const block of html.split('<div class="re-card-item">').slice(1)) {
    const href = (block.match(/<a[^>]*href="([^"]*)"[^>]*class="re-card-link"/) || [])[1]
      || (block.match(/class="re-card-link"[^>]*href="([^"]*)"/) || [])[1]
    if (!href) continue
    const parsed = slugFromHref(decodeEntities(href))
    const title = decodeEntities((block.match(/re-card-title"[^>]*title="([^"]*)"/) || [])[1] || '') || textOf((block.match(/re-card-title"[^>]*>([\s\S]*?)<\/h3>/) || [])[1])
    const metaRaw = textOf((block.match(/re-card-meta">([\s\S]*?)<\/div>/) || [])[1])
    results.push({
      title: title || null,
      slug: parsed ? parsed.slug : null,
      episode: parsed ? parsed.episode : null,
      url: abs(href),
      poster: abs((block.match(/<img[^>]*src="([^"]*)"/) || [])[1]),
      rating: textOf((block.match(/re-badge-rating">([\s\S]*?)<\/span>\s*<\/span>/) || [])[1]) || textOf((block.match(/re-badge-rating">([\s\S]*?)<\/span>/) || [])[1]) || null,
      type: textOf((block.match(/re-badge-type">([\s\S]*?)<\/span>/) || [])[1]) || textOf((block.match(/re-badge-ep">([\s\S]*?)<\/span>/) || [])[1]) || null,
      status: (block.match(/re-status-dot is-([a-z]+)/) || [])[1] || null,
      meta: metaRaw ? metaRaw.split('·').map(s => s.trim()).filter(Boolean) : []
    })
  }

  return { query, page: Number(page), pages, total, results }
}

async function detail(slug) {
  if (!slug) throw new Error('slug wajib diisi')
  const html = await (await request(`/anime/${encodeURIComponent(slug)}`)).text()

  const title = textOf((html.match(/sd-title">([\s\S]*?)<\/h1>/) || [])[1])
  if (!title) throw new Error('series tidak ditemukan')

  const spec = {}
  for (const m of matchAll(/<dt>([\s\S]*?)<\/dt>\s*<dd>([\s\S]*?)<\/dd>/g, html)) {
    const label = textOf(m[1]).toLowerCase()
    const value = textOf(m[2])
    if (label && value) spec[label] = value
  }

  const seasons = []
  for (const m of matchAll(/<a class="sd-season-item([^"]*)" href="([^"]*)">([\s\S]*?)<\/a>/g, html)) {
    const body = m[3]
    seasons.push({
      name: textOf((body.match(/sd-season-name">([\s\S]*?)<\/span>/) || [])[1]) || null,
      kicker: textOf((body.match(/sd-season-kicker">([\s\S]*?)<\/span>/) || [])[1]) || null,
      episodes: textOf((body.match(/sd-season-eps">([\s\S]*?)<\/span>/) || [])[1]) || null,
      slug: decodeEntities(m[2]).replace('/anime/', '') || null,
      poster: abs((body.match(/<img[^>]*src="([^"]*)"/) || [])[1]),
      active: /\bactive\b/.test(m[1])
    })
  }

  return {
    title,
    altTitle: textOf((html.match(/sd-alt">([\s\S]*?)<\/p>/) || [])[1]) || null,
    synopsis: decodeEntities((html.match(/og:description"\s+content="([^"]*)"/) || [])[1] || '') || null,
    poster: abs((html.match(/og:image"\s+content="([^"]*)"/) || [])[1]),
    rating: textOf((html.match(/sd-meta__star">[\s\S]*?<strong>([^<]*)<\/strong>/) || [])[1]) || null,
    episodes: Number(textOf((html.match(/sd-meta__eps"><strong>([^<]*)<\/strong>/) || [])[1])) || null,
    totalEpisodes: Number((/\/ (\d+) Eps/.exec(textOf((html.match(/sd-meta__eps">([\s\S]*?)<\/li>/) || [])[1])) || [])[1]) || null,
    duration: textOf((html.match(/sd-meta__dur"><span>([^<]*)<\/span>/) || [])[1]) || null,
    views: textOf((html.match(/<li><strong>([^<]*)<\/strong><span>views<\/span>/) || [])[1]) || null,
    rank: textOf((html.match(/sd-meta__rank">([^<]*)<span>Rank/) || [])[1]) || null,
    year: spec.year || null,
    audio: spec.audio || null,
    source: spec.source || null,
    totalViews: spec['total views'] || null,
    seasons
  }
}

async function episodes(slug) {
  if (!slug) throw new Error('slug wajib diisi')
  const html = await (await request(`/anime/${encodeURIComponent(slug)}`)).text()

  const declared = Number(textOf((html.match(/sd-meta__eps"><strong>([^<]*)<\/strong>/) || [])[1])) || null

  const list = []
  for (const block of html.split('<a class="ep-card').slice(1)) {
    const head = block.slice(0, block.indexOf('>'))
    const href = (head.match(/href="([^"]*)"/) || [])[1]
    const ep = Number((head.match(/data-ep="(\d+)"/) || [])[1])
    if (!href || !ep) continue
    list.push({
      episode: ep,
      title: decodeEntities((head.match(/aria-label="([^"]*)"/) || [])[1] || '') || null,
      url: abs(href),
      date: textOf((block.match(/ep-date">([^<]*)<\/span>/) || [])[1]) || null,
      active: /\bis-playing\b|\bactive\b/.test(head)
    })
  }

  if (!list.length) throw new Error('episode tidak ditemukan')
  return {
    slug,
    count: list.length,
    declared,
    complete: declared ? list.length >= declared : null,
    episodes: list
  }
}

async function watchPage(slug, episode) {
  const html = await (await request(`/watch/${encodeURIComponent(slug)}-episode-${Number(episode)}`)).text()
  const episodeId = Number((html.match(/<section[^>]*id="comments"[^>]*data-entity-id="(\d+)"/) || [])[1])
  if (!episodeId) throw new Error('episode tidak ditemukan')
  return { html, episodeId }
}

async function stream(slug, episode) {
  if (!slug) throw new Error('slug wajib diisi')
  if (!episode) throw new Error('episode wajib diisi')
  const { html, episodeId } = await watchPage(slug, episode)
  const config = await json(`/api/player-config?episode_id=${episodeId}`)

  return {
    title: textOf((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/) || [])[1]) || null,
    slug,
    episode: Number(episode),
    episodeId,
    provider: config.provider || null,
    videoId: config.video_id || null,
    playerId: config.player_id || null,
    libraryUrl: config.library_url || null,
    quality: config.preferred_quality || null,
    embed: config.video_id && config.provider === 'dailymotion'
      ? `https://www.dailymotion.com/embed/video/${config.video_id}`
      : null
  }
}

function shapeComment(item) {
  return {
    id: item.id,
    username: item.username,
    avatar: abs(item.avatar),
    content: item.content,
    upvotes: item.upvotes,
    downvotes: item.downvotes,
    replies: item.direct_reply_count,
    depth: item.depth,
    createdAt: item.created_at,
    createdLabel: item.created_label,
    edited: item.is_edited
  }
}

async function comments(slug, episode, options = {}) {
  if (!slug) throw new Error('slug wajib diisi')
  if (!episode) throw new Error('episode wajib diisi')
  const { episodeId } = await watchPage(slug, episode)

  const limit = Math.min(Number(options.limit) || 20, 50)
  const params = new URLSearchParams({ limit })
  if (options.cursor) params.set('cursor', options.cursor)

  const data = await json(`/posts/${episodeId}/comments?${params}`)
  const items = data.items || []

  const shaped = []
  for (const item of items) {
    const comment = shapeComment(item)
    if (options.replies && item.direct_reply_count > 0) {
      const replyData = await json(`/comments/${item.id}/replies?limit=${limit}`)
      comment.replyList = (replyData.items || []).map(shapeComment)
    }
    shaped.push(comment)
  }

  return {
    slug,
    episode: Number(episode),
    episodeId,
    count: shaped.length,
    nextCursor: data.next_cursor || null,
    comments: shaped
  }
}

const commands = { search, detail, episodes, stream, comments }

async function main([command, ...args]) {
  if (!Object.hasOwn(commands, command)) throw new Error(`pakai: ${Object.keys(commands).join(', ')}`)
  const parsed = args.map(arg => {
    if (typeof arg !== 'string') return arg
    const trimmed = arg.trim()
    if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
      try { return JSON.parse(trimmed) } catch { return arg }
    }
    return arg
  })
  const result = await commands[command](...parsed)
  console.log(JSON.stringify({ status: true, result }, null, 2))
}

if (require.main === module) {
  main(process.argv.slice(2)).catch(error => {
    console.log(JSON.stringify({ status: false, message: error.message }, null, 2))
    process.exitCode = 1
  })
}

module.exports = commands