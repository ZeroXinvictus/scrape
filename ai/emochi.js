/**
▸ 𝗡𝗮𝗺𝗲 : emochi.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://emochi.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : untuk mencari dan mengambil detail karakter roleplay AI Emochi
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- trending
- tag
- search
- detail
- tags
**/

const baseUrl = 'https://emochi.com'
const userAgent = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Mobile Safari/537.36'

async function request(path) {
  const res = await fetch(new URL(path, baseUrl), {
    headers: { 'user-agent': userAgent, accept: 'text/html,application/xhtml+xml' },
    signal: AbortSignal.timeout(25000)
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.text()
}

function decodePayload(chunk) {
  return chunk.replace(/\\(.)/g, (_, c) => {
    switch (c) {
      case 'n': return '\n'
      case 't': return '\t'
      case 'r': return '\r'
      case 'b': return '\b'
      case 'f': return '\f'
      case 'v': return '\v'
      case '0': return '\0'
      default: return c
    }
  })
}

function flight(html) {
  const parts = [...html.matchAll(/self\.__next_f\.push\(\[1,"([\s\S]*?)"\]\)/g)].map(x => decodePayload(x[1]))
  return parts.join('')
}

function sanitize(src) {
  let out = ''
  let inString = false
  let escaped = false
  for (let i = 0; i < src.length; i++) {
    const c = src[i]
    if (inString) {
      if (escaped) { out += c; escaped = false; continue }
      if (c === '\\') { out += c; escaped = true; continue }
      if (c === '"') { inString = false; out += c; continue }
      if (c < ' ') { out += ' '; continue }
      out += c
      continue
    }
    if (c === '"') inString = true
    out += c
  }
  return out
}

function sliceBlock(text, start) {
  let depth = 0
  for (let i = start; i < text.length; i++) {
    const c = text[i]
    if (c === '[' || c === '{') depth++
    else if (c === ']' || c === '}') {
      depth--
      if (depth === 0) return text.slice(start, i + 1)
    }
  }
  return null
}

function parseBlock(text, start) {
  const raw = sliceBlock(text, start)
  if (!raw) return null
  try { return JSON.parse(sanitize(raw)) } catch { return null }
}

function shapePrompt(p) {
  return {
    id: p.id,
    title: p.title,
    uri: p.uri,
    description: p.description ?? null,
    uses: p.uses ?? p.conversationCount ?? 0,
    saves: p.saves ?? p.followers ?? 0,
    nsfw: p.nsfw ?? false,
    thumbnail: p.thumbnailURL ?? p.coverURL ?? null,
    creator: p.User ? { name: p.User.name, uri: p.User.uri, image: p.User.image ?? null } : null,
    tags: (p.Tag ?? []).map(t => t.name)
  }
}

function collectPrompts(text) {
  const found = new Map()
  let index = 0
  const marker = '"prompts":['
  while ((index = text.indexOf(marker, index)) !== -1) {
    const arrayStart = index + marker.length - 1
    const parsed = parseBlock(text, arrayStart)
    index = arrayStart + 1
    if (!Array.isArray(parsed)) continue
    for (const p of parsed) {
      if (p && p.uri && !found.has(p.uri)) found.set(p.uri, shapePrompt(p))
    }
  }
  return [...found.values()]
}

async function listPage(path) {
  const html = await request(path)
  return collectPrompts(flight(html))
}

async function trending(page = 1) {
  const n = Number(page) || 1
  if (n < 1) throw new Error('page minimal 1')
  const result = await listPage(n === 1 ? '/trending' : `/trending/page/${n}`)
  if (!result.length) throw new Error(`tidak ada data di halaman ${n}`)
  return result
}

async function tag(name, page = 1) {
  if (!name) throw new Error('nama tag wajib diisi')
  const n = Number(page) || 1
  if (n < 1) throw new Error('page minimal 1')
  const slug = encodeURIComponent(name.toLowerCase().trim())
  const result = await listPage(n === 1 ? `/trending/${slug}` : `/trending/${slug}/page/${n}`)
  if (!result.length) throw new Error(`tidak ada karakter untuk tag ${name}`)
  return result
}

async function search(query, pages = 3) {
  if (!query) throw new Error('query wajib diisi')
  const max = Math.min(Math.max(Number(pages) || 3, 1), 10)
  const needle = query.toLowerCase().trim()
  const seen = new Map()
  for (let p = 1; p <= max; p++) {
    const batch = await listPage(p === 1 ? '/trending' : `/trending/page/${p}`)
    if (!batch.length) break
    for (const item of batch) {
      if (seen.has(item.uri)) continue
      const hay = [item.title, item.description, ...item.tags].filter(Boolean).join(' ').toLowerCase()
      if (hay.includes(needle)) seen.set(item.uri, item)
    }
  }
  return [...seen.values()].sort((a, b) => b.uses - a.uses)
}

async function detail(uri) {
  if (!uri) throw new Error('uri karakter wajib diisi')
  const slug = encodeURIComponent(uri.trim())
  const html = await request(`/character/${slug}/chat`)
  const text = flight(html)
  const queryStart = text.indexOf('"queries":[{')
  const dataStart = queryStart === -1 ? -1 : text.indexOf('"data":{"id"', queryStart)
  if (dataStart === -1) throw new Error(`karakter ${uri} tidak ditemukan`)
  const raw = parseBlock(text, dataStart + '"data":'.length)
  if (!raw) throw new Error('gagal parse data karakter')
  return {
    ...shapePrompt(raw),
    language: raw.language ?? null,
    model: raw.model ?? null,
    createdAt: raw.createdAt ?? null,
    updatedAt: raw.updatedAt ?? null,
    comments: raw.comments ?? 0,
    views: raw.views ?? 0,
    moderationStatus: raw.moderationStatus ?? null,
    standardModerationStatus: raw.standardModerationStatus ?? null,
    welcomeMessage: raw.welcomeMessage ?? raw.rawWelcomeMessage ?? null,
    promptTags: (raw.promptTags ?? []).map(t => t.join(' | ')),
    cover: raw.coverURL ?? null,
    background: raw.backgroundURL ?? null
  }
}

async function tags() {
  const html = await request('/explore')
  const text = flight(html)
  const marker = '"tags":['
  const index = text.indexOf(marker)
  if (index === -1) throw new Error('daftar tag tidak ditemukan')
  const parsed = parseBlock(text, index + marker.length - 1)
  if (!Array.isArray(parsed)) throw new Error('gagal parse daftar tag')
  return parsed.map(t => ({ id: t.id, name: t.name, order: t.order }))
}

const commands = { trending, tag, search, detail, tags }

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
