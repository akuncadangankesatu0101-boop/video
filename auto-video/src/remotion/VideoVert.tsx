import React from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { beatsToFrame, sceneStarts, type LineT, type RenderData } from "../skrip";
import { GambarVert } from "./GambarVert";
import { GarisHalus, Kemajuan, TagVert, TeksVert } from "./TeksVert";
import { yearValue, type YearInfo } from "./Teks";
import { C } from "./tema";
import { VH, VW, type VLayout } from "./vertikal";

/** Dua gaya Shorts: irama cepat tanpa jeda, atau pita 16:9 yang tenang. */
export const VideoVert: React.FC<{ data: RenderData }> = ({ data }) => {
  const { script } = data, { bpm, fps } = script.metadata;
  const layout = (script.metadata.layout === "film" ? "vertikal-cepat" : script.metadata.layout) as VLayout;
  const starts = sceneStarts(script), beatFrames = (60 * fps) / bpm, F = (b: number) => beatsToFrame(b, bpm, fps);
  const total = Math.max(0, ...script.scenes.map((s) => s.no ?? 0));

  // Tahun bergulir dari tahun sebelumnya, sama seperti di film.
  const years = new Map<LineT, YearInfo>();
  let prev: { n: number; unit: string } | null = null;
  for (const sc of script.scenes) {
    let first = true;
    for (const t of sc.templateData.text) if (t.kind === "year") {
      const y = yearValue(t.text);
      if (!y) { years.set(t, { from: null, roll: 0 }); continue; }
      const from = !prev ? 0 : prev.unit === y.unit ? prev.n : y.unit === "BCE" ? 9000 : 1;
      // Gaya cepat: tahun langsung tampil (angka yang bergulir terbaca seperti tahun yang salah
      // di potongan sependek ini); gaya bingkai: bergulir pelan dari tahun sebelumnya.
      const roll = 0;
      years.set(t, from === y.n || !roll ? { from: null, roll: 0 } : { from, roll });
      if (!first) years.set(t, { from: null, roll: 0 });
      prev = y; first = false;
    }
  }

  return (
    <AbsoluteFill style={{ background: C.bg, width: VW, height: VH }}>
      {layout === "vertikal-bingkai" ? <GarisHalus /> : null}
      {script.scenes.map((sc, i) => {
        const s0 = F(starts[i]), s1 = F(starts[i] + sc.beats), at = (b: number) => F(starts[i] + b) - s0;
        const { shots, text } = sc.templateData;
        const tags: { text: string; a: number; b: number }[] = [];
        for (const sh of shots) if (sh.tag) {
          const last = tags[tags.length - 1], a = at(sh.at), b = Math.min(s1 - s0, at(sh.at + sh.beats));
          if (last && last.text === sh.tag && a <= last.b + 1) last.b = b;
          else { if (last && last.b > a) last.b = a; tags.push({ text: sh.tag, a, b }); }
        }
        return (
          <Sequence key={sc.id} name={sc.id} from={s0} durationInFrames={Math.max(1, s1 - s0)}>
            {shots.map((sh, k) => {
              const a = at(sh.at), b = Math.min(s1 - s0, at(sh.at + sh.beats));
              return sh.black
                ? <Sequence key={k} from={a} durationInFrames={Math.max(1, b - a)}><AbsoluteFill style={{ background: "#050403" }} /></Sequence>
                : <Sequence key={k} from={a} durationInFrames={Math.max(1, b - a)}><GambarVert shot={sh} scene={sc} data={data} frames={b - a} beatFrames={beatFrames} layout={layout} /></Sequence>;
            })}
            {tags.map((t, k) => <Sequence key={`t${k}`} from={t.a} durationInFrames={Math.max(1, t.b - t.a)}><TagVert text={t.text} frames={t.b - t.a} layout={layout} /></Sequence>)}
            {text.map((t, k) => {
              const a = at(t.at), b = at(t.until);
              const base = t.kind === "note" ? "say" : t.under ? "quote" : null;
              const say = base ? [...text].reverse().find((x) => x !== t && x.kind === base && x.at <= t.at && x.until > t.at) : undefined;
              return (
                <Sequence key={`l${k}`} from={a} durationInFrames={Math.max(1, b - a)}>
                  <TeksVert line={t} frames={b - a} year={years.get(t)} above={say?.text} layout={layout} />
                </Sequence>
              );
            })}
            {layout === "vertikal-cepat" && sc.progress && sc.no ? <Sequence from={0} durationInFrames={Math.max(1, s1 - s0)}><Kemajuan no={sc.no} total={total} frames={s1 - s0} /></Sequence> : null}
          </Sequence>
        );
      })}
    </AbsoluteFill>
  );
};
