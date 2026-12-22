/** Menggabungkan hasil render per scene dengan suara, lalu memeriksa berkas akhirnya. */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { loudness } from "./suara.js";
import { CACHE, FFMPEG, log, run } from "./util.js";

const AUDIO_K = 256;

/**
 * Dua tahap x264 menuju ukuran tertentu, supaya mutu dibagi ke bagian yang membutuhkannya
 * (film tua yang berbintik) dan bukan ke gambar diam.
 */
export async function joinScenes(scenes: string[], audio: string, out: string, seconds: number, megabytes: number): Promise<void> {
  const list = join(CACHE, "render", "daftar.txt"), log2 = join(CACHE, "render", "x264");
  for (const s of scenes) if (!existsSync(s)) throw new Error(`Scene ${s} belum dirender`);
  // Tidak ada yang berubah sejak penggabungan terakhir: pakai berkas yang sudah ada.
  const mark = join(CACHE, "render", "akhir.txt"), key = createHash("sha1").update(scenes.join("\n")).update(readFileSync(audio)).update(String(megabytes)).digest("hex");
  if (existsSync(out) && existsSync(mark) && readFileSync(mark, "utf8") === `${key} ${statSync(out).size}`) return log.info("Tidak ada perubahan; berkas akhir dipakai lagi");
  writeFileSync(list, scenes.map((s) => `file '${s}'`).join("\n") + "\n");
  const kbps = Math.floor((megabytes * 8000) / seconds - AUDIO_K - 12);
  const video = [
    "-c:v", "libx264", "-preset", "slow", "-b:v", `${kbps}k`, "-maxrate", `${Math.round(kbps * 3.2)}k`, "-bufsize", `${kbps * 5}k`,
    "-profile:v", "high", "-pix_fmt", "yuv420p", "-g", "48", "-aq-mode", "3",
    "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv",
  ];
  const input = ["-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", list];
  log.info(`Video ${kbps} kbps, suara ${AUDIO_K} kbps`);
  await run(FFMPEG, [...input, "-an", ...video, "-pass", "1", "-passlogfile", log2, "-f", "null", "/dev/null"]);
  await run(FFMPEG, [...input, "-i", audio, "-map", "0:v:0", "-map", "1:a:0", ...video, "-pass", "2", "-passlogfile", log2,
    "-c:a", "aac", "-b:a", `${AUDIO_K}k`, "-ar", "48000", "-t", seconds.toFixed(3), "-map_metadata", "-1", "-movflags", "+faststart", out]);
  for (const f of readdirSync(join(CACHE, "render"))) if (f.startsWith("x264")) rmSync(join(CACHE, "render", f));
  writeFileSync(mark, `${key} ${statSync(out).size}`);
}

/** Periksa panjang, jumlah bingkai, ukuran gambar, dan loudness; lempar error bila meleset. */
export async function verify(out: string, seconds: number, fps: number, w = 1920, h = 1080) {
  const head = await run(FFMPEG, ["-hide_banner", "-i", out]).catch((e: Error) => e.message);
  const d = head.match(/Duration: (\d+):(\d+):([\d.]+)/), size = head.match(/Video:.*?, (\d{3,5})x(\d{3,5})/);
  const dur = d ? +d[1] * 3600 + +d[2] * 60 + +d[3] : 0;
  const n = await run(FFMPEG, ["-hide_banner", "-i", out, "-map", "0:v", "-c", "copy", "-f", "null", "-"]);
  const frames = Number([...n.matchAll(/frame=\s*(\d+)/g)].pop()?.[1] ?? 0), l = await loudness(out);
  const bad = [
    Math.abs(dur - seconds) > 0.05 && `panjang ${dur}s, seharusnya ${seconds}s`,
    frames !== Math.round(seconds * fps) && `${frames} bingkai, seharusnya ${Math.round(seconds * fps)}`,
    (+(size?.[1] ?? 0) !== w || +(size?.[2] ?? 0) !== h) && `ukuran gambar ${size?.[1]}x${size?.[2]}`,
    Math.abs(l.lufs + 14) > 0.5 && `loudness ${l.lufs} LUFS`,
  ].filter(Boolean);
  if (bad.length) throw new Error(`Hasil tidak sesuai: ${bad.join("; ")}`);
  log.info(`${out.split("/").pop()}: ${dur.toFixed(2)}s, ${frames} bingkai, ${size![1]}x${size![2]}, ${l.lufs} LUFS, puncak ${l.peak} dBTP, ${(statSync(out).size / 1e6).toFixed(1)} MB`);
  return { dur, frames, ...l, bytes: statSync(out).size };
}
