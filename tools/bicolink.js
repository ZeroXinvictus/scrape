/**
 * ▸ 𝗡𝗮𝗺𝗲 : bicolink.js
 * ▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
 * ▸ 𝗕𝗮𝘀𝗲 : https://bicolink.com
 * ▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
 * ▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : membuka link bicolink (interstitial, gate verifikasi, halaman safelink) sampai dapat URL tujuan akhir
 * ✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark
 *
 * *𝗙𝗶𝘁𝘂𝗿 :*
 * - resolve
 **/

const http2 = require('http2')

const baseUrl = 'https://bicolink.com'
const hostName = 'bicolink.com'
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

const userAgent = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36'
const cipher13 = 'TLS_AES_128_GCM_SHA256:TLS_AES_256_GCM_SHA384:TLS_CHACHA20_POLY1305_SHA256'
const cipher12 = 'ECDHE-ECDSA-AES128-GCM-SHA256:ECDHE-RSA-AES128-GCM-SHA256:ECDHE-ECDSA-AES256-GCM-SHA384:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-ECDSA-CHACHA20-POLY1305:ECDHE-RSA-CHACHA20-POLY1305:ECDHE-RSA-AES128-SHA:ECDHE-RSA-AES256-SHA:AES128-GCM-SHA256:AES256-GCM-SHA384:AES128-SHA:AES256-SHA:DES-CBC3-SHA'

const browserHeaders = {
  'user-agent': userAgent,
  accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8',
  'accept-language': 'id-ID,id;q=0.9',
  'sec-ch-ua': '"Chromium";v="131", "Not_A Brand";v="24"',
  'sec-ch-ua-mobile': '?1',
  'sec-ch-ua-platform': '"Android"',
  'upgrade-insecure-requests': '1',
  'sec-fetch-site': 'none',
  'sec-fetch-mode': 'navigate',
  'sec-fetch-user': '?1',
  'sec-fetch-dest': 'document'
}

function newSession() {
  const cookies = new Map()
  const clients = new Map()

  function cookieHeader(host) {
    const list = cookies.get(host) || []
    return list.map(item => `${item.name}=${item.value}`).join('; ')
  }

  function setCookie(host, name, value) {
    const jar = cookies.get(host) || []
    const existing = jar.find(item => item.name === name)
    if (existing) existing.value = value
    else jar.push({ name, value })
    cookies.set(host, jar)
  }

  function storeCookies(host, raw) {
    const list = raw || []
    for (const line of list) {
      const [pair] = line.split(';')
      const idx = pair.indexOf('=')
      if (idx < 1) continue
      setCookie(host, pair.slice(0, idx).trim(), pair.slice(idx + 1).trim())
    }
  }

  function clientFor(host) {
    if (clients.has(host)) return clients.get(host)
    const client = http2.connect(`https://${host}`, {
      ciphers: cipher13 + ':' + cipher12,
      ecdhCurve: 'X25519:P-256:P-384:P-521',
      minVersion: 'TLSv1.3',
      rejectUnauthorized: false,
      ALPNProtocols: ['h2']
    })
    client.on('error', () => {})
    clients.set(host, client)
    return client
  }

  function request(url, options = {}) {
    return new Promise((resolve, reject) => {
      const target = new URL(url)
      const method = options.method || 'GET'
      const body = options.body ? Buffer.from(options.body) : null
      const headers = {
        ':method': method,
        ':path': target.pathname + target.search,
        ':authority': target.host,
        ':scheme': 'https',
        ...browserHeaders,
        ...(options.headers || {})
      }
      const jar = cookieHeader(target.host)
      if (jar) headers.cookie = jar
      if (body) headers['content-length'] = String(body.length)
      const client = clientFor(target.host)
      const req = client.request(headers)
      let chunks = []
      let settled = false
      req.setEncoding('utf8')
      req.on('response', resHeaders => {
        settled = true
        storeCookies(target.host, resHeaders['set-cookie'])
        req.on('data', chunk => chunks.push(chunk))
        req.on('end', () => resolve({
          status: resHeaders[':status'],
          headers: resHeaders,
          body: chunks.join('')
        }))
      })
      req.on('error', error => { if (!settled) reject(error) })
      if (body) req.write(body)
      req.end()
    })
  }

  function close() {
    for (const client of clients.values()) {
      try { client.close() } catch {}
    }
    clients.clear()
  }

  return { request, close, setCookie }
}

