# scrape

Scraper per kategori (satu folder per situs target) + hasil scrape-nya.
Sumber ditulis dan diuji live bersama zeprhxsync.

## Struktur

```
<domain-target>/
  <nama>-scrape.js   — CLI scraper (CommonJS, tanpa dependensi npm)
  out/                 — hasil scrape terakhir (JSON + file mentah)
```

Setiap scrape baru masuk ke folder domainnya. Nama folder = hostname target
tanpa skema, contoh `lore.kernel.org`, `codeku.zarofficial.me`.

## Kategori

| Folder | Target | Gate / catatan | Hasil |
|---|---|---|---|
| `lore.kernel.org/` | `https://lore.kernel.org` | Anubis v1.28.2 PoW (`hashx` wasm, difficulty 20), diselesaikan in-process via `WebAssembly` | `out/inboxes.json` (367 inbox), `out/lkml.atom` + `out/lkml.json` (25 entri), `out/search-lkml-hashx.*` (7 hasil), `out/lkml-<message-id>.eml/.json` |
| `codeku.zarofficial.me/` | `https://codeku.zarofficial.me` | public, tanpa auth; `GET /api/snippets` | `out/index.json`, `out/<id>.js/.json/.md` |

## Cara pakai

lore.kernel.org:

```bash
node lore.kernel.org/lore-scrape.js inboxes lore.kernel.org/out
node lore.kernel.org/lore-scrape.js inbox lkml lore.kernel.org/out
node lore.kernel.org/lore-scrape.js search lkml hashx lore.kernel.org/out
node lore.kernel.org/lore-scrape.js raw lkml "<message-id>" lore.kernel.org/out
```

codeku.zarofficial.me:

```bash
node codeku.zarofficial.me/codeku-scrape.js https://codeku.zarofficial.me codeku.zarofficial.me/out
```

Semua mode mencetak JSON rapi ke stdout dengan `author: "zeprhx"`;
error berbentuk `{ "ok": false, "error": "..." }` dengan exit code 1.

## Menambah kategori

1. Buat folder dengan nama hostname target, contoh `example.com/`.
2. Simpan scraper di `example.com/<nama>-scrape.js`.
3. Jalankan dengan output ke `example.com/out/`.
4. Tambahkan satu baris di tabel Kategori di atas.
