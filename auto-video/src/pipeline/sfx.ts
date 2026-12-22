/**
 * Pustaka SFX. Memakai modul Auto-Create-Video:
 *   - `indexSfxLibrary` mendaftar isi <pustaka>/<kategori>/*.mp3
 *   - `pickSfxForScene` memilih bunyi untuk tiap entri "auto": pertama menurut kata kunci di teks
 *     scene, lalu menurut template-nya, tetap sama setiap kali dirender
 */
import { copyFileSync, existsSync, readdirSync, rmSync } from "node:fs";
import { join } from "node:path";
import { indexSfxLibrary, pickSfxForScene, type SfxIndex } from "auto-news-video/src/assets/sfx-selector.ts";
import type { SceneT, Script, SfxT } from "../skrip.js";
import { localPath, type Source } from "./ambil.js";
import { CACHE, ROOT, ensureDir, log, readJson } from "./util.js";

export interface SfxFile { license: string; sources: Record<string, string>; library: Record<string, { from: string; path: string; title: string; af?: string }> }
export const sfxFile = () => readJson<SfxFile>(join(ROOT, "footage", "sfx.json"));
const DIR = join(CACHE, "sfx");

const source = (f: SfxFile, name: string): Source => ({ repo: f.sources[f.library[name].from], path: f.library[name].path });
export const sfxSources = (): Source[] => { const f = sfxFile(); return Object.keys(f.library).map((n) => source(f, n)); };
export const sfxPath = (name: string) => join(DIR, `${name}.mp3`);

/** Susun pustaka ke bentuk folder yang diminta Auto-Create-Video, lalu daftar isinya. */
export function buildSfxLibrary(): SfxIndex {
  const f = sfxFile();
  // Berkas yang sudah tidak terdaftar dibuang supaya tidak ikut terpilih.
  if (existsSync(DIR)) for (const cat of readdirSync(DIR)) for (const x of readdirSync(join(DIR, cat)))
    if (!f.library[`${cat}/${x.replace(/\.mp3$/, "")}`]) rmSync(join(DIR, cat, x));
  for (const name of Object.keys(f.library)) {
    ensureDir(join(DIR, name.split("/")[0]));
    if (!existsSync(sfxPath(name))) copyFileSync(localPath(source(f, name)), sfxPath(name));
  }
  return indexSfxLibrary(DIR);
}

/** SFX tiap scene menurut naskah; entri "auto" diganti pilihan Auto-Create-Video, ulangan dijabarkan. */
export function chooseSfx(script: Script, index: SfxIndex): SfxT[][] {
  return script.scenes.map((sc: SceneT) => {
    const list: SfxT[] = sc.sfx ?? [{ name: "auto", at: 0, times: 1, vary: false, over: 1, from: 0, fadeIn: 0, fadeOut: 0.05, pan: 0, rate: 1 }];
    return list.flatMap((x) => {
      let name = x.name;
      if (name === "auto") {
        const p = pickSfxForScene({
          voiceText: sc.templateData.text.map((t) => t.text).join(" "),
          templateName: sc.templateData.template, sceneId: sc.id, index,
        });
        if (!p) return [];
        name = p.relPath.replace(/\.mp3$/, "");
        log.info(`${sc.id}: Auto-Create-Video memilih ${name} (${p.source === "semantic" ? `kata "${p.matchedKeyword}"` : `template ${sc.templateData.template}`})`);
      } else if (!index[name.split("/")[0]]?.includes(`${name.split("/")[1]}.mp3`))
        throw new Error(`SFX "${name}" (scene ${sc.id}) tidak ada di footage/sfx.json`);
      return Array.from({ length: x.times }, (_, k) => {
        // Beda kecil yang tetap (bukan acak) untuk tiap ulangan.
        const v = x.vary ? Math.sin(k * 2.399 + x.at * 7.1) : 0, w = x.vary ? Math.sin(k * 1.711 + x.at * 3.3) : 0;
        return { ...x, name, at: x.at + k * (x.every ?? 0), rate: x.rate * (1 + 0.07 * v), over: x.over + 1.6 * w };
      });
    });
  });
}
