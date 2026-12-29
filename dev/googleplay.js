/**
▸ 𝗡𝗮𝗺𝗲 : googleplay.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://play.google.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : scraper aplikasi Google Play: detail, rating, deskripsi, screenshot, izin, keamanan data, review, aplikasi terkait
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- info
- reviews
- similar
**/

const baseUrl = 'https://play.google.com'
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
const timeoutMs = 15000

const entities = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

function decodeEntities(text) {
  return String(text).replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (match, code) => {
    if (code[0] === '#') {
      const value = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10)
      return Number.isFinite(value) ? String.fromCodePoint(value) : match
    }
    return entities[code.toLowerCase()] ?? match
  })
}

function htmlToText(value) {
  const text = String(value).replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, '')
  return decodeEntities(text).replace(/\n{3,}/g, '\n\n').trim()
}

function parseTarget(input) {
  if (!input || typeof input !== 'string') throw new Error('pakai: info <url|package>')
  const raw = input.trim()
  if (/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/.test(raw)) {
    return { packageId: raw, hl: 'en', gl: 'US' }
  }
  let url
  try {
    url = new URL(raw)
  } catch {
    throw new Error('url Google Play tidak valid')
  }
  if (!/(^|\.)play\.google\.com$/i.test(url.hostname)) throw new Error('url Google Play tidak valid')
  const packageId = url.searchParams.get('id')
  if (!packageId || !/^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)+$/.test(packageId)) {
    throw new Error('parameter id aplikasi tidak ditemukan di url')
  }
  const hl = url.searchParams.get('hl') || 'en'
  const gl = url.searchParams.get('gl') || 'US'
  return { packageId, hl, gl }
}

async function fetchPage(target) {
  const url = new URL('/store/apps/details', baseUrl)
  url.searchParams.set('id', target.packageId)
  url.searchParams.set('hl', target.hl)
  url.searchParams.set('gl', target.gl)
  const res = await fetch(url, {
    headers: {
      'user-agent': userAgent,
      accept: 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8',
      'accept-language': `${target.hl},${target.hl.split('_')[0]};q=0.9,en;q=0.8`,
      'sec-fetch-dest': 'document',
      'sec-fetch-mode': 'navigate',
      'sec-fetch-site': 'none',
      'sec-fetch-user': '?1',
      'upgrade-insecure-requests': '1'
    },
    signal: AbortSignal.timeout(timeoutMs)
  })
  if (res.status === 404) throw new Error('aplikasi tidak ditemukan')
  if (!res.ok) throw new Error(`HTTP ${res.status}`)
  return res.text()
}

function parseInitialData(html, key) {
  const marker = `AF_initDataCallback({key: '${key}'`
  const start = html.indexOf(marker)
  if (start < 0) return null
  const dataStart = html.indexOf('data:', start)
  if (dataStart < 0) return null
  const dataBegin = dataStart + 5
  const sideChannel = html.indexOf(', sideChannel:', dataBegin)
  let dataEnd = sideChannel > 0 ? sideChannel : -1
  if (dataEnd < 0) {
    const close = html.indexOf('});', dataBegin)
    if (close < 0) return null
    dataEnd = close
  }
  try {
    return JSON.parse(html.slice(dataBegin, dataEnd))
  } catch {
    return null
  }
}

function parsePage(html) {
  return {
    detail: parseInitialData(html, 'ds:5'),
    reviews: parseInitialData(html, 'ds:10'),
    similar: parseInitialData(html, 'ds:8')
  }
}

function imageUrl(node) {
  return Array.isArray(node) && Array.isArray(node[3]) ? node[3][2] ?? null : null
}

function timestamp(value) {
  if (!Array.isArray(value) || typeof value[0] !== 'number') return null
  return new Date(value[0] * 1000 + Math.floor((value[1] || 0) / 1e6)).toISOString()
}

function parseSections(description) {
  const sections = []
  const intro = []
  let current = null
  for (const raw of description.split('\n')) {
    const line = raw.trim()
    if (!line) continue
    const heading = line.match(/^\[([^\]]+)\]$/)
    if (heading) {
      current = { title: heading[1].trim(), items: [] }
      sections.push(current)
      continue
    }
    const item = line.replace(/^[•·\-–—]\s*/, '').trim()
    if (!item) continue
    if (current) current.items.push(item)
    else intro.push(item)
  }
  return { intro, sections }
}

function parseRating(app) {
  const summary = app?.[51]
  if (!Array.isArray(summary)) return null
  const breakdownArray = summary[1]
  const breakdown = {}
  if (Array.isArray(breakdownArray)) {
    for (let i = 1; i < breakdownArray.length; i++) {
      const entry = breakdownArray[i]
      if (Array.isArray(entry)) breakdown[i] = entry[1] ?? 0
    }
  }
  return {
    value: summary[0]?.[1] ?? null,
    text: summary[0]?.[0] ?? null,
    count: summary[2]?.[1] ?? null,
    reviews: summary[3]?.[1] ?? null,
    breakdown
  }
}

