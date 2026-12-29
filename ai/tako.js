/**
▸ 𝗡𝗮𝗺𝗲 : tako.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://api16-normal-c-useast1a.tiktokv.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : CLI interaktif Tako (asisten AI TikTok): login web TikTok via email, password, kode verifikasi lalu sesi disimpan di cookie.json; chat streaming, riwayat, dan percakapan baru
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- interactive (node tako.js tanpa argumen: login email/password/code lalu chat Tako)
- ask
- history
- newConversation
- login
**/

const fs = require('node:fs')
const path = require('node:path')
const crypto = require('node:crypto')
const readline = require('node:readline')
const { spawn, spawnSync } = require('node:child_process')
const z = require('./z2captcha')

const baseUrl = 'https://api16-normal-c-useast1a.tiktokv.com'
const stateFile = path.join(__dirname, 'cookie.json')
const tiktokStateFile = path.join(__dirname, '.tiktok-state.json')
const codeFile = path.join(__dirname, '.tiktok-login-code')
const build = 'android-48.1.3'
const deviceId = '7310000000000000001'
const installId = '7310000000000000002'
const versionCode = '2024801030'
const appVersion = '48.1.3'
const userAgent = `com.zhiliaoapp.musically/${versionCode} (Linux; U; Android 14; en-US; Pixel 8; Build/AP2A.240805.005; Cronet/TTNetVersion:9e0f7b35 2025-01-01 QuicVersion:3679867a 2026-02-06)`
const sessionCookieNames = [
  'sessionid',
  'sessionid_ss',
  'sid_tt',
  'sid_guard',
  'uid_tt',
  'uid_tt_ss',
  'tt_session_tlb_tag',
  'multi_sids',
  'cmpl_token',
  'd_ticket',
  'x-web-secsdk-uid'
]
const streamPath = '/aweme/v1/tako/op/stream/'
const newConversationPath = '/aweme/v1/tako/new/conversation/'
const messageListPath = '/aweme/v1/tako/conversation/message/list/'
const defaultTimeoutMs = 60000
const maxAttempts = 3

function loadState() {
  try {
    const state = JSON.parse(fs.readFileSync(stateFile, 'utf8'))
    return { cookies: Array.isArray(state) ? state : Array.isArray(state && state.cookies) ? state.cookies : [] }
  } catch {
    return { cookies: [] }
  }
}

function readSessionCookie() {
  const { cookies } = loadState()
  const now = Date.now() / 1000
  const byName = new Map()
  for (const c of cookies) {
    if (!c || !c.name || c.value === undefined || c.value === null) continue
    if (c.expires && Number(c.expires) <= now) continue
    byName.set(c.name, `${c.name}=${c.value}`)
  }
  if (!byName.has('sessionid') && !byName.has('sessionid_ss')) {
    throw new Error('belum login: jalankan node tako.js')
  }
  return sessionCookieNames
    .map(name => byName.get(name))
    .filter(Boolean)
    .join('; ')
}

function buildBaseParams(nowMs = Date.now()) {
  const sec = Math.floor(nowMs / 1000)
  return {
    _rticket: String(nowMs),
    ts: String(sec),
    is_pad: '0',
    host_abi: 'arm64-v8a',
    app_version: appVersion,
    ab_version: appVersion,
    ac: 'wifi',
    ac2: 'unknown',
    aid: '1233',
    app_name: 'musical_ly',
    app_type: 'normal',
    build_number: appVersion,
    channel: 'googleplay',
    device_brand: 'google',
    device_platform: 'android',
    device_type: 'Pixel 8',
    dpi: '420',
    manifest_version_code: versionCode,
    update_version_code: versionCode,
    os: 'android',
    os_api: '34',
    os_version: '14',
    resolution: '1080*2400',
    ssmix: 'a',
    uoo: '0',
    version_code: versionCode,
    version_name: appVersion,
    app_language: 'en',
    language: 'en',
    locale: 'en-US',
    region: 'US',
    sys_region: 'US',
    current_region: 'US',
    op_region: 'US',
    residence: 'US',
    carrier_region: 'US',
    carrier_region_v2: '310',
    mcc_mnc: '310260',
    timezone_name: 'UTC',
    timezone_offset: '0',
    last_install_time: String(sec - 3600),
    device_id: deviceId,
    iid: installId
  }
}

