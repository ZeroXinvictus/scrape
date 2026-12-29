/**
▸ 𝗡𝗮𝗺𝗲 : tiktok_tako.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://api16-normal-c-alisg.tiktokv.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://www.tiktok.com/
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : API mobile Tako (asisten AI TikTok) bertanda tangan z2captcha: chat AI Tako pakai cookie sesi web TikTok, daftar/riwayat percakapan, profil, plus konfigurasi nav/action/plus, template, feature, inbox, onboarding, landing page
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- chat <pertanyaan> [conversation_id]
- conversations [count]
- history [conversation_id] [count] [cursor]
- profile
- new
- nav
- actions [aigc_version]
- plus [aigc_version]
- templates [tab_id] [cursor]
- feature [features]
- inbox [cursor] [count]
- onboarding [component_type]
- landing <keyword>
**/

const crypto = require('crypto')
const fs = require('fs')

const statePath = '/home/boxd/.config/opencode/.tiktok-state.json'
const baseUrl = 'https://api16-normal-c-alisg.tiktokv.com'
const publicBaseUrl = 'https://api16-normal-useast5.tiktokv.us'
const build = 'android-48.1.3'
const appVersion = '48.1.3'
const versionCode = 2024801030
const compactVersionCode = 480103
const userAgent = 'com.zhiliaoapp.musically/2024801030 (Linux; U; Android 14; en_US; Pixel 8; Build/AP2A.240805.005; Cronet/TTNetVersion:b18ffdba 2026-03-04 QuicVersion:3679867a 2026-02-06)'
const requestTimeout = 60000
const cookieNames = ['sessionid', 'sessionid_ss', 'sid_tt', 'uid_tt', 'uid_tt_ss', 'tt-target-idc', 'tt-target-idc-sign', 'store-idc', 'odin_tt']
const loginHint = 'node /home/boxd/.config/opencode/tiktok.js login <email> <password> <code>'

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

function loadSession() {
  if (!fs.existsSync(statePath)) return null
  const state = JSON.parse(fs.readFileSync(statePath, 'utf8'))
  const cookies = Object.fromEntries((state.cookies || []).map(cookie => [cookie.name, cookie.value]))
  const parts = cookieNames.filter(name => cookies[name]).map(name => `${name}=${cookies[name]}`)
  if (!parts.length) return null
  return { header: parts.join('; '), idc: cookies['tt-target-idc'] || 'alisg' }
}

function requireSession() {
  const session = loadSession()
  if (!session) throw new Error(`sesi TikTok tidak ditemukan di ${statePath}; login dulu: ${loginHint}`)
  return session
}

function sessionBaseUrl(session) {
  return `https://api16-normal-c-${session.idc}.tiktokv.com`
}

async function requestRaw(path, { method = 'GET', query = {}, form = null, host = baseUrl, cookie } = {}) {
  const z2 = loadZ2()
  const url = `${host}${path}?${new URLSearchParams({ ...commonQuery(), ...query })}`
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
  const session = cookie === undefined ? loadSession() : cookie
  if (session) headers.cookie = session.header
  const options = { method, headers, signal: AbortSignal.timeout(requestTimeout) }
  if (body) {
    headers['content-type'] = 'application/x-www-form-urlencoded; charset=UTF-8'
    options.body = body
  }
  const res = await fetch(url, options)
  const text = await res.text()
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return text
}

async function request(path, options = {}) {
  const text = await requestRaw(path, options)
  if (!text) throw new Error('HTTP 200 body kosong')
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error(`respons bukan JSON: ${text.slice(0, 120)}`)
  }
  if (data.status_code === 8) throw new Error(`sesi TikTok kadaluarsa; login ulang: ${loginHint}`)
  return data
}

function parseJson(text, fallback = null) {
  if (!text) return fallback
  try {
    return JSON.parse(text)
  } catch {
    return fallback
  }
}

function normalizeSources(sources) {
  return (Array.isArray(sources) ? sources : []).map(source => {
    if (source.source_type === 0 || source.link) {
      const link = source.link || {}
      return {
        rank: source.rank ?? null,
        type: 'web',
        name: link.name ?? null,
        title: link.title ?? null,
        url: link.link ?? null,
        snippet: link.snippet ?? null
      }
    }
    const item = source.item || {}
    const user = item.user || {}
    return {
      rank: source.rank ?? null,
      type: 'video',
      awemeId: item.aweme_id ?? null,
      desc: item.desc ?? null,
      authorId: user.user_id != null ? String(user.user_id) : null,
      author: user.nickname ?? null,
      diggCount: item.digg_count ?? null,
      createTime: item.create_time ?? null
    }
  })
}

