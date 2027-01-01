/**
▸ 𝗡𝗮𝗺𝗲 : sfl.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://sfl.gl
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : untuk membuka shortlink safelinku dan mengambil URL tujuan akhirnya
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- resolve
- detect
- destination
**/

const crypto = require('node:crypto')

const userAgent = 'Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Mobile Safari/537.36'
const maxHops = 15
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

const headers = {
  'User-Agent': userAgent,
  Accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'Accept-Language': 'id-ID,id;q=0.9,en-US;q=0.8,en;q=0.7',
  'Accept-Encoding': 'gzip, deflate'
}

class CookieJar {
  constructor() {
    this.cookies = new Map()
  }

  setFromHeaders(headers) {
    if (!headers) return
    const list = typeof headers.getSetCookie === 'function'
      ? headers.getSetCookie()
      : headers.get('set-cookie') ? [headers.get('set-cookie')] : []
    for (const raw of list) {
      if (!raw) continue
      const nv = raw.split(';')[0].trim()
      const eq = nv.indexOf('=')
      if (eq === -1) continue
      this.cookies.set(nv.slice(0, eq).trim(), nv.slice(eq + 1).trim())
    }
  }

  header() {
    return [...this.cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ')
  }

  get(name) {
    return this.cookies.get(name)
  }
}

class HeaderJar {
  constructor() {
    this.map = new Map()
  }

  absorb(headers) {
    if (!headers) return
    for (const [k, v] of headers.entries()) {
      if (['x-session', 'x-dl', 'x-vt', 'x-referer'].includes(k.toLowerCase())) this.map.set(k.toLowerCase(), v)
    }
  }

