/**
 * Campuran suara: musik + rekaman asli + SFX, stereo 48 kHz, presisi per sampel.
 *
 * - Rekaman asli diatur menurut kerasnya ucapan (RMS bagian yang bersuara).
 * - Kerasnya tiap SFX diatur relatif terhadap musik dan rekaman yang sedang terdengar (`over`, dB),
 *   memakai bobot kepekaan telinga dan hanya nada di atas 110 Hz, supaya terdengar juga di ponsel.
 *   Lalu diperiksa per oktaf: kalau semua nadanya masih tertutup musik, dinaikkan sedikit lagi.
 *   Bagian terkeras tiap SFX jatuh tepat di ketukannya.
 * - Musik mengecil dan diredam (low-pass) selama rekaman diputar, lalu kembali perlahan.
 * - Hasil akhir dinaikkan ke target loudness YouTube (-14 LUFS) dengan pembatas puncak -1 dBTP.
 */
import { spawn } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { sceneStarts, type Script, type SfxT } from "../skrip.js";
import { localPath, type Source } from "./ambil.js";
import { sfxFile, sfxPath } from "./sfx.js";
import { CACHE, FFMPEG, ROOT, ensureDir, log, run } from "./util.js";

const SR = 48000;
const MUSIC = join(ROOT, "footage", "suara", "musik-filaments.mp3");
/** Perata yang lambat: bagian pelan musik naik sekitar 3 dB terhadap klimaksnya, supaya pembuka tetap terdengar di ponsel. */
const LEVEL = "acompressor=threshold=-27dB:ratio=1.6:attack=400:release=2500:knee=8:detection=rms:makeup=4dB";
const dB = (x: number) => 10 ** (x / 20);
type Stereo = [Float32Array, Float32Array];

function pcm(path: string, o: { from?: number; dur?: number; rate?: number; af?: string } = {}): Promise<Stereo> {
  const af = [o.af, o.rate && o.rate !== 1 && `asetrate=${Math.round(SR * o.rate)}`].filter(Boolean) as string[];
  const args = ["-v", "error"];
  if (o.from) args.push("-ss", String(o.from));
  if (o.dur) args.push("-t", String(o.dur * (o.rate ?? 1)));
  args.push("-i", path, "-af", ["aresample=48000", ...af, "aresample=48000"].join(","), "-ac", "2", "-f", "f32le", "-");
  return new Promise((ok, fail) => {
    const p = spawn(FFMPEG, args), chunks: Buffer[] = [];
    let err = "";
    p.stdout.on("data", (d: Buffer) => chunks.push(d));
    p.stderr.on("data", (d: Buffer) => (err += d));
    p.on("close", (c) => {
      if (c !== 0) return fail(new Error(`${path}: ${err}`));
      const b = Buffer.concat(chunks), n = Math.floor(b.length / 8);
      const all = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + n * 8));
      const L = new Float32Array(n), R = new Float32Array(n);
      for (let i = 0; i < n; i++) { L[i] = all[2 * i]; R[i] = all[2 * i + 1]; }
      ok([L, R]);
    });
  });
}

const peakOf = ([L, R]: Stereo) => { let m = 1e-9; for (let i = 0; i < L.length; i++) m = Math.max(m, Math.abs(L[i]), Math.abs(R[i])); return m; };

/** RMS bagian yang bersuara: jendela 50 ms yang tidak lebih dari 14 dB di bawah jendela terkeras. */
function activeRms([L, R]: Stereo): number {
  const w = SR / 20, p: number[] = [];
  for (let i = 0; i + w <= L.length; i += w) {
    let s = 0;
    for (let k = i; k < i + w; k++) s += (L[k] * L[k] + R[k] * R[k]) / 2;
    p.push(s / w);
  }
  const top = Math.max(1e-12, ...p), on = p.filter((x) => x > top / 25);
  return Math.sqrt(on.reduce((a, b) => a + b, 0) / Math.max(1, on.length));
}

function fades(a: Stereo, inS: number, outS: number) {
  const n = a[0].length, fi = Math.round(inS * SR), fo = Math.round(outS * SR);
  for (const c of a) {
    for (let i = 0; i < Math.min(fi, n); i++) c[i] *= Math.sin((i / fi) * Math.PI / 2);
    for (let i = 0; i < Math.min(fo, n); i++) c[n - 1 - i] *= Math.sin((i / fo) * Math.PI / 2);
  }
}

