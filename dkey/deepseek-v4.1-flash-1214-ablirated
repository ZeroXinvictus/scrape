/**
▸ 𝗡𝗮𝗺𝗲 : characterai.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://character.ai
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : cari karakter, detail karakter, trending, kategori, avatar, jelajah sitemap
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- search
- info
- trending
- categories
- avatar
- browse
**/

const browser = require('/root/.config/opencode/node_modules/z2captcha/lib/source/browser')
const { randomUUID } = require('crypto')

const betaUrl = 'https://beta.character.ai'
const neoUrl = 'https://neo.character.ai'
const cdnUrl = 'https://characterai.io'
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:159.0) Gecko/20100101 Firefox/159.0'

let cachedToken = null

async function mintToken() {
  const instance = await browser.openBrowser({ headless: 'virtual' })
  try {
    const page = await instance.newPage()
    await page.route('**/*', route => {
      const url = route.request().url()
      if (route.request().resourceType() === 'document' && /^https:\/\/character\.ai\//.test(url)) return route.abort()
      return route.continue()
    })
    for (let round = 0; round < 5; round++) {
      await page.goto(`${betaUrl}/anonymous`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
      await new Promise(resolve => setTimeout(resolve, 3500 + round * 800))
      for (let attempt = 0; attempt < 3; attempt++) {
        const token = await page.evaluate(async uuid => {
          try {
            const res = await fetch('/chat/auth/lazy/', {
              method: 'POST',
              credentials: 'include',
              headers: { accept: 'application/json', 'content-type': 'application/json' },
              body: JSON.stringify({ lazy_uuid: uuid })
            })
            if (res.status !== 200) return null
            return (await res.json()).token || null
          } catch {
            return null
          }
        }, randomUUID()).catch(() => null)
        if (token) return token
        await new Promise(resolve => setTimeout(resolve, 1200))
      }
    }
    throw new Error('gagal ambil token guest')
  } finally {
    await instance.close()
  }
}

async function getToken() {
  if (!cachedToken) cachedToken = await mintToken()
  return cachedToken
}

async function request(url, options = {}, retry = true) {
  const token = await getToken()
  const res = await fetch(url, {
    ...options,
    headers: { 'user-agent': userAgent, accept: 'application/json', authorization: `Token ${token}`, ...options.headers },
    signal: AbortSignal.timeout(30000)
  })
  if (res.status === 401 && retry) {
    cachedToken = null
    return request(url, options, false)
  }
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

function shapeCharacter(item) {
  return {
    id: item.external_id,
    name: item.name,
    title: item.title,
    tagline: item.tagline || null,
    description: item.description || null,
    greeting: item.greeting || null,
    visibility: item.visibility || null,
    interactions: item.num_interactions ?? item.participant__num_interactions ?? null,
    chats: item.num_chats ?? null,
    likes: item.num_likes ?? null,
    creator: item.user__username || item.participant__user__username || null,
    tags: item.tags || null,
    language: item.primary_language || null,
    gender: item.gender || null,
    avatar: item.avatar_file_name ? `${cdnUrl}/i/200/static/avatars/${item.avatar_file_name}` : null,
    createdAt: item.created_at || item.created || null,
    updatedAt: item.updated_at || item.updated || null
  }
}

async function search(query, limit = 20, cursor) {
  if (!query) throw new Error('query wajib diisi')
  const params = new URLSearchParams({ query, limit })
  if (cursor) params.set('cursor', cursor)
  const data = await request(`${neoUrl}/search/v1/character?${params}`)
  return {
    characters: (data.characters || []).map(shapeCharacter),
    tags: data.tags || [],
    nextCursor: data.next_cursor || null
  }
}

async function info(id) {
  if (!id) throw new Error('id wajib diisi')
  const data = await request(`${neoUrl}/character/v1/get_character_info`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ external_id: id })
  })
  const character = data.character || {}
  return {
    ...shapeCharacter(character),
    shortHash: character.short_hash || null,
    copyable: character.copyable ?? null,
    imgGenEnabled: character.img_gen_enabled ?? null,
    starterPrompts: character.starter_prompts || [],
    additionalGreetings: character.additional_greetings || [],
    backgroundImage: character.background_image_url || null,
    voiceId: character.default_voice_id || character.voice_id || null,
    upvotes: character.upvotes ?? null
  }
}

async function trending() {
  const data = await request(`${neoUrl}/search/v1/query/trending`)
  return data.trending_search_queries || []
}

async function categories() {
  const data = await request(`${betaUrl}/chat/character/categories/`)
  return data.categories || []
}

function avatar(fileName, size = 200) {
  if (!fileName) throw new Error('nama file avatar wajib diisi')
  const clean = fileName.replace(/^\/+/, '')
  return `${cdnUrl}/i/${size}/static/avatars/${clean}`
}

async function browse(page = 1, limit = 50) {
  const pageNumber = Number(page) || 1
  const index = await fetch('https://character.ai/sitemap_index.xml', { headers: { 'user-agent': userAgent }, signal: AbortSignal.timeout(20000) })
  if (!index.ok) throw new Error(`HTTP ${index.status}`)
  const indexXml = await index.text()
  const maps = [...indexXml.matchAll(/<loc>([^<]+sitemap_\d+\.xml)<\/loc>/g)].map(match => match[1])
  if (!maps.length) throw new Error('sitemap tidak ditemukan')
  const target = maps[Math.min(pageNumber, maps.length) - 1]
  const res = await fetch(target, { headers: { 'user-agent': userAgent }, signal: AbortSignal.timeout(20000) })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const xml = await res.text()
  const urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map(match => match[1])
  const characters = []
  for (const url of urls) {
    const match = url.match(/\/character\/([^/]+)\/([^/?#]+)/)
    if (!match) continue
    characters.push({ hash: match[1], slug: match[2], url })
    if (characters.length >= limit) break
  }
  return { page: pageNumber, totalPages: maps.length, characters }
}

const commands = { search, info, trending, categories, avatar, browse }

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