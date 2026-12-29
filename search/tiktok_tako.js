/**
▸ 𝗡𝗮𝗺𝗲 : tiktok_tako.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://api16-normal-useast5.tiktokv.us
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://www.tiktok.com/
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : API mobile Tako (asisten AI TikTok) bertanda tangan z2captcha: konfigurasi nav/action/plus, template, feature, inbox, onboarding, landing page
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- nav
- actions
- plus
- templates
- feature
- inbox
- onboarding
- landing
**/

const crypto = require('crypto')

const baseUrl = 'https://api16-normal-useast5.tiktokv.us'
const build = 'android-48.1.3'
const appVersion = '48.1.3'
const versionCode = 2024801030
const compactVersionCode = 480103
const userAgent = 'com.zhiliaoapp.musically/2024801030 (Linux; U; Android 14; en_US; Pixel 8; Build/AP2A.240805.005; Cronet/TTNetVersion:b18ffdba 2026-03-04 QuicVersion:3679867a 2026-02-06)'
const requestTimeout = 30000

function randomId() {
  const raw = crypto.randomBytes(8).readBigUInt64BE()
  return String(1000000000000000000n + (raw % 8000000000000000000n))
}

const device = {
  deviceId: randomId(),
  installId: randomId(),
  model: 'Pixel 8',
  brand: 'google',
  manufacturer: 'google',
  channel: 'googleplay',
  resolution: '1080x2400',
  dpi: 420,
  abi: 'arm64-v8a',
  androidRelease: '14',
  buildId: 'AP2A.240805.005',
  openudid: crypto.randomBytes(8).toString('hex'),
  cdid: crypto.randomUUID()
}

function loadZ2() {
  try {
    return require('z2captcha')
  } catch {}
  throw new Error('z2captcha tidak ditemukan; install modul z2captcha (npm i z2captcha) di project ini')
}

function commonQuery() {
  const ms = Date.now()
  return {
    _rticket: ms,
    ts: Math.floor(ms / 1000),
    is_pad: 0,
    host_abi: device.abi,
    app_version: String(versionCode),
    ab_version: appVersion,
    ac: 'mobile',
    ac2: 'unknown',
    aid: '1233',
    app_name: 'musical_ly',
    app_type: 'normal',
    build_number: appVersion,
    channel: device.channel,
    device_brand: device.brand,
    device_platform: 'android',
    device_type: device.model,
    dpi: device.dpi,
    manifest_version_code: String(versionCode),
    update_version_code: String(versionCode),
    os: 'android',
    os_api: 34,
    os_version: device.androidRelease,
    resolution: device.resolution.replace('x', '*'),
    ssmix: 'a',
    uoo: 0,
    version_code: compactVersionCode,
    version_name: appVersion,
    app_language: 'en',
    language: 'en',
    locale: 'en_US',
    region: 'US',
    sys_region: 'US',
    current_region: 'US',
    op_region: 'US',
    residence: 'US',
    carrier_region: 'US',
    carrier_region_v2: '311',
    mcc_mnc: '311480',
    timezone_name: 'America/Los_Angeles',
    timezone_offset: -28800,
    last_install_time: Math.floor(ms / 1000) - 3600,
    device_id: device.deviceId,
    iid: device.installId,
    openudid: device.openudid,
    cdid: device.cdid
  }
}

async function request(path, { method = 'GET', query = {}, form = null } = {}) {
  const z2 = loadZ2()
  const url = `${baseUrl}${path}?${new URLSearchParams({ ...commonQuery(), ...query })}`
  const body = form ? new URLSearchParams(form).toString() : undefined
  const signOptions = {
    build,
    device: {
      deviceId: device.deviceId,
      installId: device.installId,
      model: device.model,
      brand: device.brand,
      manufacturer: device.manufacturer,
      resolution: device.resolution,
      dpi: device.dpi,
      abi: device.abi,
      android_release: device.androidRelease,
      build_id: device.buildId
    },
    method,
    checkUrlDevice: false
  }
  if (body) signOptions.body = body
  const headers = {
    'user-agent': userAgent,
    'accept-encoding': 'gzip',
    'sdk-version': '2',
    'x-tt-bypass-dp': '1',
    ...z2.sign(url, signOptions)
  }
  const options = { method, headers, signal: AbortSignal.timeout(requestTimeout) }
  if (body) {
    headers['content-type'] = 'application/x-www-form-urlencoded; charset=UTF-8'
    options.body = body
  }
  const res = await fetch(url, options)
  const text = await res.text()
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  if (!text) throw new Error(`HTTP ${res.status} body kosong`)
  return JSON.parse(text)
}

function nav() {
  return request('/aweme/v1/tako/nav_bar/config/')
}

function actions(aigcVersion = 0) {
  return request('/aweme/v1/tako/action_bar/list/', { query: { aigc_version: aigcVersion } })
}

function plus(aigcVersion = 0) {
  return request('/aweme/v1/tako/plus_panel/list/', { query: { aigc_version: aigcVersion } })
}

function templates(tabId = '', cursor = 0) {
  return request('/aweme/v1/tako/template/list/', { method: 'POST', form: { tab_id: tabId, cursor } })
}

function feature(features = 0) {
  return request('/aweme/v1/tako/user/feature/', { query: { features } })
}

function inbox(cursor = 0, count = 20) {
  return request('/aweme/v1/tako/inbox/message/list/', { query: { cursor, count, trigger_event: 0 } })
}

function onboarding(componentType = 0) {
  return request('/aweme/v1/search/tako/onboarding/', {
    method: 'POST',
    form: { last_from_group_id: '', last_feed_group_id: '', component_type: componentType }
  })
}

function landing(keyword) {
  if (!keyword) throw new Error('keyword wajib diisi')
  return request('/aweme/v1/search/landing_page/', { query: { keyword } })
}

const commands = { nav, actions, plus, templates, feature, inbox, onboarding, landing }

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