function buildAskParams(text, options = {}) {
  const nowMs = String(options.nowMs ?? Date.now())
  return {
    op_type: '1',
    enter_source: 'search',
    entry_time: nowMs,
    uuid: options.uuid || crypto.randomUUID(),
    conversation_id: options.conversationId || '',
    msg_id: '',
    msg_type: '1',
    msg_content: JSON.stringify({ text }),
    session_id: '',
    sub_session_id: '',
    action_id: '0',
    up_sync: '',
    request_time: nowMs,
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
    lang_style: '0',
    aigc_version: '0',
    inspiration_session_id: '',
    reference_info: '',
    edit_info: '',
    sub_conv_info: '',
    agent_client_env: '',
    from_video_sug: 'false',
    chat_id: ''
  }
}

function makeSigner() {
  return new z.tiktok.RequestSigner({ build, device: { deviceId, installId } })
}

async function callApi(method, apiPath, query = {}, form = null, options = {}) {
  const cookie = options.cookie || readSessionCookie()
  const signer = options.signer || makeSigner()
  const url = new URL(apiPath, baseUrl)
  for (const [key, value] of Object.entries({ ...buildBaseParams(options.nowMs), ...query })) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value))
  }
  const body = form ? new URLSearchParams(form).toString() : ''
  const signed = signer.sign(url.toString(), { method, body })
  const headers = {
    cookie,
    'user-agent': userAgent,
    'sdk-version': '2',
    'x-tt-bypass-dp': '1',
    'x-tt-store-region': 'us',
    'x-tt-store-region-src': 'uid',
    'accept-encoding': 'gzip',
    ...signed
  }
  if (form) headers['content-type'] = 'application/x-www-form-urlencoded'
  const res = await fetch(url, {
    method,
    headers,
    body: form ? body : undefined,
    signal: AbortSignal.timeout(options.timeoutMs || defaultTimeoutMs)
  })
  const text = await res.text()
  if (!res.ok) throw new Error(`HTTP ${res.status} ${method} ${apiPath}: ${text.slice(0, 300)}`)
  return { status: res.status, text, headers: res.headers }
}

function parseStream(raw) {
  const events = []
  for (const line of String(raw ?? '').split(/\r?\n/)) {
    const trimmed = line.trim()
    if (!trimmed.startsWith('{')) continue
    try {
      events.push(JSON.parse(trimmed))
    } catch {}
  }
  let answer = ''
  let conversationId = null
  let userMsgId = null
  let answerMsgId = null
  let logId = null
  let errorCode = null
  let errorMessage = null
  let patchOps = 0
  let status = null
  for (const event of events) {
    if (event.extra && event.extra.log_id) logId = event.extra.log_id
    if (event.extra && event.extra.answer_msg_id) answerMsgId = String(event.extra.answer_msg_id)
    if (event.msg && event.msg.conversation_id) conversationId = event.msg.conversation_id
    const statusCode = event.status_code
    if (statusCode !== undefined && statusCode !== null && Number(statusCode) !== 0) {
      errorCode = Number(statusCode)
      errorMessage = event.status_msg || event.message || JSON.stringify(event).slice(0, 500)
      continue
    }
    if (event.event === 1 && event.msg && event.msg.msg_id) userMsgId = String(event.msg.msg_id)
    if (event.event === 3 && event.msg) {
      answerMsgId = event.msg.msg_id || answerMsgId
      try {
        const placeholder = JSON.parse(event.msg.msg_content || '{}')
        if (placeholder.status !== undefined) status = Number(placeholder.status)
      } catch {}
    }
    const patch = event.msg_content_patch
    if (patch && Array.isArray(patch.patch)) {
      if (patch.msg_id) answerMsgId = String(patch.msg_id)
      for (const op of patch.patch) {
        if (!op || op.op === 'remove' || op.value === undefined) continue
        if (op.field === 'status') {
          try {
            const value = JSON.parse(op.value)
            const next = typeof value === 'object' && value !== null ? value.status : value
            if (next !== undefined && next !== null) status = Number(next)
          } catch {}
          continue
        }
        if (op.field !== 'text') continue
        let value
        try {
          value = JSON.parse(op.value)
        } catch {
          value = { text: String(op.value ?? '') }
        }
        const piece = typeof value === 'string' ? value : String(value.text ?? '')
        if (op.op === 'replace') answer = piece
        else answer += piece
        patchOps++
      }
    }
  }
  return { events, eventCount: events.length, patchOps, answer, conversationId, userMsgId, answerMsgId, logId, status, errorCode, errorMessage }
}

