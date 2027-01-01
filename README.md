# scrape

Kumpulan scraper CLI (Node 18+, CommonJS), dikelompokkan per kategori.
Ditulis dan diuji live bersama zeprhxsync. Tanpa dependensi npm, kecuali
`film/lk21official.js`, `check/bsu.js`, `komik/manhwadesu.js`, `proxy/webshare.js`, `proxy/rayobyte.js`,
dan `ai/characterai.js` yang memakai `z2captcha` untuk Turnstile / clearance Cloudflare UAM.

## Kategori

| Kategori | Isi |
|---|---|
| `film/` | Film — scraper situs film (LK21) |
| `komik/` | Komik/manhwa — scraper situs baca online |
| `downloader/` | Link downloader — scraper URL media + unduh (YouTube, TikTok, Google Drive, Instagram) |
| `check/` | Cek layanan/penerima bantuan (gate captcha/proxy) |
| `mail/` | Target berbasis mailing list / arsip email (lore.kernel.org) |
| `ai/` | AI — asisten AI TikTok Tako (API mobile), Unlimited AI (web app AIPKit, banyak model), Character.AI (katalog + chat guest) |
| `dev/` | Platform developer/tool — snippet kode, API publik, listing aplikasi Google Play |
| `search/` | Pencarian media sosial (Threads, X/Twitter, Reddit) |
| `game/` | Protokol game — stalk profil lewat protokol resmi (Mobile Legends: Bang Bang) |
| `proxy/` | Klaim/kelola proxy gratis privat (Webshare, Rayobyte — regis, login, klaim, pisah used/unused) |
| `tools/` | Utilitas umum — unduh source code + aset web jadi zip beserta preview |

Struktur: `<kategori>/<nama>.js` — nama file sesuai target, contoh `film/layarkaca21.js`.
Kategori dibuat hanya kalau ada isinya.

## Isi

### film

