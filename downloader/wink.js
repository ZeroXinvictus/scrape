/**
▸ 𝗡𝗮𝗺𝗲 : wink.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://vesdk.meitu.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : scraper cloud Wink (vesdk.meitu.com): HD / enhance video & foto, upload, delivery, query
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- hd
- enhance
- feature
- features
- query
**/

const crypto = require('crypto')
const fs = require('fs')

const baseUrl = 'https://vesdk.meitu.com'
const strategyHosts = ['https://strategy.app.meitudata.com/', 'https://strategy-secondary.app.meituyun.com/']
const signId = '6363893335161044992'
const signSecret = 'Emgp*Euwy+$f8#bT'
const uploadSignId = '6184556760494309377'
const uploadSecret = 'aTq3qEh_1ILmsPIt'
const webClientId = '1189857476'
const appVersion = '3.22.5'
const vesdkVersion = '7.11.4'
const userAgent = 'okhttp/4.12.0'
const sigVersion = '1.2'
const pollMs = 3000
const maxPolls = 220
const requestTimeout = 30000
const retryDelays = [1000, 1000, 1000, 1200, 1500, 2000, 3000, 5000, 8000]

const features = {
  'quality-hd': { type: '2', media: 'photo', title: 'Quality HD 2x' },
  'portrait-enhance': { type: '24', media: 'photo', title: 'Portrait enhance' },
  'super-res': { type: '6', media: 'photo', title: 'Super resolution photo', params: { sr_mode: '1' }, gears: { '1080p': '1', '2k': '2', '4k': '3', '8k': '4' } },
  'ai-uhd': { type: '55', media: 'photo', title: 'AI UHD photo', params: { classical: '1' } },
  'color-enhance': { type: '15', media: 'photo', title: 'Color boost photo' },
  'night-enhance': { type: '20', media: 'photo', title: 'Night enhance photo' },
  'denoise': { type: '10', media: 'photo', title: 'Denoise photo' },
  'old-photo-restore': { type: '174', media: 'photo', title: 'Old photo restore' },
  'anime-repair': { type: '111', media: 'photo', title: 'Anime repair' },
  'high-blur-restore': { type: '125', media: 'photo', title: 'High blur repair' },
  'super-res-video': { type: '5', media: 'video', title: 'Super resolution 1080p video', params: { sr_mode: '1' } },
  'ai-uhd-video': { type: '54', media: 'video', title: 'AI UHD video', params: { classical: '1' } },
  'denoise-video': { type: '9', media: 'video', title: 'Denoise video' },
  'color-enhance-video': { type: '14', media: 'video', title: 'Color boost video' },
  'night-enhance-video': { type: '19', media: 'video', title: 'Night enhance video' },
  'frame-interpolation': { type: '4', media: 'video', title: 'Frame interpolation' },
  'cutout': { type: '44', media: 'video', title: 'Video cutout' }
}

const aliases = {
  hd: 'quality-hd',
  'hd-photo': 'quality-hd',
  'photo-hd': 'quality-hd',
  super: 'super-res',
  sr: 'super-res',
  'super-video': 'super-res-video',
  'uhd-ai': 'ai-uhd',
  'uhd-video': 'ai-uhd-video',
  'old-photo': 'old-photo-restore',
  'old-photo-repair': 'old-photo-restore',
  'color-boost': 'color-enhance',
  'night': 'night-enhance',
  noise: 'denoise',
  frames: 'frame-interpolation',
  matting: 'cutout'
}

function pathOf(urlPath) {
  let p = String(urlPath || '')
  if (p.startsWith('/v')) {
    const i = p.indexOf('/', 2)
    p = i !== -1 ? p.slice(i + 1) : p
  } else if (p.startsWith('/')) {
    p = p.slice(1)
  }
  return p
}

function md5NibbleSwapHex(buf) {
  const d = crypto.createHash('md5').update(buf).digest()
  let out = ''
  for (const b of d) out += (b & 0x0f).toString(16) + (b >> 4).toString(16)
  return out
}

function sign(path, values, secret, ts) {
  const tsMs = ts == null ? Date.now() : ts
  const parts = [Buffer.from(path, 'utf8')]
  for (const v of values.map(String).slice().sort()) parts.push(Buffer.from(v, 'utf8'))
  parts.push(Buffer.from(secret, 'utf8'))
  parts.push(Buffer.from(String(tsMs), 'ascii'))
  return { sig: md5NibbleSwapHex(Buffer.concat(parts)), sigTime: String(tsMs), sigVersion }
}

