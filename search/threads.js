/**
▸ 𝗡𝗮𝗺𝗲 : threads.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://www.threads.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : scraper pencarian Threads tanpa login: post, penulis, teks, media, statistik
✦ 𝗡𝗼𝘁𝗲 : Pencarian Threads tanpa login. Hasil SSR ada di JSON <script data-sjs> pada HTML; error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- search
**/

const baseUrl = 'https://www.threads.com'
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const headers = {
  'user-agent': userAgent,
  'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'accept-language': 'en-US,en;q=0.9',
  'sec-fetch-dest': 'document',
  'sec-fetch-mode': 'navigate',
  'sec-fetch-site': 'none',
  'sec-fetch-user': '?1',
  'upgrade-insecure-requests': '1'
}

async function request(url) {
  let lastError
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(30000) })
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      return await res.text()
    } catch (error) {
      lastError = error
      if (attempt < 3) await new Promise(resolve => setTimeout(resolve, 1500 * attempt))
    }
  }
  throw lastError
}

function findSearchResults(node) {
  if (!node || typeof node !== 'object') return null
  if (node.searchResults && Array.isArray(node.searchResults.edges)) return node.searchResults
  for (const value of Object.values(node)) {
    const found = findSearchResults(value)
    if (found) return found
  }
  return null
}

function extractSearchResults(html) {
  for (const match of html.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g)) {
    if (!match[1].includes('"searchResults"')) continue
    try {
      const found = findSearchResults(JSON.parse(match[1]))
      if (found) return found
    } catch {}
  }
  throw new Error('hasil pencarian Threads tidak ditemukan di HTML')
}

function postText(post) {
  if (post.caption && typeof post.caption.text === 'string' && post.caption.text) return post.caption.text
  const fragments = post.text_post_app_info && post.text_post_app_info.text_fragments && post.text_post_app_info.text_fragments.fragments
  if (Array.isArray(fragments)) return fragments.map((fragment) => fragment.plaintext || '').join('')
  return ''
}

function mediaOf(node) {
  if (!node || typeof node !== 'object') return null
  const image = node.image_versions2 && Array.isArray(node.image_versions2.candidates) && node.image_versions2.candidates[0]
    ? node.image_versions2.candidates[0].url
    : null
  const video = Array.isArray(node.video_versions) && node.video_versions[0] ? node.video_versions[0].url : null
  if (video) return { type: 'video', url: video, thumbnail: image }
  if (image) return { type: 'image', url: image }
  return null
}

function mediaItems(post) {
  const items = []
  if (Array.isArray(post.carousel_media)) {
    for (const media of post.carousel_media) {
      const item = mediaOf(media)
      if (item) items.push(item)
    }
  }
  const single = mediaOf(post)
  if (single) items.push(single)
  return items
}

function parseEdge(edge) {
  const thread = edge && edge.node && edge.node.thread
  if (!thread || !Array.isArray(thread.thread_items) || !thread.thread_items.length) return null
  const item = thread.thread_items[0]
  const post = item && item.post
  if (!post) return null
  const user = post.user || {}
  const info = post.text_post_app_info || {}
  const username = user.username || null
  const url = post.canonical_url || post.permalink || (username && post.code ? `${baseUrl}/@${username}/post/${post.code}` : null)
  return {
    id: String(post.pk || post.id || ''),
    code: post.code || null,
    author: {
      username,
      name: user.full_name || null,
      verified: Boolean(user.is_verified),
      avatar: user.profile_pic_url || null
    },
    text: postText(post),
    url,
    createdAt: post.taken_at ? new Date(post.taken_at * 1000).toISOString() : null,
    createdAtUnix: post.taken_at || null,
    likes: Number(post.like_count || 0),
    replies: Number(info.direct_reply_count || 0),
    reposts: Number(info.repost_count || 0),
    quotes: Number(info.quote_count || 0),
    shares: Number(info.reshare_count || 0),
    isReply: Boolean(info.is_reply),
    media: mediaItems(post)
  }
}

async function search(query) {
  const keyword = String(query || '').trim()
  if (!keyword) throw new Error('query wajib diisi')
  const url = `${baseUrl}/search?q=${encodeURIComponent(keyword)}`
  const html = await request(url)
  const data = extractSearchResults(html)
  const items = data.edges.map(parseEdge).filter(Boolean)
  return {
    query: keyword,
    url,
    count: items.length,
    hasNextPage: Boolean(data.page_info && data.page_info.has_next_page),
    nextCursor: (data.page_info && data.page_info.end_cursor) || null,
    items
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
