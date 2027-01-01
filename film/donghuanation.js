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

const cheerio = require('cheerio')

const baseUrl = 'https://donghuanation.com'
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'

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

function abs(url) {
  if (!url) return null
  return url.startsWith('http') ? url : new URL(url, baseUrl).href
}

function slugFromWatch(href) {
  const watch = /\/watch\/(.+)-episode-(\d+)$/.exec(href || '')
  if (watch) return { slug: watch[1], episode: Number(watch[2]) }
  const series = /\/anime\/([^/?#]+)$/.exec(href || '')
  if (series) return { slug: series[1], episode: null }
  return null
}

async function search(query, page = 1) {
  if (!query) throw new Error('query wajib diisi')
  const params = new URLSearchParams({ q: query })
  const path = page > 1 ? `/search/page/${page}?${params}` : `/search?${params}`
  const res = await request(path)
  const $ = cheerio.load(await res.text())

  const total = Number($('.re-results-count .tabular-nums').first().text().replace(/\D/g, '')) || 0
  const pages = Number((/Page \d+ of (\d+)/.exec($('.re-results-page-info').text()) || [])[1]) || 1

  const results = $('.re-card-item').map((_, el) => {
    const card = $(el)
    const link = card.find('a.re-card-link').attr('href') || ''
    const parsed = slugFromWatch(link)
    const meta = card.find('.re-card-meta p').text().split('·').map(s => s.trim()).filter(Boolean)
    return {
      title: card.find('.re-card-title').text().trim() || null,
      slug: parsed ? parsed.slug : null,
      episode: parsed ? parsed.episode : null,
      url: abs(link),
      poster: abs(card.find('img.re-card-img').attr('src')),
      rating: card.find('.re-badge-rating').text().trim() || null,
      type: card.find('.re-badge').not('.re-badge-rating').first().text().trim() || null,
      status: card.find('.re-status-dot').attr('class')?.replace('re-status-dot is-', '') || null,
      meta
    }
  }).get()

  return { query, page: Number(page), pages, total, results }
}

async function detail(slug) {
  if (!slug) throw new Error('slug wajib diisi')
  const res = await request(`/anime/${encodeURIComponent(slug)}`)
  const $ = cheerio.load(await res.text())

  const title = $('h1.sd-title').text().trim()
  if (!title) throw new Error('series tidak ditemukan')

  const spec = {}
  $('.sd-spec-list dt').each((_, dt) => {
    const label = $(dt).text().trim().toLowerCase()
    const value = $(dt).next('dd').text().trim()
    if (label && value) spec[label] = value
  })

  const seasons = $('.sd-season-item').map((_, el) => {
    const item = $(el)
    return {
      name: item.find('.sd-season-name').text().trim() || null,
      kicker: item.find('.sd-season-kicker').text().trim() || null,
      episodes: item.find('.sd-season-eps').text().trim() || null,
      slug: (item.attr('href') || '').replace('/anime/', '') || null,
      poster: abs(item.find('img.sd-season-bg').attr('src')),
      active: item.hasClass('active')
    }
  }).get()

  return {
    title,
    altTitle: $('p.sd-alt').text().trim() || null,
    synopsis: $('meta[property="og:description"]').attr('content') || null,
    poster: abs($('meta[property="og:image"]').attr('content')),
    rating: $('.sd-meta__star strong').text().trim() || null,
    episodes: Number($('.sd-meta__eps strong').text().trim()) || null,
    totalEpisodes: Number((/\/ (\d+)/.exec($('.sd-meta__eps').text()) || [])[1]) || null,
    duration: $('.sd-meta__dur').text().trim() || null,
    views: $('.sd-meta li').eq(3).find('strong').text().trim() || null,
    rank: $('.sd-meta__rank').text().replace('Rank', '').trim() || null,
    year: spec.year || null,
    audio: spec.audio || null,
    source: spec.source || null,
    totalViews: spec['total views'] || null,
    seasons
  }
}

async function episodes(slug) {
  if (!slug) throw new Error('slug wajib diisi')
  const res = await request(`/anime/${encodeURIComponent(slug)}`)
  const $ = cheerio.load(await res.text())

  const list = $('.ep-card').map((_, el) => {
    const card = $(el)
    return {
      episode: Number(card.attr('data-ep')) || null,
      title: card.attr('aria-label') || null,
      url: abs(card.attr('href')),
      date: card.find('.ep-date').text().trim() || null,
      active: card.hasClass('active')
    }
  }).get()

  if (!list.length) throw new Error('episode tidak ditemukan')
  return { slug, total: list.length, episodes: list }
}

async function watchPage(slug, episode) {
  const res = await request(`/watch/${encodeURIComponent(slug)}-episode-${episode}`)
  const $ = cheerio.load(await res.text())
  const episodeId = Number($('#comments').attr('data-entity-id')) || null
  if (!episodeId) throw new Error('episode tidak ditemukan')
  return { $, episodeId }
}

async function stream(slug, episode) {
  if (!slug) throw new Error('slug wajib diisi')
  if (!episode) throw new Error('episode wajib diisi')
  const { $, episodeId } = await watchPage(slug, episode)
  const config = await json(`/api/player-config?episode_id=${episodeId}`)

  return {
    title: $('h1').first().text().trim() || null,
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

async function comments(slug, episode, options = {}) {
  if (!slug) throw new Error('slug wajib diisi')
  if (!episode) throw new Error('episode wajib diisi')
  const { episodeId } = await watchPage(slug, episode)

  const limit = Math.min(Number(options.limit) || 20, 50)
  const params = new URLSearchParams({ limit })
  if (options.cursor) params.set('cursor', options.cursor)

  const data = await json(`/posts/${episodeId}/comments?${params}`)
  const items = data.items || []

  const shaped = await Promise.all(items.map(async item => {
    const comment = {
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
    if (options.replies && item.direct_reply_count > 0) {
      const replyData = await json(`/comments/${item.id}/replies?limit=${limit}`)
      comment.replyList = (replyData.items || []).map(reply => ({
        id: reply.id,
        username: reply.username,
        avatar: abs(reply.avatar),
        content: reply.content,
        upvotes: reply.upvotes,
        downvotes: reply.downvotes,
        createdAt: reply.created_at,
        createdLabel: reply.created_label
      }))
    }
    return comment
  }))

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