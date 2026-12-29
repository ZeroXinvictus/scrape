/**
▸ 𝗡𝗮𝗺𝗲 : reddit.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://www.reddit.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : scraper pencarian Reddit lewat PullPush: post, subreddit, penulis, skor, komentar, pagination
✦ 𝗡𝗼𝘁𝗲 : Pencarian Reddit lewat arsip PullPush karena pencarian Reddit tanpa login diblokir; error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- search <query> [limit] [subreddit] [sort]
**/

const baseUrl = 'https://www.reddit.com'
const apiUrl = 'https://api.pullpush.io/reddit/search/submission/'
const sorts = {
  new: { sort: 'desc', sort_type: 'created_utc' },
  top: { sort: 'desc', sort_type: 'score' },
  comments: { sort: 'desc', sort_type: 'num_comments' }
}
const maxPageSize = 100

async function request(params) {
  const url = `${apiUrl}?${new URLSearchParams(params)}`
  let lastError
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: {
          'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
          'accept': 'application/json'
        },
        signal: AbortSignal.timeout(90000)
      })
      const text = await res.text()
      if (!res.ok) throw new Error(`HTTP ${res.status}: ${text.slice(0, 200)}`)
      let data
      try {
        data = JSON.parse(text)
      } catch {
        throw new Error(`respons bukan JSON: ${text.slice(0, 120)}`)
      }
      if (data.error) throw new Error(typeof data.error === 'string' ? data.error : JSON.stringify(data.error))
      if (!Array.isArray(data.data)) throw new Error('data hasil PullPush tidak ditemukan')
      return data.data
    } catch (error) {
      lastError = error
      if (attempt < 3) await new Promise(resolve => setTimeout(resolve, 1500 * attempt))
    }
  }
  throw lastError
}

function normalize(post) {
  const permalink = post.permalink ? `${baseUrl}${post.permalink}` : null
  return {
    id: post.id || null,
    title: post.title || null,
    text: post.selftext || '',
    author: post.author || null,
    subreddit: post.subreddit || null,
    subredditUrl: post.subreddit ? `${baseUrl}/r/${post.subreddit}` : null,
    url: permalink,
    link: post.url || null,
    domain: post.domain || null,
    createdAt: post.created_utc ? new Date(post.created_utc * 1000).toISOString() : null,
    createdAtUnix: post.created_utc || null,
    score: Number(post.score || 0),
    upvoteRatio: post.upvote_ratio ?? null,
    comments: Number(post.num_comments || 0),
    over18: Boolean(post.over_18),
    isSelf: Boolean(post.is_self),
    flair: post.link_flair_text || null,
    thumbnail: post.thumbnail && post.thumbnail.startsWith('http') ? post.thumbnail : null
  }
}

async function search(query, limit = 25, subreddit = '', sort = 'new') {
  const keyword = String(query || '').trim()
  if (!keyword) throw new Error('query wajib diisi')
  const total = Number(limit || 25)
  if (!Number.isInteger(total) || total < 1) throw new Error(`limit tidak valid: ${limit}`)
  const sortKey = String(sort || 'new').toLowerCase()
  if (!Object.hasOwn(sorts, sortKey)) throw new Error(`sort tidak valid: ${Object.keys(sorts).join(', ')}`)
  const sub = String(subreddit || '').trim().replace(/^\/?r\//, '')
  const items = []
  const seen = new Set()
  let before = null
  while (items.length < total) {
    const size = items.length === 0 && total <= maxPageSize ? total : maxPageSize
    const params = { q: keyword, size, ...sorts[sortKey] }
    if (sub) params.subreddit = sub
    if (before !== null) params.before = before
    const page = await request(params)
    if (!page.length) break
    let added = 0
    for (const post of page) {
      if (seen.has(post.id)) continue
      seen.add(post.id)
      items.push(normalize(post))
      added++
    }
    const oldest = Math.min(...page.map(post => Number(post.created_utc) || 0))
    if (!added || !oldest || page.length < size) break
    before = oldest
  }
  const results = items.slice(0, total)
  return {
    query: keyword,
    subreddit: sub || null,
    sort: sortKey,
    count: results.length,
    items: results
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
