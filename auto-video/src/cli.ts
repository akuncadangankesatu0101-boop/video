#!/usr/bin/env tsx
/**
 * Auto-Create-Video + Remotion: dari naskah JSON sampai video YouTube 16:9.
 *
 *   npm run video                         memakai naskah/penemuan.json
 *   npm run video -- naskah/lain.json     naskah lain
 *   npm run video -- --mb 200             ukuran berkas akhir (MB)
 *   npm run video -- --scene mars,webb    hanya merender scene tertentu, tanpa menggabungkan
 *   npm run video -- --gambar mars@12     hanya menggambar satu bingkai (scene@ketukan) ke hasil/gambar
 */
import { join, resolve } from "node:path";
import { toSlug } from "auto-news-video/src/utils/slug.ts";
import { ScriptSchema, beatsToFrame, sceneStarts } from "./skrip.js";
import { fetchSources } from "./pipeline/ambil.js";
import { prepareClips, type ClipSpec } from "./pipeline/siapkan.js";
import { buildSfxLibrary, chooseSfx, sfxSources } from "./pipeline/sfx.js";
import { AUDIO_DIR, mixAudio } from "./pipeline/suara.js";
import { buildData } from "./pipeline/data.js";
import { renderScenes, stills } from "./pipeline/render.js";
import { joinScenes, verify } from "./pipeline/gabung.js";
import { writeCredits } from "./pipeline/kredit.js";
import { ROOT, ensureDir, log, readJson } from "./pipeline/util.js";

const args = process.argv.slice(2);
const flag = (name: string) => { const i = args.indexOf(`--${name}`); return i < 0 ? undefined : args.splice(i, 2)[1]; };
const only = flag("scene")?.split(","), pictures = flag("gambar")?.split(","), mb = Number(flag("mb") ?? 80);
const file = resolve(args[0] ?? join(ROOT, "naskah", "penemuan.json")), out = ensureDir(join(ROOT, "hasil")), N = 8;
/** Daftar klip boleh berbeda untuk format lain (mis. klip tegak untuk Shorts). */
const clipsFile = resolve(flag("klip") ?? join(ROOT, "footage", "klip.json"));

log.step(1, N, `Membaca dan memeriksa ${file}`);
const script = ScriptSchema.parse(readJson(file)), { bpm, beats, fps, title, w, h } = script.metadata, seconds = (beats * 60) / bpm;
const clips = readJson<Record<string, ClipSpec>>(clipsFile);
const shots = script.scenes.flatMap((s) => s.templateData.shots.flatMap((x) => (x.clip ? [x.clip] : [])));
const own = script.scenes.flatMap((s) => s.recordings.flatMap((r) => (r.file.startsWith("klip:") ? [r.file.slice(5)] : [])));
for (const id of [...shots, ...own]) if (!clips[id]) throw new Error(`Klip "${id}" tidak ada di ${clipsFile}`);
log.info(`"${title}": ${script.scenes.length} scene, ${seconds.toFixed(1)} detik, ${bpm} ketukan per menit, ${w}x${h} (${script.metadata.layout})`);

log.step(2, N, "Mengambil footage dan bunyi dari sumbernya");
await fetchSources([...new Set([...shots, ...own])].map((id) => clips[id]).concat(sfxSources() as ClipSpec[]));

log.step(3, N, "Menyiapkan klip: potong, warna, 24 bingkai per detik");
await prepareClips(clips, [...new Set(shots)]);
const data = await buildData(script, clips);

if (pictures) {
  const starts = sceneStarts(script);
  const frames = pictures.map((p) => { const [id, b] = p.split("@"), i = script.scenes.findIndex((s) => s.id === id); if (i < 0) throw new Error(`Scene "${id}" tidak ada`); return beatsToFrame(starts[i] + Number(b), bpm, fps); });
  await stills(frames, join(out, "gambar"), w > h ? 1 : 0.5);
  log.info(`Gambar: ${join(out, "gambar")}`);
  process.exit(0);
}

log.step(4, N, "Memilih SFX (Auto-Create-Video)");
const sfx = chooseSfx(script, buildSfxLibrary());

log.step(5, N, "Mencampur musik, rekaman asli, dan SFX");
const audio = await mixAudio(script, sfx, AUDIO_DIR, clips);

log.step(6, N, "Merender gambar (Remotion)");
const scenes = await renderScenes(data, only);
if (only) process.exit(0);

log.step(7, N, "Menggabungkan gambar dan suara");
const video = join(out, `${toSlug(title)}.mp4`);
await joinScenes(scenes, audio.path, video, seconds, mb);

log.step(8, N, "Memeriksa hasil, menulis deskripsi dan kredit");
await verify(video, seconds, fps, w, h);
const c = writeCredits(script, clips, sfx, out);
log.info(`deskripsi-youtube.txt (${c.length} karakter), KREDIT.md (${c.video.length} video, ${c.foto.length} foto, ${c.suara.length} rekaman)`);
process.exit(0);