function cleanText(text) {
  return String(text ?? '')
    .replace(/<[^>]+>/gs, '')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&apos;/g, "'")
    .replace(/&#39;/g, "'")
    .trim()
}

function parseJsonOrThrow(res, apiPath) {
  let json
  try {
    json = JSON.parse(res.text)
  } catch {
    throw new Error(`respons bukan JSON dari ${apiPath}: ${res.text.slice(0, 300)}`)
  }
  if (json.status_code !== undefined && json.status_code !== null && Number(json.status_code) !== 0) {
    throw new Error(`Tako error ${json.status_code}: ${json.status_msg || 'unknown'}`)
  }
  return json
}

function shapeMessage(message) {
  let content = {}
  try {
    content = JSON.parse(message.msg_content || '{}')
  } catch {
    content = { text: message.msg_content || '' }
  }
  const sender = message.sender || {}
  return {
    msgId: String(message.msg_id ?? ''),
    conversationId: message.conversation_id || null,
    role: sender.is_self ? 'user' : 'tako',
    type: message.msg_type ?? null,
    botId: sender.bot_id ?? null,
    text: cleanText(content.text || ''),
    status: content.status ?? message.status ?? null,
    cardType: content.card_type ?? null,
    replyMsgId: message.reply_msg_id ? String(message.reply_msg_id) : null,
    createdAt: message.server_time ?? null
  }
}

async function resolveConversationId(conversationId, cookie, signer) {
  if (conversationId) return conversationId
  const res = await callApi('GET', newConversationPath, { bot_id: '1', bot_source: '1', hit_multi_conv: '1' }, null, { cookie, signer })
  const json = parseJsonOrThrow(res, newConversationPath)
  return (json.conversation && json.conversation.conversation_id) || null
}

async function findStoredAnswer(conversationId, answerMsgId, userMsgId, cookie, signer, maxPolls = 12) {
  const convId = await resolveConversationId(conversationId, cookie, signer)
  if (!convId) return null
  for (let poll = 1; poll <= maxPolls; poll++) {
    let cursor = '0'
    for (let page = 0; page < 20; page++) {
      const res = await callApi('GET', messageListPath, { conversation_id: convId, count: '100', cursor }, null, { cookie, signer })
      const json = parseJsonOrThrow(res, messageListPath)
      const messages = Array.isArray(json.messages) ? json.messages : []
      for (const message of messages) {
        if (message.msg_type === 1) continue
        const match = answerMsgId
          ? String(message.msg_id) === String(answerMsgId)
          : userMsgId && message.reply_msg_id !== undefined && String(message.reply_msg_id) === String(userMsgId)
        if (!match) continue
        let content = {}
        try {
          content = JSON.parse(message.msg_content || '{}')
        } catch {}
        if (content.status === 2 || content.text) {
          return { conversationId: convId, message, content, polls: poll }
        }
      }
      if (!json.has_more) break
      cursor = String(json.cursor ?? '0')
    }
    await new Promise(resolve => setTimeout(resolve, 1000))
  }
  return null
}

