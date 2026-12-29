/**
▸ 𝗡𝗮𝗺𝗲 : unlimitedai.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://unlimitedai.org
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : Scraper Unlimited AI (AIPKit WordPress): daftar model AI yang tersedia dan chat streaming dengan model pilihan sebagai tamu; melewati Cloudflare dan Turnstile lewat z2captcha
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- info
- chat <model> <pesan>
**/

const appName = 'Unlimited AI'
const packageId = 'com.unlimitedai.org'
const baseUrl = 'https://unlimitedai.org'
const chatUrl = 'https://unlimitedai.org/chat/'
const ajaxUrl = 'https://unlimitedai.org/wp-admin/admin-ajax.php'
const turnstileSiteKey = '0x4AAAAAACs2V1MEEG9nJrLT'
const turnstileAction = 'uai_guest_chat'
const postId = '261'
const pageTimeoutMs = 120000
const turnstileTimeoutMs = 120000
const streamTimeoutMs = 90000
const z2captchaHint = 'z2captcha tidak ditemukan; install modul z2captcha (npm i z2captcha) di project ini'

function loadZ2captcha() {
  try {
    return require('z2captcha')
  } catch {}
  throw new Error(z2captchaHint)
}

async function openChatPage(z2) {
  const page = await z2.browser.openPage({
    url: chatUrl,
    headless: true,
    uam: true,
    timeout: pageTimeoutMs
  })
  await page.waitForSelector('.aipkit_chat_container', { timeout: 60000 })
  return page
}

async function readChatConfig(page) {
  const config = await page.evaluate(async () => {
    const containers = [...document.querySelectorAll('.aipkit_chat_container')]
    const configs = containers
      .map(element => {
        try {
          return JSON.parse(element.dataset.config)
        } catch {
          return null
        }
      })
      .filter(Boolean)
    const first = configs[0]
    if (!first) throw new Error('konfigurasi chat tidak ditemukan')
    const seen = new Set()
    const bots = []
    for (const item of configs) {
      const botId = String(item.botId)
      if (seen.has(botId)) continue
      seen.add(botId)
      bots.push({ botId, name: item.headerName || '', provider: item.provider || '' })
    }
    const endpoint = first.ajaxUrl || 'https://unlimitedai.org/wp-admin/admin-ajax.php'
    let nonce = first.nonce || ''
    try {
      const form = new FormData()
      form.append('action', 'aipkit_get_frontend_chat_nonce')
      form.append('bot_id', String(first.botId))
      const res = await fetch(endpoint, { method: 'POST', credentials: 'same-origin', body: form })
      const json = await res.json()
      if (json && json.success && json.data && json.data.nonce) nonce = json.data.nonce
    } catch {}
    let sessionId = ''
    try {
      sessionId = localStorage.getItem('aipkit_guest_uuid') || ''
    } catch {}
    if (!sessionId) {
      sessionId = crypto.randomUUID()
      try {
        localStorage.setItem('aipkit_guest_uuid', sessionId)
      } catch {}
    }
    return { ajaxUrl: endpoint, nonce, sessionId, bots, title: document.title || '' }
  })
  return { ...config, ajaxUrl, postId, turnstileSiteKey, turnstileAction }
}

async function passTurnstile(z2, page, config) {
  const solved = await z2.solve.turnstile({
    url: chatUrl,
    sitekey: config.turnstileSiteKey,
    action: config.turnstileAction,
    mode: 'auto',
    headless: true,
    timeout: turnstileTimeoutMs,
    fallbackHeaded: false
  })
  const token = solved && solved.token ? solved.token : ''
  if (!token) throw new Error('token Turnstile kosong')
  const result = await page.evaluate(
    async ({ endpoint, value }) => {
      const form = new FormData()
      form.append('action', 'uai_cfsp_pass')
      form.append('token', value)
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'X-UAI-Turnstile': '1' },
        cache: 'no-store',
        body: form
      })
      const text = await res.text()
      let json = null
      try {
        json = JSON.parse(text)
      } catch {}
      return {
        status: res.status,
        ready: Boolean(json && json.success && json.data && json.data.ready === true),
        text: text.slice(0, 300)
      }
    },
    { endpoint: config.ajaxUrl, value: token }
  )
  if (!result.ready) throw new Error(`verifikasi Turnstile gagal (HTTP ${result.status}): ${result.text}`)
}

function pickModel(bots, query) {
  const choices = bots.map(bot => `${bot.botId} (${bot.name})`).join(', ')
  if (!query) throw new Error(`model wajib diisi; pilihan: ${choices}`)
  const input = String(query).trim()
  const lower = input.toLowerCase()
  const exact = bots.find(bot => bot.botId === input || bot.name.toLowerCase() === lower)
  if (exact) return exact
  const partial = bots.filter(bot => bot.name.toLowerCase().includes(lower) || bot.provider.toLowerCase().includes(lower))
  if (partial.length === 1) return partial[0]
  if (partial.length > 1) throw new Error(`model "${input}" cocok dengan beberapa model: ${partial.map(bot => `${bot.botId} (${bot.name})`).join(', ')}`)
  throw new Error(`model "${input}" tidak ditemukan; pilihan: ${choices}`)
}

