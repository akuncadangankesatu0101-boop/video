/**
 * Peramban untuk merender. Biasanya Remotion mengunduh Chrome Headless Shell sendiri. Kalau jaringan
 * memblokir unduhan itu (misalnya di sandbox), dipakai Chromium dari paket npm @sparticuz/chromium.
 */
import { spawn } from "node:child_process";
import { createReadStream, createWriteStream, existsSync, renameSync } from "node:fs";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { createBrotliDecompress } from "node:zlib";
import { CACHE, ROOT, ensureDir, log, run } from "./util.js";

const DIR = join(CACHE, "chrome"), LOCAL = join(DIR, "chrome-headless-shell"), PACKED = join(ROOT, "node_modules", "@sparticuz", "chromium", "bin");

/** Alamat peramban, atau null bila Remotion memakai unduhannya sendiri. */
export async function browserPath(): Promise<string | null> {
  if (process.env.CHROME) return process.env.CHROME;
  if (!existsSync(LOCAL)) {
    // Dijalankan sebagai proses terpisah: unduhan yang diblokir membuat Remotion berhenti total, bukan melempar error.
    const cli = join(ROOT, "node_modules", "@remotion", "cli", "remotion-cli.js");
    if (await run(process.execPath, [cli, "browser", "ensure"], { cwd: ROOT }).then(() => true, () => false)) return null;
    if (process.platform !== "linux" || process.arch !== "x64" || !existsSync(join(PACKED, "chromium.br")))
      throw new Error("Peramban Remotion tidak bisa diunduh. Pasang Chrome, lalu jalankan dengan CHROME=/alamat/chrome npm run video");
    log.info("Unduhan peramban Remotion gagal; memakai Chromium dari paket npm");
    await unpack();
  }
  process.env.LD_LIBRARY_PATH = [DIR, process.env.LD_LIBRARY_PATH].filter(Boolean).join(":");
  return LOCAL;
}

async function unpack() {
  ensureDir(DIR);
  for (const [name, strip] of [["al2023", 1], ["swiftshader", 0]] as const) {
    const tar = spawn("tar", ["-xf", "-", "-C", DIR, `--strip-components=${strip}`], { stdio: ["pipe", "ignore", "inherit"] });
    const done = new Promise<void>((ok, fail) => tar.on("error", fail).on("close", (c) => (c === 0 ? ok() : fail(new Error(`tar gagal: ${name}`)))));
    await Promise.all([pipeline(createReadStream(join(PACKED, `${name}.tar.br`)), createBrotliDecompress(), tar.stdin), done]);
  }
  await pipeline(createReadStream(join(PACKED, "chromium.br")), createBrotliDecompress(), createWriteStream(`${LOCAL}.tmp`, { mode: 0o755 }));
  renameSync(`${LOCAL}.tmp`, LOCAL);
}
