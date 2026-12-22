import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { LineT } from "../skrip";
import { C, SANS, SERIF, inOut, outCubic, outExpo, ramp } from "./tema";
import { TATA, VH, VW, type VLayout, type Tata } from "./vertikal";
import { yearValue, type YearInfo } from "./Teks";

const shadow = "0 2px 30px rgba(0,0,0,.72), 0 1px 4px rgba(0,0,0,.5)";

/** Kata demi kata naik dari bawah; `every` dan `dur` dalam bingkai. */
const Kata: React.FC<{ text: string; f: number; every: number; dur: number; rise?: number }> = ({ text, f, every, dur, rise = 0.34 }) => (
  <>
    {text.split(" ").map((w, i) => {
      const k = ramp(f, i * every, i * every + dur, 0, 1, outExpo);
      return (
        <React.Fragment key={i}>
          <span style={{ display: "inline-block", opacity: ramp(f, i * every, i * every + Math.max(4, dur * 0.6)), transform: `translateY(${(1 - k) * rise}em)` }}>{w}</span>{" "}
        </React.Fragment>
      );
    })}
  </>
);

const Tahun: React.FC<{ line: LineT; f: number; info: YearInfo; t: Tata; layout: VLayout }> = ({ line, f, info, t, layout }) => {
  const y = yearValue(line.text);
  const base: React.CSSProperties = {
    position: "absolute", left: t.M - 4, top: t.yearTop, fontFamily: SANS, fontWeight: 300, fontSize: t.yearSize,
    lineHeight: 1, letterSpacing: "-0.02em", color: C.text, textShadow: shadow, whiteSpace: "nowrap",
  };
  if (!y) return <div style={{ ...base, opacity: ramp(f, 0, layout === "vertikal-cepat" ? 6 : 14) }}>{line.text}</div>;
  const k = info.from === null || !info.roll ? 1 : ramp(f, 0, info.roll, 0, 1, outCubic);
  const n = info.from === null ? y.n : Math.round(info.from + (y.n - info.from) * k);
  const digits = y.comma ? n.toLocaleString("en-US") : String(n);
  return (
    <div style={{ ...base, opacity: info.roll ? ramp(f, 0, 4) : 1, display: "flex", alignItems: "baseline" }}>
      <span>{digits}</span>
      {y.unit ? <span style={{ fontSize: t.yearSize * t.yearUnit, letterSpacing: 0, marginLeft: 18, color: C.soft }}>{y.unit}</span> : null}
    </div>
  );
};

