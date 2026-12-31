/**
▸ 𝗡𝗮𝗺𝗲 : fluxsms.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://fluxsms.org
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : daftar akun FluxSMS lewat email sementara, aktivasi kode, login, ambil API token, lalu tarik SMS, voice, nomor, range, notifikasi
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- regis
- login
- apikey
- regenerate
- session
- logout
- account
- sms
- otp
- summary
- facets
- voice
- numbers
- ranges
- assigned
- notifications
- popup
- whitelabel
- support
**/

const crypto = require('crypto')
const fs = require('fs')
const path = require('path')

const baseUrl = 'https://fluxsms.org'
const userAgent = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36'
const storePath = path.join(process.cwd(), 'fluxsms-accounts.json')
const defaultPassword = 'FluxSms123'

const cookies = new Map()

function cookieHeader() {
  return [...cookies.entries()].map(([k, v]) => `${k}=${v}`).join('; ')
}

async function request(url, options = {}) {
  const target = url.startsWith('http') ? url : new URL(url, baseUrl)
  const headers = { 'user-agent': userAgent, ...(options.headers || {}) }
  if (cookies.size) headers.cookie = cookieHeader()
  const res = await fetch(target, {
    ...options,
    headers,
    redirect: 'manual',
    signal: AbortSignal.timeout(options.timeout || 30000)
  })
  const setCookies = res.headers.getSetCookie ? res.headers.getSetCookie() : []
  for (const raw of setCookies) {
    const kv = raw.split(';')[0]
    const i = kv.indexOf('=')
    if (i > 0) cookies.set(kv.slice(0, i), kv.slice(i + 1))
  }
  return res
}

async function json(url, options = {}) {
  const res = await request(url, options)
  const text = await res.text()
  let data = null
  try { data = JSON.parse(text) } catch { data = null }
  if (!res.ok) {
    const detail = data && data.detail
    const message = typeof detail === 'string' ? detail : (detail && detail.message) || `HTTP ${res.status}`
    throw new Error(message)
  }
  if (data === null) throw new Error(`respons bukan JSON: ${text.slice(0, 120)}`)
  return data
}

function getJson(url) {
  return json(url)
}

function query(params) {
  const clean = {}
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    clean[key] = value
  }
  const search = new URLSearchParams(clean).toString()
  return search ? `?${search}` : ''
}

async function csrfToken() {
  const data = await json('/api/auth/csrf')
  return data.csrfToken
}

function postJson(url, body, token) {
  return json(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-csrf-token': token, origin: baseUrl, referer: `${baseUrl}/signup` },
    body: JSON.stringify(body)
  })
}

function pbkdf2(password, salt, iterations, length) {
  return new Promise((resolve, reject) =>
    crypto.pbkdf2(password, salt, iterations, length, 'sha256', (error, key) => error ? reject(error) : resolve(key)))
}

async function solveAltcha(purpose) {
  const challenge = await json(`/api/captcha/challenge?purpose=${purpose}`)
  const params = challenge.parameters
  const nonce = Buffer.from(params.nonce, 'hex')
  const salt = Buffer.from(params.salt, 'hex')
  const password = Buffer.alloc(nonce.length + 4)
  nonce.copy(password)
  const started = Date.now()
  for (let counter = 0; counter < 5000000; counter++) {
    password.writeUInt32BE(counter, nonce.length)
    const key = await pbkdf2(password, salt, params.cost, params.keyLength || 32)
    if (key.toString('hex').startsWith(params.keyPrefix)) {
      return Buffer.from(JSON.stringify({
        challenge: { parameters: params, signature: challenge.signature },
        solution: { counter, derivedKey: key.toString('hex'), time: Date.now() - started }
      })).toString('base64')
    }
  }
  throw new Error('altcha tidak terpecahkan')
}

async function createInbox() {
  const data = await json('https://api.guerrillamail.com/ajax.php?f=get_email_address')
  return { address: data.email_addr, sid: data.sid_token }
}

