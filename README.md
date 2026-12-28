# scrape

Kumpulan scraper CLI (Node 18+, CommonJS, tanpa dependensi npm) + hasil scrape,
dikelompokkan per kategori. Ditulis dan diuji live bersama zeprhxsync.

## Kategori

| Kategori | Isi |
|---|---|
| `bypass/` | Target dengan gate anti-bot/captcha/proof-of-work (Anubis, Cloudflare, Turnstile, HPKE captcha, dll) |
| `media/` | Media — gambar, audio, video, file, downloader |
| `tools/` | Platform developer/tool — snippet kode, API publik, utilitas |

Struktur: `<kategori>/<domain-target>/<nama>-scrape.js` + `out/` (hasil scrape terakhir).

## Isi

### bypass

- `bypass/lore.kernel.org/lore-scrape.js` — lore.kernel.org (public-inbox v2).
  Gate: Anubis v1.28.2 proof-of-work `hashx` wasm (difficulty 20), diselesaikan
  in-process via `WebAssembly` lalu submit `/.within.website/x/cmd/anubis/api/pass-challenge`.
  Mode: `inboxes`, `inbox <inbox>`, `search <inbox> <query>`, `raw <inbox> <messageId>`.
  Hasil di `out/`: `inboxes.json` (367 inbox), `lkml.atom` + `lkml.json` (25 entri),
  `search-lkml-hashx.atom` + `.json` (7 hasil), `lkml-<message-id>.eml/.json`.

### tools

- `tools/codeku.zarofficial.me/codeku-scrape.js` — CodeShare codeku.zarofficial.me.
  API publik tanpa auth: `GET /api/snippets`. Menyimpan tiap snippet sebagai
  `<slug>.<ext>`, `<slug>.md`, `<slug>.json` + `index.json`.
  Hasil di `out/`: `9ji48ab9.js/.json/.md`, `index.json`.

### media

- (kosong) — taruh scraper media di `media/<domain-target>/`.

## Cara pakai

```bash
node bypass/lore.kernel.org/lore-scrape.js inboxes bypass/lore.kernel.org/out
node bypass/lore.kernel.org/lore-scrape.js inbox lkml bypass/lore.kernel.org/out
node bypass/lore.kernel.org/lore-scrape.js search lkml hashx bypass/lore.kernel.org/out
node bypass/lore.kernel.org/lore-scrape.js raw lkml "<message-id>" bypass/lore.kernel.org/out

node tools/codeku.zarofficial.me/codeku-scrape.js https://codeku.zarofficial.me tools/codeku.zarofficial.me/out
```

Semua mode mencetak JSON rapi ke stdout dengan `author: "zeprhx"`;
error berbentuk `{ "ok": false, "error": "..." }` dengan exit code 1.

## Menambah scrape

1. Tentukan kategorinya: `bypass/`, `media/`, atau `tools/`.
2. Buat folder `<kategori>/<domain-target>/`.
3. Simpan scraper di `<kategori>/<domain-target>/<nama>-scrape.js`.
4. Jalankan dengan output ke `<kategori>/<domain-target>/out/`.
5. Tambahkan satu baris di bagian Isi di atas.
