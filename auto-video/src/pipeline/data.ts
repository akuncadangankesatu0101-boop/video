/** Menyusun folder publik Remotion: klip siap pakai, foto, dan data gelombang suara asli. */
import { existsSync, linkSync, readdirSync, rmSync, copyFileSync, writeFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import type { RenderData, Script } from "../skrip.js";
import { clipPath, type ClipSpec } from "./siapkan.js";
import { CACHE, FFMPEG, ROOT, ensureDir, run } from "./util.js";

export const PUBLIC = join(CACHE, "public");
const FOTO = join(ROOT, "footage", "foto"), SUARA = join(ROOT, "footage", "suara");

const link = (src: string, name: string) => {
  const dst = join(PUBLIC, name);
  if (existsSync(dst)) return name;
  try { linkSync(src, dst); } catch { copyFileSync(src, dst); }
  return name;
};
async function size(path: string) {
  const o = await run(FFMPEG, ["-hide_banner", "-i", path]).catch((e: Error) => e.message);
  const m = o.match(/Video:.*?, (\d{2,5})x(\d{2,5})/);
  if (!m) throw new Error(`Ukuran ${path} tidak terbaca`);
  return { w: +m[1], h: +m[2] };
}
function samples(path: string, sr: number, af: string): Float32Array {
  const r = spawnSync(FFMPEG, ["-v", "error", "-i", path, "-ac", "1", "-af", af, "-ar", String(sr), "-f", "f32le", "-"], { maxBuffer: 1 << 28 });
  if (r.status !== 0) throw new Error(String(r.stderr));
  return new Float32Array(r.stdout.buffer.slice(r.stdout.byteOffset, r.stdout.byteOffset + (r.stdout.length >> 2) * 4));
}
/** Skala menurut persentil supaya satu lonjakan tidak mengecilkan semuanya. */
const norm = (a: Float32Array, q: number, lim: number) => {
  const s = Float32Array.from(a, Math.abs).sort(), k = s[Math.floor((s.length - 1) * q)] || 1;
  return Array.from(a, (x) => Math.round(Math.max(-lim, Math.min(lim, x / k)) * 1000) / 1000);
};

export async function buildData(script: Script, clips: Record<string, ClipSpec>): Promise<RenderData> {
  ensureDir(PUBLIC);
  const media: RenderData["media"] = {};
  for (const sc of script.scenes) for (const s of sc.templateData.shots) {
    if (s.clip && !media[`clip:${s.clip}`]) {
      const c = clips[s.clip];
      if (!c) throw new Error(`Klip "${s.clip}" (scene ${sc.id}) tidak ada di footage/klip.json`);
      const p = clipPath(s.clip, c);
      media[`clip:${s.clip}`] = { src: link(p, p.split("/").pop()!), ...(await size(p)) };
      const need = (s.beats * 60) / script.metadata.bpm + s.from;
      if (need > c.dur + 0.05) throw new Error(`Klip "${s.clip}" (${c.dur}s) terlalu pendek untuk scene ${sc.id}: perlu ${need.toFixed(2)}s`);
    }
    if (s.photo && !media[`photo:${s.photo}`]) {
      const p = join(FOTO, `${s.photo}.jpg`);
      const dst = join(PUBLIC, `${s.photo}.jpg`);
      if (existsSync(dst)) rmSync(dst);
      media[`photo:${s.photo}`] = { src: link(p, `${s.photo}.jpg`), ...(await size(p)) };
    }
  }
  const horse = readdirSync(join(FOTO, "muybridge")).filter((f) => f.endsWith(".jpg")).sort().map((f) => link(join(FOTO, "muybridge", f), `kuda-${f}`));

  const T0 = 1.55, T1 = 2.2;
  const gw = (d: "H1" | "L1") => {
    const a = samples(join(ROOT, "footage", "data", `GW150914_${d}.wav`), 4096, "anull").slice(Math.floor(T0 * 4096), Math.ceil(T1 * 4096));
    const top = Math.max(...a.map(Math.abs));
    return Array.from(a, (x) => Math.round((x / top) * 1000) / 1000);
  };
  const data: RenderData = {
    script, media, horse,
    waves: {
      "1860": norm(samples(join(SUARA, "1860-au-clair-de-la-lune.mp3"), 8000, "highpass=f=130,lowpass=f=1500"), 0.985, 1.15),
      "1860sr": [8000], H1: gw("H1"), L1: gw("L1"), gw0: [T0],
    },
  };
  writeFileSync(join(PUBLIC, "data.json"), JSON.stringify(data));
  return data;
}