async function waitForCode(sid, timeoutMs = 180000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    await new Promise(resolve => setTimeout(resolve, 3000))
    const list = await json(`https://api.guerrillamail.com/ajax.php?f=get_email_list&sid_token=${sid}&offset=0`)
    for (const mail of list.list || []) {
      if (/guerrillamail/i.test(mail.mail_from)) continue
      const body = await json(`https://api.guerrillamail.com/ajax.php?f=fetch_email&sid_token=${sid}&email_id=${mail.mail_id}`)
      const hit = String(body.mail_body || '').match(/activation code[\s\S]{0,400}?(\d{6})</i)
      if (hit) return hit[1]
    }
  }
  throw new Error('kode aktivasi tidak masuk')
}

function loadStore() {
  try { return JSON.parse(fs.readFileSync(storePath, 'utf8')) } catch { return [] }
}

function saveStore(accounts) {
  fs.writeFileSync(storePath, JSON.stringify(accounts, null, 2))
}

function findAccount(username) {
  const account = loadStore().find(item => item.username === username)
  if (!account) throw new Error(`akun ${username} tidak ada di ${path.basename(storePath)}`)
  return account
}

async function registerOne() {
  const inbox = await createInbox()
  const username = `flux${Date.now().toString().slice(-8)}${Math.floor(Math.random() * 90 + 10)}`
  const altcha = await solveAltcha('signup')
  const token = await csrfToken()
  const created = await postJson('/api/auth/signup', {
    fullName: 'Flux User',
    username,
    email: inbox.address,
    password: defaultPassword,
    services: 'sms',
    language: 'en',
    altcha
  }, token)
  const code = await waitForCode(inbox.sid, 180000)
  const activated = await postJson('/api/auth/activate-code', { login: username, code }, await csrfToken())
  return { username, email: inbox.address, password: defaultPassword, userId: created.userId, activated: activated.activated === true }
}

async function register(count = 1) {
  const total = Math.max(1, Number(count) || 1)
  const accounts = loadStore()
  const created = []
  for (let i = 0; i < total; i++) {
    const account = await registerOne()
    accounts.push({ ...account, createdAt: new Date().toISOString() })
    saveStore(accounts)
    created.push(account)
  }
  return { created: created.length, accounts: created, store: storePath }
}

async function login(username, password) {
  if (!username || !password) throw new Error('username dan password wajib diisi')
  const altcha = await solveAltcha('login')
  const token = await csrfToken()
  const data = await postJson('/api/auth/login', { username, password, altcha, sessionMode: 'cookie' }, token)
  if (data.mfaRequired) throw new Error('akun memakai MFA, login manual diperlukan')
  return { username: data.user?.username || username, role: data.user?.role || null, status: data.user?.status || null }
}

async function ensureSession(username, password) {
  if (!username) return
  await login(username, password || findAccount(username).password)
}

async function apikey(username, password) {
  await ensureSession(username, password)
  const data = await getJson('/api/api-management/my-token')
  if (!data.token) throw new Error('token tidak tersedia, login dulu')
  return {
    token: data.token,
    preview: data.api_token_preview || null,
    scope: data.scope || null,
    scopes: data.scopes || [],
    baseUrl: data.base_url || baseUrl,
    apiBase: data.api_base || null,
    authHeader: (data.auth_header || 'Authorization: Bearer {token}').replace('{token}', data.token),
    createdAt: data.created_at || null,
    lastUsedAt: data.last_used_at || null
  }
}

async function regenerate(username, password) {
  await ensureSession(username, password)
  const data = await postJson('/api/api-management/regenerate-token', {}, await csrfToken())
  return { token: data.token || null, preview: data.api_token_preview || null, regenerated: true }
}

async function session() {
  const data = await getJson('/api/auth/session')
  if (!data.user) return { loggedIn: false }
  return { loggedIn: true, user: data.user }
}

async function logout() {
  await postJson('/api/auth/logout', {}, await csrfToken())
  cookies.clear()
  return { loggedOut: true }
}

