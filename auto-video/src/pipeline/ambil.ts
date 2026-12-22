/**
 * Mengambil bahan (klip, musik, SFX, rekaman asli) dari repositori publiknya.
 * Memakai "partial clone" git: hanya berkas yang dibutuhkan yang diunduh, dari komit yang dikunci
 * di footage/komit.json, jadi hasilnya tetap sama walaupun repositorinya berubah.
 */
import { copyFileSync, existsSync, statSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { CACHE, ROOT, ensureDir, hash, log, pool, readJson, run } from "./util.js";

export interface Source { repo: string; path: string }

export const localPath = (s: Source) =>
  join(CACHE, "sumber", `${hash(`${s.repo}/${s.path}`)}-${basename(s.path, extname(s.path)).replace(/[^\w-]+/g, "_").slice(0, 40)}${extname(s.path)}`);

const commits = () => readJson<Record<string, string>>(join(ROOT, "footage", "komit.json"));

export async function fetchSources(list: Source[]): Promise<void> {
  ensureDir(join(CACHE, "sumber"));
  const need = new Map<string, Source[]>(), pinned = commits();
  for (const s of list) {
    if (existsSync(localPath(s)) && statSync(localPath(s)).size > 0) continue;
    const l = need.get(s.repo) ?? [];
    if (!l.some((x) => x.path === s.path)) l.push(s);
    need.set(s.repo, l);
  }
  if (!need.size) return log.info("Semua bahan sudah ada di .cache/sumber");
  await pool([...need.entries()], 4, async ([repo, items]) => {
    const dir = ensureDir(join(CACHE, "repo", repo.replace("/", "__"))), at = pinned[repo] ?? "HEAD";
    const git = (...a: string[]) => run("git", ["-C", dir, ...a], { env: { ...process.env, GIT_TERMINAL_PROMPT: "0" } });
    if (!existsSync(join(dir, ".git"))) {
      await git("init", "-q");
      await git("remote", "add", "origin", `https://github.com/${repo}.git`);
      await git("config", "gc.auto", "0");
    }
    // Komitnya diambil tanpa isi berkas; isinya menyusul hanya untuk berkas yang diminta.
    if (at === "HEAD" || !(await git("cat-file", "-e", `${at}^{commit}`).then(() => true, () => false)))
      await git("fetch", "-q", "--depth", "1", "--filter=blob:none", "origin", at);
    await git("checkout", "-q", at === "HEAD" ? "FETCH_HEAD" : at, "--", ...items.map((i) => i.path));
    for (const i of items) copyFileSync(join(dir, i.path), localPath(i));
    log.info(`${repo}: ${items.length} berkas`);
  });
}
