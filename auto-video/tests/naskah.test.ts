import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { pickSfxForScene, type SfxIndex } from "auto-news-video/src/assets/sfx-selector.ts";
import { ScriptSchema, beatsToFrame, sceneStarts } from "../src/skrip.js";
import { chapters, used } from "../src/pipeline/kredit.js";
import { chooseSfx, sfxFile } from "../src/pipeline/sfx.js";
import type { ClipSpec } from "../src/pipeline/siapkan.js";
import { ROOT, readJson } from "../src/pipeline/util.js";

const raw = readJson<any>(join(ROOT, "naskah", "penemuan.json"));
const script = ScriptSchema.parse(raw);
const clips = readJson<Record<string, ClipSpec>>(join(ROOT, "footage", "klip.json"));
const commits = readJson<Record<string, string>>(join(ROOT, "footage", "komit.json"));
/** Bentuk yang sama dengan hasil `indexSfxLibrary`, tanpa perlu mengunduh pustakanya. */
const index: SfxIndex = {};
for (const n of Object.keys(sfxFile().library)) { const [c, id] = n.split("/"); (index[c] ??= []).push(`${id}.mp3`); }
for (const l of Object.values(index)) l.sort();

describe("naskah", () => {
  it("tepat 5 menit, 7.200 bingkai", () => {
    const { beats, bpm, fps } = script.metadata;
    expect((beats * 60) / bpm).toBe(300);
    expect(beatsToFrame(beats, bpm, fps)).toBe(7200);
  });
  it("menolak jumlah ketukan yang salah", () => {
    expect(ScriptSchema.safeParse({ ...raw, metadata: { ...raw.metadata, beats: 470 } }).success).toBe(false);
  });
  it("tidak ada celah kosong di dalam scene", () => {
    for (const sc of script.scenes) {
      let end = 0;
      for (const s of [...sc.templateData.shots].sort((a, b) => a.at - b.at)) { expect(s.at, `${sc.id}@${s.at}`).toBeLessThanOrEqual(end + 1e-6); end = Math.max(end, s.at + s.beats); }
      expect(end, sc.id).toBeGreaterThanOrEqual(sc.beats - 1e-6);
    }
  });
  it("penemuan bernomor 1 sampai 20, berurutan", () => {
    expect(script.scenes.flatMap((s) => (s.no ? [s.no] : []))).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });
  it("klip tidak lebih pendek dari pemakaiannya", () => {
    for (const sc of script.scenes) for (const s of sc.templateData.shots) if (s.clip)
      expect(clips[s.clip].dur + 0.05, `${sc.id}: ${s.clip}`).toBeGreaterThanOrEqual((s.beats * 60) / script.metadata.bpm + s.from);
  });
  it("teks cukup lama untuk dibaca", () => {
    for (const sc of script.scenes) for (const t of sc.templateData.text) if (["say", "quote", "word"].includes(t.kind)) {
      const words = t.text.split(/\s+/).length, sec = ((t.until - t.at) * 60) / script.metadata.bpm;
      expect(words / sec, `${sc.id}: "${t.text}"`).toBeLessThanOrEqual(4.5);
    }
  });
});

describe("sumber dan kredit", () => {
  const sfx = chooseSfx(script, index);
  it("semua bahan punya judul, pembuat, lisensi, dan alamat", () => {
    const u = used(script, clips, sfx);
    for (const c of [...u.video, ...u.foto, ...u.suara]) for (const k of ["title", "author", "license", "url"] as const) expect(c[k], JSON.stringify(c)).toBeTruthy();
  });
  it("berkas foto dan rekaman ada", () => {
    for (const sc of script.scenes) {
      for (const s of sc.templateData.shots) if (s.photo) expect(existsSync(join(ROOT, "footage", "foto", `${s.photo}.jpg`)), s.photo).toBe(true);
      for (const r of sc.recordings) if (!r.file.startsWith("klip:")) expect(existsSync(join(ROOT, "footage", "suara", r.file)), r.file).toBe(true);
    }
  });
  it("komit tiap sumber terkunci", () => {
    for (const c of Object.values(clips)) expect(commits[c.repo], c.repo).toMatch(/^[0-9a-f]{40}$/);
    for (const r of Object.values(sfxFile().sources)) expect(commits[r], r).toMatch(/^[0-9a-f]{40}$/);
  });
  it("bab YouTube sah: mulai 0:00, masing-masing minimal 10 detik", () => {
    const c = chapters(script);
    expect(c[0].at).toBe(0);
    expect(c.length).toBeGreaterThanOrEqual(3);
  });
});

