/**
▸ 𝗡𝗮𝗺𝗲 : nftoken.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://nftoken.zone.id
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : generate link NFToken Netflix, convert cookie jadi token, parse Netscape, cek stats
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- generate
- convert
- netscape
- cookies
- stats
**/

const baseUrl = 'https://nftoken.zone.id'
const userAgent = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36'

async function request(path, options = {}) {
  const res = await fetch(new URL(path, baseUrl), {
    ...options,
    headers: {
      'user-agent': userAgent,
      accept: 'application/json',
      origin: baseUrl,
      referer: `${baseUrl}/`,
      ...options.headers
    },
    signal: AbortSignal.timeout(90000)
  })
  const type = res.headers.get('content-type') ?? ''
  if (!type.includes('application/json')) throw new Error(`Server Error (HTTP ${res.status})`)
  const json = await res.json()
  if (!res.ok) throw new Error(json.error ?? `HTTP ${res.status}`)
  return json
}

function shape(data) {
  const token = data.token ?? null
  return {
    token,
    url: data.url ?? null,
    links: data.links ?? null,
    expiry: data.expiry ?? null,
    expiryHuman: data.expiryHuman ?? null,
    profile: data.profile ?? null,
    type: data.type ?? null
  }
}

async function generate() {
  const json = await request('/api/auto-generate', {
    method: 'POST',
    headers: { 'content-type': 'application/json' }
  })
  return shape(json)
}

async function convert(cookie) {
  if (!cookie) throw new Error('cookie wajib diisi')
  const json = await request('/api/convert', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ cookie: cookie.trim() })
  })
  return shape(json)
}

async function netscape(text) {
  if (!text) throw new Error('netscape wajib diisi')
  const json = await request('/api/parse-netscape', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ netscape: text.trim() })
  })
  return { rawCookie: json.rawCookie ?? null }
}

async function cookies() {
  const json = await request('/api/cookies')
  const list = json.cookies ?? []
  return {
    count: list.length,
    cookies: list.map((raw, index) => ({
      index,
      length: raw.length,
      cookie: raw
    }))
  }
}

async function stats() {
  return request('/api/stats')
}

const commands = { generate, convert, netscape, cookies, stats }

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