async function ask(text, conversationId = '') {
  const question = String(text ?? '').trim()
  if (!question) throw new Error('pertanyaan wajib diisi')
  const cookie = readSessionCookie()
  const signer = makeSigner()
  let last = null
  let convId = conversationId
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    const params = buildAskParams(question, { conversationId: convId })
    const res = await callApi('POST', streamPath, params, params, { cookie, signer })
    const parsed = parseStream(res.text)
    last = { ...parsed, attempt }
    if (!convId && parsed.conversationId) convId = parsed.conversationId
    if (parsed.errorCode) continue
    if (parsed.answer && (parsed.status === null || parsed.status === 2)) break
    if (!parsed.answer || parsed.status !== null) break
  }
  if (!last) throw new Error('Tako stream tidak mengembalikan jawaban (respons kosong)')
  if (last.errorCode && !last.answer) {
    throw new Error(`Tako error ${last.errorCode}: ${last.errorMessage}`)
  }
  const streamComplete = last.answer && (last.status === null || last.status === 2)
  if (streamComplete) {
    return {
      question,
      source: 'stream',
      answer: last.answer,
      text: cleanText(last.answer),
      conversationId: last.conversationId || convId || null,
      userMsgId: last.userMsgId,
      answerMsgId: last.answerMsgId,
      logId: last.logId,
      eventCount: last.eventCount,
      patchOps: last.patchOps,
      attempts: last.attempt
    }
  }
  const stored = await findStoredAnswer(last.conversationId || convId, last.answerMsgId, last.userMsgId, cookie, signer)
  if (stored && stored.content.text) {
    const message = stored.message
    const content = stored.content
    return {
      question,
      source: 'history',
      answer: content.text,
      text: cleanText(content.text),
      conversationId: stored.conversationId,
      userMsgId: last.userMsgId || (message.reply_msg_id ? String(message.reply_msg_id) : null),
      answerMsgId: String(message.msg_id),
      logId: last.logId || null,
      eventCount: last.eventCount,
      patchOps: last.patchOps,
      attempts: last.attempt,
      message: shapeMessage(message)
    }
  }
  if (last.answer) {
    return {
      question,
      source: 'stream',
      answer: last.answer,
      text: cleanText(last.answer),
      conversationId: last.conversationId || convId || null,
      userMsgId: last.userMsgId,
      answerMsgId: last.answerMsgId,
      logId: last.logId,
      eventCount: last.eventCount,
      patchOps: last.patchOps,
      attempts: last.attempt
    }
  }
  throw new Error('Tako stream tidak mengembalikan jawaban (respons kosong)')
}

async function newConversation() {
  const res = await callApi('GET', newConversationPath, { bot_id: '1', bot_source: '1', hit_multi_conv: '0' })
  const json = parseJsonOrThrow(res, newConversationPath)
  return json.conversation || null
}

async function history(conversationId = 'default', count = 20) {
  const n = count === undefined || count === null || count === '' ? 20 : Number(count)
  if (!Number.isInteger(n) || n < 1) throw new Error(`count harus bilangan bulat >= 1, dapat: ${count}`)
  let convId = conversationId
  if (!convId || convId === 'default') {
    const conversation = await newConversation()
    convId = conversation && conversation.conversation_id
  }
  if (!convId) throw new Error('conversation_id tidak ditemukan')
  const res = await callApi('GET', messageListPath, { conversation_id: convId, count: String(n), cursor: '0' })
  const json = parseJsonOrThrow(res, messageListPath)
  const messages = Array.isArray(json.messages) ? json.messages : []
  return {
    conversationId: convId,
    count: messages.length,
    cursor: json.cursor ?? null,
    hasMore: Boolean(json.has_more),
    messages: messages.map(shapeMessage)
  }
}

function saveStateFromTiktok() {
  if (!fs.existsSync(tiktokStateFile)) throw new Error('state login tidak ditemukan (.tiktok-state.json)')
  fs.copyFileSync(tiktokStateFile, stateFile)
}

