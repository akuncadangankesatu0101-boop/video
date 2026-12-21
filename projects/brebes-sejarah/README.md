# Motion Graphic — Sejarah Kabupaten Brebes

Motion graphic naratif ±83,6 detik (16:9, 1280×720) yang mengangkat sejarah
Kabupaten Brebes dari halaman resmi
**[brebeskab.go.id — Sejarah](https://brebeskab.go.id/index.php/pages/sejarah)**.

## Menonton

- **Live preview**: buka lewat server statis, misalnya
  `python3 -m http.server 8080` di folder ini lalu buka `http://localhost:8080`.
- **Video jadi**: `brebes-sejarah.mp4` (30 fps, H.264) — putar di pemutar apa pun.
- Kendali: `Spasi` jeda/putar · `← →` geser 5 detik · `R` ulang · `F` layar penuh ·
  klik/mseret bar progres · tombol bab untuk melompat ke adegan.

## Adegan (9 babak)

| # | Babak | Durasi | Isi |
|---|-------|--------|-----|
| 1 | Pembuka | 6,5s | Lambang + judul |
| 2 | Asal Usul Nama | 10,5s | *Bara* + *Basah* → **Brebes**; *mrebes* = "selalu keluar airnya" |
| 3 | Sejak Zaman Mataram | 8,5s | Deretan pesisir Brebes–Tegal–Pemalang–Pekalongan |
| 4 | 17 Januari 1678 | 11s | Perang tanding Adipati Tegal vs Adipati Jepara di Jepara |
| 5 | 18 Januari 1678 | 11s | Arya Suralaya; Kadipaten Tegal terbelah dua |
| 6 | Wilayah Geografis | 11s | Peta, koordinat, batas Jabar, bahasa Jawa & Sunda Brebes |
| 7 | Bujangga Manik | 10s | Naskah Oxford 1627; Ci Pamali & Ci Serayu |
| 8 | Tanah & Kehidupan | 11,5s | Slamet, Pojok Tiga, Kumbang; iklim; komoditas |
| 9 | Penutup | 8s | Semboyan *Mancesti Wicara Ebahing Mulya* |

## Struktur

```
index.html            # seluruh motion graphic (mandiri, tanpa dependensi eksternal)
brief.md              # brief kreatif / rencana adegan
assets/
  logo-brebes.png     # lambang resmi Kabupaten Brebes
  peta-brebes.jpg     # peta administrasi kabupaten
  fonts/              # Playfair Display + Plus Jakarta Sans (woff2, lokal)
brebes-sejarah.mp4    # render video (hasil)
```

`index.html` memakai **satu timeline tunggal yang deterministik** — semua animasi
dihitung dari posisi waktu, bukan CSS animation, sehingga:

- dapat di-seek persis ke detik mana pun (dipakai untuk render & QA frame);
- beku sempurna saat dijeda;
- hasil render identik dengan preview.

API untuk tooling: `window.__mg.seek(detik)`, `.play()`, `.pause()`, `.duration`,
`.scenes`. Parameter URL: `?capture` (mode render: tanpa kontrol, skala 1),
`?capture&dbg` (menambah label waktu untuk verifikasi frame).

## Render ulang ke MP4

Frame di-seek 30 fps lalu dialirkan ke ffmpeg (contoh pakai imageio-ffmpeg):

```bash
FFMPEG=$(python3 -c "import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())")
node render-video.js   # skrip ada di .mg-tools/ (tooling sesi, tidak ikut repo)
```

## Sumber & atribusi

Seluruh naskah diadaptasi dari halaman Sejarah Pemerintah Kabupaten Brebes
(brebeskab.go.id). Lambang dan peta adalah aset publik pemda. Tanpa afiliasi
resmi; proyek edukatif.
