# Brief — Motion Graphic "Sejarah Kabupaten Brebes"

## Sumber
Seluruh naskah diadaptasi dari halaman resmi:
`https://brebeskab.go.id/index.php/pages/sejarah` (Pemerintah Kabupaten Brebes).

## Tujuan
Motion graphic naratif berdurasi ±88 detik, rasio 16:9 (1280×720), Bahasa Indonesia,
untuk ditayangkan di media sosial / layar informasi. Bentuk: video (MP4) + versi HTML
interaktif yang bisa diputar langsung di browser.

## Struktur adegan (9 adegan)
1. **Pembuka (6,5s)** — Lambang Kabupaten Brebes + judul "Sejarah Kabupaten Brebes".
2. **Asal Usul Nama (10,5s)** — "Bara" (hamparan tanah luas) + "Basah" (banyak
   mengandung air) → **Brebes**; dalam Bahasa Jawa *mrebes* = "selalu keluar airnya".
3. **Sejak Zaman Mataram (8,5s)** — deretan kota pesisir Brebes–Tegal–Pemalang–
   Pekalongan; saat itu Brebes masih bagian dari Kabupaten Tegal.
4. **17 Januari 1678 (11s)** — pertemuan Adipati Mataram di Jepara; pertentangan
   Arya Martalaya (Adipati Tegal) vs Arya Martapura (Adipati Jepara) atas naskah
   kerjasama Amangkurat–Belanda (imbalan tanah untuk menumpas Trunajaya); perang
   tanding → peristiwa berdarah = awal mula Kabupaten Brebes.
5. **18 Januari 1678 (11s)** — Sri Amangkurat II mengangkat Arya Suralaya (adik
   Arya Martalaya) sebagai Adipati; Kadipaten Tegal terbelah: timur tetap Kadipaten
   Tegal, barat menjadi Kabupaten Brebes.
6. **Wilayah Geografis (11s)** — peta resmi; koordinat 108°41′37,7″–109°11′28,92″ BT
   dan 6°44′56,5″–7°20′51,48″ LS; berbatasan dengan Jawa Barat; bahasa Jawa Brebes
   & bahasa Sunda Brebes (Salem, Banjarharjo, Bantarkawung, Losari, Tanjung,
   Kersana, Ketanggungan, Larangan).
7. **Naskah Bujangga Manik (10s)** — perjalanan pendeta Hindu Sunda abad ke-16;
   disimpan di Bodleian Library, Oxford, sejak 1627; batas timur Kerajaan Sunda:
   Ci Pamali (Kali Brebes/Pemali) dan Ci Serayu.
8. **Tanah & Kehidupan (11,5s)** — dataran rendah; Gunung Pojok Tiga & Kumbang
   (barat daya), Gunung Slamet (tenggara); ibukota di timur laut, menyatu dengan
   Kota Tegal; iklim tropis, curah hujan rata-rata 18,94 mm/bulan; komoditas padi,
   hortikultura, perkebunan, perikanan, peternakan.
9. **Penutup (8s)** — lambang, semboyan "Mancesti Wicara Ebahing Mulya",
   tagline "mrebes — selalu keluar airnya", kredit sumber.

## Arah visual
- Palet: laut malam `#061720`/`#0a2530`, emas heritage `#e8b64c`, aqua air
  `#57d2e0`, krem `#f5efe1`, merah peristiwa `#d4483b`.
- Tipografi: Playfair Display (judul, angka) + Plus Jakarta Sans (teks),
  keduanya di-bundle lokal agar render identik di mana pun.
- Motif: partikel gelembung air naik (acuan *mrebes*), garis kontur peta samar,
  kartu "kaca", stempel tanggal untuk peristiwa 1678.
- Gerak: easing disengaja (outCubic/outQuint/outBack), tanpa gerak linear;
  timeline tunggal yang dapat di-seek (deterministik) agar tangkapan frame presisi.

## Deliverables
- `index.html` — motion graphic mandiri (tanpa dependensi eksternal).
- `assets/` — lambang resmi, peta kabupaten, font.
- `capture/` — tangkapan frame verifikasi; `brebes-sejarah.mp4` — render video.