export const TeksVert: React.FC<{ line: LineT; frames: number; year?: YearInfo; above?: string; layout: VLayout }> = ({ line, frames, year, above, layout }) => {
  const f = useCurrentFrame(), t: Tata = TATA[layout === "vertikal-cepat" ? "cepat" : "bingkai"], cepat = layout === "vertikal-cepat";
  const out = ramp(f, frames - (cepat ? 3 : 14), frames - 0.5, 1, 0);
  const every = cepat ? 1.5 : 2.0, dur = cepat ? 8 : 11;
  const block = (style: React.CSSProperties, children: React.ReactNode) => (
    <div style={{ position: "absolute", left: t.M, color: C.text, textShadow: shadow, opacity: out, ...style }}>{children}</div>
  );
  switch (line.kind) {
    case "year":
      return <div style={{ opacity: line.until - line.at < 4 ? 1 : out }}><Tahun line={line} f={f} info={year ?? { from: null, roll: 0 }} t={t} layout={layout} /></div>;
    case "say":
      return block({ top: t.sayTop, width: t.sayWidth, fontFamily: SERIF, fontWeight: 500, fontSize: t.saySize, lineHeight: 1.14, letterSpacing: "-0.005em", textWrap: "balance" }, <Kata text={line.text} f={f} every={every} dur={dur} />);
    case "note":
      // Gaya cepat: posisi tetap (teks di atasnya paling banyak dua baris). Gaya bingkai: mengikuti kalimat di atasnya.
      return block({ top: t.noteTop, width: t.sayWidth }, (
        <>
          {!cepat && above ? <div style={{ visibility: "hidden", fontFamily: SERIF, fontWeight: 500, fontSize: t.saySize, lineHeight: 1.14 }}>{above}</div> : null}
          {!cepat && !above ? <div style={{ height: t.saySize * 1.2 }} /> : null}
          <div style={{ fontFamily: SANS, fontWeight: 400, fontSize: t.noteSize, lineHeight: 1.3, color: C.soft, opacity: ramp(f, 0, 12) }}>{line.text}</div>
        </>
      ));
    case "quote":
      return block({ top: t.quoteTop, width: t.sayWidth, fontFamily: SERIF, fontWeight: 400, fontStyle: "italic", fontSize: t.quoteSize, lineHeight: 1.13, textWrap: "balance" }, (
        <>
          {above ? <div style={{ visibility: "hidden", marginBottom: 18 }}>{above}</div> : null}
          <Kata text={line.text} f={f} every={every * 0.8} dur={dur * 0.9} rise={0.2} />
          {line.by ? <div style={{ fontFamily: SANS, fontStyle: "normal", fontSize: 27, color: C.soft, marginTop: 14, opacity: ramp(f, 3, 14) }}>{line.by}</div> : null}
        </>
      ));
    case "center":
    case "word":
      return (
        <div style={{ position: "absolute", left: t.M, top: t.wordTop, width: VW - 2 * t.M, color: C.text, textShadow: shadow, opacity: line.until - line.at > 3.9 ? out : 1 }}>
          <div style={{ fontFamily: SERIF, fontWeight: 500, fontSize: t.wordSize, lineHeight: 1.06, letterSpacing: "-0.015em", textWrap: "balance" }}>
            <Kata text={line.text} f={f} every={every * 1.1} dur={dur} rise={0.2} />
          </div>
          {line.by ? <div style={{ marginTop: 16, fontFamily: SANS, fontSize: 30, color: C.soft, opacity: ramp(f, 4, 14) }}>{line.by}</div> : null}
        </div>
      );
    case "title":
      return (
        <AbsoluteFill style={{ alignItems: "flex-start", justifyContent: "flex-start", paddingLeft: t.M, paddingTop: t.titleTop, opacity: out }}>
          {line.text.split("|").map((l, i) => (
            <div key={i} style={{ fontFamily: SERIF, fontWeight: 500, fontSize: t.titleSize, lineHeight: 0.98, letterSpacing: "-0.022em", color: C.text, textShadow: shadow }}>
              <Kata text={l} f={f - i * 4} every={every * 1.2} dur={dur * 1.2} rise={0.14} />
            </div>
          ))}
        </AbsoluteFill>
      );
    case "kicker":
      return (
        <div style={{ position: "absolute", left: t.M, top: t.kickerTop, fontFamily: SANS, fontWeight: 400, fontSize: t.kickerSize, color: C.soft, textShadow: shadow, opacity: ramp(f, 0, 14, 0, 1, inOut) }}>{line.text}</div>
      );
    case "credits":
      return (
        <AbsoluteFill style={{ alignItems: "center", justifyContent: "flex-start", paddingTop: t.creditsTop, opacity: ramp(f, frames - 20, frames, 1, 0) }}>
          {line.text.split("|").map((l, i) => (
            <div key={i} style={{ fontFamily: i ? SANS : SERIF, fontWeight: i ? 400 : 500, fontSize: i ? t.creditsSize : t.creditsHead, lineHeight: 1.25, width: VW - 2 * 120, textAlign: "center", textWrap: "balance", color: i ? C.soft : C.text, marginBottom: i ? 12 : 32, textShadow: shadow, opacity: ramp(f, i * 10, i * 10 + 16) }}>{l}</div>
          ))}
        </AbsoluteFill>
      );
  }
};

/** Garis kemajuan: 20 penemuan, yang sedang tampil menyala. */
export const Kemajuan: React.FC<{ no: number; total: number; frames: number }> = ({ no, total, frames }) => {
  const f = useCurrentFrame(), k = ramp(f, 0, 10, 0, 1, outExpo);
  return (
    <div style={{ position: "absolute", left: TATA.cepat.M, top: TATA.cepat.progressTop, display: "flex", alignItems: "flex-end", gap: 9, opacity: ramp(f, 0, 4, 0.55, 1) * ramp(f, frames - 3, frames, 1, 0.85) }}>
      {Array.from({ length: total }, (_, i) => {
        const on = i + 1 === no, was = i + 1 < no;
        return <div key={i} style={{ width: 26, height: on ? 6 + 12 * k : 6, borderRadius: 2, background: on ? C.ember : was ? "rgba(245,239,227,.62)" : "rgba(245,239,227,.22)" }} />;
      })}
    </div>
  );
};

export const TagVert: React.FC<{ text: string; frames: number; layout: VLayout }> = ({ text, frames, layout }) => {
  const f = useCurrentFrame(), t = TATA[layout === "vertikal-cepat" ? "cepat" : "bingkai"];
  return (
    <div style={{
      position: "absolute", left: t.M, top: t.tagTop, whiteSpace: "nowrap", fontFamily: SANS, fontWeight: 400, fontSize: t.tagSize,
      letterSpacing: ".02em", color: "rgba(245,239,227,.72)",
      textShadow: "0 1px 10px rgba(0,0,0,.95), 0 0 3px rgba(0,0,0,.7)",
      opacity: Math.min(ramp(f, 2, 10), ramp(f, frames - 4, frames, 1, 0)),
    }}>{text}</div>
  );
};

export const GarisHalus: React.FC = () => (
  <>
    <div style={{ position: "absolute", left: TATA.bingkai.M, top: TATA.bingkai.ruleTop, width: VW - 2 * TATA.bingkai.M, height: 1, background: "rgba(245,239,227,.16)" }} />
    <div style={{ position: "absolute", left: TATA.bingkai.M, top: TATA.bingkai.ruleBottom, width: VW - 2 * TATA.bingkai.M, height: 1, background: "rgba(245,239,227,.16)" }} />
  </>
);

export { VH };
