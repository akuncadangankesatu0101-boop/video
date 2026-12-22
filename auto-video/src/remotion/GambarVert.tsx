import React from "react";
import { AbsoluteFill, Img, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import type { RenderData, SceneT, ShotT } from "../skrip";
import { C, FPS, inOut, ramp } from "./tema";
import { TATA, VH, VW, type VLayout } from "./vertikal";

const EASE = { linear: (x: number) => x, out: (x: number) => 1 - Math.pow(1 - x, 3), inout: inOut };

/** Isi gambar ke dalam kotak: cover = penuhi (boleh terpotong), contain = utuh di tengah. */
function fit(mw: number, mh: number, box: { w: number; h: number }, x: number, y: number, z: number, mode: "cover" | "contain") {
  const s = (mode === "cover" ? Math.max : Math.min)(box.w / mw, box.h / mh) * z;
  const w = mw * s, h = mh * s;
  // Koordinat dihitung dari pojok kotak, karena kotaknya sudah diletakkan di posisinya sendiri.
  if (mode === "contain") return { width: w, height: h, tx: (box.w - w) / 2, ty: (box.h - h) / 2 };
  const tx = Math.min(0, Math.max(box.w - w, box.w / 2 - x * w));
  const ty = Math.min(0, Math.max(box.h - h, box.h / 2 - y * h));
  return { width: w, height: h, tx, ty };
}

const shadeBottom = (a: number) =>
  `linear-gradient(0deg, rgba(8,7,6,${a}) 0%, rgba(8,7,6,${a * 0.94}) 22%, rgba(8,7,6,${a * 0.4}) 46%, rgba(8,7,6,0) 64%)`;

export const GambarVert: React.FC<{ shot: ShotT; scene: SceneT; data: RenderData; frames: number; beatFrames: number; layout: VLayout }> = ({
  shot, scene, data, frames, beatFrames, layout,
}) => {
  const f = useCurrentFrame();
  const t = frames > 1 ? Math.min(1, f / (frames - 1)) : 0;
  const cepat = layout === "vertikal-cepat";
  const fi = shot.fadeIn * beatFrames, fo = shot.fadeOut * beatFrames;
  const opacity = Math.min(fi ? ramp(f, 0, fi, 0, 1, inOut) : 1, fo ? ramp(f, frames - fo, frames, 1, 0, inOut) : 1);

  const card = cepat ? TATA.cepat.card : TATA.bingkai.card, win = TATA.bingkai.win;
  const box = shot.frame === "card" ? { x: card.x, y: card.y, w: card.w, h: card.h }
    : shot.frame === "window" || (!cepat && shot.frame === "full") ? { x: 0, y: win.y, w: VW, h: win.h }
    : { x: 0, y: 0, w: VW, h: VH };
  const mode: "cover" | "contain" = shot.frame === "card" ? "contain" : "cover";

  const [a0, b0] = shot.cam ?? [[0.5, 0.5, 1], [0.5, 0.5, 1.05]];
  const e = EASE[shot.ease](t), k = (i: number) => a0[i] + (b0[i] - a0[i]) * e;
  const z = a0[2] * Math.pow(b0[2] / a0[2], e);

  let inner: React.ReactNode = null;
  if (shot.clip || shot.photo) {
    const id = shot.clip ? `clip:${shot.clip}` : `photo:${shot.photo}`;
    const media = data.media[id];
    if (!media) throw new Error(`Media ${id} tidak ada`);
    const p = fit(media.w, media.h, box, k(0), k(1), z, mode);
    const style: React.CSSProperties = {
      position: "absolute", left: 0, top: 0, width: media.w, height: media.h, maxWidth: "none",
      transformOrigin: "0 0", transform: `translate3d(${p.tx}px, ${p.ty}px, 0) scale(${p.width / media.w})`,
      willChange: "transform",
      filter: shot.frame === "card" ? "drop-shadow(0 26px 60px rgba(0,0,0,.75))" : shot.look === "bulb" ? bulbFilter(f) : undefined,
    };
    inner = shot.clip
      ? <OffthreadVideo src={staticFile(media.src)} muted trimBefore={Math.round(shot.from * FPS)} style={style} />
      : <Img src={staticFile(media.src)} style={style} />;
  } else if (shot.wave === "gw") {
    inner = <Gelombang data={data} scene={scene} shot={shot} frames={frames} beatFrames={beatFrames} box={box} />;
  }

  return (
    <AbsoluteFill style={{ opacity }}>
      <AbsoluteFill style={{ background: shot.frame === "card" ? "#070605" : C.bg }} />
      <div style={{ position: "absolute", overflow: "hidden", left: box.x, top: box.y, width: box.w, height: box.h, transform: shot.flip ? "scaleX(-1)" : undefined }}>
        {inner}
      </div>
      {cepat && shot.frame !== "card" ? <AbsoluteFill style={{ background: shadeBottom(0.94) }} /> : null}
      {shot.dim ? <AbsoluteFill style={{ background: `rgba(6,5,4,${shot.dim})` }} /> : null}
      {shot.flash ? <AbsoluteFill style={{ background: "#fff4e0", opacity: shot.flash * Math.exp(-f / 2.4) }} /> : null}
    </AbsoluteFill>
  );
};

const bulbFilter = (f: number) => {
  const on = [0.12, 0.7, 0.2, 0.16, 0.86, 0.5, 0.95, 0.72, 1][Math.min(8, Math.floor(f / 1.5))];
  return `brightness(${(0.1 + 0.92 * on).toFixed(3)}) sepia(.28) saturate(1.25)`;
};

/** Dua jejak detektor LIGO asli, membentang di pita; garis gading menandai saat bunyinya terdengar. */
const Gelombang: React.FC<{ data: RenderData; scene: SceneT; shot: ShotT; frames: number; beatFrames: number; box: { x: number; y: number; w: number; h: number } }> = ({
  data, scene, shot, frames, beatFrames, box,
}) => {
  const f = useCurrentFrame();
  const spb = 60 / data.script.metadata.bpm, total = scene.beats * spb, now = (f / Math.max(1, frames)) * total;
  const rec = scene.recordings[0], peak = rec ? rec.at * spb + rec.from + 2 : total / 2;
  const on = Math.min(1, Math.max(0, 1 - Math.abs(now - peak) / 1.15));
  const trace = (v: number[], cy: number, key: string) => (
    <polyline key={key} fill="none" stroke={C.text} strokeWidth={2.2} strokeLinejoin="round" opacity={0.72}
      points={v.map((y, i) => `${((i / (v.length - 1)) * box.w).toFixed(1)},${(cy + y * box.h * 0.15).toFixed(1)}`).join(" ")} />
  );
  return (
    <AbsoluteFill style={{ background: "#080706" }}>
      <svg width={box.w} height={box.h} style={{ position: "absolute", left: 0, top: 0 }}>
        {trace(data.waves.H1, box.h * 0.34, "h1")}
        {trace(data.waves.L1, box.h * 0.66, "l1")}
        <line x1={box.w * (now / total)} x2={box.w * (now / total)} y1={0} y2={box.h} stroke={C.ember} strokeWidth={2} opacity={0.55} />
        <circle cx={box.w * (peak / total)} cy={box.h * 0.34} r={26} fill="none" stroke={C.ember} strokeWidth={2} opacity={0.75 * on} />
      </svg>
      <div style={{ position: "absolute", left: 34, top: 26, fontFamily: "Jost", fontSize: 22, letterSpacing: ".08em", color: "rgba(245,239,227,.62)" }}>
        GW150914 · HANFORD &amp; LIVINGSTON
      </div>
    </AbsoluteFill>
  );
};
