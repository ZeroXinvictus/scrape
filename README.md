# scrape

Kumpulan scraper CLI Node.js (18+, CommonJS). Jalan langsung dari folder repo, tanpa `npm install` kecuali beberapa file yang butuh `z2captcha` untuk Cloudflare / Turnstile.

```bash
git clone https://github.com/ZeroXinvictus/scrape.git
cd scrape
node downloader/youtube.js link dQw4w9WgXcQ
```

- Format: `<kategori>/<nama>.js`
- Output: JSON ke stdout
- Tambah scraper: taruh di `<kategori>/<nama>.js` (nama sesuai target), lalu tambahkan satu baris di tabel kategori.

## Kategori

| Kategori | Isi | File |
|---|---|---|
| `film/` | Situs film (LK21, donghua) | 3 |
| `komik/` | Baca komik/manhwa | 1 |
| `downloader/` | Unduh media (YouTube, TikTok, Drive, IG, Wink, yt-dlp) | 9 |
| `shop/` | Toko online (Shopee) | 1 |
| `check/` | Cek layanan/penerima bantuan | 1 |
| `mail/` | Arsip mailing list | 1 |
| `ai/` | Asisten AI (Tako, Unlimited AI, Character.AI) | 3 |
| `dev/` | Developer/tool (CodeShare, Google Play, FluxSMS) | 3 |
| `search/` | Media sosial (Threads, X, Reddit, LinkedIn) | 4 |
| `game/` | Mobile Legends: Bang Bang | 1 |
| `proxy/` | Proxy gratis (Webshare, Rayobyte) | 2 |
| `tools/` | Utilitas umum (webtozip, sfl, bicolink) | 3 |

## Daftar scraper

