import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { beatsToFrame, sceneStarts, type LineT, type RenderData, type SceneT } from "../skrip";
import { Gambar } from "./Gambar";
import { Garis, Sumber, Teks, yearValue, type YearInfo } from "./Teks";
import { C, M, W, loadFonts } from "./tema";
import { VideoVert } from "./VideoVert";

loadFonts();

/** Lebar kolom teks: sampai batas gambar di sebelah kanan. */
const textWidth = (sc: SceneT, at: number) => {
  const sh = [...sc.templateData.shots].reverse().find((s) => s.at <= at + 0.6 && at < s.at + s.beats) ?? sc.templateData.shots[0];
  if (sh.horse === "grid") return 480;
  if (sh.wave) return sh.wave === "gw" ? 520 : 640;
  if (sh.frame === "circle") return Math.min(860, W - (sh.w ?? 1040) - 70 - M + 60);
  if (sh.frame === "right") return Math.min(900, W - (sh.w ?? 1400) * 0.72 - M);
  return 960;
};

export const Video: React.FC<{ data: RenderData }> = ({ data }) => {
  if (data.script.metadata.layout !== "film") return <VideoVert data={data} />;
  const { script } = data, { bpm, fps } = script.metadata, starts = sceneStarts(script), beatFrames = (60 * fps) / bpm;
  const F = (b: number) => beatsToFrame(b, bpm, fps);
  // Tahun bergulir dari tahun sebelumnya.
  const years = new Map<LineT, YearInfo>();
  let prev: { n: number; unit: string } | null = null;
  for (const sc of script.scenes) {
    let first = true;
    for (const t of sc.templateData.text) if (t.kind === "year") {
      const y = yearValue(t.text);
      if (!y) { years.set(t, { from: null, roll: 0 }); continue; }
      const from = !prev ? 0 : prev.unit === y.unit ? prev.n : y.unit === "BCE" ? 9000 : 1;
      years.set(t, from === y.n ? { from: null, roll: 0 } : { from, roll: first ? 22 : 0 });
      if (!first) years.set(t, { from: null, roll: 0 });
      prev = y; first = false;
    }
  }
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {script.scenes.map((sc, i) => {
        const s0 = F(starts[i]), s1 = F(starts[i] + sc.beats), at = (b: number) => F(starts[i] + b) - s0;
        const { shots, text } = sc.templateData;
        // Keterangan sumber yang sama pada shot berurutan digabung agar tidak berkedip.
        const tags: { text: string; a: number; b: number }[] = [];
        for (const sh of shots) if (sh.tag) {
          const last = tags[tags.length - 1], a = at(sh.at), b = Math.min(s1 - s0, at(sh.at + sh.beats));
          if (last && last.text === sh.tag && a <= last.b + 1) last.b = b;
          else { if (last && last.b > a) last.b = a; tags.push({ text: sh.tag, a, b }); }
        }
        return (
          <Sequence key={sc.id} name={sc.id} from={s0} durationInFrames={s1 - s0}>
            {shots.map((sh, k) => {
              const a = at(sh.at), b = Math.min(s1 - s0, at(sh.at + sh.beats));
              return sh.black
                ? <Sequence key={k} from={a} durationInFrames={b - a}><AbsoluteFill style={{ background: "#050403" }} /></Sequence>
                : <Sequence key={k} from={a} durationInFrames={b - a}><Gambar shot={sh} scene={sc} data={data} frames={b - a} beatFrames={beatFrames} /></Sequence>;
            })}
            {tags.map((t, k) => <Sequence key={`t${k}`} from={t.a} durationInFrames={t.b - t.a}><Sumber text={t.text} frames={t.b - t.a} /></Sequence>)}
            {text.map((t, k) => {
              const a = at(t.at), b = at(t.until), wide = Math.max(textWidth(sc, t.at), t.under ? 1000 : 0);
              const base = t.kind === "note" ? "say" : t.under ? "quote" : null;
              const say = base ? [...text].reverse().find((x) => x !== t && x.kind === base && x.at <= t.at && x.until > t.at) : undefined;
              return (
                <Sequence key={`l${k}`} from={a} durationInFrames={b - a}>
                  <Teks line={t} frames={b - a} beatFrames={beatFrames} atBeat={t.at} year={years.get(t)} above={say?.text} wide={wide} />
                </Sequence>
              );
            })}
            {sc.progress && sc.no ? <Garis no={sc.no} label={sc.label ?? ""} frames={s1 - s0} /> : null}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