function login(account, password, code) {
  if (!account || !password) throw new Error('pakai: node tako.js login <email|user> <password> [code]')
  const args = [path.join(__dirname, 'tiktok.js'), 'login', account, password]
  if (code) args.push(code)
  const res = spawnSync(process.execPath, args, { encoding: 'utf8', timeout: 660000 })
  let json = null
  try {
    json = JSON.parse((res.stdout || '').trim())
  } catch {}
  if (!json) throw new Error(`login gagal: ${(res.stderr || res.stdout || '').trim().slice(0, 300)}`)
  if (!json.ok) throw new Error(json.message || json.error || `login gagal (step ${json.step || 'unknown'})`)
  saveStateFromTiktok()
  const { watermark, ...rest } = json
  return rest
}

function createPrompter() {
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  const originalWrite = rl._writeToOutput.bind(rl)
  let masking = false
  rl._writeToOutput = string => {
    if (!masking) originalWrite(string)
  }
  const queued = []
  const waiters = []
  rl.on('line', line => {
    const waiter = waiters.shift()
    if (waiter) waiter(line)
    else queued.push(line)
  })
  rl.on('close', () => {
    while (waiters.length) waiters.shift()(null)
  })
  return {
    async ask(query, hidden = false) {
      process.stdout.write(query)
      masking = hidden
      const answer = queued.length ? queued.shift() : await new Promise(resolve => waiters.push(resolve))
      masking = false
      if (hidden) process.stdout.write('\n')
      return answer === null ? null : String(answer).trim()
    },
    close() {
      rl.close()
    }
  }
}

async function interactiveLogin(prompter) {
  console.log('Belum login.')
  const account = await prompter.ask('Email: ')
  if (!account) throw new Error('email wajib diisi')
  const password = await prompter.ask('Password: ', true)
  if (!password) throw new Error('password wajib diisi')
  fs.rmSync(codeFile, { force: true })
  const child = spawn(process.execPath, [path.join(__dirname, 'tiktok.js'), 'login', account, password, 'wait'], {
    stdio: ['ignore', 'pipe', 'pipe']
  })
  let stdout = ''
  let stderr = ''
  child.stdout.on('data', chunk => { stdout += chunk })
  child.stderr.on('data', chunk => { stderr += chunk })
  const closed = new Promise(resolve => child.on('close', code => resolve(code)))
  const code = await prompter.ask('Code: ')
  if (!code) {
    child.kill()
    throw new Error('kode verifikasi wajib diisi')
  }
  fs.writeFileSync(codeFile, code)
  await closed
  let json = null
  try {
    json = JSON.parse(stdout.trim())
  } catch {}
  if (!json) throw new Error(`login gagal: ${(stderr || stdout).trim().slice(0, 300)}`)
  if (!json.ok) throw new Error(json.message || json.error || `login gagal (step ${json.step || 'unknown'})`)
  saveStateFromTiktok()
  return json
}

function hasSession() {
  try {
    return Boolean(readSessionCookie())
  } catch {
    return false
  }
}

async function interactive() {
  const prompter = createPrompter()
  try {
    if (!hasSession()) {
      const loginResult = await interactiveLogin(prompter)
      console.log('Login berhasil. Session disimpan di cookie.json. Jalankan lagi: node tako.js')
      return loginResult
    }
    let conversationId = ''
    console.log('Tako siap. Ketik pertanyaan, atau exit untuk keluar.')
    while (true) {
      const line = await prompter.ask('Tako> ')
      if (!line || ['exit', 'quit'].includes(line.toLowerCase())) break
      const result = await ask(line, conversationId)
      if (result.conversationId) conversationId = result.conversationId
      console.log(result.text || result.answer)
      if (Array.isArray(result.suggestions) && result.suggestions.length) {
        console.log(`Saran: ${result.suggestions.join(' | ')}`)
      }
    }
    return null
  } finally {
    prompter.close()
  }
}

const commands = { ask, history, newConversation, login }

async function main([command, ...args]) {
  if (command === undefined) {
    await interactive()
    return
  }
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
