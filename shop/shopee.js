/**
▸ 𝗡𝗮𝗺𝗲 : shopee.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://shopee.co.id
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : untuk mengambil kategori, toko official, mall, saran pencarian, serta login dan OTP Shopee Indonesia
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- categories
- shops
- shopCategories
- mall
- suggest
- login
- sendOtp
- verifyOtp
**/

const crypto = require('crypto')
const fs = require('fs')

const baseUrl = 'https://shopee.co.id'
const userAgent = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/156.0.0.0 Safari/537.36'

const otpOperation = { register: 8, login: 2, smsLogin: 4, newDevice: 5 }
const otpChannel = { sms: 1, voice: 2, whatsapp: 3, email: 4 }
const otpErrors = {
  23500152: 'nomor terdaftar, perlu konfirmasi channel',
  23500101: 'kode terkirim',
  23500157: 'nomor belum terdaftar',
  23500158: 'nomor tidak valid atau diblokir',
  23500000: 'otp benar',
  23500002: 'otp salah'
}

async function request(path) {
  const res = await fetch(new URL(path, baseUrl), {
    headers: {
      'user-agent': userAgent,
      accept: 'application/json',
      referer: 'https://shopee.co.id/',
      'x-api-source': 'pc'
    },
    signal: AbortSignal.timeout(25000)
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  const json = await res.json()
  if (json.error && json.error !== 0) throw new Error(json.error_msg || `error ${json.error}`)
  return json
}

function shapeCategory(c) {
  return {
    id: c.catid,
    parentId: c.parent_catid,
    name: c.name,
    displayName: c.display_name,
    image: c.image ? `https://down-id.img.susercontent.com/file/${c.image}` : null,
    level: c.level,
    children: (c.children ?? []).map(shapeCategory)
  }
}

async function categories() {
  const json = await request('/api/v4/pages/get_category_tree')
  return (json.data?.category_list ?? []).map(shapeCategory)
}

async function shopCategories(shopid) {
  const id = Number(shopid)
  if (!Number.isInteger(id) || id <= 0) throw new Error('shopid tidak valid')
  const json = await request(`/api/v4/shop/get_categories?shopid=${id}`)
  return (json.data?.shop_categories ?? []).map(c => ({
    id: c.shop_category_id,
    name: c.display_name,
    image: c.image ? `https://down-id.img.susercontent.com/file/${c.image}` : null
  }))
}

async function shops(categoryId = -2, limit = 20, offset = 0) {
  const cat = Number(categoryId)
  const lim = Math.min(Math.max(Number(limit) || 20, 1), 50)
  const off = Math.max(Number(offset) || 0, 0)
  const json = await request(`/api/v4/official_shop/get_shops?offset=${off}&limit=${lim}&category_id=${Number.isInteger(cat) ? cat : -2}`)
  const data = json.data ?? {}
  return {
    total: data.total ?? 0,
    offset: off,
    limit: lim,
    shops: (data.official_shops ?? []).map(s => ({
      shopid: s.shopid,
      userid: s.userid,
      username: s.username,
      name: s.shop_name,
      brand: s.brand_name ?? null,
      brandLabel: s.brand_label ?? null,
      shopType: s.shop_type ?? null,
      createdAt: s.ctime ? new Date(s.ctime * 1000).toISOString() : null,
      logo: s.logo_pc ? `https://down-id.img.susercontent.com/file/${s.logo_pc}` : null
    }))
  }
}

async function mall() {
  const json = await request('/api/v4/mall/get_mall_squares')
  return (json.data?.mall_squares ?? []).map(m => ({
    order: m.order,
    name: m.display_name,
    url: m.redirect_url,
    image: m.image ? `https://down-id.img.susercontent.com/file/${m.image}` : null
  }))
}

async function suggest(limit = 8, offset = 0) {
  const lim = Math.min(Math.max(Number(limit) || 8, 1), 20)
  const off = Math.max(Number(offset) || 0, 0)
  const json = await request(`/api/v4/search/search_suggestion?bundle=popsearch&limit=${lim}&offset=${off}`)
  const queries = json.data?.queries ?? []
  return queries.map(q => ({
    text: q.text,
    image: q.pic?.[0] ? `https://down-id.img.susercontent.com/file/${q.pic[0]}` : null
  }))
}

async function postJson(path, body, headers = {}) {
  const res = await fetch(new URL(path, baseUrl), {
    method: 'POST',
    headers: {
      'user-agent': userAgent,
      accept: 'application/json',
      'content-type': 'application/json',
      referer: 'https://shopee.co.id/buyer/login',
      'x-api-source': 'pc',
      'x-requested-with': 'XMLHttpRequest',
      ...headers
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(25000)
  })
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.json()
}

function passwordHash(password) {
  const md5 = crypto.createHash('md5').update(password).digest('hex')
  return crypto.createHash('sha256').update(md5).digest('hex')
}

function normalizePhone(phone) {
  const digits = String(phone ?? '').replace(/\D/g, '')
  if (!digits) throw new Error('phone wajib diisi')
  return digits.startsWith('0') ? `62${digits.slice(1)}` : digits
}

async function login(identifier, password) {
  if (!identifier || !password) throw new Error('identifier dan password wajib diisi')
  const isEmail = /@/.test(identifier)
  const body = {
    password: passwordHash(password),
    support_ivs: true,
    stay_logged_in: false
  }
  if (isEmail) body.email = identifier
  else if (/^\d[\d\s+-]+$/.test(identifier)) body.phone = normalizePhone(identifier)
  else body.username = identifier
  const json = await postJson('/api/v4/account/login_by_password', body)
  if (json.error) {
    const reason = {
      2: 'akun atau password salah',
      9: 'login ditolak: aktivitas tidak biasa (F02)'
    }[json.error] ?? json.error_msg ?? `error ${json.error}`
    throw new Error(reason)
  }
  return json.data ?? { success: true }
}

async function pageSession() {
  const { chromium } = require('playwright-core')
  const fallback = '/root/.cache/ms-playwright/chromium-1260/chrome-linux64/chrome'
  const resolved = chromium.executablePath()
  const executablePath = process.env.CHROME ?? (fs.existsSync(resolved) ? resolved : fallback)
  const browser = await chromium.launch({ executablePath, args: ['--no-sandbox'] })
  const context = await browser.newContext({
    viewport: { width: 1280, height: 900 },
    userAgent
  })
  const page = await context.newPage()
  await page.goto('https://shopee.co.id/buyer/signup', { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForTimeout(8000)
  const call = (path, body, headers = {}) => page.evaluate(async ([path, body, headers]) => {
    const res = await fetch(path, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-source': 'pc', 'x-requested-with': 'XMLHttpRequest', ...headers },
      body: JSON.stringify(body),
      credentials: 'include'
    })
    const text = await res.text()
    let data = null
    try { data = JSON.parse(text) } catch {}
    return { status: res.status, data, text }
  }, [path, body, headers])
  return { browser, call }
}

function otpArgs(value) {
  if (value == null) return {}
  if (typeof value === 'object') return value
  const text = String(value).trim()
  if (!text) return {}
  if (/^\d+$/.test(text)) return { operation: Number(text) }
  return { operation: text }
}

async function sendOtp(phone, options, channelArg) {
  const opts = otpArgs(options)
  if (channelArg != null) opts.channel = channelArg
  const number = normalizePhone(phone)
  const opValue = opts.operation ?? 'register'
  const operation = otpOperation[opValue] ?? Number(opValue) ?? 8
  const chValue = opts.channel ?? 'sms'
  const channel = otpChannel[chValue] ?? Number(chValue) ?? 1
  if (!Number.isFinite(operation) || !Number.isFinite(channel)) throw new Error('operation atau channel tidak valid')
  const { browser, call } = await pageSession()
  try {
    const body = { phone: number, operation, channel, supported_channels: [3, 2, 1] }
    if (opts.seed) body.seed = opts.seed
    const res = await call('/api/v4/otp/send_vcode', body)
    const outer = res.data ?? {}
    const data = outer.data ?? {}
    return {
      error: outer.error ?? null,
      message: otpErrors[outer.error] ?? outer.error_msg ?? null,
      seed: data.seed ?? null,
      deliveryChannel: data.delivery_channel ?? null,
      availableChannels: data.available_channels ?? [],
      preferredChannel: data.preferred_channel ?? null,
      trackingId: data.otp_tracking_id ?? null
    }
  } finally {
    await browser.close()
  }
}

async function verifyOtp(phone, otp, options, seedArg) {
  const opts = otpArgs(options)
  if (seedArg != null) opts.seed = seedArg
  const number = normalizePhone(phone)
  const code = String(otp ?? '').trim()
  if (!/^\d{4,8}$/.test(code)) throw new Error('otp tidak valid')
  const opValue = opts.operation ?? 'register'
  const operation = otpOperation[opValue] ?? Number(opValue) ?? 8
  if (!Number.isFinite(operation)) throw new Error('operation tidak valid')
  const { browser, call } = await pageSession()
  try {
    const body = { phone: number, otp: code, operation }
    if (opts.seed) body.seed = opts.seed
    const res = await call('/api/v4/otp/verify_vcode', body)
    const outer = res.data ?? {}
    const data = outer.data ?? {}
    return {
      error: outer.error ?? null,
      message: otpErrors[outer.error] ?? outer.error_msg ?? null,
      verified: outer.error === 23500000,
      token: data.otp_token ?? data.token ?? null
    }
  } finally {
    await browser.close()
  }
}

const commands = { categories, shops, shopCategories, mall, suggest, login, sendOtp, verifyOtp }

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