function add(bus: Stereo, a: Stereo, atSec: number, gain: number, pan = 0) {
  const at = Math.round(atSec * SR), gl = gain * Math.min(1, 1 - pan), gr = gain * Math.min(1, 1 + pan);
  for (let i = Math.max(0, -at); i < a[0].length && at + i < bus[0].length; i++) {
    bus[0][at + i] += a[0][i] * gl; bus[1][at + i] += a[1][i] * gr;
  }
}

const HOP = SR / 100, CENTERS = [160, 315, 630, 1250, 2500, 5000, 10000], EAR = [-5, -2, 0, 0, 1, 1, -3];
/**
 * Energi rata-rata per 10 ms: [seluruh nada, lalu tiap oktaf di CENTERS].
 * Penyaring oktaf memakai dua tahap band-pass (24 dB/oktaf) agar bas tidak bocor ke nada tengah.
 */
function energies([L, R]: Stereo): Float32Array[] {
  const n = L.length, H = Math.max(1, Math.floor(n / HOP)), mono = new Float32Array(n);
  for (let i = 0; i < n; i++) mono[i] = (L[i] + R[i]) / 2;
  const mean = (x: Float32Array) => {
    const e = new Float32Array(H);
    for (let h = 0; h < H; h++) { let a = 0; const z = Math.min(n, (h + 1) * HOP); for (let i = h * HOP; i < z; i++) a += x[i] * x[i]; e[h] = a / HOP; }
    return e;
  };
  return [mean(mono), ...CENTERS.map((f) => {
    const w = (2 * Math.PI * f) / SR, al = Math.sin(w) / (2 * Math.SQRT2), a0 = 1 + al, b0 = al / a0, a1 = (-2 * Math.cos(w)) / a0, a2 = (1 - al) / a0;
    let x = mono;
    for (let pass = 0; pass < 2; pass++) {
      const o = new Float32Array(n);
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < n; i++) { const v = x[i], y = b0 * (v - x2) - a1 * y1 - a2 * y2; o[i] = y; x2 = x1; x1 = v; y2 = y1; y1 = y; }
      x = o;
    }
    return mean(x);
  })];
}
const avg = (e: Float32Array, a: number, b: number) => {
  const i = Math.max(0, Math.round(a)), j = Math.min(e.length, Math.max(i + 1, Math.round(b)));
  let s = 0; for (let k = i; k < j; k++) s += e[k];
  return j > i ? s / (j - i) : 0;
};
/** Untuk bunyi panjang yang putus-putus (letupan api, balik halaman): kerasnya 10% jendela 0,12 detik terkeras. */
const busy = (e: Float32Array) => {
  const w: number[] = [];
  for (let i = 0; i + 12 <= e.length; i += 6) w.push(avg(e, i, i + 12));
  return w.sort((a, b) => a - b)[Math.floor((w.length - 1) * 0.9)] ?? avg(e, 0, e.length);
};
const lv = (x: number) => 10 * Math.log10(x + 1e-12);

const smooth = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

export interface MixResult { path: string; lufs: number; peak: number; lra: number }