async function requestChat(page, config, bot, message) {
  const outcome = await page.evaluate(
    async ({ endpoint, botId, nonce, sessionId, conversationPostId, prompt, timeoutMs }) => {
      const parse = value => {
        try {
          return JSON.parse(value)
        } catch {
          return null
        }
      }
      try {
        const cacheForm = new FormData()
        cacheForm.append('action', 'aipkit_cache_sse_message')
        cacheForm.append('message', prompt)
        cacheForm.append('_ajax_nonce', nonce)
        cacheForm.append('bot_id', botId)
        cacheForm.append('user_client_message_id', `aipkit-client-msg-${botId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`)
        const cacheRes = await fetch(endpoint, { method: 'POST', credentials: 'same-origin', body: cacheForm })
        const cacheText = await cacheRes.text()
        const cacheJson = parse(cacheText)
        const cacheKey = cacheJson && cacheJson.success && cacheJson.data && cacheJson.data.cache_key
        if (!cacheKey) {
          const detail = (cacheJson && cacheJson.data && cacheJson.data.message) || (cacheJson && cacheJson.message) || cacheText.slice(0, 200)
          return { error: `gagal menyiapkan pesan (HTTP ${cacheRes.status}): ${detail}` }
        }
        const conversationUuid = crypto.randomUUID()
        const params = new URLSearchParams({
          action: 'aipkit_frontend_chat_stream',
          cache_key: cacheKey,
          bot_id: botId,
          session_id: sessionId,
          conversation_uuid: conversationUuid,
          post_id: conversationPostId,
          _ts: String(Date.now()),
          _ajax_nonce: nonce
        })
        const controller = new AbortController()
        const timer = setTimeout(() => controller.abort(), timeoutMs)
        try {
          const res = await fetch(`${endpoint}?${params.toString()}`, {
            credentials: 'same-origin',
            signal: controller.signal
          })
          if (!res.ok) return { error: `HTTP ${res.status} saat membuka stream` }
          if (!res.body) return { error: 'respons stream kosong' }
          const reader = res.body.getReader()
          const decoder = new TextDecoder()
          let buffer = ''
          let eventName = ''
          let answer = ''
          let messageId = null
          let responseId = null
          let modelName = null
          let finished = false
          const handleLine = line => {
            const trimmed = line.trim()
            if (!trimmed) {
              eventName = ''
              return
            }
            if (trimmed.startsWith(':')) return
            if (trimmed.startsWith('event:')) {
              eventName = trimmed.slice(6).trim()
              return
            }
            if (!trimmed.startsWith('data:')) return
            const raw = trimmed.slice(5).trim()
            if (raw === '[DONE]') {
              finished = true
              return
            }
            const data = parse(raw)
            if (!data) return
            if (eventName === 'error') throw new Error(data.error || data.message || raw)
            if (eventName === 'message_start') {
              messageId = data.message_id || messageId
              return
            }
            if (eventName === 'status') {
              if (data.model) modelName = data.model
              if (data.response_id) responseId = data.response_id
              return
            }
            if (eventName === 'openai_response_id') {
              responseId = data.id || responseId
              return
            }
            if (typeof data.delta === 'string') answer += data.delta
            if (data.error) throw new Error(data.error)
            if (eventName === 'done' || data.finished === true) finished = true
          }
          while (!finished) {
            const { done, value } = await reader.read()
            if (done) break
            buffer += decoder.decode(value, { stream: true })
            let index
            while ((index = buffer.indexOf('\n')) !== -1) {
              const line = buffer.slice(0, index)
              buffer = buffer.slice(index + 1)
              handleLine(line)
              if (finished) break
            }
          }
          if (!finished && buffer.trim()) handleLine(buffer)
          try {
            await reader.cancel()
          } catch {}
          if (!finished && !answer) return { error: 'stream berakhir tanpa jawaban' }
          return { answer, messageId, responseId, model: modelName, conversationUuid, finished }
        } catch (error) {
          if (error && error.name === 'AbortError') return { error: `timeout ${timeoutMs}ms menunggu jawaban` }
          return { error: error && error.message ? error.message : String(error) }
        } finally {
          clearTimeout(timer)
        }
      } catch (error) {
        return { error: error && error.message ? error.message : String(error) }
      }
    },
    {
      endpoint: config.ajaxUrl,
      botId: bot.botId,
      nonce: config.nonce,
      sessionId: config.sessionId,
      conversationPostId: config.postId,
      prompt: message,
      timeoutMs: streamTimeoutMs
    }
  )
  if (outcome.error) throw new Error(outcome.error)
  return {
    model: bot,
    message,
    answer: outcome.answer,
    messageId: outcome.messageId,
    responseId: outcome.responseId,
    providerModel: outcome.model,
    conversationUuid: outcome.conversationUuid,
    finished: outcome.finished
  }
}

async function info() {
  const z2 = loadZ2captcha()
  let page
  try {
    page = await openChatPage(z2)
    const config = await readChatConfig(page)
    return {
      app: appName,
      package: packageId,
      site: baseUrl,
      chatUrl,
      title: config.title,
      ajaxUrl: config.ajaxUrl,
      postId: config.postId,
      turnstileSiteKey: config.turnstileSiteKey,
      models: config.bots
    }
  } finally {
    await z2.browser.closeBrowsers().catch(() => {})
  }
}

async function chat(modelQuery, ...messageParts) {
  const message = messageParts.join(' ').trim()
  if (!modelQuery) throw new Error('model wajib diisi')
  if (!message) throw new Error('pesan wajib diisi')
  const z2 = loadZ2captcha()
  let page
  try {
    page = await openChatPage(z2)
    const config = await readChatConfig(page)
    const bot = pickModel(config.bots, modelQuery)
    await passTurnstile(z2, page, config)
    return await requestChat(page, config, bot, message)
  } finally {
    await z2.browser.closeBrowsers().catch(() => {})
  }
}

const commands = { info, chat }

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
