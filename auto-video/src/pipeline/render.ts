/**
 * Render Remotion per scene. Tiap scene disimpan sendiri dan hanya dirender ulang bila isinya,
 * bahannya, atau kode visualnya berubah; setelah itu semua digabung tanpa kehilangan mutu.
 */
import { bundle } from "@remotion/bundler";
import { openBrowser, renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { beatsToFrame, sceneStarts, type RenderData } from "../skrip.js";
import { PUBLIC } from "./data.js";
import { browserPath } from "./peramban.js";
import { CACHE, ROOT, ensureDir, hash, log } from "./util.js";

/** Tanpa GPU, penggambaran bawaan peramban (null) lebih dari dua kali lebih cepat daripada OpenGL tiruan. */
const chromiumOptions = { gl: (process.env.GL ?? null) as "angle" | null };
const settings = async () => ({ browserExecutable: await browserPath(), chromiumOptions, chromeMode: "headless-shell" as const, logLevel: "error" as const, timeoutInMilliseconds: 120000 });

const code = () => hash(readdirSync(join(ROOT, "src", "remotion")).sort().map((f) => readFileSync(join(ROOT, "src", "remotion", f), "utf8")).join("") + readFileSync(join(ROOT, "src", "skrip.ts"), "utf8"));

let served: string | null = null;
async function serve() {
  if (served) return served;
  // Folder bundel lama dihapus; tautan ke folder publik di dalamnya tidak ikut terhapus isinya.
  rmSync(join(CACHE, "bundle"), { recursive: true, force: true });
  served = await bundle({
    entryPoint: join(ROOT, "src", "remotion", "index.tsx"), publicDir: PUBLIC, symlinkPublicDir: true,
    outDir: join(CACHE, "bundle"), enableCaching: true,
  });
  return served;
}

export async function stills(frames: number[], dir: string, scale = 0.5) {
  const common = await settings(), serveUrl = await serve(); ensureDir(dir);
  const puppeteerInstance = await openBrowser("chrome", { browserExecutable: common.browserExecutable, chromiumOptions, chromeMode: "headless-shell", logLevel: "error" });
  const composition = await selectComposition({ serveUrl, id: "Penemuan", puppeteerInstance, ...common });
  for (const frame of frames)
    await renderStill({ serveUrl, composition, frame, output: join(dir, `${String(frame).padStart(5, "0")}.jpg`), imageFormat: "jpeg", jpegQuality: 88, scale, puppeteerInstance, ...common });
  await puppeteerInstance.close({ silent: true });
}

/** Rentang bingkai dan nama berkas tiap scene; namanya memuat sidik isi, bahan, dan kode visualnya. */
export function sceneJobs(data: RenderData) {
  const { script } = data, { bpm, fps } = script.metadata, starts = sceneStarts(script), dir = ensureDir(join(CACHE, "render")), version = code();
  return script.scenes.map((sc, i) => {
    const a = beatsToFrame(starts[i], bpm, fps), b = beatsToFrame(starts[i] + sc.beats, bpm, fps) - 1;
    const used = sc.templateData.shots.map((s) => data.media[s.clip ? `clip:${s.clip}` : `photo:${s.photo}`]?.src ?? "");
    // Tahun sebelumnya ikut menentukan animasi tahun, jadi dimasukkan ke sidik.
    const before = script.scenes.slice(0, i).flatMap((x) => x.templateData.text).filter((t) => t.kind === "year").pop()?.text;
    // Rekaman hanya mempengaruhi gambar bila gelombang atau denyutnya digambar; perubahan suara lain tidak perlu render ulang.
    const drawn = sc.templateData.shots.some((s) => s.wave || s.look === "pulse");
    const visual = { ...sc, sfx: undefined, duck: undefined, chapter: undefined, recordings: drawn ? sc.recordings.map((r) => [r.file, r.at, r.from, r.dur, r.loop]) : undefined };
    const path = join(dir, `${String(i).padStart(2, "0")}-${sc.id}-${hash(JSON.stringify([visual, a, b, used, before]) + version)}.mp4`);
    return { id: sc.id, a, b, path };
  });
}

export async function renderScenes(data: RenderData, only?: string[]): Promise<string[]> {
  const dir = ensureDir(join(CACHE, "render")), jobs = sceneJobs(data), out = jobs.map((j) => j.path);
  const todo = jobs.filter((j) => (!only || only.includes(j.id)) && !existsSync(j.path));
  if (!todo.length) { log.info("Semua scene sudah dirender"); return out; }
  const common = await settings(), serveUrl = await serve();
  const composition = await selectComposition({ serveUrl, id: "Penemuan", ...common });
  const total = todo.reduce((s, j) => s + j.b - j.a + 1, 0);
  let done = 0; const t0 = Date.now();
  for (const j of todo) {
    const tmp = `${j.path}.tmp.mp4`, t1 = Date.now();
    await renderMedia({
      serveUrl, composition, codec: "h264", outputLocation: tmp, frameRange: [j.a, j.b], muted: true,
      crf: 13, x264Preset: "veryfast", pixelFormat: "yuv420p", colorSpace: "bt709", imageFormat: "jpeg", jpegQuality: 94,
      concurrency: Number(process.env.CONCURRENCY ?? 2), offthreadVideoCacheSizeInBytes: 384 * 1024 * 1024, ...common,
    });
    renameSync(tmp, j.path);
    for (const f of readdirSync(dir)) if (f.startsWith(`${j.path.split("/").pop()!.slice(0, 3)}${j.id}-`) && !j.path.endsWith(f)) rmSync(join(dir, f));
    done += j.b - j.a + 1;
    const n = j.b - j.a + 1, left = ((Date.now() - t0) / done) * (total - done) / 60000;
    log.info(`${j.id}: ${n} bingkai, ${(n / ((Date.now() - t1) / 1000)).toFixed(1)} fps; ${done}/${total}, sisa sekitar ${left.toFixed(0)} menit`);
  }
  writeFileSync(join(dir, "terakhir.json"), JSON.stringify(out, null, 1));
  return out;
}