function collectVideoIds(sources, inlineContent, idList) {
  const ids = []
  const add = value => {
    if (value && !ids.includes(String(value))) ids.push(String(value))
  }
  for (const entry of Array.isArray(idList.video) ? idList.video : []) add(entry.gid || entry.aweme_id)
  for (const entry of Array.isArray(inlineContent) ? inlineContent : []) {
    for (const id of Array.isArray(entry.video_list) ? entry.video_list : []) add(id)
  }
  for (const source of Array.isArray(sources) ? sources : []) {
    if (source.item && source.item.aweme_id) add(source.item.aweme_id)
  }
  return ids
}

function collectUserIds(sources, idList) {
  const ids = []
  const add = value => {
    if (value && !ids.includes(String(value))) ids.push(String(value))
  }
  for (const entry of Array.isArray(idList.user) ? idList.user : []) add(entry.uid || entry.user_id)
  for (const source of Array.isArray(sources) ? sources : []) {
    if (source.item && source.item.user && source.item.user.user_id != null) add(source.item.user.user_id)
  }
  return ids
}

function searchQueryOf(searchInfo) {
  if (!searchInfo) return null
  if (searchInfo.query) return searchInfo.query
  if (searchInfo.search_info && searchInfo.search_info.query) return searchInfo.search_info.query
  return null
}

function buildMessageResult({ msgId, conversationId, replyMsgId, content }) {
  const ext = content.ext || {}
  const inlineContent = parseJson(ext.inline_content, [])
  const idList = parseJson(ext.id_list, {})
  const sources = Array.isArray(content.sources) ? content.sources : []
  return {
    conversationId: conversationId || null,
    userMsgId: replyMsgId ? String(replyMsgId) : null,
    answerMsgId: msgId ? String(msgId) : null,
    searchQuery: searchQueryOf(content.search_info),
    answer: content.text || '',
    videoIds: collectVideoIds(sources, inlineContent, idList),
    userIds: collectUserIds(sources, idList),
    sources: normalizeSources(sources),
    suggestions: []
  }
}

function parseStream(text) {
  let conversationId = null
  let userMsgId = null
  let answerMsgId = null
  let answer = ''
  let sources = []
  let suggestions = []
  let searchQuery = null
  let status = null
  for (const line of text.split(/\r?\n/)) {
    if (!line.startsWith('{')) continue
    const event = parseJson(line)
    if (!event) continue
    if (event.event === 1 && event.msg) {
      conversationId = event.msg.conversation_id || conversationId
      userMsgId = event.msg.msg_id || userMsgId
      if (event.extra && event.extra.answer_msg_id) answerMsgId = String(event.extra.answer_msg_id)
    }
    if (event.event === 3 && event.msg) {
      answerMsgId = event.msg.msg_id || answerMsgId
    }
    if (event.event === 4 && event.msg_content_patch) {
      for (const patch of event.msg_content_patch.patch || []) {
        if (patch.op === 'remove' || patch.value == null) continue
        if (patch.field === 'text') {
          const value = parseJson(patch.value, { text: patch.value })
          answer = patch.op === 'replace' ? value.text || '' : answer + (value.text || '')
        }
        if (patch.field === 'sources') sources = parseJson(patch.value, [])
        if (patch.field === 'search_info') searchQuery = searchQueryOf(parseJson(patch.value)) || searchQuery
        if (patch.field === 'status') status = (parseJson(patch.value, {}) || {}).status ?? status
      }
    }
    if (event.event === 6 && event.sug) {
      suggestions = Array.isArray(event.sug.sug_list) ? event.sug.sug_list : []
    }
  }
  return { conversationId, userMsgId, answerMsgId, answer, sources, suggestions, searchQuery, status }
}

async function resolveConversationId(session, conversationId) {
  if (conversationId) return conversationId
  const data = await request('/aweme/v1/tako/new/conversation/', {
    query: { bot_id: 1, bot_source: 1, hit_multi_conv: 'true' },
    host: sessionBaseUrl(session),
    cookie: session
  })
  return (data.conversation && data.conversation.conversation_id) || ''
}

async function findStoredAnswer(session, conversationId, answerMsgId, userMsgId) {
  const convId = await resolveConversationId(session, conversationId)
  if (!convId) return null
  for (let attempt = 0; attempt < 10; attempt++) {
    let cursor = 0
    let found = null
    for (let page = 0; page < 20; page++) {
      const data = await request('/aweme/v1/tako/conversation/message/list/', {
        query: { conversation_id: convId, sub_conv_id: '', count: 100, cursor, sort: 1 },
        host: sessionBaseUrl(session),
        cookie: session
      })
      for (const msg of data.messages || []) {
        if (msg.msg_type === 1) continue
        if (answerMsgId && String(msg.msg_id) === String(answerMsgId)) found = msg
        else if (!answerMsgId && userMsgId && msg.reply_msg_id != null && String(msg.reply_msg_id) === String(userMsgId)) found = msg
        if (found) break
      }
      if (found || !data.has_more) break
      cursor = data.cursor
    }
    if (found) {
      const content = parseJson(found.msg_content, {})
      if (content.status === 2) return found
    }
    await new Promise(resolve => setTimeout(resolve, 1000))
  }
  return null
}

