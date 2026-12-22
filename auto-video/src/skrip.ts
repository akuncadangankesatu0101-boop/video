/**
 * Bentuk naskah (script.json) untuk pipeline gabungan Auto-Create-Video + Remotion.
 *
 * Mengikuti pola Auto-Create-Video: satu berkas JSON berisi `metadata` dan `scenes`, tiap scene
 * punya `templateData` dan `sfx` opsional. Bedanya: tidak ada tahap suara narator, waktu dihitung
 * dalam ketukan musik (bukan panjang rekaman suara), dan isi scene berupa footage asli.
 */
import { z } from "zod";

/** [x, y, zoom]: titik media (0-1) yang diletakkan di tengah bingkai, lalu perbesarannya. */
const Cam = z.tuple([z.number(), z.number(), z.number()]);

const Shot = z.object({
  /** Isi gambar: pilih salah satu. */
  clip: z.string().optional(),
  photo: z.string().optional(),
  wave: z.enum(["1860", "gw"]).optional(),
  horse: z.enum(["grid", "gallop"]).optional(),
  black: z.boolean().optional(),
  /** Mulai dan lama tampil, dalam ketukan, dihitung dari awal scene. */
  at: z.number().min(0),
  beats: z.number().positive(),
  /** full = satu layar; right = menempel di sisi kanan selebar `w`; circle = lensa bundar;
   *  card = foto/kartu di tengah (untuk naskah vertikal); window = pita 16:9 (naskah vertikal). */
  frame: z.enum(["full", "right", "circle", "card", "window"]).default("full"),
  w: z.number().optional(),
  cam: z.tuple([Cam, Cam]).optional(),
  ease: z.enum(["linear", "out", "inout"]).default("linear"),
  /** Cermin mendatar, hanya untuk footage tanpa tulisan. */
  flip: z.boolean().optional(),
  /** Mulai klip dari detik ke-. */
  from: z.number().min(0).default(0),
  /** Masuk/keluar bertahap, dalam ketukan. */
  fadeIn: z.number().min(0).default(0),
  fadeOut: z.number().min(0).default(0),
  flash: z.number().min(0).max(1).default(0),
  /** Efek khusus: cahaya obor, pijar lampu, denyut sinyal, arsir gelap untuk teks. */
  look: z.enum(["torch", "bulb", "pulse"]).optional(),
  dim: z.number().min(0).max(1).default(0),
  tone: z.string().optional(),
  /** Peneduh teks: kolom kiri, seluruh bawah, pojok kiri bawah, atau kutipan di tengah bawah. */
  scrim: z.enum(["left", "bottom", "corner", "caption", "none"]).default("left"),
  /** Keterangan sumber di pojok kanan bawah. */
  tag: z.string().max(90).optional(),
});

const Line = z.object({
  kind: z.enum(["year", "say", "note", "quote", "title", "kicker", "count", "word", "counter", "credits", "center"]),
  text: z.string().min(1).max(160),
  by: z.string().optional(),
  at: z.number().min(0),
  until: z.number().positive(),
  /** Kutipan ini ditaruh di bawah kutipan lain yang sedang tampil (dua orang bicara bersamaan). */
  under: z.boolean().optional(),
  /** Untuk `counter`: [ketukan, nilai] - angka bergulir ke nilai baru mulai ketukan itu. */
  steps: z.array(z.tuple([z.number(), z.number()])).optional(),
});

const Sfx = z.object({
  /**
   * "kategori/nama" dari footage/sfx.json, atau "auto": Auto-Create-Video yang memilihkan bunyinya
   * menurut isi teks dan template scene.
   */
  name: z.string().min(3),
  /** Ketukan saat bagian terkerasnya terdengar; bila `dur` diisi, ketukan saat bunyinya mulai. */
  at: z.number(),
  /** Ulangi tiap sekian ketukan; `vary` memberi beda kecil pada tiap ulangan supaya alami. */
  every: z.number().positive().optional(),
  times: z.number().int().positive().default(1),
  vary: z.boolean().default(false),
  /** Kerasnya terhadap musik dan rekaman yang sedang terdengar (dB): hentakan sekitar 5, desir 0, klik -2, latar -8. */
  over: z.number().default(0),
  /** Puncak tetap (dBFS) sebagai ganti `over`. */
  db: z.number().optional(),
  /** Potong sumber: mulai dan lama (detik), lalu fade. */
  from: z.number().min(0).default(0),
  dur: z.number().positive().optional(),
  fadeIn: z.number().min(0).default(0),
  fadeOut: z.number().min(0).default(0.05),
  pan: z.number().min(-1).max(1).default(0),
  rate: z.number().positive().default(1),
  /** Filter ffmpeg tambahan. */
  af: z.string().optional(),
});

