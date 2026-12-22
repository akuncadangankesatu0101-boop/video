import React from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { LineT } from "../skrip";
import { C, H, M, SANS, SERIF, W, inOut, outCubic, outExpo, ramp } from "./tema";

const YEAR_TOP = 548, SAY_TOP = 712;
const shadow = "0 2px 26px rgba(0,0,0,.6), 0 1px 3px rgba(0,0,0,.45)";

const SAY: React.CSSProperties = { fontFamily: SERIF, fontWeight: 500, fontSize: 65, lineHeight: 1.1, letterSpacing: "-0.005em", textWrap: "balance" };

/** Kata demi kata, naik sedikit dari bawah. */
const Kata: React.FC<{ text: string; f: number; every?: number; dur?: number; rise?: number }> = ({ text, f, every = 1.7, dur = 15, rise = 0.42 }) => (
  <>
    {text.split(" ").map((w, i) => {
      const k = ramp(f, i * every, i * every + dur, 0, 1, outExpo);
      return <React.Fragment key={i}><span style={{ display: "inline-block", opacity: ramp(f, i * every, i * every + 7), transform: `translateY(${(1 - k) * rise}em)` }}>{w}</span>{" "}</React.Fragment>;
    })}
  </>
);

export interface YearInfo { from: number | null; roll: number }
const split = (t: string) => { const m = t.match(/^([\d,]+)\s*(.*)$/); return m ? { n: Number(m[1].replace(/,/g, "")), unit: m[2], comma: m[1].includes(",") } : null; };
export const yearValue = (t: string) => split(t);

const Tahun: React.FC<{ line: LineT; f: number; info: YearInfo }> = ({ line, f, info }) => {
  const y = split(line.text);
  const base: React.CSSProperties = { position: "absolute", left: M - 6, top: YEAR_TOP, fontFamily: SANS, fontWeight: 300, fontSize: 152, lineHeight: 1, letterSpacing: "-0.02em", color: C.text, textShadow: shadow, whiteSpace: "nowrap" };
  if (!y) return <div style={{ ...base, left: M - 2, opacity: ramp(f, 0, 9) }}>{line.text}</div>;
  const k = info.from === null || !info.roll ? 1 : ramp(f, 0, info.roll, 0, 1, outCubic);
  const n = info.from === null ? y.n : Math.round(info.from + (y.n - info.from) * k);
  const digits = y.comma ? n.toLocaleString("en-US") : String(n);
  return (
    <div style={{ ...base, opacity: info.roll ? ramp(f, 0, 5) : 1, display: "flex", alignItems: "baseline" }}>
      {/* Lebar angka dibuat tetap supaya tidak bergoyang saat bergulir. */}
      {[...digits].map((d, i) => <span key={i} style={{ display: "inline-block", width: d === "," ? "0.24em" : d === "1" && k === 1 ? undefined : k === 1 ? undefined : "0.58em", textAlign: "center" }}>{d}</span>)}
      {y.unit ? <span style={{ fontSize: 60, letterSpacing: "0", marginLeft: 22, color: C.soft }}>{y.unit}</span> : null}
    </div>
  );
};

const Angka: React.FC<{ line: LineT; f: number; atBeat: number; beatFrames: number }> = ({ line, f, atBeat, beatFrames }) => {
  const beat = atBeat + f / beatFrames, st = line.steps ?? [[atBeat, 1]];
  let v = st[0][1];
  for (let i = 1; i < st.length; i++) if (beat >= st[i][0]) {
    const k = ramp(beat, st[i][0], st[i][0] + 1.7, 0, 1, outCubic), a = Math.log(st[i - 1][1]), b = Math.log(st[i][1]);
    v = k >= 1 ? st[i][1] : Math.exp(a + (b - a) * k);
  }
  const text = Math.round(v).toLocaleString("en-US"), [one, many] = line.text.split("|");
  return (
    <div style={{ position: "absolute", left: M - 3, top: SAY_TOP + 2, color: C.ember, textShadow: shadow, whiteSpace: "nowrap", opacity: ramp(f, 0, 7) }}>
      <div style={{ fontFamily: SANS, fontWeight: 400, fontSize: 104, lineHeight: 1, letterSpacing: "-0.01em", display: "flex" }}>
        {[...text].map((d, i) => <span key={i} style={{ display: "inline-block", width: d === "," ? "0.25em" : "0.57em", textAlign: "center" }}>{d}</span>)}
      </div>
      <div style={{ fontFamily: SERIF, fontWeight: 500, fontSize: 60, lineHeight: 1.1, color: C.text, marginTop: 6 }}>{Math.round(v) === 1 ? one : many ?? one}</div>
    </div>
  );
};