export async function mixAudio(script: Script, sfx: SfxT[][], outDir: string, clips: Record<string, Source> = {}): Promise<MixResult> {
  ensureDir(outDir);
  const beat = 60 / script.metadata.bpm, total = script.metadata.beats * beat, N = Math.round(total * SR);
  const starts = sceneStarts(script);
  const music: Stereo = [new Float32Array(N), new Float32Array(N)];
  const voice: Stereo = [new Float32Array(N), new Float32Array(N)];
  const fx: Stereo = [new Float32Array(N), new Float32Array(N)];

  // 1. Musik: versi biasa dan versi teredam, dicampur mengikuti kurva "duck".
  const m = script.music;
  const [dry, wet] = await Promise.all([
    pcm(MUSIC, { from: m.start, dur: total, af: LEVEL }),
    pcm(MUSIC, { from: m.start, dur: total, af: `${LEVEL},lowpass=f=520:p=2,lowpass=f=520:p=2` }),
  ]);
  const ducks = script.scenes.flatMap((sc, i) => sc.duck.map((d) => ({ ...d, a: (starts[i] + d.at) * beat, b: (starts[i] + d.until) * beat })));
  const g0 = dB(m.db), step = 64;
  for (let i = 0; i < N; i += step) {
    const t = i / SR;
    let g = 0, mu = 0;
    for (const d of ducks) {
      const k = t < d.b ? smooth((t - d.a) / d.attack) : 1 - smooth((t - d.b) / d.release);
      if (k > 0) { g = Math.min(g, d.db * k); mu = Math.max(mu, d.muffle * k); }
    }
    const fade = Math.min(smooth(t / Math.max(1e-3, m.fadeIn)), smooth((total - t) / Math.max(1e-3, m.fadeOut)));
    const G = g0 * dB(g) * fade;
    for (let k = i; k < Math.min(N, i + step); k++)
      for (const c of [0, 1] as const) music[c][k] = ((dry[c][k] ?? 0) * (1 - mu) + (wet[c][k] ?? 0) * mu) * G;
  }

  // 2. Rekaman asli.
  for (let i = 0; i < script.scenes.length; i++) for (const r of script.scenes[i].recordings) {
    const own = r.file.startsWith("klip:") ? clips[r.file.slice(5)] : undefined;
    if (r.file.startsWith("klip:") && !own) throw new Error(`Rekaman "${r.file}" (scene ${script.scenes[i].id}): klipnya tidak ada`);
    const a = await pcm(own ? localPath(own) : join(ROOT, "footage", "suara", r.file), { from: r.from, dur: r.dur, af: r.af });
    const g = dB(r.db) / activeRms(a);
    const n = a[0].length, whole: Stereo = [new Float32Array(n * r.loop), new Float32Array(n * r.loop)];
    for (let k = 0; k < r.loop; k++) { whole[0].set(a[0], k * n); whole[1].set(a[1], k * n); }
    // Puncak ucapan dibulatkan halus agar jelas tanpa pecah.
    for (const c of whole) for (let k = 0; k < c.length; k++) { const x = c[k] * g; c[k] = Math.tanh(x * 1.4) / 1.4; }
    fades(whole, r.fadeIn, r.fadeOut);
    add(voice, whole, (starts[i] + r.at) * beat, 1);
  }

  // 3. SFX, masing-masing diukur terhadap musik dan rekaman yang sedang terdengar.
  const bus = energies([music[0].map((x, i) => x + voice[0][i]), music[1].map((x, i) => x + voice[1][i])]);
  const lib = sfxFile().library, cache = new Map<string, { a: Stereo; e: Float32Array[]; top: number; peak: number; edge: number }>(), report: object[] = [];
  const loud = (l: number[]) => lv(l.reduce((t, x, k) => t + 10 ** ((x + EAR[k]) / 10), 0));
  for (let i = 0; i < sfx.length; i++) for (const s of sfx[i]) {
    const af = [lib[s.name].af, s.af].filter(Boolean).join(",") || undefined;
    const key = JSON.stringify([s.name, s.from, s.dur, s.rate, s.fadeIn, s.fadeOut, af]);
    let c = cache.get(key);
    if (!c) {
      const a = await pcm(sfxPath(s.name), { from: s.from, dur: s.dur, rate: s.rate, af }); fades(a, s.fadeIn, s.fadeOut);
      const e = energies(a);
      let top = 0; for (let h = 0; h < e[0].length; h++) if (avg(e[0], h, h + 2) > avg(e[0], top, top + 2)) top = h;
      let edge = 1e-9; for (let i = 1; i < a[0].length; i++) { const l = Math.abs(a[0][i] - a[0][i - 1]), r = Math.abs(a[1][i] - a[1][i - 1]); edge = Math.max(edge, Math.abs(a[0][i] + a[1][i] - a[0][i - 1] - a[1][i - 1]) / 2, l / 1.44, r / 1.44); }
      c = { a, e, top, peak: lv(peakOf(a) ** 2), edge: lv(edge ** 2) }; cache.set(key, c);
    }
    // Bunyi panjang (`dur`) mulai di ketukannya; bunyi pendek bagian terkerasnya yang jatuh di sana.
    const bed = s.dur !== undefined, at = (starts[i] + s.at) * beat, start = bed ? at : at - (c.top + 0.5) / 100, len = c.e[0].length;
    const [a, b] = bed ? [0, len] : [c.top - 2, c.top + 10], [ma, mb] = bed ? [start * 100, start * 100 + len] : [at * 100 - 35, at * 100 + 35];
    const mine = CENTERS.map((_, k) => lv(bed ? busy(c!.e[k + 1]) : avg(c!.e[k + 1], a, b))), other = CENTERS.map((_, k) => lv(avg(bus[k + 1], ma, mb)));
    // Nada rendah yang keras ikut menutupi nada di atasnya.
    const mask = other.map((x, k) => Math.max(x, (other[k - 1] ?? -99) - 11, (other[k - 2] ?? -99) - 22, (other[k + 1] ?? -99) - 24, -58));
    let gain = s.over - (loud(mine) - Math.max(-42, loud(other)));
    const clear = () => Math.max(...mine.map((x, k) => x + gain - mask[k]));
    if (!bed && clear() < 5) gain += Math.min(4, 5 - clear());
    // Nada yang kosong di musik cepat terasa tajam, jadi ada batasnya.
    gain -= Math.max(0, clear() - (bed ? 9 : 15 + Math.max(0, s.over - 3)));
    // Batas puncak, dan batas lompatan antarsampel (0,25; satu kanal saja 0,36) supaya klik dan percikan tidak menusuk telinga.
    const want = gain, cap = Math.min((bed ? -8 : -2.5) - c.peak, lv(0.25 ** 2) - c.edge);
    gain = s.db !== undefined ? s.db - c.peak : Math.min(want, cap);
    add(fx, c.a, start, dB(gain), s.pan);
    report.push({ scene: script.scenes[i].id, name: s.name, at: +s.at.toFixed(2), sec: +at.toFixed(2), puncak: +(gain + c.peak).toFixed(1), over: s.over, jadi: +(loud(mine) + gain - Math.max(-42, loud(other))).toFixed(1), menonjol: +clear().toFixed(1), kurang: s.db === undefined ? +Math.max(0, want - cap).toFixed(1) : 0, detik: +(start + (bed ? 0 : c.top / 100)).toFixed(3) });
  }
  writeFileSync(join(outDir, "sfx.json"), "[\n" + report.map((x) => JSON.stringify(x)).join(",\n") + "\n]\n");

  // 4. Gabung, tulis, ukur, lalu naikkan ke target.
  const write = async (name: string, parts: Stereo[]) => {
    const inter = new Float32Array(N * 2);
    for (const p of parts) for (let i = 0; i < N; i++) { inter[2 * i] += p[0][i]; inter[2 * i + 1] += p[1][i]; }
    const path = join(outDir, name);
    await new Promise<void>((ok, fail) => {
      const p = spawn(FFMPEG, ["-y", "-v", "error", "-f", "f32le", "-ar", "48000", "-ac", "2", "-i", "-", "-c:a", "pcm_f32le", path], { stdio: ["pipe", "ignore", "inherit"] });
      p.on("close", (c) => (c === 0 ? ok() : fail(new Error(`Gagal menulis ${name}`))));
      p.stdin.end(Buffer.from(inter.buffer));
    });
    return path;
  };
  await write("musik.wav", [music]); await write("rekaman.wav", [voice]); await write("sfx.wav", [fx]);
  const raw = await write("campuran-mentah.wav", [music, voice, fx]);
  const first = await loudness(raw);
  const out = join(outDir, "campuran.wav");
  let gain = -14 - first.lufs;
  for (let pass = 0; pass < 2; pass++) {
    await run(FFMPEG, ["-y", "-v", "error", "-i", raw, "-af",
      `volume=${gain.toFixed(2)}dB,aresample=192000,alimiter=limit=${dB(-1.3).toFixed(4)}:attack=4:release=80:level=false,aresample=48000`,
      "-c:a", "pcm_s24le", out]);
    const m1 = await loudness(out);
    if (Math.abs(m1.lufs + 14) < 0.15 || pass === 1) {
      log.info(`Suara: ${m1.lufs.toFixed(1)} LUFS, puncak ${m1.peak.toFixed(1)} dBTP, rentang ${m1.lra.toFixed(1)} LU (gain ${gain.toFixed(1)} dB)`);
      return { path: out, ...m1 };
    }
    gain += -14 - m1.lufs;
  }
  throw new Error("Tidak tercapai");
}

export async function loudness(path: string) {
  if (!existsSync(path)) throw new Error(`${path} tidak ada`);
  const o = await run(FFMPEG, ["-hide_banner", "-nostats", "-i", path, "-vn", "-af", "ebur128=peak=true", "-f", "null", "-"]);
  const s = o.slice(o.lastIndexOf("Summary:"));
  const f = (re: RegExp) => Number(s.match(re)?.[1] ?? NaN);
  return { lufs: f(/I:\s+(-?[\d.]+) LUFS/), lra: f(/LRA:\s+(-?[\d.]+) LU/), peak: f(/Peak:\s+(-?[\d.]+) dBFS/) };
}

export const AUDIO_DIR = join(CACHE, "suara");