function parseCode(input) {
  const raw = String(input || '').trim()
  if (!raw) return ''
  if (/^https?:\/\//i.test(raw)) {
    const url = new URL(raw)
    if (!/(^|\.)bicolink\.com$/i.test(url.hostname)) throw new Error('domain harus bicolink.com')
    return url.pathname.split('/').filter(Boolean).pop() || ''
  }
  return raw.replace(/^\/+/, '').split('/')[0]
}

function jawabanCadangan(nonce) {
  let sum = 0
  for (let i = 0; i < nonce.length; i++) sum = (sum * 31 + nonce.charCodeAt(i) + i) % 1000000007
  return sum.toString(36)
}

function pickNonce(html) {
  const match = html.match(/var\s+nonce\s*=\s*["']([^"']+)["']/)
  return match ? match[1] : ''
}

function pickForm(html) {
  const action = (html.match(/id=["']wpsafelink-landing["'][^>]*action=["']([^"']+)["']/) || [])[1]
  const nonce = (html.match(/id=["']wpsl_nonce["'][^>]*value=["']([^"']+)["']/) || [])[1]
  if (!action) return null
  return { action, nonce: nonce || '' }
}

function pickGeo(html) {
  const match = html.match(/id=["']wpsafe-link["'][^>]*>\s*<a[^>]*href=["']([^"']+)["']/)
  return match ? match[1] : ''
}

function pickRedirect(html) {
  const meta = html.match(/http-equiv=["']refresh["'][^>]*content=["']0;\s*url=([^"']+)["']/)
  if (meta) return meta[1].replace(/&#038;/g, '&')
  const js = html.match(/location\.replace\(["']([^"']+)["']\)/)
  if (js) return js[1].replace(/\\\//g, '/')
  return ''
}

function pickDataPage(html) {
  const go = (html.match(/wpsafelink_go=([A-Za-z0-9+/=]+)/) || [])[1] || ''
  const mp = (html.match(/wpsl_mp=([A-Za-z0-9]+)/) || [])[1] || ''
  const site = pickRedirect(html)
  return { go, mp, site }
}

function pickGate(html) {
  if (!/name=["']ad_form_data["']/.test(html)) return null
  const action = (html.match(/id=["']go-link["'][^>]*action=["']([^"']+)["']/) || [])[1]
  if (!action) return null
  const csrf = (html.match(/name=["']_csrfToken["'][^>]*value=["']([^"']+)["']/) || [])[1] || ''
  const adForm = (html.match(/name=["']ad_form_data["'][^>]*value=["']([^"']+)["']/) || [])[1] || ''
  const fields = decodeURIComponent((html.match(/name=["']_Token\[fields\]["'][^>]*value=["']([^"']+)["']/) || [])[1] || '')
  const unlocked = decodeURIComponent((html.match(/name=["']_Token\[unlocked\]["'][^>]*value=["']([^"']+)["']/) || [])[1] || '')
  const waitMatch = html.match(/counter_value["']?\s*:\s*["']?(\d+)/)
  return { action, csrf, adForm, fields, unlocked, wait: waitMatch ? Number(waitMatch[1]) : 5 }
}

function decodeGo(value) {
  try { return Buffer.from(value, 'base64').toString('utf8') } catch { return '' }
}

async function followChain(session, url, page, maxHops = 8, extraHeaders = {}) {
  for (let hop = 0; hop < maxHops; hop++) {
    const location = page.headers.location
    if (location) {
      url = new URL(location, url).toString()
      page = await session.request(url, { headers: extraHeaders })
      continue
    }
    const next = pickRedirect(page.body)
    if (next) {
      url = next.replace(/^\/\//, 'https://')
      page = await session.request(url, { headers: extraHeaders })
      continue
    }
    break
  }
  return { url, page }
}

async function resolve(input) {
  const code = parseCode(input)
  if (!code) throw new Error('kode link wajib diisi')
  const session = newSession()
  const steps = []
  try {
    let url = `${baseUrl}/${code}`
    let page = await session.request(url)
    ;({ url, page } = await followChain(session, url, page, 6))
    if (page.status === 403 && /cf-mitigated/.test(JSON.stringify(page.headers))) {
      throw new Error('tertahan Cloudflare')
    }

    const freePath = (page.body.match(/href=["'](\/al\/free\/[^"']+)["']/) || [])[1]
    if (!freePath) throw new Error('halaman interstitial tidak ditemukan')
    steps.push('interstitial')

    page = await session.request(new URL(freePath, baseUrl).toString())
    const nonce = pickNonce(page.body)
    if (!nonce) throw new Error('nonce tidak ditemukan')

    const answer = jawabanCadangan(nonce)
    const verify = await session.request(`${baseUrl}/al/verify/${code}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        'x-requested-with': 'XMLHttpRequest',
        accept: 'application/json, text/javascript, */*; q=0.01',
        'sec-fetch-site': 'same-origin',
        'sec-fetch-mode': 'cors',
        'sec-fetch-dest': 'empty'
      },
      body: `nt_fb=${answer}&nt_dari=tantangan`
    })
    if (!/ok["']?\s*:\s*true/i.test(verify.body)) throw new Error(`verifikasi ditolak: ${verify.status}`)
    steps.push('verify')

    url = `${baseUrl}/al/free/${code}`
    page = await session.request(url)
    ;({ url, page } = await followChain(session, url, page, 8))

    for (let round = 0; round < 10; round++) {
      const gate = pickGate(page.body)
      if (gate) {
        const origin = new URL(url).origin
        const referer = url
        await sleep(gate.wait * 1000 + 1200)
        const form = new URLSearchParams({
          _method: 'POST',
          _csrfToken: gate.csrf,
          ad_form_data: gate.adForm,
          '_Token[fields]': gate.fields,
          '_Token[unlocked]': gate.unlocked
        })
        const go = await session.request(new URL(gate.action, url).toString(), {
          method: 'POST',
          headers: {
            'content-type': 'application/x-www-form-urlencoded',
            accept: 'application/json, text/javascript, */*; q=0.01',
            'x-requested-with': 'XMLHttpRequest',
            referer,
            origin,
            'sec-fetch-site': 'same-origin',
            'sec-fetch-mode': 'cors',
            'sec-fetch-dest': 'empty'
          },
          body: form.toString()
        })
        let parsed = null
        try { parsed = JSON.parse(go.body) } catch {}
        if (!parsed || parsed.status !== 'success' || !parsed.url) {
          throw new Error(`gate ditolak: ${go.status} ${(parsed && parsed.message) || go.body.slice(0, 80)}`)
        }
        steps.push('gate')
        const finalUrl = parsed.url
        let title = ''
        try {
          const head = await session.request(finalUrl, { headers: { referer: `${origin}/` } })
          const titleMatch = head.body.match(/<title>([^<]*)<\/title>/i)
          if (titleMatch) title = titleMatch[1].trim()
        } catch {}
        return { code, finalUrl, title, steps }
      }

      const landingHost = new URL(url).host
      const data = pickDataPage(page.body)
      if (data.go) {
        session.setCookie(landingHost, 'wpsafelink_go', data.go)
        if (data.mp) session.setCookie(landingHost, 'wpsl_mp', data.mp)
        session.setCookie(landingHost, 'enable_human_verification', 'yes')
      }
      page = await session.request(`https://${landingHost}/`, { headers: { referer: `https://${landingHost}/` } })
      url = `https://${landingHost}/`

      const form = pickForm(page.body)
      if (form) {
        const action = new URL(form.action, `https://${landingHost}/`).toString()
        page = await session.request(action, {
          method: 'POST',
          headers: {
            'content-type': 'application/x-www-form-urlencoded',
            referer: `https://${landingHost}/`,
            origin: `https://${landingHost}`,
            'sec-fetch-site': 'same-origin',
            'sec-fetch-mode': 'navigate',
            'sec-fetch-dest': 'document'
          },
          body: `wpsl_nonce=${encodeURIComponent(form.nonce)}&_wp_http_referer=%2F&secondverification=1`
        })
        url = action
        ;({ url, page } = await followChain(session, url, page, 6, { referer: action }))
      }

      const geo = pickGeo(page.body)
      if (!geo) {
        if (page.headers.location) {
          url = new URL(page.headers.location, url).toString()
          page = await session.request(url)
          continue
        }
        throw new Error('form tujuan tidak ditemukan')
      }
      url = new URL(geo, url).toString()
      page = await session.request(url, { headers: { referer: url } })
      ;({ url, page } = await followChain(session, url, page, 6, { referer: url }))
      if (round === 0) steps.push('safelink')
    }
    throw new Error('rantai safelink tidak selesai')
  } finally {
    session.close()
  }
}

const commands = { resolve }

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