async function sms(username, options = {}) {
  await ensureSession(username, options.password)
  const params = query({
    service: options.service,
    number: options.number,
    search: options.search,
    sender: options.sender,
    rangeName: options.rangeName,
    from: options.from,
    to: options.to,
    page: options.page,
    limit: options.limit,
    includeSummary: options.summary,
    includeFacets: options.facets
  })
  return getJson(`/api/sms${params}`)
}

async function otp(username, options = {}) {
  const data = await sms(username, { ...options, limit: options.limit || 50 })
  const rows = (data.data || []).filter(row => row.otp)
  return { data: rows, total: rows.length, scanned: (data.data || []).length }
}

async function summary(username, options = {}) {
  const data = await sms(username, { ...options, summary: true, facets: true, limit: 1 })
  return { summary: data.summary || null, facets: data.facets || null }
}

async function voice(username, options = {}) {
  await ensureSession(username, options.password)
  const params = query({
    from: options.from,
    to: options.to,
    number: options.number,
    cli: options.cli,
    service: options.service,
    rangeName: options.rangeName,
    search: options.search,
    otpOnly: options.otpOnly,
    includeAudio: options.includeAudio,
    page: options.page,
    limit: options.limit
  })
  return getJson(`/api/voice${params}`)
}

async function numbers(username, options = {}) {
  await ensureSession(username, options.password)
  const params = query({
    search: options.search,
    country: options.country,
    exact: options.exact,
    page: options.page,
    limit: options.limit
  })
  return getJson(`/api/numbers${params}`)
}

async function ranges(username, options = {}) {
  await ensureSession(username, options.password)
  const params = query({ search: options.search, country: options.country, limit: options.limit })
  return getJson(`/api/ranges${params}`)
}

async function assigned(username, options = {}) {
  await ensureSession(username, options.password)
  return getJson(`/api/numbers-ext/assigned-ranges${query({ search: options.search })}`)
}

async function notifications(username, options = {}) {
  await ensureSession(username, options.password)
  return getJson(`/api/notifications${query({ limit: options.limit })}`)
}

async function popup(username, options = {}) {
  await ensureSession(username, options.password)
  return getJson('/api/notifications/popup')
}

async function whitelabel(username, options = {}) {
  await ensureSession(username, options.password)
  return getJson('/api/whitelabel')
}

async function support(username, options = {}) {
  await ensureSession(username, options.password)
  return getJson('/api/support-chat/summary')
}

async function account(username, options = {}) {
  await ensureSession(username, options.password)
  const data = await getJson('/api/auth/session')
  return data.user || null
}

const commands = {
  regis: register,
  register,
  login,
  apikey,
  regenerate,
  session,
  logout,
  sms,
  otp,
  summary,
  voice,
  numbers,
  ranges,
  assigned,
  notifications,
  popup,
  whitelabel,
  support,
  account
}

function parseArgs(args) {
  const positional = []
  const options = {}
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]
    if (!arg.startsWith('--')) { positional.push(arg); continue }
    const key = arg.slice(2)
    const next = args[i + 1]
    if (next === undefined || next.startsWith('--')) { options[key] = true; continue }
    options[key] = next
    i++
  }
  return { positional, options }
}

async function main([command, ...args]) {
  if (!Object.hasOwn(commands, command)) throw new Error(`pakai: ${Object.keys(commands).join(', ')}`)
  const { positional, options } = parseArgs(args)
  const takesOptions = ['sms', 'otp', 'summary', 'voice', 'numbers', 'ranges', 'assigned', 'notifications', 'popup', 'whitelabel', 'support', 'account']
  const result = takesOptions.includes(command)
    ? await commands[command](positional[0], options)
    : await commands[command](...positional)
  console.log(JSON.stringify({ status: true, result }, null, 2))
}

if (require.main === module) {
  main(process.argv.slice(2)).catch(error => {
    console.log(JSON.stringify({ status: false, message: error.message }, null, 2))
    process.exitCode = 1
  })
}

module.exports = commands