/** Baris teks, dengan `f` dihitung sejak baris itu muncul. */
export const Teks: React.FC<{ line: LineT; frames: number; beatFrames: number; atBeat: number; year?: YearInfo; above?: string; wide: number }> = ({ line, frames, beatFrames, atBeat, year, above, wide }) => {
  const f = useCurrentFrame();
  const out = ramp(f, frames - 6, frames - 0.5, 1, 0);
  const block = (style: React.CSSProperties, children: React.ReactNode) => (
    <div style={{ position: "absolute", left: M, color: C.text, textShadow: shadow, opacity: out, ...style }}>{children}</div>
  );
  switch (line.kind) {
    case "year": return <div style={{ opacity: line.until - line.at < 5 ? 1 : out }}><Tahun line={line} f={f} info={year ?? { from: null, roll: 0 }} /></div>;
    case "counter": return <div style={{ opacity: out }}><Angka line={line} f={f} atBeat={atBeat} beatFrames={beatFrames} /></div>;
    case "say": return block({ top: SAY_TOP, width: wide, ...SAY }, <Kata text={line.text} f={f} />);
    // Kalimat di atasnya ikut ditata (tak terlihat) supaya catatan selalu tepat di bawahnya.
    case "note": return block({ top: SAY_TOP, width: wide }, (
      <>
        {above ? <div style={{ ...SAY, visibility: "hidden" }}>{above}</div> : <div style={{ height: 186 }} />}
        <div style={{ marginTop: 20, fontFamily: SANS, fontWeight: 400, fontSize: 32, lineHeight: 1.25, color: C.soft, opacity: ramp(f, 0, 12) }}>{line.text}</div>
      </>
    ));
    case "quote": return block({ top: SAY_TOP, width: wide, fontFamily: SERIF, fontWeight: 400, fontStyle: "italic", fontSize: 66, lineHeight: 1.1, textWrap: "balance" }, (
      <>
        {above ? <div style={{ visibility: "hidden", marginBottom: 30 }}>{above}<div style={{ fontFamily: SANS, fontSize: 30, marginTop: 16 }}>.</div></div> : null}
        <Kata text={line.text} f={f} every={0.8} dur={9} rise={0.2} />
        {line.by ? <div style={{ fontFamily: SANS, fontStyle: "normal", fontSize: 30, color: C.soft, marginTop: 16, opacity: ramp(f, 2, 10) }}>{line.by}</div> : null}
      </>
    ));
    case "word": return (
      <div style={{ position: "absolute", left: M, bottom: 132, width: W - 2 * M, color: C.text, textShadow: shadow, opacity: line.until - line.at > 3.9 ? out : 1 }}>
        <div style={{ fontFamily: SERIF, fontWeight: 500, fontSize: 122, lineHeight: 1.02, letterSpacing: "-0.015em" }}><Kata text={line.text} f={f} every={1.2} dur={10} rise={0.22} /></div>
        <div style={{ height: 46, marginTop: 14, fontFamily: SANS, fontSize: 36, color: C.soft, opacity: ramp(f, 4, 12) }}>{line.by ?? ""}</div>
      </div>
    );
    case "center": return (
      <AbsoluteFill style={{ justifyContent: "flex-end", alignItems: "center", paddingBottom: 170, opacity: out }}>
        <div style={{ fontFamily: SERIF, fontStyle: "italic", fontSize: 92, lineHeight: 1.05, color: C.text, textShadow: shadow }}><Kata text={line.text} f={f} every={1} dur={9} rise={0.2} /></div>
      </AbsoluteFill>
    );
    case "count": {
      const k = ramp(f, 0, 9, 0, 1, outExpo);
      return (
        <AbsoluteFill style={{ justifyContent: "center", alignItems: "center" }}>
          <div style={{ fontFamily: SANS, fontWeight: 300, fontSize: 640, lineHeight: 0.8, letterSpacing: "-0.04em", color: C.text, textShadow: "0 0 80px rgba(0,0,0,.55)", opacity: ramp(f, 0, 2), transform: `scale(${1.1 - 0.1 * k - 0.0009 * f})` }}>{line.text}</div>
        </AbsoluteFill>
      );
    }
    case "title": return (
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: out, paddingBottom: 90 }}>
        {line.text.split("|").map((l, i) => (
          <div key={i} style={{ fontFamily: SERIF, fontWeight: 500, fontSize: 196, lineHeight: 0.99, letterSpacing: "-0.022em", color: C.text, textShadow: "0 4px 60px rgba(0,0,0,.55)", transform: `scale(${1 + 0.0004 * f})` }}>
            <Kata text={l} f={f - i * 4} every={1.4} dur={13} rise={0.16} />
          </div>
        ))}
      </AbsoluteFill>
    );
    case "kicker": return (
      <div style={{ position: "absolute", left: 0, width: W, top: H / 2 + 196, textAlign: "center", fontFamily: SANS, fontWeight: 400, fontSize: 48, color: C.text, textShadow: shadow, opacity: Math.min(out, ramp(f, 0, 14, 0, 0.92, inOut)) }}>{line.text}</div>
    );
    case "credits": return (
      <AbsoluteFill style={{ alignItems: "center", justifyContent: "center", opacity: ramp(f, frames - 22, frames, 1, 0) }}>
        {line.text.split("|").map((l, i) => (
          <div key={i} style={{ fontFamily: i ? SANS : SERIF, fontWeight: i ? 400 : 500, fontSize: i ? 35 : 58, lineHeight: 1.2, maxWidth: 1250, textAlign: "center", textWrap: "balance", color: i ? C.soft : C.text, marginBottom: i ? 14 : 44, textShadow: shadow, opacity: ramp(f, i * 12, i * 12 + 18) }}>{l}</div>
        ))}
      </AbsoluteFill>
    );
  }
};

