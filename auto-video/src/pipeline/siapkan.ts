/**
 * Menyiapkan klip: potong, crop, grading, dan samakan ke 24 fps.
 *
 * Secara baku setiap bingkai asli ditampilkan tepat satu kali (30 fps -> 0,8x), sehingga
 * geraknya halus tanpa bingkai ganda. `realtime` dipakai bila gambar harus sinkron suara.
 */
import { existsSync, statSync } from "node:fs";
import { join } from "node:path";
import { localPath, type Source } from "./ambil.js";
import { CACHE, FFMPEG, ensureDir, hash, log, pool, probe, run } from "./util.js";

export interface ClipSpec extends Source {
  in: number; dur: number; speed?: number; realtime?: boolean; blend?: boolean;
  /** Pilih hanya bingkai-bingkai ini (nomor awal-akhir), ditampilkan satu per satu. */
  frames?: [number, number][];
  /** Filter ffmpeg tambahan sebelum yang lain. */
  pre?: string;
  crop?: string; size?: string; grade?: string; note?: string;
  title: string; author: string; license: string; url: string;
}

export const FPS = 24;
/** Nama berkas memuat sidik pengolahannya saja; membetulkan judul atau kredit tidak memotong ulang klipnya. */
export const clipPath = (id: string, c: ClipSpec) =>
  join(CACHE, "klip", `${id}-${hash(JSON.stringify([c.repo, c.path, c.in, c.dur, c.speed, c.realtime, c.blend, c.frames, c.pre, c.crop, c.size, c.grade]))}.mp4`);

async function prepare(id: string, c: ClipSpec): Promise<void> {
  const out = clipPath(id, c);
  if (existsSync(out) && statSync(out).size > 0) return;
  const src = localPath(c);
  const { fps } = await probe(src);
  const speed = c.speed ?? (c.realtime ? 1 : FPS / fps);
  const pick = c.frames?.map(([a, b]) => `between(n,${a},${b})`).join("+");
  const [w, h] = (c.size ?? "1920x1080").split("x");
  const vf = [
    pick && `select='${pick}'`,
    c.pre,
    c.crop && `crop=${c.crop}`,
    pick ? `setpts=N/${FPS}/TB` : `setpts=(PTS-STARTPTS)/${speed.toFixed(6)}`,
    c.blend ? `minterpolate=fps=${FPS}:mi_mode=blend` : `fps=${FPS}`,
    `scale=${w}:${h}:flags=lanczos:force_original_aspect_ratio=increase`,
    `crop=${w}:${h}`,
    c.grade,
    "setsar=1", "format=yuv420p",
  ].filter(Boolean).join(",");
  await run(FFMPEG, [
    "-y", "-v", "error", ...(pick ? [] : ["-ss", String(c.in), "-t", String(c.dur * speed + 0.4)]), "-i", src,
    "-an", "-vf", vf, "-frames:v", String(Math.round(c.dur * FPS)),
    "-c:v", "libx264", "-preset", "fast", "-crf", "12", "-g", "12", "-bf", "0",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-movflags", "+faststart", out,
  ]);
  const got = (await probe(out)).dur;
  if (got < c.dur - 0.06) log.warn(`${id}: hanya ${got}s, seharusnya ${c.dur}s`);
  log.info(`${id}: ${c.dur}s${pick ? ", bingkai pilihan" : `, kecepatan ${speed.toFixed(2)}x`}`);
}

export async function prepareClips(clips: Record<string, ClipSpec>, ids: string[]): Promise<void> {
  ensureDir(join(CACHE, "klip"));
  await pool(ids, 2, (id) => prepare(id, clips[id]));
}
