/**
▸ 𝗡𝗮𝗺𝗲 : linkedin.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : https://www.linkedin.com
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : Scraper pencarian lowongan LinkedIn tanpa login lewat guest API: judul, perusahaan, lokasi, tanggal posting, logo, tautan; detail lowongan dengan kriteria dan deskripsi
✦ 𝗡𝗼𝘁𝗲 : Pencarian publik LinkedIn tanpa login hanya membuka lowongan (guest API); pencarian orang/perusahaan butuh login; error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- search <query> [location] [page]
- detail <jobId>
**/

const baseUrl = 'https://www.linkedin.com'
const guestUrl = 'https://www.linkedin.com/jobs-guest/jobs/api'
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36'
const pageSize = 10
const headers = {
  'user-agent': userAgent,
  'accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
  'accept-language': 'en-US,en;q=0.9',
  'referer': 'https://www.linkedin.com/jobs/search/',
  'cookie': 'lang=v=2&lang=en-us'
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

function decodeEntities(text) {
  return String(text || '')
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => String.fromCodePoint(parseInt(dec, 10)))
    .replace(/&nbsp;/g, ' ')
    .replace(/&mdash;/g, '—')
    .replace(/&ndash;/g, '–')
    .replace(/&hellip;/g, '…')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
}