function signedParams(urlPath, params, secret) {
  const values = params.map(([, v]) => String(v))
  const { sig, sigTime, sigVersion: ver } = sign(pathOf(urlPath), values, secret)
  return params.concat([['sig', sig], ['sigTime', sigTime], ['sigVersion', ver]])
}

function randomGid() {
  return String(Math.floor(1e9 + Math.random() * 9e9))
}

function commonParams(gid, extra) {
  const m = new Map()
  m.set('client_id', webClientId)
  for (const [k, v] of [
    ['version', appVersion],
    ['vesdk_version', vesdkVersion],
    ['client_language', 'zh_CN'],
    ['client_os', '14'],
    ['client_model', 'Pixel 6'],
    ['client_network', 'wifi'],
    ['client_channel_id', 'official'],
    ['invoke_from', '1']
  ]) m.set(k, v)
  m.set('gid', gid)
  m.set('client_timestamp', String(Date.now()))
  for (const [k, v] of extra || []) m.set(k, v)
  return [...m.entries()]
}

async function request(method, path, params, gid) {
  const signed = signedParams('/' + path.replace(/^\//, ''), params, signSecret)
  const qs = new URLSearchParams(signed).toString()
  const headers = {
    'User-Agent': userAgent,
    'MT-User-Agent': `mtxx-${appVersion}-Pixel 6-android-14 VESDK/${vesdkVersion} ${userAgent}`,
    'Accept': 'application/json'
  }
  let url = `${baseUrl}/${path.replace(/^\//, '')}`
  const init = { method, headers, signal: AbortSignal.timeout(requestTimeout) }
  if (method === 'GET') {
    url += '?' + qs
  } else {
    headers['Content-Type'] = 'application/x-www-form-urlencoded'
    init.body = qs
  }
  const res = await fetch(url, init)
  const text = await res.text()
  return { status: res.status, body: text }
}

function get(path, params, gid) {
  return request('GET', path, commonParams(gid, params), gid)
}

function post(path, params, gid) {
  return request('POST', path, commonParams(gid, params), gid)
}

function jpegSize(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) return null
  let i = 2
  while (i + 9 < buf.length) {
    if (buf[i] !== 0xff) { i++; continue }
    const marker = buf[i + 1]
    if (marker === 0xd8 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) { i += 2; continue }
    const len = buf.readUInt16BE(i + 2)
    const isSof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc
    if (isSof) return { height: buf.readUInt16BE(i + 5), width: buf.readUInt16BE(i + 7) }
    if (marker === 0xda || marker === 0xd9) break
    i += 2 + len
  }
  return null
}

function pngSize(buf) {
  if (buf.length < 24 || buf.readUInt32BE(0) !== 0x89504e47) return null
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) }
}

function readBox(buf, pos, end) {
  if (pos + 8 > end) return null
  let size = buf.readUInt32BE(pos)
  const type = buf.toString('ascii', pos + 4, pos + 8)
  let header = 8
  if (size === 1) {
    if (pos + 16 > end) return null
    size = Number(buf.readBigUInt64BE(pos + 8))
    header = 16
  } else if (size === 0) {
    size = end - pos
  }
  if (size < header || pos + size > end) return null
  return { type, start: pos, size, header, end: pos + size }
}

function parseMp4(buf) {
  const root = readBox(buf, 0, buf.length)
  if (!root || root.type !== 'ftyp') return null
  const info = { timescale: 0, duration: 0, tracks: [], video: null }
  const containers = new Set(['moov', 'trak', 'mdia', 'minf', 'stbl', 'edts', 'dinf', 'udta'])
  function walk(start, end) {
    let pos = start
    while (pos + 8 <= end) {
      const b = readBox(buf, pos, end)
      if (!b) break
      const body = b.start + b.header
      const view = buf
      if (b.type === 'mvhd') {
        const v = view[body]
        if (v === 1) {
          info.timescale = view.readUInt32BE(body + 20)
          info.duration = Number(view.readBigUInt64BE(body + 24))
        } else {
          info.timescale = view.readUInt32BE(body + 12)
          info.duration = view.readUInt32BE(body + 16)
        }
      } else if (b.type === 'tkhd') {
        const v = view[body]
        const off = v === 1 ? 88 : 76
        const width = view.readUInt32BE(body + off) / 65536
        const height = view.readUInt32BE(body + off + 4) / 65536
        info.tracks.push({ width: Math.round(width), height: Math.round(height) })
      } else if (b.type === 'hdlr') {
        const handler = view.toString('ascii', body + 8, body + 12)
        const tr = info.tracks[info.tracks.length - 1]
        if (tr) tr.handler = handler
      } else if (b.type === 'mdhd') {
        const v = view[body]
        const ts = v === 1 ? view.readUInt32BE(body + 20) : view.readUInt32BE(body + 12)
        const tr = info.tracks[info.tracks.length - 1]
        if (tr) tr.timescale = ts
      } else if (b.type === 'stts') {
        const entries = view.readUInt32BE(body + 4)
        if (entries > 0) {
          const delta = view.readUInt32BE(body + 12)
          const tr = info.tracks[info.tracks.length - 1]
          if (tr && delta > 0) tr.delta = delta
        }
      } else if (b.type === 'stsz') {
        const count = view.readUInt32BE(body + 8)
        const tr = info.tracks[info.tracks.length - 1]
        if (tr) tr.frames = count
      }
      if (containers.has(b.type)) walk(body, b.end)
      pos = b.end
    }
  }
  walk(root.end, buf.length)
  const video = info.tracks.find(t => t.handler === 'vide')
  if (!video) return null
  const duration = info.timescale > 0 ? Math.round((info.duration / info.timescale) * 1000) : 0
  let fps = 0
  if (video.timescale > 0 && video.delta > 0) fps = video.timescale / video.delta
  else if (video.frames > 0 && duration > 0) fps = video.frames / (duration / 1000)
  return { width: video.width, height: video.height, duration, fps: Math.round(fps * 1000) / 1000, frames: video.frames || 0 }
}