function parseDetail(data, target) {
  const app = data?.[1]?.[2]
  if (!Array.isArray(app)) throw new Error('data aplikasi tidak ditemukan')
  const description = htmlToText(app[72]?.[0]?.[1] || '')
  const { intro, sections } = parseSections(description)
  const enhance = sections.find(section => /enhancer|enhance|penjernih|penambah/i.test(section.title)) ||
    sections.find(section => section.items.some(item => /enhance|penjernih/i.test(item))) || null
  const developerNode = app[68] || []
  const contactNode = app[69] || []
  const categoryNode = app[79]?.[0]?.[0] || []
  const screenshots = (app[78]?.[0] || []).map(shot => ({
    width: shot?.[2]?.[0] ?? null,
    height: shot?.[2]?.[1] ?? null,
    url: imageUrl(shot)
  })).filter(shot => shot.url)
  const permissions = (app[74]?.[2] || []).flatMap(group => Array.isArray(group) ? group : []).filter(Array.isArray).map(entry => ({
    name: entry?.[0] ?? null,
    icon: imageUrl(entry?.[1]),
    descriptions: (entry?.[2] || []).map(item => item?.[1]).filter(Boolean),
    permissions: entry?.[3] || []
  }))
  const dataSafety = (app?.[136]?.[1] || []).map(entry => {
    const label = typeof entry?.[1] === 'string' ? entry[1] : null
    const type = Array.isArray(entry?.[2]) ? entry[2][1] : null
    if (label && type) return `${label}: ${type}`
    return label || type || null
  }).filter(Boolean)
  return {
    packageId: app[77]?.[0] ?? target.packageId,
    url: `${baseUrl}/store/apps/details?id=${app[77]?.[0] ?? target.packageId}`,
    title: app[0]?.[0] ?? null,
    shortDescription: htmlToText(app[73]?.[0]?.[1] || ''),
    description,
    descriptionIntro: intro,
    sections,
    enhance,
    developer: {
      name: app[37]?.[0] ?? developerNode[0] ?? null,
      id: developerNode[2] ?? null,
      url: developerNode[1]?.[4]?.[2] ? new URL(developerNode[1][4][2], baseUrl).toString() : null,
      website: contactNode[0]?.[5]?.[2] ?? null,
      email: contactNode[1]?.[0] ?? null,
      supportEmail: contactNode[4]?.[1]?.[0] ?? null,
      supportPhone: contactNode[4]?.[3] ?? null,
      address: contactNode[4]?.[2]?.[0] ?? null
    },
    category: {
      name: categoryNode[0] ?? null,
      id: categoryNode[2] ?? null,
      url: categoryNode[1]?.[4]?.[2] ? new URL(categoryNode[1][4][2], baseUrl).toString() : null
    },
    rating: parseRating(app),
    installs: {
      text: app[13]?.[0] ?? null,
      min: app[13]?.[1] ?? null,
      short: app[13]?.[3] ?? null
    },
    contentRating: app[9]?.[0] ?? null,
    containsAds: Boolean(app[48]?.[0]),
    adsText: app[48]?.[0] ?? null,
    inAppPurchases: Boolean(app[9]?.[3]?.[1]),
    priceRange: app[19]?.[0] ?? null,
    released: {
      text: app[10]?.[0] ?? null,
      at: timestamp(app[10]?.[1])
    },
    updated: {
      text: app[145]?.[0]?.[0] ?? null,
      at: timestamp(app[145]?.[0]?.[1])
    },
    version: app[140]?.[0]?.[0]?.[0] ?? null,
    android: {
      minVersion: app[140]?.[1]?.[1]?.[0]?.[0]?.[1] ?? null,
      minSdk: app[140]?.[1]?.[1]?.[0]?.[0]?.[0] ?? null,
      targetSdk: app[140]?.[1]?.[0]?.[0]?.[0] ?? null
    },
    icon: imageUrl(app[95]?.[0]),
    headerImage: imageUrl(app[96]?.[0]),
    screenshots,
    permissions,
    dataSafety
  }
}

function parseReviews(data, limit) {
  const list = Array.isArray(data?.[0]) ? data[0] : []
  const result = list.map(review => {
    const reply = Array.isArray(review?.[7]) ? {
      author: review[7][0] ?? null,
      text: review[7][1] ?? null,
      at: timestamp(review[7][2])
    } : null
    return {
      id: review?.[0] ?? null,
      author: {
        name: review?.[1]?.[0] ?? null,
        avatar: imageUrl(review?.[1]?.[1])
      },
      rating: review?.[2] ?? null,
      text: review?.[4] ?? null,
      at: timestamp(review?.[5]),
      thumbsUp: review?.[6] ?? 0,
      appVersion: review?.[10] ?? null,
      developerReply: reply
    }
  })
  return limit ? result.slice(0, limit) : result
}

function parseSimilar(data) {
  const groups = data?.[1]?.[1]?.[0]?.[21]
  if (!Array.isArray(groups)) return []
  return groups.flatMap(group => (Array.isArray(group) ? group : [])).map(entry => ({
    packageId: entry?.[0]?.[0] ?? null,
    title: entry?.[3] ?? null,
    developer: entry?.[14] ?? null,
    category: entry?.[5] ?? null,
    installs: entry?.[15] ?? null,
    rating: entry?.[4]?.[1] ?? null,
    icon: imageUrl(entry?.[1]),
    url: entry?.[0]?.[0] ? `${baseUrl}/store/apps/details?id=${entry[0][0]}` : null
  })).filter(app => app.packageId)
}

async function load(input) {
  const target = parseTarget(input)
  const html = await fetchPage(target)
  const page = parsePage(html)
  if (!page.detail) throw new Error('aplikasi tidak ditemukan')
  return { target, page }
}

async function info(input) {
  const { target, page } = await load(input)
  return {
    language: target.hl,
    country: target.gl,
    ...parseDetail(page.detail, target)
  }
}

async function reviews(input, limit) {
  const { page } = await load(input)
  const max = limit === undefined ? undefined : Math.max(1, Number.parseInt(limit, 10) || 1)
  const list = parseReviews(page.reviews, max)
  return { total: list.length, reviews: list }
}

async function similar(input) {
  const { page } = await load(input)
  return parseSimilar(page.similar)
}

const commands = { info, reviews, similar }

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