  toObject() {
    const out = {}
    for (const [k, v] of this.map.entries()) {
      out[k.replace(/(^|-)([a-z])/g, (_, p, c) => p + c.toUpperCase())] = v
    }
    return out
  }
}

async function fetchWithJar(url, options, jar, xJar, ua = userAgent) {
  let currentUrl = url
  let method = options.method || 'GET'
  let body = options.body
  const reqHeaders = {
    ...headers,
    'User-Agent': ua,
    ...(options.headers || {})
  }

  let redirectCount = 0
  while (true) {
    if (jar) {
      const c = jar.header()
      if (c) reqHeaders.Cookie = c
    }
    if (xJar) Object.assign(reqHeaders, xJar.toObject())

    const response = await fetch(currentUrl, {
      method,
      headers: reqHeaders,
      body,
      redirect: 'manual',
      signal: AbortSignal.timeout(25000)
    })

    if (jar) jar.setFromHeaders(response.headers)
    if (xJar) xJar.absorb(response.headers)

    if (response.status >= 300 && response.status < 400) {
      const loc = response.headers.get('location')
      if (!loc || redirectCount >= maxHops) return { response, url: currentUrl }
      redirectCount++
      reqHeaders.Referer = currentUrl
      currentUrl = new URL(loc, currentUrl).href
      method = 'GET'
      body = undefined
      delete reqHeaders['Content-Type']
      delete reqHeaders['Content-Length']
      continue
    }

    return { response, url: currentUrl }
  }
}

function sessionToken(rawXsrfCookie) {
  const unquoted = decodeURIComponent(rawXsrfCookie)
  const dummyFp = crypto.createHash('sha256').update('webgl:dummy||audio:12.34||canvas:abc||fonts:20||system:8CPU,8GB||env:Asia/Jakarta').digest('hex')
  const suffix = '#' + Buffer.from(dummyFp).toString('base64')
  const base = unquoted.length > 128 ? unquoted.slice(0, 128) : unquoted
  return base.slice(0, 128 - suffix.length) + suffix
}

function detectSafelink(html) {
  const form = html.match(/<form[^>]+action=["']([^"']+)["'][^>]*>([\s\S]*?)<\/form>/i)
  const ray = html.match(/name=["']ray_id["']\s+value=["']([^"']+)["']/i)
  const alias = html.match(/name=["']alias["']\s+value=["']([^"']+)["']/i)
  if (!form || !ray) return null
  return { action: form[1], rayId: ray[1], alias: alias ? alias[1] : null }
}

function extractDestination(html) {
  const patterns = [
    /window\.location\.href\s*=\s*["']([^"']+)["']/i,
    /window\.location\.replace\(\s*["']([^"']+)["']\s*\)/i,
    /location\.href\s*=\s*["']([^"']+)["']/i,
    /location\.replace\(\s*["']([^"']+)["']\s*\)/i,
    /window\.location\s*=\s*["']([^"']+)["']/i,
    /<meta[^>]+http-equiv=["']refresh["'][^>]+content=["'][^"']*url=([^"']+)["']/i
  ]
  for (const re of patterns) {
    const m = html.match(re)
    if (!m) continue
    const u = m[1]
      .replace(/\\\//g, '/')
      .replace(/\\u0026/g, '&')
      .replace(/&amp;/g, '&')
      .replace(/\\u003d/g, '=')
      .replace(/\\u003f/g, '?')
    if (/^https?:\/\//i.test(u)) return u
  }
  return null
}

function isFinalDestination(url) {
  if (!url) return false
  if (!/^https?:\/\//i.test(url)) return false
  if (/sfl\.gl|safelinku|khaddavi|comun\.id|cloudflare|challenge/i.test(url)) return false
  if (/\/ready\/go|\/redirect\.php|\/api\//i.test(url)) return false
  return true
}

function isCloudflareChallenge(status, html, headers) {
  if (status === 403 || status === 429 || status === 503) return true
  if (headers && headers.get && headers.get('cf-mitigated')) return true
  const sample = String(html || '').slice(0, 4000)
  return /<title>\s*Just a moment\.\.\.\s*<\/title>|cf-browser-verification|cf_chl_opt|Enable JavaScript and cookies to continue/i.test(sample)
}

function isBlockedPage(status, html) {
  const sample = String(html || '').slice(0, 4000)
  if (!/Sorry, you have been blocked|You are unable to access/i.test(sample)) return false
  return !/cf_chl_opt|challenge-platform|Just a moment\.\.\./i.test(sample)
}

function validateInput(input) {
  const value = String(input || '').trim()
  if (!value) throw new Error('url wajib diisi')
  const url = new URL(/^[a-z][a-z0-9+.-]*:\/\//i.test(value) ? value : `https://${value}`)
  if (!/^https?:$/.test(url.protocol)) throw new Error('hanya http/https yang didukung')
  return url.toString()
}

function shortCode(url) {
  try {
    const parts = new URL(url).pathname.split('/').filter(Boolean)
    return parts.length ? parts[parts.length - 1] : null
  } catch {
    return null
  }
}

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return null
  }
}

function detectService(urls) {
  const joined = (urls || []).join(' ')
  if (/khaddavi|safelinku|sfl\.gl/i.test(joined)) return 'safelinku'
  if (/ouo\.(io|press)/i.test(joined)) return 'ouo'
  if (/shrinkme|shrinke\./i.test(joined)) return 'shrinkme'
  if (/linkvertise/i.test(joined)) return 'linkvertise'
  if (/adf\.ly/i.test(joined)) return 'adfly'
  if (/bit\.ly/i.test(joined)) return 'bitly'
  if (/tinyurl/i.test(joined)) return 'tinyurl'
  return 'unknown'
}

async function bypassSafelink(shortUrl, initialHtml, jar, opts = {}) {
  const ua = opts.userAgent || userAgent
  const xJar = new HeaderJar()
  const html = initialHtml || await (await fetchWithJar(shortUrl, {}, jar, xJar, ua)).response.text()
  const sl = detectSafelink(html)
  if (!sl) return null

  const parsedAction = new URL(sl.action, shortUrl)
  const gateway = `${parsedAction.protocol}//${parsedAction.host}`
  const aliasParam = sl.alias ? `&alias=${encodeURIComponent(sl.alias)}` : ''
  const redirectUrl = `${gateway}/redirect.php?ray_id=${encodeURIComponent(sl.rayId)}${aliasParam}`

  const r2 = await fetchWithJar(redirectUrl, { headers: { Referer: shortUrl } }, jar, xJar, ua)
  await r2.response.text()
  let referer = r2.url

  const apiHeaders = () => {
    const xTok = jar.get('XSRF-TOKEN')
    const h = {
      Origin: gateway,
      Referer: referer,
      'Content-Type': 'application/json',
      Accept: '*/*',
      'X-Requested-With': 'XMLHttpRequest',
      'ngrok-skip-browser-warning': 'true',
      'Idempotency-Key': crypto.randomUUID(),
      'Sec-Fetch-Site': 'same-origin',
      'Sec-Fetch-Mode': 'cors',
      'Sec-Fetch-Dest': 'empty'
    }
    if (xTok) h['X-Token-Auth'] = sessionToken(xTok)
    return h
  }

  let xsrf = jar.get('XSRF-TOKEN')
  if (!xsrf) throw new Error('XSRF-TOKEN tidak ada')

  const s1 = await fetchWithJar(`${gateway}/api/session`, { method: 'POST', headers: apiHeaders(), body: JSON.stringify({ _token: sessionToken(xsrf) }) }, jar, xJar, ua)
  await s1.response.text()
  referer = s1.url

  await sleep(opts.stepDelayMs ?? 800)
  const v = await fetchWithJar(`${gateway}/api/verify`, { method: 'POST', headers: apiHeaders(), body: JSON.stringify({ _a: 0 }) }, jar, xJar, ua)
  const vText = await v.response.text()
  let vData
  try {
    vData = JSON.parse(vText)
  } catch {
    throw new Error('verify bukan JSON')
  }
  if (!vData.target) throw new Error('verify tidak return target')
  referer = v.url

  let targetUrl = vData.target
  if (!/^https?:\/\//i.test(targetUrl)) targetUrl = gateway + (targetUrl.startsWith('/') ? '' : '/') + targetUrl

  const r3 = await fetchWithJar(targetUrl, { headers: { Referer: referer } }, jar, xJar, ua)
  const r3Html = await r3.response.text()
  referer = r3.url

  const directFinal = extractDestination(r3Html)
  if (directFinal && isFinalDestination(directFinal)) return directFinal

  await sleep(opts.sessionDelayMs ?? 1000)
  xsrf = jar.get('XSRF-TOKEN') || xsrf
  const s2 = await fetchWithJar(`${gateway}/api/session`, { method: 'POST', headers: apiHeaders(), body: JSON.stringify({ _token: sessionToken(xsrf) }) }, jar, xJar, ua)
  await s2.response.text()
  referer = s2.url

  await sleep(opts.goDelayMs ?? 1500)
  const key = 500
  const size = `${(1920 + key) * 2}.${(1080 + key) * 2}`
  const go = await fetchWithJar(`${gateway}/api/go`, { method: 'POST', headers: apiHeaders(), body: JSON.stringify({ key, size }) }, jar, xJar, ua)
  const goText = await go.response.text()

  let goData
  try {
    goData = JSON.parse(goText)
  } catch {
    throw new Error('go bukan JSON')
  }

  let readyUrl = goData.url
  if (!readyUrl) {
    const d = extractDestination(goText)
    if (d && isFinalDestination(d)) return d
    throw new Error('go tidak return url')
  }
  if (!/^https?:\/\//i.test(readyUrl)) readyUrl = new URL(readyUrl, gateway).href
  try {
    const readyOrigin = new URL(readyUrl).origin
    const gatewayOrigin = new URL(gateway).origin
    if (/sfl\.gl/i.test(readyOrigin) && readyOrigin !== gatewayOrigin) {
      const swapped = new URL(readyUrl)
      readyUrl = `${gatewayOrigin}${swapped.pathname}${swapped.search}`
    }
  } catch {}
  referer = go.url

  const r6 = await fetchWithJar(readyUrl, {
    headers: {
      Referer: referer,
      'Sec-Fetch-Site': 'cross-site',
      'Sec-Fetch-Mode': 'navigate',
      'Sec-Fetch-Dest': 'document'
    }
  }, jar, xJar, ua)
  const r6Html = await r6.response.text()

  const finalFromReady = extractDestination(r6Html)
  if (finalFromReady) return finalFromReady
  if (isFinalDestination(readyUrl)) return readyUrl
  throw new Error('ready page tidak punya destination')
}

async function tryFallbackHosts(code, jar, ua) {
  if (!code) return null
  for (const host of ['https://khaddavi.net', 'https://safelinku.com']) {
    const candidate = `${host}/${code}`
    try {
      const r = await fetchWithJar(candidate, {}, jar, new HeaderJar(), ua)
      const html = await r.response.text()
      if (isBlockedPage(r.response.status, html)) continue
      if (isCloudflareChallenge(r.response.status, html, r.response.headers)) continue
      if (!detectSafelink(html)) continue
      return { html, sourceUrl: candidate }
    } catch {}
  }
  return null
}

async function resolve(input, opts = {}) {
  const started = Date.now()
  const url = validateInput(input)
  const ua = opts.userAgent || userAgent
  const jar = new CookieJar()
  const initial = await fetchWithJar(url, {}, jar, new HeaderJar(), ua)
  const initialHtml = await initial.response.text()

  const finish = (destination, extra = {}) => ({
    input: url,
    finalUrl: destination,
    destination: hostOf(destination),
    service: detectService([url, destination]),
    usedFallback: false,
    elapsedMs: Date.now() - started,
    ...extra
  })

  const tryFallback = async () => {
    const fb = await tryFallbackHosts(shortCode(url), jar, ua)
    if (!fb) return null
    const destination = await bypassSafelink(fb.sourceUrl, fb.html, jar, { ...opts, userAgent: ua })
    return destination ? finish(destination, { usedFallback: true }) : null
  }

  if (isBlockedPage(initial.response.status, initialHtml)) {
    const result = await tryFallback()
    if (result) return result
    throw new Error(`IP diblokir Cloudflare (block page, status ${initial.response.status}); host fallback juga gagal`)
  }

  if (isCloudflareChallenge(initial.response.status, initialHtml, initial.response.headers)) {
    const result = await tryFallback()
    if (result) return result
    throw new Error(`Cloudflare challenge (status ${initial.response.status}); solver browser tidak tersedia`)
  }

  const destination = await bypassSafelink(url, initialHtml, jar, { ...opts, userAgent: ua })
  if (!destination) throw new Error('halaman safelink tidak terdeteksi')
  return finish(destination)
}

async function detect(input, opts = {}) {
  const url = validateInput(input)
  const jar = new CookieJar()
  const r = await fetchWithJar(url, {}, jar, new HeaderJar(), opts.userAgent || userAgent)
  const html = await r.response.text()
  return {
    input: url,
    status: r.response.status,
    blocked: isBlockedPage(r.response.status, html),
    challenged: isCloudflareChallenge(r.response.status, html, r.response.headers),
    form: detectSafelink(html),
    destination: extractDestination(html)
  }
}

async function destination(input, opts = {}) {
  const result = await resolve(input, opts)
  return { input: result.input, destination: result.finalUrl, host: result.destination }
}

const commands = { resolve, detect, destination }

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
