/** Deskripsi YouTube (bab + kredit) dan daftar lengkap sumber, disusun dari naskah dan data footage. */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { sceneStarts, type Script, type SfxT } from "../skrip.js";
import type { ClipSpec } from "./siapkan.js";
import { sfxFile } from "./sfx.js";
import { ROOT, readJson } from "./util.js";

interface Credit { title: string; author: string; license: string; url: string }
const stamp = (sec: number) => `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, "0")}`;

/** Bab YouTube: mulai dari 0:00, dan tiap bab minimal 10 detik. */
export function chapters(script: Script): { at: number; title: string }[] {
  const starts = sceneStarts(script), sec = (b: number) => (b * 60) / script.metadata.bpm;
  const list = script.scenes.flatMap((s, i) => (s.chapter ? [{ at: sec(starts[i]), title: s.chapter }] : []));
  // Shorts tidak punya bab; deskripsinya cukup kredit.
  if (!list.length) return [];
  if (list[0].at !== 0) throw new Error("Bab pertama harus mulai di 0:00");
  list.push({ at: sec(script.metadata.beats), title: "" });
  for (let i = 1; i < list.length; i++)
    if (Math.floor(list[i].at) - Math.floor(list[i - 1].at) < 10) throw new Error(`Bab "${list[i - 1].title}" kurang dari 10 detik`);
  return list.slice(0, -1);
}

export function used(script: Script, clips: Record<string, ClipSpec>, sfx: SfxT[][]) {
  const foto = readJson<Record<string, Credit>>(join(ROOT, "footage", "foto.json")), suara = readJson<Record<string, Credit>>(join(ROOT, "footage", "suara.json"));
  const shots = script.scenes.flatMap((s) => s.templateData.shots), recs = script.scenes.flatMap((s) => s.recordings.map((r) => r.file));
  const need = <T>(o: Record<string, T>, k: string, where: string) => { if (!o[k]) throw new Error(`"${k}" belum punya kredit di ${where}`); return o[k]; };
  const uniq = (l: Credit[]) => [...new Map(l.map((c) => [c.title + c.url, c])).values()];
  const clipIds = [...new Set([...shots.flatMap((s) => (s.clip ? [s.clip] : [])), ...recs.flatMap((r) => (r.startsWith("klip:") ? [r.slice(5)] : []))])];
  const photos = [...new Set([...shots.flatMap((s) => (s.photo ? [s.photo] : [])), ...(shots.some((s) => s.horse) ? ["muybridge"] : [])])];
  const sounds = [...new Set(["musik-filaments.mp3", ...recs.filter((r) => !r.startsWith("klip:")), ...(shots.some((s) => s.wave === "gw") ? ["2015-gw150914-asli.wav"] : [])])];
  const lib = sfxFile().library, fx = [...new Set(sfx.flat().map((s) => lib[s.name].title))].sort();
  return {
    video: uniq(clipIds.map((k) => need(clips, k, "footage/klip.json"))),
    foto: uniq(photos.map((k) => need(foto, k, "footage/foto.json"))),
    suara: uniq(sounds.map((k) => need(suara, k, "footage/suara.json"))),
    fx,
  };
}

export function writeCredits(script: Script, clips: Record<string, ClipSpec>, sfx: SfxT[][], dir: string) {
  const u = used(script, clips, sfx), all = [...u.suara.filter((c) => !c.title.includes("(music)")), ...u.foto, ...u.video];
  // Yang wajib dikreditkan (CC BY) ditulis lengkap dengan lisensinya; sisanya dikelompokkan supaya muat.
  const by = all.filter((c) => c.license.startsWith("CC BY")), rest = all.filter((c) => !by.includes(c));
  const group = (name: string, test: (c: Credit) => boolean) => {
    const l = rest.filter(test);
    for (const c of l) rest.splice(rest.indexOf(c), 1);
    return l.length ? [`${name}: ${l.map((c) => c.title + (name.startsWith("NASA") ? "" : ` (${c.author.replace(/ \/ (Pexels|Imperial War Museums)$/, "")})`)).join("; ")}`] : [];
  };
  const others = [
    ...group("NASA (public domain)", (c) => c.license === "Public domain (NASA)"),
    ...group("Pexels", (c) => c.license === "Pexels License"),
    ...group("Stock", (c) => /^(Coverr|Pixabay)/.test(c.license)),
    ...group("Public domain and CC0", () => true),
  ];
  const film = [
    "From the first fire to the oldest light we can see: 20 moments that changed what humans know and can do.",
    "Made from real footage, archive photographs and documents. The historic sounds are original recordings: a song from Paris in 1860, Sputnik in 1957, Apollo 11 in 1969, two black holes colliding (real data, pitch raised) and a helicopter flying on Mars.",
  ];
  const bab = chapters(script);
  const desc = [
    `${script.metadata.title}`, "",
    ...(script.metadata.desc ?? film), "",
    ...(bab.length ? [...bab.map((c) => `${stamp(c.at)} ${c.title}`), ""] : []),
    "MUSIC", "'Filaments' by Scott Buckley - released under CC-BY 4.0. www.scottbuckley.com.au", "",
    "SOURCES", ...by.map((c) => `${c.title}: ${c.author} (${c.license})`), ...others,
    "Gravitational wave data: Gravitational Wave Open Science Center (gwosc.org).",
    "Sound effects: Mixkit. NASA does not endorse this video.", "",
    "Licenses: creativecommons.org/licenses/by/4.0, /by/3.0, /by/2.0. Clips and pictures were cropped and color-graded.", "",
    script.metadata.tag ?? "#history #science #documentary",
  ].join("\n");
  // Batas YouTube: 5.000 karakter, tanpa tanda < dan >.
  if (desc.length > 5000 || /[<>]/.test(desc)) throw new Error(`Deskripsi ${desc.length} karakter, atau berisi < >`);
  writeFileSync(join(dir, "deskripsi-youtube.txt"), desc + "\n");
  const table = (l: Credit[]) => ["| Judul | Pembuat | Lisensi | Sumber |", "|---|---|---|---|", ...l.map((c) => `| ${c.title} | ${c.author} | ${c.license} | ${c.url} |`)].join("\n");
  writeFileSync(join(dir, "KREDIT.md"), `# Kredit: ${script.metadata.title}\n\nDaftar ini dibuat otomatis dari naskah dan folder \`footage/\`; hanya bahan yang dipakai di video yang tercantum.\n\n## Video\n\n${table(u.video)}\n\n## Foto dan gambar\n\n${table(u.foto)}\n\n## Musik dan rekaman asli\n\n${table(u.suara)}\n\n## Efek suara\n\nMixkit Sound Effects Free License (https://mixkit.co/license/): ${u.fx.join(", ")}.\n`);
  return { length: desc.length, ...u };
}
