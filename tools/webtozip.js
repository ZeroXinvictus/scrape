/**
▸ 𝗡𝗮𝗺𝗲 : webtozip.js
▸ 𝗖𝗿𝗲𝗮𝘁𝗼𝗿 : zeprhx
▸ 𝗕𝗮𝘀𝗲 : -
▸ 𝗦𝗼𝘂𝗿𝗰𝗲 : https://whatsapp.com/channel/0029Vb97VNUKGGGLCJzLVe0V
▸ 𝗗𝗲𝘀𝗸𝗿𝗶𝗽𝘀𝗶 : untuk mengunduh source code dan aset web lalu membungkusnya jadi zip beserta preview
✦ 𝗡𝗼𝘁𝗲 : error fix sendiri – don't delete the watermark

*𝗙𝗶𝘁𝘂𝗿 :*
- zip
- preview
**/

const fs = require('fs')
const path = require('path')
const cheerio = require('cheerio')
const { ZipArchive } = require('archiver')

const userAgent = 'Mozilla/5.0 (Linux; Android 13) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Mobile Safari/537.36'
const maxAsset = 25 * 1024 * 1024
const maxPages = 20
const concurrency = 6

const assetAttrs = [
  ['link[href]', 'href'],
  ['script[src]', 'src'],
  ['img[src]', 'src'],
  ['img[data-src]', 'data-src'],
  ['source[src]', 'src'],
  ['video[src]', 'src'],
  ['video[poster]', 'poster'],
  ['audio[src]', 'src'],
  ['object[data]', 'data'],
  ['embed[src]', 'src']
]

function slug(value) {
  return value.replace(/^https?:\/\//, '').replace(/[^a-z0-9.-]+/gi, '_').replace(/_+/g, '_').slice(0, 80)
}

function extOf(url, fallback) {
  const name = path.basename(new URL(url).pathname)
  const ext = path.extname(name).toLowerCase()
  return ext && ext.length <= 6 ? ext : fallback
}

function localName(url, index, fallback) {
  return `${String(index).padStart(4, '0')}${extOf(url, fallback)}`
}

async function request(url, options = {}) {
  const res = await fetch(url, {
    ...options,
    headers: { 'user-agent': userAgent, accept: '*/*', ...options.headers },
    redirect: 'follow',
    signal: AbortSignal.timeout(20000)
  })
  if (!res.ok) throw new Error(`HTTP ${res.status} ${url}`)
  return res
}

async function download(url, target) {
  const res = await request(url)
  const length = Number(res.headers.get('content-length') || 0)
  if (length > maxAsset) throw new Error(`terlalu besar ${url}`)
  const buffer = Buffer.from(await res.arrayBuffer())
  if (buffer.length > maxAsset) throw new Error(`terlalu besar ${url}`)
  fs.mkdirSync(path.dirname(target), { recursive: true })
  fs.writeFileSync(target, buffer)
  return buffer.length
}

async function pool(items, worker) {
  const results = []
  let cursor = 0
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++
      results[index] = await worker(items[index], index)
    }
  })
  await Promise.all(runners)
  return results
}