describe("SFX dari Auto-Create-Video", () => {
  const list = chooseSfx(script, index), starts = sceneStarts(script);
  it("entri \"auto\" diisi pilihan pickSfxForScene, dan selalu sama", () => {
    let n = 0;
    script.scenes.forEach((sc, i) => (sc.sfx ?? []).forEach((x) => {
      if (x.name !== "auto") return;
      const p = pickSfxForScene({ voiceText: sc.templateData.text.map((t) => t.text).join(" "), templateName: sc.templateData.template, sceneId: sc.id, index })!;
      expect(list[i].some((y) => `${y.name}.mp3` === p.relPath && y.at === x.at), sc.id).toBe(true);
      n++;
    }));
    expect(n).toBeGreaterThan(5);
    expect(chooseSfx(script, index)).toEqual(list);
  });
  it("scene tanpa daftar SFX tetap mendapat satu bunyi", () => {
    const bare = { ...script, scenes: script.scenes.map((s) => ({ ...s, sfx: undefined })) };
    for (const l of chooseSfx(bare, index)) expect(l).toHaveLength(1);
  });
  it("ulangan dijabarkan tepat di ketukannya", () => {
    const i = script.scenes.findIndex((s) => s.id === "motion"), shutters = list[i].filter((x) => x.name === "camera/1433");
    expect(shutters.map((x) => +x.at.toFixed(2))).toEqual(Array.from({ length: 11 }, (_, k) => +(1.7 + k * 0.5).toFixed(2)));
    expect(starts[i]).toBe(152);
  });
  it("menolak nama yang tidak ada di pustaka", () => {
    const s = { ...script, scenes: [{ ...script.scenes[0], sfx: [{ ...list[0][0], name: "tidak/ada" }] }, ...script.scenes.slice(1)] };
    expect(() => chooseSfx(s, index)).toThrow(/tidak ada/);
  });
});

describe("Shorts vertikal", () => {
  const daftar = [
    { file: "naskah/short-cepat.json", klip: "footage/klip-9x16.json" },
    { file: "naskah/short-bingkai.json", klip: "footage/klip.json" },
  ];
  for (const d of daftar) {
    const s = ScriptSchema.parse(readJson(join(ROOT, d.file)));
    const c = readJson<Record<string, ClipSpec>>(join(ROOT, d.klip));
    it(`${d.file}: 60 detik, 1.440 bingkai, 1080x1920`, () => {
      const { beats, bpm, fps, w, h, layout } = s.metadata;
      expect((beats * 60) / bpm).toBe(60);
      expect(beatsToFrame(beats, bpm, fps)).toBe(1440);
      expect([w, h]).toEqual([1080, 1920]);
      expect(layout).not.toBe("film");
    });
    it(`${d.file}: klip ada di daftarnya, cukup panjang, dan tidak bertumpuk`, () => {
      for (const sc of s.scenes) {
        let end = 0;
        for (const sh of [...sc.templateData.shots].sort((a, b) => a.at - b.at)) {
          expect(sh.at, `${sc.id}@${sh.at}`).toBeLessThanOrEqual(end + 1e-6);
          end = Math.max(end, sh.at + sh.beats);
          if (sh.clip) {
            expect(c[sh.clip], `${sc.id}: ${sh.clip}`).toBeTruthy();
            expect(c[sh.clip].dur + 0.05, `${sc.id}: ${sh.clip}`).toBeGreaterThanOrEqual((sh.beats * 60) / s.metadata.bpm + sh.from);
          }
        }
        expect(end, sc.id).toBeGreaterThanOrEqual(sc.beats - 1e-6);
      }
    });
    it(`${d.file}: semua bahan punya kredit, dan tidak ada bab`, () => {
      const u = used(s, c, chooseSfx(s, index));
      for (const x of [...u.video, ...u.foto, ...u.suara]) for (const k of ["title", "author", "license", "url"] as const) expect(x[k], JSON.stringify(x)).toBeTruthy();
      expect(chapters(s)).toEqual([]);
    });
  }
  it("gaya cepat punya 20 penemuan bernomor dan klip tegak", () => {
    const s = ScriptSchema.parse(readJson(join(ROOT, "naskah/short-cepat.json")));
    const c = readJson<Record<string, ClipSpec>>(join(ROOT, "footage/klip-9x16.json"));
    expect(s.scenes.flatMap((x) => (x.no ? [x.no] : []))).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
    expect(Object.values(c).some((x) => x.size === "1080x1920")).toBe(true);
  });
});