const Rec = z.object({
  /** Berkas di footage/suara, atau "klip:<id>" untuk suara asli dari klip itu sendiri. */
  file: z.string(),
  at: z.number(),
  from: z.number().min(0).default(0),
  dur: z.number().positive(),
  db: z.number().default(-6),
  fadeIn: z.number().min(0).default(0.05),
  fadeOut: z.number().min(0).default(0.2),
  af: z.string().optional(),
  loop: z.number().int().positive().default(1),
});

/** Musik mengecil (dan bisa diredam) selama rekaman asli diputar. */
const Duck = z.object({
  at: z.number(), until: z.number(), db: z.number(),
  muffle: z.number().min(0).max(1).default(0),
  attack: z.number().default(0.4), release: z.number().default(0.9),
});

const Scene = z.object({
  id: z.string().min(1),
  /** Nomor penemuan; scene tanpa nomor adalah pembuka, lanjutan, atau penutup. */
  no: z.number().int().optional(),
  label: z.string().optional(),
  /** Judul bab untuk deskripsi YouTube. */
  chapter: z.string().optional(),
  beats: z.number().positive(),
  templateData: z.object({
    /** Nama template Auto-Create-Video; dipakai pemilih SFX-nya. */
    template: z.enum(["hook", "comparison", "stat-hero", "feature-list", "callout", "outro"]),
    shots: z.array(Shot).min(1),
    text: z.array(Line).default([]),
  }),
  /** Tidak diisi = satu SFX di awal scene, dipilih otomatis oleh Auto-Create-Video. */
  sfx: z.array(Sfx).optional(),
  recordings: z.array(Rec).default([]),
  duck: z.array(Duck).default([]),
  progress: z.boolean().default(true),
});

export const ScriptSchema = z.object({
  version: z.literal("2.0"),
  metadata: z.object({
    title: z.string().min(1).max(100),
    fps: z.literal(24),
    bpm: z.number().positive(),
    beats: z.number().positive(),
    /** Ukuran bingkai; baku 1920x1080 (film), 1080x1920 untuk Shorts. */
    w: z.number().int().positive().default(1920),
    h: z.number().int().positive().default(1080),
    /** film = tata letak 16:9; vertikal-cepat & vertikal-bingkai = dua gaya Shorts. */
    layout: z.enum(["film", "vertikal-cepat", "vertikal-bingkai"]).default("film"),
    /** Paragraf pembuka deskripsi YouTube (bila kosong, dipakai teks film penemuan). */
    desc: z.array(z.string()).optional(),
    /** Kata penutup deskripsi, mis. tagar. */
    tag: z.string().optional(),
  }),
  music: z.object({ start: z.number().min(0), db: z.number(), fadeIn: z.number(), fadeOut: z.number() }),
  scenes: z.array(Scene).min(2),
}).superRefine((s, ctx) => {
  const sum = s.scenes.reduce((a, x) => a + x.beats, 0);
  if (Math.abs(sum - s.metadata.beats) > 1e-6)
    ctx.addIssue({ code: "custom", message: `Jumlah ketukan semua scene ${sum}, seharusnya ${s.metadata.beats}` });
  for (const sc of s.scenes) for (const t of sc.templateData.text)
    if (t.until > sc.beats + 1e-6) ctx.addIssue({ code: "custom", message: `Teks "${t.text}" melewati akhir scene ${sc.id}` });
});

export type Script = z.infer<typeof ScriptSchema>;
export type SceneT = Script["scenes"][number];
export type ShotT = z.infer<typeof Shot>;
export type LineT = z.infer<typeof Line>;
export type SfxT = z.infer<typeof Sfx>;

/** Data yang dibaca Remotion dari public/data.json. */
export interface RenderData {
  script: Script;
  media: Record<string, { src: string; w: number; h: number }>;
  waves: Record<string, number[]>;
  horse: string[];
}

export const beatsToFrame = (beat: number, bpm: number, fps: number) => Math.round((beat * 60 * fps) / bpm);
export const sceneStarts = (s: Script) => {
  let b = 0;
  return s.scenes.map((x) => { const v = b; b += x.beats; return v; });
};
