import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
export const CACHE = join(ROOT, ".cache");
export const FFMPEG = process.env.FFMPEG ?? "ffmpeg";

/** Jalankan perintah; kembalikan stdout + stderr. Lempar error bila gagal. */
export function run(cmd: string, args: string[], opt: { cwd?: string; env?: NodeJS.ProcessEnv; onLine?: (l: string) => void } = {}): Promise<string> {
  return new Promise((ok, fail) => {
    const p = spawn(cmd, args, { cwd: opt.cwd, env: opt.env ?? process.env });
    let out = "";
    const take = (d: Buffer) => {
      out += d.toString();
      if (opt.onLine) for (const l of d.toString().split(/\r|\n/)) if (l.trim()) opt.onLine(l);
    };
    p.stdout.on("data", take);
    p.stderr.on("data", take);
    p.on("error", (e) => fail(new Error(`${cmd}: ${e.message}`)));
    p.on("close", (code) => (code === 0 ? ok(out) : fail(new Error(`${cmd} gagal (kode ${code})\n${out.slice(-2500)}`))));
  });
}

export const readJson = <T>(p: string): T => JSON.parse(readFileSync(p, "utf8")) as T;
export const ensureDir = (d: string) => (existsSync(d) || mkdirSync(d, { recursive: true }), d);
export const hash = (s: string) => createHash("sha1").update(s).digest("hex").slice(0, 10);

/** Durasi & fps lewat ffmpeg (tanpa ffprobe, supaya cukup satu program). */
export async function probe(path: string): Promise<{ dur: number; fps: number }> {
  const out = await run(FFMPEG, ["-hide_banner", "-i", path]).catch((e: Error) => e.message);
  const d = out.match(/Duration: (\d+):(\d+):([\d.]+)/);
  if (!d) throw new Error(`Tidak bisa membaca ${path}`);
  const f = out.match(/, ([\d.]+) fps/);
  return { dur: +d[1] * 3600 + +d[2] * 60 + +d[3], fps: f ? +f[1] : 24 };
}

const t0 = Date.now();
const stamp = () => `${((Date.now() - t0) / 1000).toFixed(0).padStart(4)}s`;
export const log = {
  step: (n: number, total: number, msg: string) => console.log(`\n[${stamp()}] [${n}/${total}] ${msg}`),
  info: (msg: string) => console.log(`[${stamp()}]   ${msg}`),
  warn: (msg: string) => console.warn(`[${stamp()}]   PERINGATAN: ${msg}`),
};

export async function pool<T>(items: T[], n: number, fn: (t: T, i: number) => Promise<void>) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; await fn(items[k], k); }
  }));
}
