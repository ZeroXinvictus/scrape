# scrape

Kumpulan scraper CLI (Node 18+, CommonJS, tanpa dependensi npm),
dikelompokkan per kategori. Ditulis dan diuji live bersama zeprhxsync.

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

### media

- (kosong)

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

node tools/codeku.js https://codeku.zarofficial.me codeku-out
```

Semua mode mencetak JSON rapi ke stdout dengan `author: "zeprhx"`;
error berbentuk `{ "ok": false, "error": "..." }` dengan exit code 1.

## Menambah scrape

1. Tentukan kategorinya: `bypass/`, `media/`, atau `tools/`.
2. Simpan scraper di `<kategori>/<nama>.js` — nama sesuai target, contoh `lore.js`.
3. Tambahkan satu baris di bagian Isi di atas.
