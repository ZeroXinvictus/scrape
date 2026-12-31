/**
▸ 𝗡𝗮𝗺𝗲 : characterai.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://character.ai
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : cari karakter, detail karakter, trending, kategori, avatar, jelajah sitemap, chat guest
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- search
- info
- trending
- categories
- avatar
- browse
- chat
**/

const https = require('https')
const crypto = require('crypto')
const { randomUUID } = crypto

const betaUrl = 'https://beta.character.ai'
const neoUrl = 'https://neo.character.ai'
const cdnUrl = 'https://characterai.io'
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:159.0) Gecko/20100101 Firefox/159.0'

let cachedToken = null
let z2 = null

function loadZ2() {
  if (z2) return z2
  try {
    z2 = require('z2captcha')
  } catch {
    throw new Error('z2captcha tidak ditemukan; install modul z2captcha (npm i z2captcha) di project ini')
  }
  return z2
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

async function mintToken() {
  const { solve, browser } = loadZ2()
  const clearance = await solve.uam({ url: `${betaUrl}/` })
  const instance = await browser.openBrowser({ headless: 'virtual', cookies: clearance.cookies })
  try {
    const page = await instance.newPage()
    await page.route('**/*', route => {
      const url = route.request().url()
      if (route.request().resourceType() === 'document' && /^https:\/\/character\.ai\//.test(url)) return route.abort()
      return route.continue()
    })
    for (let round = 0; round < 8; round++) {
      await page.goto(`${betaUrl}/anonymous`, { waitUntil: 'domcontentloaded', timeout: 60000 }).catch(() => {})
      await sleep(3500 + round * 700)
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
        if (token) {
          const check = await fetch(`${betaUrl}/chat/user/`, { headers: { authorization: `Token ${token}`, 'user-agent': userAgent } }).catch(() => null)
          const body = check ? await check.json().catch(() => ({})) : {}
          if (body.user?.user?.id) return token
        }
        await sleep(1200)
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
  const clearance = await loadZ2().solve.uam({ url: 'https://character.ai/' })
  const index = await fetch('https://character.ai/sitemap_index.xml', { headers: { 'user-agent': userAgent, cookie: clearance.cookieHeader }, signal: AbortSignal.timeout(20000) })
  if (!index.ok) throw new Error(`HTTP ${index.status}`)
  const indexXml = await index.text()
  const maps = [...indexXml.matchAll(/<loc>([^<]+sitemap_\d+\.xml)<\/loc>/g)].map(match => match[1])
  if (!maps.length) throw new Error('sitemap tidak ditemukan')
  const target = maps[Math.min(pageNumber, maps.length) - 1]
  const res = await fetch(target, { headers: { 'user-agent': userAgent, cookie: clearance.cookieHeader }, signal: AbortSignal.timeout(20000) })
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

function openSocket(token) {
  return new Promise((resolve, reject) => {
    const req = https.request({
      host: 'neo.character.ai',
      path: '/connection/websocket',
      method: 'GET',
      headers: {
        connection: 'Upgrade',
        upgrade: 'websocket',
        'sec-websocket-version': '13',
        'sec-websocket-key': crypto.randomBytes(16).toString('base64'),
        'sec-websocket-protocol': 'centrifuge-json',
        authorization: `Token ${token}`,
        cookie: `char_token=${token}`,
        'user-agent': userAgent,
        origin: 'https://character.ai'
      }
    })
    req.on('upgrade', (res, sock) => resolve(sock))
    req.on('response', res => {
      let body = ''
      res.on('data', chunk => { body += chunk })
      res.on('end', () => reject(new Error(`websocket ${res.statusCode} ${body.slice(0, 120)}`)))
    })
    req.on('error', reject)
    req.end()
  })
}

function writeFrame(sock, payload) {
  const body = Buffer.from(JSON.stringify(payload))
  const mask = crypto.randomBytes(4)
  let head
  if (body.length < 126) head = Buffer.from([0x81, 0x80 | body.length])
  else if (body.length < 65536) {
    head = Buffer.alloc(4)
    head[0] = 0x81
    head[1] = 0xfe
    head.writeUInt16BE(body.length, 2)
  } else {
    head = Buffer.alloc(10)
    head[0] = 0x81
    head[1] = 0xff
    head.writeBigUInt64BE(BigInt(body.length), 2)
  }
  const masked = Buffer.alloc(body.length)
  for (let i = 0; i < body.length; i++) masked[i] = body[i] ^ mask[i % 4]
  sock.write(Buffer.concat([head, mask, masked]))
}

function readFrames(sock, onText) {
  let buffer = Buffer.alloc(0)
  let fragment = ''
  sock.on('data', chunk => {
    buffer = Buffer.concat([buffer, chunk])
    for (;;) {
      if (buffer.length < 2) return
      const fin = (buffer[0] & 0x80) !== 0
      const op = buffer[0] & 0x0f
      let length = buffer[1] & 0x7f
      let offset = 2
      if (length === 126) {
        if (buffer.length < 4) return
        length = buffer.readUInt16BE(2)
        offset = 4
      } else if (length === 127) {
        if (buffer.length < 10) return
        length = Number(buffer.readBigUInt64BE(2))
        offset = 10
      }
      if (buffer.length < offset + length) return
      const data = buffer.slice(offset, offset + length)
      buffer = buffer.slice(offset + length)
      if (op === 0x8) {
        sock.destroy()
        return
      }
      if (op === 0x9) {
        sock.write(Buffer.from([0x8a, 0x80, 0, 0, 0, 0]))
        continue
      }
      if (op === 0xa) continue
      if (op === 0x0) {
        fragment += data.toString()
        if (fin) {
          onText(fragment)
          fragment = ''
        }
        continue
      }
      if (op === 0x1) {
        if (fin) onText(data.toString())
        else fragment = data.toString()
      }
    }
  })
}

async function chat(characterId, message) {
  if (!characterId) throw new Error('id karakter wajib diisi')
  if (!message) throw new Error('pesan wajib diisi')
  const token = await getToken()
  const userRes = await fetch(`${betaUrl}/chat/user/`, {
    headers: { 'user-agent': userAgent, authorization: `Token ${token}` },
    signal: AbortSignal.timeout(20000)
  })
  if (!userRes.ok) throw new Error(`HTTP ${userRes.status}`)
  const userData = await userRes.json()
  const user = userData.user?.user
  const userName = userData.user?.name
  if (!user?.id) throw new Error('gagal ambil user guest')

  const sock = await openSocket(token)
  const chatId = randomUUID()
  const turnId = randomUUID()
  const candidateId = randomUUID()
  const send = payload => writeFrame(sock, payload)

  let created = null
  let greeting = null
  let reply = ''
  let failure = null

  let userEchoed = false
  let settle = null
  let idleTimer = null

  const done = new Promise(resolve => { settle = resolve })
  const finish = () => {
    clearTimeout(idleTimer)
    settle()
  }
  const bump = () => {
    clearTimeout(idleTimer)
    idleTimer = setTimeout(finish, 4000)
  }

  readFrames(sock, text => {
    for (const line of text.split('\n')) {
      const trimmed = line.trim()
      if (!trimmed) continue
      if (trimmed === '{}') {
        send({})
        continue
      }
      let frame
      try {
        frame = JSON.parse(trimmed)
      } catch {
        continue
      }
      const command = frame.push?.pub?.data?.command
      const payload = frame.push?.pub?.data
      if (command === 'create_chat_response') {
        created = payload?.chat?.chat_id || chatId
        send({
          id: 11,
          rpc: {
            method: 'unused_command',
            data: {
              command: 'create_and_generate_turn',
              request_id: randomUUID().slice(0, 24),
              payload: {
                num_candidates: 1,
                tts_enabled: false,
                selected_language: '',
                character_id: characterId,
                user_name: userName,
                turn: {
                  turn_key: { turn_id: turnId, chat_id: created },
                  author: { author_id: String(user.id), is_human: true, name: userName },
                  candidates: [{ candidate_id: candidateId, raw_content: message }],
                  primary_candidate_id: candidateId
                },
                previous_annotations: {}
              }
            }
          }
        })
        bump()
        continue
      }
      if (command === 'add_turn' || command === 'update_turn') {
        const turn = payload?.turn
        if (!turn) continue
        const content = turn.candidates?.[0]?.raw_content
        if (!content) continue
        if (turn.author?.is_human) {
          userEchoed = true
          continue
        }
        if (!userEchoed) {
          if (!greeting) greeting = content
          continue
        }
        reply = content
        bump()
        continue
      }
      if (command === 'neo_error') {
        failure = payload?.comment || payload?.error_code || 'neo_error'
        finish()
      }
    }
  })

  send({ id: 1, connect: { name: 'js', version: '5.0.0' } })
  setTimeout(() => send({ id: 2, subscribe: { channel: `user#${user.id}` } }), 400)
  setTimeout(() => send({
    id: 3,
    rpc: {
      method: 'unused_command',
      data: {
        command: 'create_chat',
        request_id: randomUUID().slice(0, 24),
        payload: {
          chat: {
            chat_id: chatId,
            creator_id: String(user.id),
            visibility: 'VISIBILITY_PRIVATE',
            character_id: characterId,
            type: 'TYPE_ONE_ON_ONE'
          },
          with_greeting: true
        }
      }
    }
  }), 900)

  const guard = setTimeout(finish, 90000)
  await done
  clearTimeout(guard)
  sock.destroy()

  if (failure) throw new Error(failure)
  if (!reply) throw new Error('balasan karakter kosong')
  return { chatId: created || chatId, characterId, message, greeting, reply }
}

const commands = { search, info, trending, categories, avatar, browse, chat }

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