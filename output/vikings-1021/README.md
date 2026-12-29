# 1021 — Vikings in America (YouTube Short)

Video sejarah 2 menit, vertikal (9:16), narasi Inggris + caption Inggris, dibuat untuk
penonton internasional dan disiapkan supaya aman untuk monetisasi.

| | |
| --- | --- |
| File utama | `final/1021-vikings-shorts.mp4` — 1080×1920, 30 fps, 2:00.03, H.264 High + AAC 48 kHz stereo, 53 MB |
| Cover / thumbnail | `final/1021-vikings-cover.png` (1080×1920) |
| Subtitle | `final/1021-vikings.srt` (siap upload sebagai track English) |
| Paket upload | `final/upload-kit.md` — judul, deskripsi, tag, pinned comment, setting upload, syarat monetisasi |
| Riset & sumber | `final/script-and-sources.md` — naskah lengkap + sumber (Nature 2022, Parks Canada/UNESCO, Vinland sagas) |
| Pipeline | `render.py` — bisa dijalankan ulang untuk revisi |

Audio: narasi -13 LUFS terintegrasi, true peak di bawah 0 dBFS, musik bed ~10–17 dB di bawah
suara (ducking otomatis).

## Semua aset orisinal

- **Ilustrasi**: 9 gambar AI yang dibuat khusus untuk video ini (tidak ada footage stok, tidak
  ada foto hasil scrape).
- **Narasi**: suara sintetis (disclosure "altered content" wajib dicentang saat upload).
- **Musik**: disintesis dari nol di `render.py` (brown-noise wind + drone 55 Hz + impact per
  scene) — jadi tidak ada klaim Content ID.
- **Naskah**: ditulis dari paper Nature 2022 + Vinland sagas, bukan terjemahan artikel.

## Cara render ulang

Butuh Python 3.11 + numpy + Pillow (venv MoneyPrinterTurbo sudah punya semuanya), dan
`imageio_ffmpeg` untuk binary FFmpeg:

```bash
cd output/vikings-1021
/home/user/video/moneyprinterturbo/.venv/bin/python render.py              # render penuh (~8 menit)
SKIP_PICTURE=1 /home/user/video/moneyprinterturbo/.venv/bin/python render.py  # hanya caption/audio/final (~3 menit)
```

Yang biasanya diubah:

- `BEATS` — teks caption + gambar + jenis gerakan kamera per beat.
- `TARGET` — durasi target (detik). Narasi otomatis di-tempo-fit (maks 1.24×) supaya pas.
- `CAPTION_Y`, `FONT_SIZE`, `MAX_LINE` — posisi & ukuran caption (sekarang di 68% tinggi,
  aman dari UI Shorts).
- `music_bed()` — aransemen musik; `duck()` — seberapa dalam musik turun saat ada suara.

## Struktur

```
output/vikings-1021/
├── assets/   gambar 720×1280 + VO per beat (tidak masuk Git)
├── work/     clip antara, master.wav, captions.ass, frame cek (tidak masuk Git)
├── final/    deliverable
└── render.py pipeline
```

Aset dan file kerja sengaja tidak di-commit (lihat `.gitignore` di root repo); yang masuk
Git hanya pipeline, naskah dan paket upload.