- [`film/layarkaca21.js`](https://github.com/ZeroXinvictus/scrape/blob/main/film/layarkaca21.js) — layarkaca21.co (LK21, WordPress tema Muvipro, tanpa auth).
  Listing HTML: `/` (`/page/<n>/`), `/?s=<q>` (`/search/<q>/page/<n>/` untuk halaman >1), `/category/<slug>/page/<n>/`.
  Detail `/slug/`: rating, sinopsis, genre, kualitas, tahun, durasi, negara, release, bahasa, sutradara, cast, link download, dan seluruh tab player yang diambil via `POST /wp-admin/admin-ajax.php` `action=muvipro_player_content&tab=pN&post_id=<id>` → iframe embed.
  **Mode:** `home`, `search`, `category`, `detail`

- [`film/lk21official.js`](https://github.com/ZeroXinvictus/scrape/blob/main/film/lk21official.js) — tv14.lk21official.cc (LK21, tanpa auth).
  Gate: Cloudflare UAM (`cf_clearance` via `z2captcha` solve.uam, di-cache per host di `<tmp>/lk21official-clearance.json` ±20 menit).
  Listing HTML server-rendered: `/` (halaman 2-5 via `/loadmore-home/page/<n>`), `/genre/<slug>`, `/country/<slug>`, `/year/<tahun>`, `/populer`, `/rating`, `/latest`, `/release`, `/most-commented` (pagination `/page/<n>`).
  Pencarian: halaman `/search?s=<q>` hanya shell; hasil diambil dari API `https://gudangvape.com/search.php?s=<q>&page=<n>` (JSON `{totalPages,data[]}`).
  Detail `/slug`: judul, tahun, poster, rating, sinopsis, genre, negara, kualitas, resolusi, durasi, release, updated, subtitle, sutradara, cast, votes, semua player (`#player-list` → iframe embed videonode.de), link download (dadadidi.de).
  Series dialihkan ke `dramamu.lk21.de` (nontondrama).
  **Mode:** `home`, `search`, `category`, `country`, `year`, `list`, `detail` (detail mendukung `selftest`)

- [`film/donghuanation.js`](https://github.com/ZeroXinvictus/scrape/blob/main/film/donghuanation.js) — donghuanation.com (donghua/animasi Tiongkok sub multi, tanpa auth).
  Pencarian HTML `/search?q=<q>`, halaman >1 via `/search/page/<n>?q=<q>`.
  Detail `/anime/<slug>`: judul, judul alternatif, sinopsis, poster, rating, jumlah/total episode, durasi, views, rank, tahun, audio, source, daftar season.
  Episode `/anime/<slug>` → `data-ep` + href `/watch/<slug>-episode-<n>`.
  Halaman hanya merender 34 episode terbaru; episode lama 302 balik ke `/anime/<slug>`. Output memisahkan `count` (yang ada di halaman) dan `declared` (total di meta) plus flag `complete` — `false` berarti daftar terpotong.
  Episode lama tetap bisa diambil: `episodes` menyertakan `episodeId`, dan `resolve` memindai `player-config` mundur lalu mencocokkan nomor episode dari judul video dailymotion, diperingkat pakai sidik jari jendela render (owner, format judul, waktu unggah). Episode yang masih dirender diambil langsung tanpa pindai.
  Stream: `data-entity-id` dari halaman watch → `GET /api/player-config?episode_id=<id>`. Dua provider: `dailymotion` (`video_id`, `player_id`, `library_url`, embed) dan `iframe` (`embed_url` bertoken base64 → `embedUrl` asli).
  Komentar: `GET /posts/<entity-id>/comments?limit=&cursor=` (id, user, avatar, isi, vote, jumlah balasan, waktu); balasan via `GET /comments/<id>/replies` dengan opsi `{"replies":true}`.
  **Mode:** `search`, `detail`, `episodes`, `stream`, `comments`

### komik

- [`komik/manhwadesu.js`](https://github.com/ZeroXinvictus/scrape/blob/main/komik/manhwadesu.js) — manhwadesu.email (komik/manhwa 18+, WordPress tema mdreader).
  Gate: Cloudflare UAM (`cf_clearance` via `z2captcha` solve.uam, di-cache di `<tmp>/manhwadesu-clearance.json` ±20 menit).
  Listing HTML: `/` (`/page/<n>/`), `/?s=<q>` (`/search/<q>/page/<n>/`), `/genres/<slug>/page/<n>/`, `/komik/?page=<n>&type=<t>&order=<o>` atau `/komik/page/<n>/`.
  Detail `/komik/<slug>/`: metadata, genre, sinopsis, semua chapter (`#chapterlist`), related.
  Chapter `/komik/<slug>-chapter-<n>/`: URL gambar dari `<script id="md-reader-json">` → `sources[].images` (cdn.gilakomik.id).
  **Mode:** `home`, `search`, `genre`, `list`, `detail`, `chapter`

### downloader

- [`downloader/youtube.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/youtube.js) — link video/audio YouTube tanpa unduh file, tanpa dependensi npm.
  Innertube player API `POST /youtubei/v1/player` pakai client `ANDROID_VR` (fallback: `IOS`, `VISIONOS`, `TVHTML5`, `WEB`, `MWEB`).
  Tanpa login, sebagian video/IP dibalas `LOGIN_REQUIRED` ("Sign in to confirm you're not a bot") — `info` fallback ke oEmbed, `formats`/`link` melapor error-nya; bisa coba `client:`.
  Output `link`: URL googlevideo langsung (`videoUrl`/`audioUrl`, kualitas >360p terpisah video+audio → `needsMerge: true`, gabung sendiri via ffmpeg `-c copy`; kualitas 360p muxed itag 18 satu URL).
  **Mode:** `info`, `formats`, `link` (`quality:best|<tinggi>`, `audio`, `itag:<n>`)

- [`downloader/tiktok.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/tiktok.js) — scrap link + downloader TikTok (video/audio/foto), tanpa dependensi npm (curl + z2captcha opsional).
  Halaman video (`__UNIVERSAL_DATA_FOR_REHYDRATION__` → `webapp.video-detail.itemInfo.itemStruct`) + cookie jar (ttwid/tt_chain_token/msToken) → URL video dari `video.bitrateInfo[].PlayAddr.UrlList`, `video.playAddr`, `video.downloadAddr`, audio dari `music.playUrl`.
  Kalau halaman kena challenge, fallback ke z2captcha (`browser.openPage` headless);
  API detail `GET /api/item/detail` bisa dipaksa `api` dengan signature `z2captcha.sign.signWeb` (X-Dynosaur/X-Gnarly/X-Bogus) — kalau body kosong, fallback halaman.
  Post foto/slideshow (`/photo/<id>` atau URL `/video/<id>` yang ternyata `imagePost`) dirender JS → diambil via browser z2captcha; response `/api/item/detail` yang di-sign JS halaman ditangkap untuk metadata (stats, music, author) + `imagePost.images[].imageURL.urlList`, fallback parse slide `photomode-image`.
  `link` mengecek URL via HEAD + `cookieHeader` (verified);
  URL media butuh cookie + Referer.
  `download` menyimpan video (mp4, kualitas terbaik / `quality:<p>`), audio (`audio`, m4a), atau semua foto slideshow (jpg bernomor, 6 paralel) ke `out:<dir>` (default `tiktok-out`).
  **Mode:** `info`, `formats`, `link`, `download` (`quality:best|<p>`, `index:<n>`, `audio`, `out:<dir>`, `name:<file>`, `api`, `solve`)

- [`downloader/googledrive.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/googledrive.js) — scraper + downloader Google Drive (file publik).
  Metadata dari halaman view `window.viewerData.itemJson` (title, mimeType, ukuran byte `itemJson[25][2]`, pemilik, directUrl); link dari `drive.usercontent.google.com/download?id=<id>&export=download`.
  File besar (>100MB) memunculkan halaman "Virus scan warning" berisi form `confirm=t` + `uuid` — di-parse lalu dipakai untuk link final; unduh via curl ke `out:<dir>` (default `gdrive-out`).
  Google Docs/Sheets/Slides diekspor docx/xlsx/pptx.
  Folder belum didukung.
  **Mode:** `info`, `link`, `download` (`out:<dir>`, `name:<file>`)

- [`downloader/ssstik.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/ssstik.js) — ssstik.io (TikTok downloader tanpa watermark, tanpa dependensi npm).
  Ambil `s_tt` + `s_furl` dari `GET /id`, lalu `POST /abc?url=dl` (`id=<url>`, `locale=id`, `tt=<s_tt>`) dengan header htmx (`HX-Request`, `HX-Target`, `HX-Current-URL`, `HX-Trigger`).
  Respons sukses ditandai header `hx-trigger: ssssuccess_*`: video tanpa watermark (`a.without_watermark`), MP3 (`a.music`), cover, avatar, author, caption, durasi, stats; post foto/slideshow (`ssssuccess_slides`) mengembalikan `slides[]`.
  **Mode:** `download`
  **Terakhir diuji:** 2026-12-29

- [`downloader/instagram.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/instagram.js) — Instagram downloader (post foto, video/reel, TV, carousel campuran foto+video; tanpa dependensi npm).
  Halaman post publik `/<p|reel>/<shortcode>/` menyajikan data kalau request memakai header mirip browser lengkap (`Accept`, `Sec-Fetch-*`): `xig_polaris_media.if_not_gated_logged_out` di `<script type="application/json" data-sjs>`.
  Metadata: penulis, caption, tipe, statistik, musik, thumbnail.
  Media langsung: `video`/`videos[]` (MP4 progresif dari `video_versions[]`), `audio`/`audioInfo` (AAC `audio/mp4` dari `video_dash_manifest`), `videoQualities[]` (DASH 1080p–240p, video-only), `image` (kandidat `image_versions2.candidates` terbesar), `slides[]` untuk carousel (foto: `image`; video: `video`, `videoQualities`, plus `audio` kalau ada).
  Story/highlight tidak didukung tanpa login (`/stories/...` redirect 302 ke `/accounts/login/`, API `reels_media` kosong tanpa session).
  **Mode:** `info`, `download`
  **Terakhir diuji:** 2026-12-29

- [`downloader/wink.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/wink.js) — cloud Wink (`https://vesdk.meitu.com`, app `com.meitu.wink` 3.24.5) untuk HD/enhance video & foto, tanpa akun.
  Signature `sig`/`sigTime`/`sigVersion` direplikasi dari `libnativeff.so` (MD5 `path + sorted(values) + secret(clientId) + sigTime`, lalu nibble swap tiap byte hex).
  Upload via `GET strategy.app.meitudata.com/upload/policy` → Qiniu multipart, lalu `POST /meitu_ai/delivery` dan poll `GET /meitu_ai/query`.
  `hd`/`enhance`: AI repair level 1-4 (`type` 22 video / 23 foto; level 4 AI UHD 54/55 `classical=1`).
  `feature`: fitur cloud terpisah (`quality-hd`, `super-res` gear 1080p/2k/4k/8k, `ai-uhd`, `portrait-enhance`, `color-enhance`, `old-photo-restore`, `denoise-video`, `frame-interpolation`, `cutout`, dll).
  `features`: daftar fitur.
  `query <msg_id>`: cek task.
  Input file lokal atau URL.
  **Mode:** `hd`, `enhance`, `feature`, `features`, `query`

- [`downloader/beautyplus.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/beautyplus.js) — cloud BeautyPlus (`https://vesdk.meitu.com`, app `com.commsource.beautyplus` 7.51.1) untuk HD/enhance video & foto, tanpa akun.
  Signature `sig`/`sigTime`/`sigVersion` direplikasi dari `libnativeff.so` (identik dengan Wink;
  MD5 `path + sorted(values) + secret + sigTime`, nibble swap tiap byte hex).
  Upload via `GET strategy.app.meitudata.com/upload/policy` tipe `vesdk-photo`/`vesdk-video` → Qiniu multipart, lalu `POST /meitu_ai/delivery` dan poll `GET /meitu_ai/query`.
  `hd`/`enhance`: AI repair level 1-4 (`type` 22 video / 23 foto; level 4 AI UHD 54/55 `classical=1`).
  `feature`: fitur cloud terpisah (`quality-hd`, `super-res` gear 1080p/2k/4k/8k, `ai-uhd`, `portrait-enhance`, `color-enhance`, `old-photo-restore`, `denoise-video`, `frame-interpolation`, `cutout`, dll).
  `features`: daftar fitur.
  `query <msg_id>`: cek task.
  Input file lokal atau URL.
  **Mode:** `hd`, `enhance`, `feature`, `features`, `query`
  **Terakhir diuji:** 2026-12-29

- [`downloader/watermarkremover.js`](https://github.com/ZeroXinvictus/scrape/blob/main/downloader/watermarkremover.js) — aplikasi Android "Watermark remover, Logo eraser" (`video.watermaker.remover.logo.videowatermark`, 2.0.9).
  Pembersihan watermark berjalan lokal di HP (FFmpeg `libmedia-handle.so`), dan satu-satunya endpoint app sendiri adalah fitur download TikTok tanpa watermark: `POST https://tiktok-video-no-watermark2.p.rapidapi.com/` header `X-RapidAPI-Key`/`X-RapidAPI-Host` + form `url=<url>&hd=0|1` (key & host diambil dari string terenkripsi `IlIi1IiLl` di dex).
  `info`: id, awemeId, region, title, duration, createTime, cover, originCover, dynamicCover, video (tanpa watermark), videoWatermark, size, sizeWatermark, music + musicInfo, author, stats (play/digg/comment/share/download/collect).
  `download`: unduh `video` ke `out:<dir>` (default `watermarkremover-out`), `name:<file>`, `hd`.
  **Mode:** `info`, `download`
  **Terakhir diuji:** 2026-12-29

### check

- [`check/bsu.js`](https://github.com/ZeroXinvictus/scrape/blob/main/check/bsu.js) — bsu.kemnaker.go.id (Bantuan Subsidi Upah 2026).
  Gate: Cloudflare + Turnstile (`sitekey 0x4AAAAAAGrI6EcSRGDDneY_`, token via `z2captcha` v1.0.9/camoucat).
  Situs cuma bisa dari Indonesia — IP luar negeri/data center diblokir Cloudflare, script otomatis ambil proxy Indonesia dari proxyscrape (atau `BSU_PROXY` / `HTTPS_PROXY` kalau user punya sendiri).
  Endpoint: `POST /api/cek-nik` JSON `{ nik, captcha_token }` → `{ status, message }` (`DITETAPKAN` | `BELUM_DITETAPKAN` | `UNAVAILABLE` | `ERROR`).
  **Mode:** `info`, `cek <nik>`

### mail

- [`mail/lore.js`](https://github.com/ZeroXinvictus/scrape/blob/main/mail/lore.js) — lore.kernel.org (public-inbox v2).
  Gate: Anubis v1.28.2 proof-of-work `hashx` wasm (difficulty 20), diselesaikan in-process via `WebAssembly` lalu submit `/.within.website/x/cmd/anubis/api/pass-challenge`.
  **Mode:** `inboxes`, `inbox <inbox>`, `search <inbox> <query>`, `raw <inbox> <messageId>`

### ai

- [`ai/tako.js`](https://github.com/ZeroXinvictus/scrape/blob/main/ai/tako.js) — CLI interaktif Tako (asisten AI TikTok) bertanda tangan `z2captcha` (`X-Argus`, `X-Gorgon`, `X-Khronos`, `X-Ladon`, `X-Ss-Stub`, `X-Ss-Req-Ticket`) build `android-48.1.3`.
  Butuh sibling `tiktok.js` (login web TikTok) dan modul `z2captcha`.
  `node ai/tako.js` tanpa argumen: kalau belum ada sesi valid di `cookie.json`, minta email + password (hidden), kirim kode verifikasi lewat `tiktok.js login <email> <password> wait`, tulis kode ke `.tiktok-login-code`, tunggu login selesai, lalu simpan sesi `.tiktok-state.json` ke `cookie.json` dan minta jalankan ulang; kalau sesi ada, masuk chat loop `Tako>` (ketik `exit`/`quit` keluar).
  Stream jawaban dari `POST /aweme/v1/tako/op/stream/` di `api16-normal-c-useast1a.tiktokv.com`; kalau stream terpotong, fallback ambil jawaban tersimpan dari `GET /aweme/v1/tako/conversation/message/list/?sort=1`.
  Mode command: `ask <pertanyaan> [conversation_id]`, `history [conversation_id] [count]`, `newConversation`, `login <email> <password> [code]`.
  **Terakhir diuji:** 2026-12-29

- [`ai/unlimitedai.js`](https://github.com/ZeroXinvictus/scrape/blob/main/ai/unlimitedai.js) — Unlimited AI (`https://unlimitedai.org`, app Android/Play Store `com.unlimitedai.org`, WebView wrapper situs WordPress + plugin AIPKit `gpt3-ai-content-generator-premium`).
  Butuh modul `z2captcha`: buka `https://unlimitedai.org/chat/` (Cloudflare UAM), baca konfigurasi bot dari `.aipkit_chat_container`, selesaikan Turnstile (`sitekey 0x4AAAAAACs2V1MEEG9nJrLT`, action `uai_guest_chat`) lalu `POST /wp-admin/admin-ajax.php` action `uai_cfsp_pass`; chat via `aipkit_cache_sse_message` → stream SSE `GET aipkit_frontend_chat_stream` (`data: {"delta":"..."}`, event `done`). 8 model: ChatGPT 6 luna (OpenAI), Claude, Gemini, Meta: Llama 4 Maverick, DeepSeek, Perplexity Sonar, Xai, Qwen 3 30B A3B (OpenRouter).
  Xai ditolak untuk tamu ("Access disabled for guests."); generator gambar/musik/video butuh login akun jadi tidak termasuk.
  **Mode:** `info`, `chat <model> <pesan>` (model boleh nama, potongan nama, atau botId; nama berspasi pakai tanda kutip)
  **Terakhir diuji:** 2026-12-29

- [`ai/characterai.js`](https://github.com/ZeroXinvictus/scrape/blob/main/ai/characterai.js) — character.ai (Character.AI, tanpa auth, guest).
  [Pratinjau card](https://github.com/ZeroXinvictus/scrape/blob/main/dkey/deepseek-v4.1-flash-1214-abliratedai.png)
  Gate: Cloudflare UAM (`cf_clearance` via `z2captcha` solve.uam) untuk sitemap; token guest di-mint lewat browser `z2captcha` yang ditahan di `beta.character.ai` (`POST /<deployment>/auth/lazy/` body `{"lazy_uuid":"<uuid4>"}`, divalidasi `/chat/user/`), token dipakai sebagai `Authorization: Token <token>`.
  Pencarian lewat REST beta `/search/v1/*`; info karakter lewat tRPC publik `character.info`/`character.infos`; trending `GET /search/v1/query/trending` (`trending_search_queries`); kategori `GET /chat/character/categories/` (`categories`); avatar CDN `https://characterai.io/i/200/static/avatars/<file>`; jelajah sitemap `https://character.ai` → `sitemaps/sitemap_N.xml` → `/character/<hash>/<slug>`.
  Chat lewat Centrifuge WebSocket `wss://neo.character.ai/websocket` (header `Authorization: Token` + cookie `char_token`, ping `{}` dibalas `{}`), command `create_chat` lalu `create_and_generate_turn`, balasan streaming di `turn.candidates[0].raw_content`.
  **Mode:** `search <q>`, `info <id>`, `trending`, `categories`, `avatar <id>`, `browse <page> [limit]`, `chat <id> <pesan>`
  **Terakhir diuji:** 2026-12-31

### tools

- [`tools/webtozip.js`](https://github.com/ZeroXinvictus/scrape/blob/main/tools/webtozip.js) — unduh source code dan aset sebuah web (HTML, CSS, JS, gambar, media) lalu bungkus jadi zip + preview PNG.
  Rewrite URL absolut jadi lokal, CSS `url()` ikut ditulis ulang, crawl halaman same-origin sampai `depth` (maks 3, maks 20 halaman), batas aset 25 MB, 6 unduhan paralel.
  Preview via thum.io.
  **Mode:** `zip <url> [depth]`
  **Terakhir diuji:** 2026-12-31

- [`tools/sfl.js`](https://github.com/ZeroXinvictus/scrape/blob/main/tools/sfl.js) — resolve shortlink safelinku (`sfl.gl`, `khaddavi.net`) ke URL tujuan akhir.
  [Pratinjau card](https://github.com/ZeroXinvictus/scrape/blob/main/dkey/sfl.png)
  Hop ke host depan yang tidak diblokir kalau `sfl.gl` balas block page / challenge Cloudflare, lalu jalankan alur gateway: `redirect.php?ray_id=..&alias=..` → `/api/session` → `/api/verify` → target → `/api/session` → `/api/go` → ready URL (di-rewrite ke origin gateway) → baca destination dari `window.location.href`. XSRF token di-hash jadi `X-Token-Auth` (SHA-256 fingerprint dummy + base64), `Idempotency-Key` acak per request. Tanpa dependensi (fetch + `node:crypto`).
  **Mode:** `resolve <url>`, `detect <url>`, `destination <url>`
  **Terakhir diuji:** 2027-01-01

### proxy

- [`proxy/webshare.js`](https://github.com/ZeroXinvictus/scrape/blob/main/proxy/webshare.js) — daftar + login Webshare pakai email dispose.lol (outlook, Turnstile z2captcha), klaim 10 proxy gratis, lalu pakai (tes via ipify) dan pisahkan `used` / `unused`.
  Register lewat `dashboard.webshare.io/register` (reCAPTCHA invisible dijawab vision; isi sendiri `baseVision`, `apikey`, `visionModel` di atas file), token dari `POST /register/` dipakai ke `proxy.webshare.io/api/v2` (`profile/`, `subscription/plan/`, `proxy/list/`).
  State + daftar proxy disimpan di `<outDir>`: `used.txt`, `unused.txt`, `state.json`, `accounts.json`.
  **Mode:** `loop [cycles] [outDir]` (siklus regis+login → klaim → pakai 1 proxy → ulangi), `reg [outDir]`, `use [n] [outDir]`, `list [outDir]`

- [`proxy/rayobyte.js`](https://github.com/ZeroXinvictus/scrape/blob/main/proxy/rayobyte.js) — daftar + verifikasi email + login Rayobyte, ambil free trial 10 MB (residential, rotating ISP, rotating DC, web unblocker), pisahkan `used` / `unused`.
  Register lewat `app.rayobyte.com/auth/register`: sitekey Turnstile dari `GET /api/auth/turnstile/config`, token dijawab `z2captcha` lalu disuntik ke halaman, camoufox membuat `fpRequestId` + `browserProof` untuk `POST /api/users/signup-alt`.
  Email dari dispose.lol (outlook, Turnstile `z2captcha`), verifikasi lewat link di email, login lewat `/auth/login` (`POST /api/users/login` → token Bearer; bila dibalas `CHALLENGE` `email_code`, kode 6 digit dari email "Your Rayobyte sign-in code" diisi ke form login), lalu `GET /api/users/info` memberi `proxyHost`, `proxyPass`, `login`, dan `secondaryServices` (`dc`, `isp`, `wu`).
  Verifikasi email menangani link redirect biasa maupun halaman Auth0 (form `state` + `POST`).
  Free trial dihitung per-IP: bila akun dibalas `trialVariant: "excluded"`, script otomatis mencoba daftar lewat proxy publik SOCKS5/HTTP dari beberapa daftar (hanya untuk jalur daftar) sampai dapat akun eligible; daftar, verifikasi, login, dan tes proxy di-retry otomatis (proxy baru aktif beberapa saat setelah akun dibuat).
  Proxy diuji lewat ipify / ipinfo (`wu` pakai TLS MITM, `-k`).
  Kredensial: residential `login` port 8000, isp `<login>-isp` port 8000, dc `<login>-dc` port 8000, wu `<login>-wu` port 9000, host `la.residential.rayobyte.com`.
  State + daftar proxy disimpan di `<outDir>`: `used.txt`, `unused.txt`, `state.json`, `accounts.json`.
  **Mode:** `loop [cycles] [outDir]`, `reg [outDir]`, `use [n] [outDir]`, `list [outDir]`

### dev

- [`dev/codeku.js`](https://github.com/ZeroXinvictus/scrape/blob/main/dev/codeku.js) — CodeShare codeku.zarofficial.me.
  API publik tanpa auth: `GET /api/snippets`.
  Menyimpan tiap snippet sebagai `<slug>.<ext>`, `<slug>.md`, `<slug>.json` + `index.json`.

- [`dev/googleplay.js`](https://github.com/ZeroXinvictus/scrape/blob/main/dev/googleplay.js) — scraper listing aplikasi Google Play (`https://play.google.com/store/apps/details?id=<package>` atau package id langsung).
  Data di `AF_initDataCallback` (`ds:5` detail, `ds:9` rating, `ds:10` review, `ds:8` aplikasi terkait).
  Tanpa login, tanpa dependensi npm.
  `info`: judul, deskripsi + `sections` + `enhance` (bagian enhancer), developer/kontak, kategori, rating + breakdown, install, rating konten, iklan, in-app purchase, harga, rilis, update, versi, Android min/target, ikon, header, screenshot, izin, data safety.
  `reviews`: review terbaru (rating, teks, tanggal, versi app, balasan developer).
  `similar`: aplikasi terkait.
  **Mode:** `info`, `reviews`, `similar`
  **Terakhir diuji:** 2026-12-29

- [`dev/fluxsms.js`](https://github.com/ZeroXinvictus/scrape/blob/main/dev/fluxsms.js) — FluxSMS (`https://fluxsms.org`), platform IPRN SMS/voice.
  Alur akun penuh: daftar pakai email sementara Guerrilla Mail, aktivasi kode 6 digit dari email, login, ambil API token, lalu tarik seluruh data akun.
  Captcha Altcha (PBKDF2/SHA-256 proof-of-work) dipecahkan lokal: password = nonce + counter uint32 BE, salt = salt, payload base64 `{challenge:{parameters,signature},solution:{counter,derivedKey,time}}`.
  CSRF dari `/api/auth/csrf` + cookie `__Host-flux_csrf`.
  Akun tersimpan di `fluxsms-accounts.json`.
  Mode akun: `regis [n]`, `login <user> <pass>`, `apikey <user>`, `regenerate <user>`, `session`, `logout`, `account <user>`.
  Mode tarik data (semua terima flag): `sms <user> [--search --service --number --sender --rangeName --from --to --page --limit --summary --facets]`, `otp <user> [--limit]`, `summary <user>`, `voice <user> [--from --to --number --cli --service --rangeName --search --otpOnly --includeAudio --page --limit]`, `numbers <user> [--search --country --exact --page --limit]`, `ranges <user> [--search --country --limit]`, `assigned <user> [--search]`, `notifications <user> [--limit]`, `popup <user>`, `whitelabel <user>`, `support <user>`.
  Voice 403 untuk akun reseller (fitur voice belum aktif).
  **Terakhir diuji:** 2026-12-31

### search

- [`search/threads.js`](https://github.com/ZeroXinvictus/scrape/blob/main/search/threads.js) — Threads (`https://www.threads.com/search?q=<query>`) tanpa login, tanpa dependensi npm.
  Hasil SSR ada di JSON `<script data-sjs>` (objek `searchResults.edges`) pada HTML; butuh header mirip browser lengkap.
  Field: id, code, author (username, name, verified, avatar), text (caption / text_fragments), url, createdAt, likes, replies, reposts, quotes, shares, isReply, media (image/video), plus `hasNextPage`/`nextCursor`.
  **Mode:** `search <query>`
  **Terakhir diuji:** 2026-12-29

- [`search/x.js`](https://github.com/ZeroXinvictus/scrape/blob/main/search/x.js) — X/Twitter search lewat frontend Nitter `https://xcopy.uk` (pencarian resmi x.com tanpa login diblokir), tanpa dependensi npm.
  Parse `div.timeline-item`: id, author (username, name, avatar), text, url x.com, nitterUrl, createdAt, replies, retweets, likes, views, media (image/video); pagination `.show-more a` cursor.
  Filter: `tweets`, `top`, `media`.
  **Mode:** `search <query> [page] [filter]`
  **Terakhir diuji:** 2026-12-29

- [`search/reddit.js`](https://github.com/ZeroXinvictus/scrape/blob/main/search/reddit.js) — Pencarian Reddit lewat arsip PullPush (`https://api.pullpush.io/reddit/search/submission/`) karena Reddit tanpa login diblokir, tanpa dependensi npm.
  Field: id, title, text (selftext), author, subreddit, subredditUrl, url permalink, link, domain, createdAt, score, upvoteRatio, comments, over18, isSelf, flair, thumbnail; pagination internal via `before` untuk limit > 100, retry 3x saat timeout/5xx.
  Sort: `new`, `top`, `comments`.
  **Mode:** `search <query> [limit] [subreddit] [sort]`
  **Terakhir diuji:** 2026-12-29

- [`search/linkedin.js`](https://github.com/ZeroXinvictus/scrape/blob/main/search/linkedin.js) — Pencarian lowongan LinkedIn via guest API `https://www.linkedin.com/jobs-guest/jobs/api/seeMoreJobPostings/search` (tanpa login; pencarian orang/perusahaan LinkedIn butuh login), tanpa dependensi npm.
  Field: id, title, company, companyUrl, companyLogo, location, url, postedAt, postedAtText, benefits; 10 item per halaman, retry saat 429/challenge.
  `detail`: title, company, companyUrl, companyLogo, location, url, postedAtText, applicants, criteria (seniority, employment type, industries), description, descriptionHtml.
  **Mode:** `search <query> [location] [page]`, `detail <jobId>`
  **Terakhir diuji:** 2026-12-29

### game

- [`game/mlbb.js`](https://github.com/ZeroXinvictus/scrape/blob/main/game/mlbb.js) — Mobile Legends: Bang Bang (`com.mobile.legends`, versi klien `2.2.38.1258.1`, client_code `251609`).
  Stalking profil lewat protokol game resmi Moonton, guest login, tanpa akun dan tanpa API pihak ketiga.
  Alur: auth guest `login.ml.youngjoygame.com:30021` → upgrade (zona + timestamp) → connect ke server zone dari respons upgrade → `Cmd_Role_Init` → request profil/statistik/riwayat.
  Codec SDP (int/neg/float/double/string/list/map/struct) di dalam file, frame zstd.
  Data: nama, level, rank/rank point, highest rank, signature, credit score, gender, status, verifikasi, like/battle like/follower/following, pengunjung, afinitas, jumlah hero/skin, daftar skin, koleksi, statistik karier (match, win, win rate, MVP, multi kill, rata-rata KDA/damage/gold), statistik per mode, hero, dan riwayat battle.
  Kode `3600` saat connect = reconnect, diterima.
  Guest login kena rate limit — retry 3x jeda 2,5 detik.
  `history` mengembalikan `[]` kalau endpoint tidak menjawab.
  **Mode:** `stalk <uid> <zone>`, `profile <uid> <zone>`, `stats <uid> <zone>`, `history <uid> <zone>`, `fullStats <uid> <zone>`, `playerStats <uid> <zone>`
  **Terakhir diuji:** 2026-12-30

## Cara pakai

```bash
# film
node film/layarkaca21.js home
node film/layarkaca21.js search samawa 1
node film/layarkaca21.js category movies 2
node film/layarkaca21.js detail samawa-2025
node film/lk21official.js home
node film/lk21official.js home 2
node film/lk21official.js search death 1
node film/lk21official.js category action 2
node film/lk21official.js country usa 1
node film/lk21official.js year 2026 1
node film/lk21official.js list populer 1
node film/lk21official.js detail death-has-no-master-2027 selftest
node film/donghuanation.js search "against the gods"
node film/donghuanation.js detail against-the-gods-season-2
node film/donghuanation.js episodes against-the-gods-season-2
node film/donghuanation.js stream against-the-gods-season-2 1
node film/donghuanation.js resolve perfect-world 6
node film/donghuanation.js comments perfect-world 288 '{"replies":true}'

# komik
node komik/manhwadesu.js home
node komik/manhwadesu.js search love 1
node komik/manhwadesu.js genre adult 2
node komik/manhwadesu.js list 2 type:manhwa order:popular
node komik/manhwadesu.js detail love-quest
node komik/manhwadesu.js chapter love-quest-chapter-46

# downloader
node downloader/youtube.js info dQw4w9WgXcQ
node downloader/youtube.js formats "https://youtu.be/dQw4w9WgXcQ"
node downloader/youtube.js link dQw4w9WgXcQ quality:720
node downloader/youtube.js link dQw4w9WgXcQ audio
node downloader/youtube.js link dQw4w9WgXcQ itag:18
node downloader/tiktok.js info "https://www.tiktok.com/@tiktok/video/7106594312292453675"
node downloader/tiktok.js formats 7106594312292453675
node downloader/tiktok.js link 7106594312292453675 quality:1080
node downloader/tiktok.js link 7106594312292453675 audio
node downloader/tiktok.js download 7106594312292453675 quality:1080 out:tiktok-out
node downloader/tiktok.js download 7106594312292453675 audio out:tiktok-out
node downloader/tiktok.js download "https://www.tiktok.com/@urmom12338383/photo/7708179715105754398" out:tiktok-out
node downloader/ssstik.js download "https://vt.tiktok.com/ZSt6cUBLB/"
node downloader/instagram.js info "https://www.instagram.com/reel/DdamuszTEx_/"
node downloader/instagram.js download "https://www.instagram.com/p/Dgw7WXsFDGt/"
node downloader/googledrive.js info "https://drive.google.com/file/d/15YYtupM2Qd94c7NDVutBDVKzcwjeh9sa/view?usp=drivesdk"
node downloader/googledrive.js link 15YYtupM2Qd94c7NDVutBDVKzcwjeh9sa
node downloader/googledrive.js download 15YYtupM2Qd94c7NDVutBDVKzcwjeh9sa out:gdrive-out
node downloader/wink.js hd /tmp/opencode/test.mp4 1
node downloader/wink.js enhance /tmp/opencode/test.jpg 2
node downloader/wink.js feature /tmp/opencode/test.jpg super-res 2k
node downloader/wink.js feature /tmp/opencode/test.mp4 denoise-video
node downloader/wink.js features
node downloader/wink.js query <msg_id>
node downloader/beautyplus.js hd /tmp/opencode/test.jpg 1
node downloader/beautyplus.js enhance /tmp/opencode/test.jpg 2
node downloader/beautyplus.js hd /tmp/opencode/test.mp4
node downloader/beautyplus.js feature /tmp/opencode/test.jpg old-photo-restore
node downloader/beautyplus.js features
node downloader/beautyplus.js query <msg_id>
node downloader/watermarkremover.js info "https://www.tiktok.com/@tiktok/video/7106594312292453675"
node downloader/watermarkremover.js info "https://www.tiktok.com/@tiktok/video/7106594312292453675" hd
node downloader/watermarkremover.js download "https://www.tiktok.com/@tiktok/video/7106594312292453675" out:watermarkremover-out name:tiktok-frogs

# tools
node tools/webtozip.js zip https://example.com 1
node tools/sfl.js resolve https://sfl.gl/njKBnV
node tools/sfl.js detect https://sfl.gl/njKBnV
node tools/sfl.js destination https://sfl.gl/RKkSP

# proxy
node proxy/webshare.js loop 3 webshare-out
node proxy/webshare.js reg webshare-out
node proxy/webshare.js use 2 webshare-out
node proxy/webshare.js list webshare-out
node proxy/rayobyte.js loop 3 rayobyte-out
node proxy/rayobyte.js reg rayobyte-out
node proxy/rayobyte.js use 2 rayobyte-out
node proxy/rayobyte.js list rayobyte-out

# check
node check/bsu.js info bsu-out
node check/bsu.js cek 3201010101010001 bsu-out

# mail
node mail/lore.js inboxes lore-out
node mail/lore.js inbox lkml lore-out
node mail/lore.js search lkml hashx lore-out
node mail/lore.js raw lkml "<message-id>" lore-out

# ai
node ai/tako.js
node ai/tako.js ask "what is 2+2?"
node ai/tako.js ask "what is 9+1?" T_7717155040074597428_1
node ai/tako.js history default 20
node ai/tako.js history T_7717155040074597428_1 20
node ai/tako.js newConversation
node ai/tako.js login <email> <password> [code]
node ai/unlimitedai.js info
node ai/unlimitedai.js chat claude "Halo, siapa kamu?"
node ai/unlimitedai.js chat "ChatGPT 6 luna" "Tulis satu kalimat tentang kopi."
node ai/characterai.js search anime 20
node ai/characterai.js info znA3f5jlU5bDM6Nybuzi2g4sqojHYEG6jumGSbkGXs8
node ai/characterai.js trending
node ai/characterai.js categories
node ai/characterai.js avatar uploaded/2026/3/25/RJNfcPpMow4dVcLp1PinIJYQKsPT1d1Y3rk_DW-0Yl0.webp
node ai/characterai.js browse 1 50

# dev
node dev/codeku.js https://codeku.zarofficial.me codeku-out
node dev/googleplay.js info "https://play.google.com/store/apps/details?id=com.meitu.wink"
node dev/googleplay.js info com.meitu.wink
node dev/googleplay.js reviews com.meitu.wink 5
node dev/googleplay.js similar com.meitu.wink

# search
node search/threads.js search openai
node search/x.js search openai
node search/x.js search openai 2 media
node search/reddit.js search openai 25
node search/reddit.js search "ai agent" 10 programming top
node search/reddit.js search openai 5 OpenAI new
node search/linkedin.js search programmer Indonesia
node search/linkedin.js search "ai engineer" Jakarta 2
node search/linkedin.js detail 4502321963

# game
node game/mlbb.js stalk "1328345455 (15471)"
node game/mlbb.js profile "1328345455 (15471)"
node game/mlbb.js stats "1328345455 (15471)"
node game/mlbb.js history "1328345455 (15471)"
node game/mlbb.js fullStats "1328345455 (15471)"
node game/mlbb.js playerStats "1328345455 (15471)"

```

## Menambah scrape

1. Tentukan kategorinya: `film/`, `komik/`, `downloader/`, `check/`, `mail/`, `ai/`, `dev/`, `search/`, `game/`, `proxy/`, `tools/`, atau buat kategori baru kalau tipenya belum ada.
2. Simpan scraper di `<kategori>/<nama>.js` — nama sesuai target, contoh `layarkaca21.js`.
3. Tambahkan satu baris di bagian Isi di atas.
