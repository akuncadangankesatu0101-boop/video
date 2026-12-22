# The Greatest Wars in History — 60s Vertical Documentary

Video dokumenter **60 detik, format portrait 9:16 (1080×1920)**, narasi Bahasa Inggris,
dibangun dari **foto arsip asli** (bukan AI) dengan teknik Ken Burns, grain film,
transisi kilat, judul sinematik, dan subtitle tersinkron.

## Tonton

- **Video final:** `perang-terbesar-60s.mp4` (1080×1920, 30 fps, 60,0 detik, H.264 + AAC)
- **Preview interaktif:** buka `index.html` melalui server statis, tekan **spasi** untuk
  play/pause, `←/→` maju/mundur 1 detik, `0-5` lompat ke bab.

## Struktur (6 scene, 60 detik)

| Waktu | Scene | Foto | Narasi |
|---|---|---|---|
| 0:00–0:08 | Prologue — judul besar | B-17 "Berlin Sleeper II", 1942 (warna) | *Throughout history…* |
| 0:08–0:18 | Chapter I — World War II (1939–1945) | Kolom pasukan Ardennes; formasi B-17 | *…70 million lives lost* |
| 0:17–0:27 | Chapter II — World War I (1914–1918) | Parit Pasukan Sekutu 1916; parit berdebu | *…20 million dead* |
| 0:26–0:37 | Chapter III — The Korean War (1950–1953) | Personel di jeep; prajurit di ladang | *…treaty never signed* |
| 0:37–0:49 | Chapter IV — The Vietnam War (1955–1975) | Huey + bendera; granat asap ungu | *…superpower forced to retreat* |
| 0:49–1:00 | Epilogue — "Peace Is Never Free" | Upacara Arlington; peletakan karangan bunga | *…never accidental* |

## Aset

- **Foto (11):** koleksi arsip public-domain yang ditemukan via image search —
  sumber: ww2online.org, armyhistory.org, TIME, Life, DVIDS, calisphere, eBay listing
  (scan arsip). Semua foto diverifikasi bebas watermark; yang berwatermark Getty ditolak.
  Kredit tercantum di footer video: *"Archival photographs · public-domain collections"*.
- **Narasi (6 segmen):** disintesis dengan suara terdaftar `voice-01` (en), lalu
  digabung ke `audio/mix.wav` (adelay per segmen, apad ke 60,00 dtk).
- **Font:** Playfair Display 900 (judul) + Plus Jakarta Sans 400/600/800 (label/subtitle).

## Bangun ulang

```bash
# 1. render frame (1800 PNG, butuh chromium + LD_LIBRARY_PATH)
cd .mg-tools && LD_LIBRARY_PATH=/tmp/al2023/lib node render-wars.js

# 2. campur narasi (sudah menghasilkan audio/mix.wav 60.00s)

# 3. mux
ffmpeg -framerate 30 -i wars-frames/f%06d.png -i audio/mix.wav \
  -c:v libx264 -preset slow -crf 18 -pix_fmt yuv420p \
  -c:a aac -b:a 160k -shortest -movflags +faststart \
  ../projects/perang-terbesar/perang-terbesar-60s.mp4
```

QA: `node dom-check-wars.js` (65 assert DOM: overflow, zona subtitle, font, visibilitas scene).

## Catatan

- Halaman sepenuhnya deterministik: `window.__mg.seek(t)` menghitung state dari `t`
  murni (termasuk grain ber-seed), sehingga render frame identik dengan preview.
- Foto sengaja dipilih tanpa konten grafis menonjol; satu foto berisi jenazah (Ardennes
  street) tidak dipakai agar aman untuk platform sosial.