function textOf(html) {
  return decodeEntities(String(html || '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/(?:p|li|ul|ol|h[1-6]|div|section)>/gi, '\n')
    .replace(/<[^>]+>/g, ' '))
    .replace(/[ \t]+/g, ' ')
    .replace(/\s*\n\s*/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim()
}

function cleanUrl(href) {
  if (!href) return null
  try {
    const url = new URL(decodeEntities(href), baseUrl)
    return `${baseUrl}${url.pathname}`
  } catch {
    return null
  }
}

async function request(url) {
  let lastError
  for (let attempt = 1; attempt <= 4; attempt++) {
    let retry = false
    try {
      const res = await fetch(url, { headers, signal: AbortSignal.timeout(30000) })
      const text = await res.text()
      const challenged = /<meta http-equiv="refresh"/i.test(text)
      if (res.status === 429 || challenged) {
        retry = true
        lastError = new Error('LinkedIn rate limit / challenge')
      } else if (!res.ok) {
        throw new Error(`HTTP ${res.status}`)
      } else {
        return text
      }
    } catch (error) {
      if (/^HTTP \d+/.test(error.message)) throw error
      lastError = error
      retry = true
    }
    if (retry && attempt < 4) await sleep(5000 * attempt)
  }
  throw lastError
}

function parseJob(block) {
  const urn = block.match(/data-entity-urn="urn:li:jobPosting:(\d+)"/)
  if (!urn) return null
  const id = urn[1]
  const link = block.match(/<a[^>]*class="[^"]*base-card__full-link[^"]*"[^>]*href="([^"]+)"/)
  const titleMatch = block.match(/<h3[^>]*class="[^"]*base-search-card__title[^"]*"[^>]*>([\s\S]*?)<\/h3>/)
  const subtitleMatch = block.match(/<h4[^>]*class="[^"]*base-search-card__subtitle[^"]*"[^>]*>([\s\S]*?)<\/h4>/)
  const companyLink = subtitleMatch ? subtitleMatch[1].match(/href="([^"]+)"/) : null
  const locationMatch = block.match(/<span[^>]*class="[^"]*job-search-card__location[^"]*"[^>]*>([\s\S]*?)<\/span>/)
  const timeTag = block.match(/<time[^>]*class="[^"]*job-search-card__listdate[^"]*"[^>]*>/)
  const timeBody = block.match(/<time[^>]*class="[^"]*job-search-card__listdate[^"]*"[^>]*>([\s\S]*?)<\/time>/)
  const logoTag = block.match(/<img[^>]*data-delayed-url="([^"]+)"[^>]*>/) || block.match(/<img[^>]*src="([^"]+)"[^>]*>/)
  const benefits = [...block.matchAll(/<span class="job-posting-benefits__text">([\s\S]*?)<\/span>/g)].map(match => textOf(match[1])).filter(Boolean)
  return {
    id,
    title: titleMatch ? textOf(titleMatch[1]) : null,
    company: subtitleMatch ? textOf(subtitleMatch[1]) : null,
    companyUrl: cleanUrl(companyLink ? companyLink[1] : ''),
    companyLogo: logoTag ? decodeEntities(logoTag[1]) : null,
    location: locationMatch ? textOf(locationMatch[1]) : null,
    url: cleanUrl(link ? link[1] : `/jobs/view/${id}`),
    postedAt: timeTag ? decodeEntities((timeTag[0].match(/datetime="([^"]+)"/) || [])[1] || '') || null : null,
    postedAtText: timeBody ? textOf(timeBody[1]) : null,
    benefits
  }
}

async function search(query, location = '', page = 1) {
  const keyword = String(query || '').trim()
  if (!keyword) throw new Error('query wajib diisi')
  const place = String(location || '').trim()
  const pageNumber = Number(page || 1)
  if (!Number.isInteger(pageNumber) || pageNumber < 1) throw new Error(`page tidak valid: ${page}`)
  const params = {
    keywords: keyword,
    location: place,
    start: (pageNumber - 1) * pageSize
  }
  const url = `${guestUrl}/seeMoreJobPostings/search?${new URLSearchParams(params)}`
  const html = await request(url)
  const blocks = html.split(/<li\b/i).slice(1)
  const items = blocks.map(parseJob).filter(Boolean)
  if (!items.length && !/jobs-search|base-card/i.test(html)) throw new Error('respons pencarian LinkedIn tidak dikenali')
  return {
    query: keyword,
    location: place || null,
    page: pageNumber,
    pageSize,
    url,
    count: items.length,
    nextPage: items.length === pageSize ? pageNumber + 1 : null,
    items
  }
}

function parseDetail(html, id) {
  const titleMatch = html.match(/<h2[^>]*class="[^"]*top-card-layout__title[^"]*"[^>]*>([\s\S]*?)<\/h2>/)
  if (!titleMatch) throw new Error(`lowongan tidak ditemukan: ${id}`)
  const companyLink = html.match(/<a[^>]*class="[^"]*topcard__org-name-link[^"]*"[^>]*href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/)
  const logoMatch = html.match(/<img[^>]*data-delayed-url="([^"]+)"[^>]*>/) || html.match(/<img[^>]*src="([^"]+)"[^>]*>/)
  const locationMatch = html.match(/<span[^>]*class="[^"]*topcard__flavor[^"]*topcard__flavor--bullet[^"]*"[^>]*>([\s\S]*?)<\/span>/)
  const postedMatch = html.match(/<span[^>]*class="[^"]*posted-time-ago__text[^"]*"[^>]*>([\s\S]*?)<\/span>/)
  const applicantsMatch = html.match(/<figcaption[^>]*class="[^"]*num-applicants__caption[^"]*"[^>]*>([\s\S]*?)<\/figcaption>/)
  const topLink = html.match(/<a[^>]*href="([^"]*\/jobs\/view\/[^"]*)"[^>]*class="[^"]*topcard__link[^"]*"/) || html.match(/<a[^>]*class="[^"]*topcard__link[^"]*"[^>]*href="([^"]*)"/)
  const criteria = {}
  for (const match of html.matchAll(/<li[^>]*class="[^"]*description__job-criteria-item[^"]*"[^>]*>([\s\S]*?)<\/li>/g)) {
    const block = match[1]
    const keyMatch = block.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)
    const valueMatch = block.match(/<span[^>]*>([\s\S]*?)<\/span>/)
    const key = keyMatch ? textOf(keyMatch[1]) : ''
    if (key) criteria[key] = valueMatch ? textOf(valueMatch[1]) : ''
  }
  const descriptionHtmlMatch = html.match(/<div[^>]*class="[^"]*show-more-less-html__markup[^"]*"[^>]*>([\s\S]*?)<\/div>/)
  const descriptionHtml = descriptionHtmlMatch ? descriptionHtmlMatch[1].trim() : ''
  const description = textOf(descriptionHtml)
  return {
    id: String(id),
    title: textOf(titleMatch[1]),
    company: companyLink ? textOf(companyLink[2]) : null,
    companyUrl: cleanUrl(companyLink ? companyLink[1] : ''),
    companyLogo: logoMatch ? decodeEntities(logoMatch[1]) : null,
    location: locationMatch ? textOf(locationMatch[1]) : null,
    url: cleanUrl(topLink ? topLink[1] : `/jobs/view/${id}`),
    postedAtText: postedMatch ? textOf(postedMatch[1]) : null,
    applicants: applicantsMatch ? textOf(applicantsMatch[1]) : null,
    criteria,
    description,
    descriptionHtml
  }
}

async function detail(jobId) {
  const id = String(jobId || '').trim()
  if (!/^\d+$/.test(id)) throw new Error(`jobId tidak valid: ${jobId}`)
  const url = `${guestUrl}/jobPosting/${id}`
  const html = await request(url)
  return parseDetail(html, id)
}

const commands = { search, detail }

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
