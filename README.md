# scrape

Kumpulan scraper CLI (Node 18+, CommonJS), dikelompokkan per kategori.
Ditulis dan diuji live bersama zeprhxsync. Tanpa dependensi npm, kecuali
`bypass/bsu.js` yang memakai `z2captcha` (camoucat) untuk Turnstile, dan
`media/manhwadesu.js` yang memakai `z2captcha` untuk clearance Cloudflare UAM.

## Kategori

| Kategori | Isi |
|---|---|
| `bypass/` | Target dengan gate anti-bot/captcha/proof-of-work (Anubis, Cloudflare, Turnstile, HPKE captcha, dll) |
| `media/` | Media — gambar, audio, video, file, downloader |
| `tools/` | Platform developer/tool — snippet kode, API publik, utilitas |

Struktur: `<kategori>/<nama>.js` — nama file sesuai target, contoh `bypass/lore.js`.

## Isi

### bypass

- `bypass/lore.js` — lore.kernel.org (public-inbox v2).
  Gate: Anubis v1.28.2 proof-of-work `hashx` wasm (difficulty 20), diselesaikan
  in-process via `WebAssembly` lalu submit `/.within.website/x/cmd/anubis/api/pass-challenge`.
  Mode: `inboxes`, `inbox <inbox>`, `search <inbox> <query>`, `raw <inbox> <messageId>`.
- `bypass/bsu.js` — bsu.kemnaker.go.id (Bantuan Subsidi Upah 2026).
  Gate: Cloudflare + Turnstile (`sitekey 0x4AAAAAAGrI6EcSRGDDneY_`, token via
  `z2captcha` v1.0.9/camoucat atau `--token`), proxy Indonesia otomatis dari proxyscrape
  saat IP diblokir (`--proxy` / `BSU_PROXY` untuk proxy sendiri).
  Endpoint: `POST /api/cek-nik` JSON `{ nik, captcha_token }` → `{ status, message }`
  (`DITETAPKAN` | `BELUM_DITETAPKAN` | `UNAVAILABLE` | `ERROR`).
  Mode: `info`, `cek <nik>`.

### media

- `media/layarkaca21.js` — layarkaca21.co (LK21, WordPress tema Muvipro, tanpa auth).
  Listing HTML: `/` (`/page/<n>/`), `/?s=<q>` (`/search/<q>/page/<n>/` untuk halaman >1),
  `/category/<slug>/page/<n>/`. Detail `/slug/`: rating, sinopsis, genre, kualitas, tahun,
  durasi, negara, release, bahasa, sutradara, cast, link download, dan seluruh tab player
  yang diambil via `POST /wp-admin/admin-ajax.php`
  `action=muvipro_player_content&tab=pN&post_id=<id>` → iframe embed.
  Mode: `home`, `search`, `category`, `detail`.
- `media/manhwadesu.js` — manhwadesu.email (komik/manhwa 18+, WordPress tema mdreader).
  Gate: Cloudflare UAM (`cf_clearance` via `z2captcha` solve.uam, di-cache di
  `<tmp>/manhwadesu-clearance.json` ±20 menit; bisa `--cookie "<cf_clearance=...>"`
  + `--user-agent`). Listing HTML: `/` (`/page/<n>/`), `/?s=<q>` (`/search/<q>/page/<n>/`),
  `/genres/<slug>/page/<n>/`, `/komik/?page=<n>&type=<t>&order=<o>` atau `/komik/page/<n>/`.
  Detail `/komik/<slug>/`: metadata, genre, sinopsis, semua chapter (`#chapterlist`), related.
  Chapter `/komik/<slug>-chapter-<n>/`: URL gambar dari `<script id="md-reader-json">`
  → `sources[].images` (cdn.gilakomik.id). Mode: `home`, `search`, `genre`, `list`, `detail`, `chapter`.

### tools

- `tools/codeku.js` — CodeShare codeku.zarofficial.me.
  API publik tanpa auth: `GET /api/snippets`. Menyimpan tiap snippet sebagai
  `<slug>.<ext>`, `<slug>.md`, `<slug>.json` + `index.json`.

## Cara pakai

```bash
node bypass/lore.js inboxes lore-out
node bypass/lore.js inbox lkml lore-out
node bypass/lore.js search lkml hashx lore-out
node bypass/lore.js raw lkml "<message-id>" lore-out

node media/layarkaca21.js home
node media/layarkaca21.js search samawa 1
node media/layarkaca21.js category movies 2
node media/layarkaca21.js detail samawa-2025

node media/manhwadesu.js home
node media/manhwadesu.js search love 1
node media/manhwadesu.js genre adult 2
node media/manhwadesu.js list 2 --type manhwa --order popular
node media/manhwadesu.js detail love-quest
node media/manhwadesu.js chapter love-quest-chapter-46

node tools/codeku.js https://codeku.zarofficial.me codeku-out

node bypass/bsu.js info bsu-out
node bypass/bsu.js cek 3201010101010001 bsu-out
node bypass/bsu.js cek 3201010101010001 bsu-out --proxy http://ip:port
```

Semua mode mencetak JSON rapi ke stdout dengan `author: "zeprhx"`;
error berbentuk `{ "ok": false, "error": "..." }` dengan exit code 1.

## Menambah scrape

1. Tentukan kategorinya: `bypass/`, `media/`, atau `tools/`.
2. Simpan scraper di `<kategori>/<nama>.js` — nama sesuai target, contoh `lore.js`.
3. Tambahkan satu baris di bagian Isi di atas.
