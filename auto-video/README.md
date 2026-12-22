# auto-video: Auto-Create-Video + Remotion

Satu perintah mengubah naskah JSON menjadi video YouTube 16:9 (1080p, 24 fps) dari footage asli, tanpa narator.

Contoh yang sudah jadi:

| Video | Naskah | Bentuk |
|---|---|---|
| **400,000 Years of Discovery in 5 Minutes** | `naskah/penemuan.json` | film 16:9, 5 menit |
| **20 Discoveries in 60 Seconds** | `naskah/short-cepat.json` + `footage/klip-9x16.json` | Shorts vertikal, potongan cepat, 20 kartu penemuan |
| **From a Spark to a Light-Day Away** | `naskah/short-bingkai.json` | Shorts vertikal, pita 16:9, irama lambat, kutipan bersuara |

## Menjalankan

Butuh Node 22, git, dan ffmpeg.

```bash
cd auto-video
npm install
npm run video
```

Hasilnya di `hasil/`: video MP4, `deskripsi-youtube.txt` (bab dan kredit, tinggal ditempel), dan `KREDIT.md` (semua sumber).
Setiap naskah menimpa berkas itu; deskripsi kedua Shorts disalin di `hasil/shorts-deskripsi.md`.

| Perintah | Guna |
|---|---|
| `npm run video -- naskah/lain.json` | memakai naskah lain |
| `npm run video -- --mb 200` | berkas akhir lebih besar, mutu lebih tinggi |
| `npm run video -- --gambar mars@12` | melihat satu bingkai saja (scene@ketukan) di `hasil/gambar/` |
| `npm run video -- --scene mars,webb` | merender beberapa scene saja |
| `npm run video -- naskah/short-cepat.json --klip footage/klip-9x16.json` | Shorts vertikal (klip tegak 1080x1920) |
| `npm run video -- naskah/short-bingkai.json` | Shorts gaya pita; memakai `footage/klip.json` |
| `npm run studio` | membuka Remotion Studio untuk melihat video di peramban (sesudah `npm run video` pertama) |
| `npm test` | memeriksa naskah, durasi, kredit, dan pilihan SFX |

Pembuatan penuh pertama perlu sekitar 40 menit di komputer 2 inti: kira-kira 25 menit untuk menggambar dan sisanya untuk menggabungkan. Sesudahnya hanya scene yang berubah yang dirender ulang.

Remotion mengunduh perambannya sendiri. Kalau jaringan memblokir unduhan itu (misalnya di sandbox), Chromium dari paket npm dipakai secara otomatis (Linux x64).

## Dua gaya Shorts

Bentuk bingkai dan tata letak ada di `metadata` naskah: `w`, `h`, dan `layout`. Bawaannya `1920x1080` dengan `layout: "film"`.

- **`vertikal-cepat`** (`src/remotion/VideoVert.tsx`): footage memenuhi layar 1080x1920; foto dokumen tampil sebagai kartu di atas hitam; tahun besar di sepertiga bawah; garis kemajuan 20 titik; potongan keras tiap 4 ketukan dengan kilatan singkat. Klipnya dipotong tegak dari berkas asli (`footage/klip-9x16.json`), bukan dari klip 16:9, supaya tetap tajam.
- **`vertikal-bingkai`**: footage ditaruh dalam pita 16:9 di tengah layar dengan dua garis rambut; tahun atau kutipan di atas, kalimat di bawah; tanpa garis kemajuan; gambar masuk-keluar perlahan; rekaman asli (suara 1860, Armstrong, Voyager, Ingenuity, LIGO) yang mengecilkan musik.

## Bagaimana kedua proyek digabung

| Bagian | Dari mana |
|---|---|
| Satu berkas naskah berisi `metadata` dan `scenes`, dengan `templateData` dan `sfx` per scene; alur 8 tahap | pola [Auto-Create-Video](https://github.com/hoquanghai/Auto-Create-Video) |
| Pustaka SFX per kategori dan pemilihan bunyi otomatis (entri `"auto"`), nama berkas hasil | kode Auto-Create-Video langsung (`sfx-selector.ts`, `slug.ts`) |
| Semua gambar, teks, dan gerak | [Remotion](https://github.com/remotion-dev/remotion) (`src/remotion/`) |
| Pengambilan footage, campuran suara, pemotongan mengikuti musik, kredit | ditulis khusus di sini (`src/pipeline/`) |

Yang tidak dipakai dari Auto-Create-Video: suara narator buatan (TTS), format tegak 9:16, dan perender HyperFrames.

## Isi folder

- `naskah/`: naskah. Waktu ditulis dalam ketukan musik, dihitung dari awal tiap scene.
- `footage/klip.json`, `foto.json`, `suara.json`, `sfx.json`: daftar bahan beserta pembuat, lisensi, dan alamat sumbernya.
- `footage/komit.json`: versi persis tiap repositori sumber, supaya hasilnya tidak berubah.
- `footage/foto/`, `footage/suara/`: foto, musik, dan rekaman asli.
- `.cache/`: unduhan dan hasil sementara, boleh dihapus.

## Membuat video lain

1. Salin `naskah/penemuan.json`, ubah teks dan `shots`-nya. Jumlah `beats` semua scene harus sama dengan `metadata.beats`; kalau tidak, naskah ditolak.
2. Tambahkan klip ke `footage/klip.json` (repositori GitHub dan path-nya, potongan waktu, lisensi) dan komitnya ke `komit.json`. Foto cukup ditaruh di `footage/foto/` dan dicatat di `foto.json`.
3. SFX: tulis `{"name": "auto", "at": 0}` supaya Auto-Create-Video yang memilih, atau sebut namanya. `over` adalah kerasnya terhadap musik dalam dB; tingkat akhirnya dihitung otomatis.
4. Musik lain: ganti `footage/suara/musik-filaments.mp3`, lalu sesuaikan `music.start` dan `metadata.bpm`.

## Lisensi

Kode: MIT. Bahan mengikuti lisensinya masing-masing, lihat `hasil/KREDIT.md`. Musiknya CC BY 4.0, jadi kreditnya wajib ada di deskripsi video. Klip dan efek suara stok (Pexels, Coverr, Pixabay, Mixkit) tidak ikut disimpan di repositori ini; diunduh saat dirender.

Remotion gratis untuk perorangan dan perusahaan sampai tiga orang; perusahaan yang lebih besar perlu lisensi (remotion.dev/license).