function rewriteCss(css, cssUrl, map) {
  return css.replace(/url\(\s*(['"]?)([^'")]+)\1\s*\)/gi, (match, quote, ref) => {
    if (/^(data:|#|about:)/i.test(ref)) return match
    let absolute
    try {
      absolute = new URL(ref, cssUrl).href
    } catch {
      return match
    }
    const local = map.get(absolute)
    return local ? `url("${local}")` : match
  })
}

async function grab(pageUrl, outDir, depth) {
  const host = slug(new URL(pageUrl).hostname)
  const stamp = Date.now()
  const map = new Map()
  const pages = []
  const queue = [{ url: pageUrl, file: 'index.html', level: 0 }]
  const seen = new Set([pageUrl])
  let counter = 0
  let bytes = 0

  while (queue.length && pages.length < maxPages) {
    const page = queue.shift()
    let html
    try {
      html = await (await request(page.url)).text()
    } catch (error) {
      if (page.file === 'index.html') throw error
      continue
    }
    const $ = cheerio.load(html)
    const assets = []

    for (const [selector, attr] of assetAttrs) {
      $(selector).each((_, element) => {
        const raw = $(element).attr(attr)
        if (!raw || /^(data:|#|javascript:|mailto:|tel:)/i.test(raw)) return
        try {
          assets.push({ element, attr, url: new URL(raw, page.url).href })
        } catch {}
      })
    }

    $('[srcset]').each((_, element) => {
      const raw = $(element).attr('srcset')
      if (!raw) return
      const parts = raw.split(',').map(part => part.trim()).filter(Boolean)
      const rebuilt = []
      for (const part of parts) {
        const [ref, ...descriptor] = part.split(/\s+/)
        try {
          const absolute = new URL(ref, page.url).href
          assets.push({ srcset: rebuilt, absolute, descriptor: descriptor.join(' ') })
        } catch {
          rebuilt.push(part)
        }
      }
      $(element).attr('srcset', rebuilt.join(', '))
    })

    const cssLinks = []
    for (const asset of assets) {
      if (asset.srcset) continue
      const tag = asset.element.tagName
      const isCss = tag === 'link' && /stylesheet/i.test($(asset.element).attr('rel') || '')
      if (isCss) cssLinks.push(asset)
      else {
        const file = `assets/${localName(asset.url, ++counter, '.bin')}`
        map.set(asset.url, file)
        $(asset.element).attr(asset.attr, file)
      }
    }

    for (const asset of assets) {
      if (!asset.srcset) continue
      const file = `assets/${localName(asset.absolute, ++counter, '.bin')}`
      map.set(asset.absolute, file)
      asset.srcset.push(`${file}${asset.descriptor ? ` ${asset.descriptor}` : ''}`)
    }

    const cssFiles = []
    for (const link of cssLinks) {
      const file = `assets/${localName(link.url, ++counter, '.css')}`
      map.set(link.url, file)
      $(link.element).attr(link.attr, file)
      cssFiles.push({ url: link.url, file })
    }

    if (depth > page.level) {
      $('a[href]').each((_, element) => {
        const raw = $(element).attr('href')
        if (!raw || /^(#|javascript:|mailto:|tel:)/i.test(raw)) return
        let absolute
        try {
          absolute = new URL(raw, page.url)
        } catch {
          return
        }
        if (absolute.origin !== new URL(pageUrl).origin) return
        absolute.hash = ''
        if (seen.has(absolute.href)) return
        seen.add(absolute.href)
        const name = absolute.pathname === '/' ? 'index' : slug(absolute.pathname.replace(/\/$/, ''))
        queue.push({ url: absolute.href, file: `pages/${name || 'page'}.html`, level: page.level + 1 })
      })
    }

    pages.push({ file: page.file, html: $.html(), cssFiles })
  }

  const downloads = [...map.entries()].filter(([url]) => !pages.some(page => page.cssFiles.some(css => css.url === url)))
  const sizes = await pool(downloads, async ([url, file]) => {
    try {
      return await download(url, path.join(outDir, file))
    } catch {
      return 0
    }
  })
  bytes += sizes.reduce((sum, size) => sum + size, 0)

  for (const page of pages) {
    for (const css of page.cssFiles) {
      try {
        const text = await (await request(css.url)).text()
        const rewritten = rewriteCss(text, css.url, map)
        fs.mkdirSync(path.dirname(path.join(outDir, css.file)), { recursive: true })
        fs.writeFileSync(path.join(outDir, css.file), rewritten)
      } catch {}
    }
    fs.mkdirSync(path.dirname(path.join(outDir, page.file)), { recursive: true })
    fs.writeFileSync(path.join(outDir, page.file), page.html)
  }

  const preview = await screenshot(pageUrl, outDir)
  const zip = await archive(outDir, path.join(path.dirname(outDir), `${host}-${stamp}.zip`))
  return { zip, preview, files: map.size, bytes, pages: pages.length }
}

async function screenshot(url, outDir) {
  const file = path.join(outDir, 'preview.png')
  try {
    const res = await fetch(`https://image.thum.io/get/width/1200/crop/900/${url}`, { signal: AbortSignal.timeout(30000) })
    if (!res.ok) return null
    const buffer = Buffer.from(await res.arrayBuffer())
    if (buffer.length < 1024) return null
    fs.writeFileSync(file, buffer)
    return 'preview.png'
  } catch {
    return null
  }
}

function archive(dir, file) {
  return new Promise((resolve, reject) => {
    const output = fs.createWriteStream(file)
    const zip = new ZipArchive({ zlib: { level: 9 } })
    output.on('close', () => resolve(file))
    zip.on('error', reject)
    zip.pipe(output)
    zip.directory(dir, false)
    zip.finalize()
  })
}

async function run(pageUrl, depth = 1) {
  if (!pageUrl) throw new Error('url wajib diisi')
  const url = new URL(pageUrl).href
  const outDir = path.join(__dirname, 'out', `${slug(new URL(url).hostname)}-${Date.now()}`)
  fs.mkdirSync(outDir, { recursive: true })
  return grab(url, outDir, Math.min(Number(depth) || 1, 3))
}

const commands = { zip: run }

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