### film
- [`film/layarkaca21.js`](https://github.com/ZeroXinvictus/scrape/blob/main/film/layarkaca21.js) — layarkaca21.co (Muvipro). `home`, `search`, `category`, `detail`
- [`film/lk21official.js`](https://github.com/ZeroXinvictus/scrape/blob/main/film/lk21official.js) — tv14.lk21official.cc. Butuh clearance UAM (`z2captcha`, cache 20 menit). `home`, `search`, `category`, `country`, `year`, `list`, `detail`
- [`film/donghuanation.js`](https://github.com/ZeroXinvictus/scrape/blob/main/film/donghuanation.js) — donghuanation.com. `search`, `detail`, `episodes`, `stream`, `comments`, `resolve`

### komik
- [`komik/manhwadesu.js`](https://github.com/ZeroXinvictus/scrape/blob/main/komik/manhwadesu.js) — manhwadesu.email (18+, mdreader). Butuh clearance UAM (`z2captcha`). `home`, `search`, `genre`, `list`, `detail`, `chapter`

### downloader
- [`downloader/youtube.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/youtube.js) — link video/audio Innertube. `info`, `formats`, `link`
- [`downloader/tiktok.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/tiktok.js) — TikTok video/foto/audio. `info`, `formats`, `link`, `download` (`api`, `solve` opsional)
- [`downloader/ssstik.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/ssstik.js) — ssstik.io (TikTok tanpa watermark). `download`
- [`downloader/instagram.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/instagram.js) — post/reel/carousel publik. `info`, `download`
- [`downloader/googledrive.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/googledrive.js) — file publik, Docs/Sheets/Slides. `info`, `link`, `download`
- [`downloader/wink.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/wink.js) — cloud Wink (HD, enhance, super-res, dll). `hd`, `enhance`, `feature`, `features`, `query`
- [`downloader/beautyplus.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/beautyplus.js) — cloud BeautyPlus. `hd`, `enhance`, `feature`, `features`, `query`
- [`downloader/watermarkremover.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/watermarkremover.js) — TikTok tanpa watermark via RapidAPI app. `info`, `download`
- [`downloader/ytdlp.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/ytdlp.js) — ytdlp.online lewat SSE yt-dlp. `info`, `formats`, `download`

### shop
- [`shop/shopee.js`](https://github.com/ZeroXinvictus/scrape/blob/main/shop/shopee.js) — Shopee Indonesia (API v4). `categories`, `shops`, `shopCategories`, `mall`, `suggest`, `login`, `sendOtp`, `verifyOtp`

### check
- [`check/bsu.js`](https://github.com/ZeroXinvictus/scrape/blob/main/check/bsu.js) — bsu.kemnaker.go.id (BSI 2026). Butuh proxy Indonesia + Turnstile (`z2captcha`). `info`, `cek <nik>`

### mail
- [`mail/lore.js`](https://github.com/ZeroXinvictus/scrape/blob/main/mail/lore.js) — lore.kernel.org (public-inbox), PoW Anubis diselesaikan in-process. `inboxes`, `inbox`, `search`, `raw`

### ai
- [`ai/emochi.js`](https://github.com/ZeroXinvictus/scrape/blob/main/ai/emochi.js) — emochi.com karakter roleplay AI. `trending`, `tag`, `search`, `detail`, `tags`
- [`ai/tako.js`](https://github.com/ZeroXinvictus/scrape/blob/main/ai/tako.js) — asisten AI TikTok. Butuh sesi `tiktok.js` + `z2captcha`. `ask`, `history`, `newConversation`, `login`
- [`ai/unlimitedai.js`](https://github.com/ZeroXinvictus/scrape/blob/main/ai/unlimitedai.js) — unlimitedai.org, 8 model via AIPKit + Turnstile (`z2captcha`). `info`, `chat <model> <pesan>`
- [`ai/characterai.js`](https://github.com/ZeroXinvictus/scrape/blob/main/ai/characterai.js) — Character.AI guest. Butuh `z2captcha`. `search`, `info`, `trending`, `categories`, `avatar`, `browse`, `chat`

### dev
- [`dev/codeku.js`](https://github.com/ZeroXinvictus/scrape/blob/main/dev/codeku.js) — CodeShare codeku.zarofficial.me. Simpan snippet ke `<slug>.<ext>` + `index.json`
- [`dev/googleplay.js`](https://github.com/ZeroXinvictus/scrape/blob/main/dev/googleplay.js) — listing Google Play. `info`, `reviews`, `similar`
- [`dev/fluxsms.js`](https://github.com/ZeroXinvictus/scrape/blob/main/dev/fluxsms.js) — FluxSMS (IPRN SMS/voice), Altcha PoW lokal. `regis`, `login`, `apikey`, `session`, `account`, `sms`, `otp`, `summary`, `voice`, `numbers`, `ranges`, `assigned`, `notifications`, `popup`, `whitelabel`, `support`

### search
- [`search/threads.js`](https://github.com/ZeroXinvictus/scrape/blob/main/search/threads.js) — Threads search (SSR JSON). `search <query>`
- [`search/x.js`](https://github.com/ZeroXinvictus/scrape/blob/main/search/x.js) — X/Twitter lewat Nitter. `search <query> [page] [filter]` (`tweets`, `top`, `media`)
- [`search/reddit.js`](https://github.com/ZeroXinvictus/scrape/blob/main/search/reddit.js) — Reddit lewat PullPush. `search <query> [limit] [subreddit] [sort]`
- [`search/linkedin.js`](https://github.com/ZeroXinvictus/scrape/blob/main/search/linkedin.js) — lowongan LinkedIn guest API. `search <query> [location] [page]`, `detail <jobId>`

### game
- [`game/mlbb.js`](https://github.com/ZeroXinvictus/scrape/blob/main/game/mlbb.js) — Mobile Legends: Bang Bang (protokol resmi Moonton, guest login). `stalk`, `profile`, `stats`, `history`, `fullStats`, `playerStats`

### proxy
- [`proxy/webshare.js`](https://github.com/ZeroXinvictus/scrape/blob/main/proxy/webshare.js) — daftar + login Webshare (email dispose.lol, Turnstile `z2captcha`), klaim 10 proxy, pisah `used`/`unused`. `loop`, `reg`, `use`, `list`
- [`proxy/rayobyte.js`](https://github.com/ZeroXinvictus/scrape/blob/main/proxy/rayobyte.js) — Rayobyte free trial (residential/ISP/DC/WU), daftar + verifikasi email + login otomatis. `loop`, `reg`, `use`, `list`

### tools
- [`tools/webtozip.js`](https://github.com/ZeroXinvictus/scrape/blob/main/tools/webtozip.js) — unduh HTML/CSS/JS/aset web jadi zip + preview PNG. `zip <url> [depth]`
- [`tools/sfl.js`](https://github.com/ZeroXinvictus/scrape/blob/main/tools/sfl.js) — resolve shortlink safelinku (`sfl.gl`, `khaddavi.net`) ke URL tujuan. `resolve`, `detect`, `destination`
- [`tools/nftoken.js`](https://github.com/ZeroXinvictus/scrape/blob/main/tools/nftoken.js) — nftoken.zone.id (Netflix NFToken). `generate`, `convert`, `netscape`, `cookies`, `stats`
- [`tools/bicolink.js`](https://github.com/ZeroXinvictus/scrape/blob/main/tools/bicolink.js) — resolve shortlink bicolink.com (`/al` gate + safelink) ke URL tujuan. `resolve`

## Contoh

```bash
# film
node film/layarkaca21.js search samawa 1
node film/lk21official.js detail death-has-no-master-2027 selftest
node film/donghuanation.js resolve perfect-world 6

# komik
node komik/manhwadesu.js search love 1
node komik/manhwadesu.js chapter love-quest-chapter-46

# downloader
node downloader/youtube.js link dQw4w9WgXcQ quality:720
node downloader/tiktok.js download 7106594312292453675 quality:1080 out:tiktok-out
node downloader/ssstik.js download "https://vt.tiktok.com/ZSt6cUBLB/"
node downloader/instagram.js download "https://www.instagram.com/p/Dgw7WXsFDGt/"
node downloader/googledrive.js download 15YYtupM2Qd94c7NDVutBDVKzcwjeh9sa out:gdrive-out
node downloader/wink.js feature /tmp/opencode/test.jpg super-res 2k
node downloader/beautyplus.js feature /tmp/opencode/test.jpg old-photo-restore
node downloader/watermarkremover.js download "https://www.tiktok.com/@tiktok/video/7106594312292453675" out:wm-out
node downloader/ytdlp.js info "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
node downloader/ytdlp.js formats "https://www.youtube.com/watch?v=dQw4w9WgXcQ"
node downloader/ytdlp.js download "https://www.youtube.com/watch?v=dQw4w9WgXcQ" bestaudio ./unduhan

# shop
node shop/shopee.js categories
node shop/shopee.js suggest "iphone"
node shop/shopee.js login <id> <pass>
node shop/shopee.js sendOtp 6281234567890 login whatsapp
node shop/shopee.js verifyOtp 6281234567890 123456 login <seed>

# ai
node ai/tako.js ask "what is 2+2?"
node ai/unlimitedai.js chat claude "Halo, siapa kamu?"
node ai/characterai.js search anime 20
node ai/emochi.js trending 1
node ai/emochi.js search naruto 3

# dev / search / game / check / mail
node dev/googleplay.js info com.meitu.wink
node dev/fluxsms.js sms <user> --limit 20
node search/reddit.js search "ai agent" 10 programming top
node search/linkedin.js detail 4502321963
node game/mlbb.js fullStats "1328345455 (15471)"
node check/bsu.js cek 3201010101010001 bsu-out
node mail/lore.js search lkml hashx lore-out

# proxy / tools
node proxy/webshare.js loop 3 webshare-out
node proxy/rayobyte.js loop 3 rayobyte-out
node tools/webtozip.js zip https://example.com 1
node tools/sfl.js resolve https://sfl.gl/njKBnV
node tools/nftoken.js generate
node tools/nftoken.js stats
node tools/nftoken.js convert "NetflixId=...; SecureNetflixId=..."
node tools/nftoken.js netscape "$(cat cookies.txt)"
node tools/bicolink.js resolve https://bicolink.com/wFFcZL
```

## Catatan

- **z2captcha**: dibutuhkan `film/lk21official.js`, `komik/manhwadesu.js`, `check/bsu.js`, `proxy/webshare.js`, `proxy/rayobyte.js`, `ai/tako.js`, `ai/unlimitedai.js`, `ai/characterai.js`.
- **Cloudflare UAM**: `lk21official` dan `manhwadesu` cache clearance di `<tmp>/<nama>-clearance.json` ±20 menit.
- **BSI 2026** (`check/bsu.js`): IP Indonesia saja — otomatis ambil proxy dari proxyscrape, atau set `BSU_PROXY` / `HTTPS_PROXY`.
- **Website source**: `tools/webtozip.js` maks 3 level, 20 halaman, 25 MB per aset, 6 unduhan paralel.
- **Detail lengkap tiap scraper**: lihat komentar di file masing-masing.