/** Garis waktu: 20 penemuan, yang sedang tampil disorot. */
export const Garis: React.FC<{ no: number; label: string; frames: number; total?: number }> = ({ no, label, frames, total = 20 }) => {
  const f = useCurrentFrame(), k = ramp(f, 0, 12, 0, 1, outExpo), o = Math.min(ramp(f, 0, 6, 0.25, 1), 1);
  return (
    <div style={{ position: "absolute", left: M, bottom: 62, height: 34, display: "flex", alignItems: "center", opacity: o * ramp(f, frames - 3, frames, 1, 0.9) }}>
      {Array.from({ length: total }, (_, i) => {
        const on = i + 1 === no, was = i + 1 === no - 1;
        const h = on ? 13 + 19 * k : was ? 32 - 19 * k : 13;
        return <div key={i} style={{ width: on ? 4 : 3, height: h, marginRight: 13, borderRadius: 2, background: on ? C.ember : i + 1 < no ? "rgba(245,239,227,.66)" : C.faint }} />;
      })}
      <div style={{ marginLeft: 16, fontFamily: SANS, fontWeight: 500, fontSize: 30, color: C.text, textShadow: shadow, whiteSpace: "nowrap" }}>{label}</div>
    </div>
  );
};

export const Sumber: React.FC<{ text: string; frames: number }> = ({ text, frames }) => {
  const f = useCurrentFrame();
  return (
    <div style={{
      position: "absolute", right: 14, bottom: 34, padding: "28px 70px", whiteSpace: "nowrap", opacity: Math.min(ramp(f, 2, 12), ramp(f, frames - 5, frames, 1, 0)),
      // Bayangan lembut supaya tetap terbaca di atas kertas terang.
      background: "radial-gradient(closest-side, rgba(8,7,6,.66) 0%, rgba(8,7,6,.5) 55%, rgba(8,7,6,0) 100%)",
      height: 34, lineHeight: "34px", boxSizing: "content-box", fontFamily: SANS, fontWeight: 400, fontSize: 25, color: "rgba(245,239,227,.86)", textShadow: "0 1px 10px rgba(0,0,0,.95), 0 0 3px rgba(0,0,0,.7)",
    }}>{text}</div>
  );
};