function inspectMedia(buf) {
  const jpg = jpegSize(buf)
  if (jpg) return { kind: 'photo', mime: 'image/jpeg', width: jpg.width, height: jpg.height, size: buf.length }
  const png = pngSize(buf)
  if (png) return { kind: 'photo', mime: 'image/png', width: png.width, height: png.height, size: buf.length }
  const mp4 = parseMp4(buf)
  if (mp4) return { kind: 'video', mime: 'video/mp4', width: mp4.width, height: mp4.height, size: buf.length, duration: mp4.duration, fps: mp4.fps, frames: mp4.frames, orientation_tag: 0 }
  return { kind: null, width: 0, height: 0, size: buf.length }
}



function multipart(fields, filename, mime, data) {
  const boundary = '----wink' + crypto.randomBytes(12).toString('hex')
  const parts = []
  for (const [k, v] of Object.entries(fields)) {
    parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="${k}"\r\n\r\n${v}\r\n`))
  }
  parts.push(Buffer.from(`--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="${filename}"\r\nContent-Type: ${mime}\r\n\r\n`))
  parts.push(Buffer.isBuffer(data) ? data : Buffer.from(data))
  parts.push(Buffer.from(`\r\n--${boundary}--\r\n`))
  return { body: Buffer.concat(parts), contentType: `multipart/form-data; boundary=${boundary}` }
}

async function requestPolicy(type, suffix) {
  const params = [
    ['app', 'vesdk'],
    ['type', type],
    ['count', '1'],
    ['version', '1.2.0.9'],
    ['app_version', appVersion],
    ['support_s3_upload', 'true'],
    ['suffix', suffix],
    ['platform', 'android']
  ]
  const { sig, sigTime, sigVersion: ver } = sign('upload/policy', params.map(([, v]) => v), uploadSecret)
  const qs = new URLSearchParams(params.concat([['sig', sig], ['sigTime', sigTime], ['sigVersion', ver]])).toString()
  let lastError
  for (const host of strategyHosts) {
    try {
      const res = await fetch(host + 'upload/policy?' + qs, { headers: { 'User-Agent': userAgent }, signal: AbortSignal.timeout(requestTimeout) })
      const text = await res.text()
      const json = JSON.parse(text)
      if (Array.isArray(json) && json[0]) return json[0]
      lastError = new Error('upload/policy: ' + text)
    } catch (error) {
      lastError = error
    }
  }
  throw lastError || new Error('upload/policy failed')
}

async function uploadBuffer(data, filename, mime, media) {
  const type = media.kind === 'photo' ? 'vesdk-wink-photo' : 'vesdk-wink-video'
  const ext = (String(filename).match(/\.([A-Za-z0-9]+)$/) || [])[1]
  const suffix = ext ? ext.toLowerCase() : (media.kind === 'photo' ? 'jpg' : 'mp4')
  const policy = await requestPolicy(type, suffix)
  const qi = policy.qiniu
  if (!qi) throw new Error('upload policy tanpa qiniu: ' + JSON.stringify(policy).slice(0, 300))
  const { body, contentType } = multipart({ token: qi.token, key: qi.key }, filename, mime, data)
  const res = await fetch((qi.url || 'https://up-qagw.meitudata.com') + '/', {
    method: 'POST',
    headers: { 'Content-Type': contentType, 'User-Agent': userAgent },
    body,
    signal: AbortSignal.timeout(120000)
  })
  const text = await res.text()
  let json
  try { json = JSON.parse(text) } catch { json = { raw: text } }
  if (!json.url) throw new Error('upload gagal: HTTP ' + res.status + ' ' + JSON.stringify(json).slice(0, 300))
  return { url: json.url, storage: 'qiniu', type }
}

function buildHdDelivery(sourceUrl, level, video) {
  const lv = Number(level || 1)
  if (![1, 2, 3, 4].includes(lv)) throw new Error('level harus 1-4')
  if (lv === 4) {
    return { type: video ? '54' : '55', source_url: sourceUrl, media_info: '{}', j420_trans: '0', classical: '1' }
  }
  const keys = video ? { 1: '1', 2: '11', 3: '13' } : { 1: '2', 2: '12', 3: '24' }
  const param = !video ? { return_ext: 1 } : {}
  return {
    type: video ? '22' : '23',
    source_url: sourceUrl,
    media_info: '{}',
    quality_ai_params: JSON.stringify({ [keys[lv]]: param }),
    ext_params: JSON.stringify({ operationList: [{ type: 1, level: lv }] }),
    j420_trans: '0'
  }
}

function buildFeatureDelivery(sourceUrl, resolved) {
  const fields = { type: resolved.type, source_url: sourceUrl, media_info: '{}', j420_trans: '0' }
  for (const [k, v] of Object.entries(resolved.params || {})) fields[k] = String(v)
  return fields
}

function resolveFeature(name, gear) {
  const key = aliases[name] || name
  const feature = features[key]
  if (!feature) throw new Error(`feature tidak dikenal: ${name} (pakai: ${Object.keys(features).join(', ')})`)
  const params = Object.assign({}, feature.params || {})
  if (gear) {
    if (!feature.gears || feature.gears[gear] == null) throw new Error(`gear tidak dikenal untuk ${key}: ${gear}`)
    params.sr_mode = feature.gears[gear]
  }
  return { key, type: String(feature.type), media: feature.media, title: feature.title, params }
}

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms))

async function deliveryWithRetry(fields, gidRef) {
  for (let attempt = 0; ; attempt++) {
    const d = await post('/meitu_ai/delivery', Object.entries(fields).filter(([, v]) => v != null), gidRef.gid)
    let json
    try { json = JSON.parse(d.body) } catch { json = { meta: { code: -1, error: String(d.body).slice(0, 200) } } }
    const code = json.meta && json.meta.code
    if (d.status === 200 && code === 0) return json
    const errorText = String((json.meta && json.meta.error) || '')
    const durationLimit = code === 1999 && /不超过\d+s|只能导入不超过/.test(errorText)
    if (code === 1999 && !durationLimit && attempt < retryDelays.length) {
      gidRef.gid = randomGid()
      await sleep(retryDelays[attempt])
      continue
    }
    const error = new Error(`delivery gagal: HTTP ${d.status} code ${code} ${errorText}`)
    error.response = json
    throw error
  }
}

function parseJson(text, fallback) {
  try { return JSON.parse(text) } catch { return fallback }
}

async function queryTask(msgId, gid) {
  const q = await get('/meitu_ai/query', [['msg_id', msgId], ['invoke_from', '1']], gid)
  const json = parseJson(q.body, { meta: { code: q.status, error: String(q.body).slice(0, 200) }, response: {} })
  if (q.status !== 200) throw new Error('query gagal: HTTP ' + q.status + ' ' + JSON.stringify(json).slice(0, 300))
  return json
}

async function pollTask(msgId, gid) {
  const pending = new Set([0, 29901])
  for (let n = 0; n < maxPolls; n++) {
    await sleep(pollMs)
    const json = await queryTask(msgId, gid)
    const r = json.response || {}
    if (r.media_info_list && r.media_info_list.length && r.error_code === 0) return r
    if (r.error_code && !pending.has(r.error_code)) {
      const error = new Error(`task gagal: ${r.error_code} ${r.error_msg || ''}`)
      error.response = json
      throw error
    }
  }
  throw new Error('timeout menunggu hasil: ' + msgId)
}

function isUrl(input) {
  return /^https?:\/\//i.test(String(input || ''))
}

async function readInput(input) {
  if (isUrl(input)) {
    const res = await fetch(input, { headers: { Range: 'bytes=0-1048575' }, signal: AbortSignal.timeout(60000) })
    if (!res.ok) throw new Error('gagal ambil media: HTTP ' + res.status)
    const buf = Buffer.from(await res.arrayBuffer())
    const rangeTotal = res.headers.get('content-range')
    const total = rangeTotal ? Number(rangeTotal.split('/').pop()) : Number(res.headers.get('content-length') || buf.length)
    return { buf, size: total || buf.length }
  }
  if (!fs.existsSync(input)) throw new Error('file tidak ditemukan: ' + input)
  const buf = fs.readFileSync(input)
  return { buf, size: buf.length }
}

function guessMime(filename, media) {
  const ext = (String(filename).toLowerCase().match(/\.([a-z0-9]+)$/) || [])[1]
  if (ext === 'png') return 'image/png'
  if (ext === 'webp') return 'image/webp'
  if (ext === 'mov') return 'video/quicktime'
  if (ext === 'webm') return 'video/webm'
  if (media.kind === 'photo') return 'image/jpeg'
  return 'video/mp4'
}

async function prepareSource(input, expectedKind) {
  if (!input || typeof input !== 'string') throw new Error('input file atau URL wajib diisi')
  if (isUrl(input)) {
    const probe = await readInput(input)
    const probed = inspectMedia(probe.buf)
    const kind = expectedKind || (probed.kind === 'video' ? 'video' : 'photo')
    return { sourceUrl: input, media: { kind, mime: probed.mime, width: probed.width, height: probed.height, size: probe.size, duration: probed.duration, fps: probed.fps, frames: probed.frames, orientation_tag: probed.orientation_tag }, upload: null, data: probe.buf }
  }
  const data = await readInput(input)
  const media = inspectMedia(data.buf)
  if (!media.kind) throw new Error('format media tidak didukung: ' + input)
  if (expectedKind && media.kind !== expectedKind) throw new Error(`input bukan ${expectedKind}: ${input}`)
  const filename = input.split('/').pop()
  const mime = guessMime(filename, media)
  const up = await uploadBuffer(data.buf, filename, mime, media)
  return { sourceUrl: up.url, media, upload: up, data: data.buf }
}

async function hd(input, level = 1, opts = {}) {
  if (typeof opts === 'string') opts = { kind: opts }
  if (opts.kind && !['photo', 'video'].includes(opts.kind)) throw new Error('kind harus photo atau video')
  const lv = Number(level || 1)
  const expected = opts.kind || null
  const prepared = await prepareSource(input, expected)
  const video = prepared.media.kind === 'video'
  const gidRef = { gid: opts.gid ? String(opts.gid) : randomGid() }
  const fields = buildHdDelivery(prepared.sourceUrl, lv, video)
  const delivered = await deliveryWithRetry(fields, gidRef)
  const msgId = delivered.response && delivered.response.msg_id
  if (!msgId) throw new Error('delivery tanpa msg_id: ' + JSON.stringify(delivered).slice(0, 300))
  const result = await pollTask(msgId, gidRef.gid)
  return { msgId, type: fields.type, mediaKind: video ? 'video' : 'photo', level: lv, sourceUrl: prepared.sourceUrl, upload: prepared.upload, media: result.media_info_list[0], response: result }
}

async function feature(input, name, opts = {}) {
  if (typeof opts === 'string') opts = { gear: opts }
  if (!name) throw new Error('nama feature wajib diisi')
  const resolved = resolveFeature(name, opts.gear)
  const prepared = await prepareSource(input, resolved.media)
  const fields = buildFeatureDelivery(prepared.sourceUrl, resolved)
  fields.width = String(prepared.media.width || 0)
  fields.height = String(prepared.media.height || 0)
  fields.size = String(prepared.media.size || 0)
  if (resolved.media === 'video') {
    fields.duration = String(prepared.media.duration || 0)
    fields.fps = String(prepared.media.fps || 0)
    fields.frames = String(prepared.media.frames || 0)
    fields.orientation_tag = String(prepared.media.orientation_tag || 0)
  }
  const gidRef = { gid: opts.gid ? String(opts.gid) : randomGid() }
  const delivered = await deliveryWithRetry(fields, gidRef)
  const msgId = delivered.response && delivered.response.msg_id
  if (!msgId) throw new Error('delivery tanpa msg_id: ' + JSON.stringify(delivered).slice(0, 300))
  const result = await pollTask(msgId, gidRef.gid)
  return { msgId, type: fields.type, feature: resolved.key, title: resolved.title, mediaKind: resolved.media, sourceUrl: prepared.sourceUrl, upload: prepared.upload, media: result.media_info_list[0], response: result }
}

const commands = { hd, enhance: hd, feature, features: () => Object.keys(features).map(key => ({ key, ...features[key] })), query: (msgId, gid) => queryTask(msgId, gid || randomGid()) }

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