async function chat(question, conversationId = '') {
  if (!question || !String(question).trim()) throw new Error('pertanyaan wajib diisi')
  const session = requireSession()
  const host = sessionBaseUrl(session)
  const now = String(Date.now())
  const params = {
    op_type: '1',
    enter_source: 'search',
    entry_time: now,
    uuid: crypto.randomUUID(),
    conversation_id: conversationId || '',
    msg_id: '',
    msg_type: '1',
    msg_content: JSON.stringify({ text: question }),
    session_id: '',
    sub_session_id: '',
    action_id: '0',
    up_sync: '',
    request_time: now,
    ext: '',
    bot_id: '1',
    bot_source: '1',
    bot_type: '0',
    bot_mode: '0',
    send_type: '0',
    choice_id: '',
    is_peek: 'false',
    search_card_summary: '',
    in_app_signal: '',
    enable_deep_search: 'false',
    gen_style: '0',
    version_seq: '0',
    base_msg: '',
    active_action_bar: '0',
    aigc_type: '0',
    active_ai_image_sub_bar: '0',
    op_retry_type: '0',
    action_bar_unique_key: '',
    lang_style: '0',
    aigc_version: '0',
    inspiration_session_id: '',
    reference_info: '',
    edit_info: '',
    sub_conv_info: '',
    agent_client_env: '',
    video_sug_msg_id: '0',
    video_sug_query_msg_id: '0',
    from_video_sug: 'false',
    chat_id: ''
  }
  const text = await requestRaw('/aweme/v1/tako/op/stream/', { method: 'POST', query: params, form: params, host, cookie: session })
  if (!text) throw new Error('HTTP 200 body kosong')
  const stream = parseStream(text)
  const streamResult = () => ({
    conversationId: stream.conversationId,
    userMsgId: stream.userMsgId,
    answerMsgId: stream.answerMsgId,
    searchQuery: stream.searchQuery,
    answer: stream.answer,
    videoIds: collectVideoIds(stream.sources, [], {}),
    userIds: collectUserIds(stream.sources, {}),
    sources: normalizeSources(stream.sources),
    suggestions: stream.suggestions
  })
  if (stream.answer && stream.status === 2) return streamResult()
  const stored = await findStoredAnswer(session, stream.conversationId || conversationId, stream.answerMsgId, stream.userMsgId)
  if (stored) {
    const content = parseJson(stored.msg_content, {})
    const result = buildMessageResult({ msgId: stored.msg_id, conversationId: stored.conversation_id, replyMsgId: stored.reply_msg_id || stream.userMsgId, content })
    result.suggestions = stream.suggestions
    return result
  }
  if (stream.answer) return streamResult()
  throw new Error('jawaban Tako tidak ditemukan di stream maupun riwayat percakapan')
}

function conversations(count = 10) {
  const session = requireSession()
  return request('/aweme/v1/tako/conversation/list/', {
    query: { count },
    host: sessionBaseUrl(session),
    cookie: session
  })
}

async function history(conversationId = '', count = 20, cursor = 0) {
  const session = requireSession()
  const convId = await resolveConversationId(session, conversationId)
  if (!convId) throw new Error('conversation_id tidak ditemukan')
  return request('/aweme/v1/tako/conversation/message/list/', {
    query: { conversation_id: convId, sub_conv_id: '', count, cursor, sort: 1 },
    host: sessionBaseUrl(session),
    cookie: session
  })
}

function profile() {
  const session = requireSession()
  return request('/aweme/v1/user/profile/self/', {
    host: sessionBaseUrl(session),
    cookie: session
  })
}

function newConversation() {
  const session = requireSession()
  return request('/aweme/v1/tako/new/conversation/', {
    query: { bot_id: 1, bot_source: 1, hit_multi_conv: 'true' },
    host: sessionBaseUrl(session),
    cookie: session
  })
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
  return request('/aweme/v1/search/landing_page/', { query: { keyword }, host: publicBaseUrl })
}

const commands = { chat, conversations, history, profile, new: newConversation, nav, actions, plus, templates, feature, inbox, onboarding, landing }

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
