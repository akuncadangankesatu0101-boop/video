import React from "react";
import { AbsoluteFill, Img, OffthreadVideo, staticFile, useCurrentFrame } from "remotion";
import type { RenderData, SceneT, ShotT } from "../skrip";
import { C, FPS, H, W, inOut, noise1, outExpo, ramp } from "./tema";
import { Kuda } from "./Kuda";
import { Gelombang1860, GelombangGravitasi } from "./Gelombang";

const EASE = { linear: (x: number) => x, out: outExpo, inout: inOut };

/** Letak gambar: titik (x, y) media jatuh di tengah bingkai, tanpa pernah memperlihatkan tepinya. */
function place(mw: number, mh: number, fw: number, fh: number, x: number, y: number, z: number) {
  const s = Math.max(fw / mw, fh / mh) * z, w = mw * s, h = mh * s;
  return { width: w, height: h, tx: Math.min(0, Math.max(fw - w, fw / 2 - x * w)), ty: Math.min(0, Math.max(fh - h, fh / 2 - y * h)) };
}

const RIGHT_FADE = "linear-gradient(90deg, transparent 0%, rgba(0,0,0,.12) 9%, rgba(0,0,0,.55) 24%, #000 42%)";
const LENS = "radial-gradient(circle closest-side, #000 93%, transparent 99.4%)";

export const Gambar: React.FC<{ shot: ShotT; scene: SceneT; data: RenderData; frames: number; beatFrames: number }> = ({ shot, scene, data, frames, beatFrames }) => {
  const f = useCurrentFrame();
  const t = frames > 1 ? Math.min(1, f / (frames - 1)) : 0;
  const w = shot.w ?? W, frame = shot.frame;
  const box: React.CSSProperties =
    frame === "right" ? { left: W - w, top: 0, width: w, height: H, WebkitMaskImage: RIGHT_FADE, maskImage: RIGHT_FADE }
    : frame === "circle" ? { left: W - w - 70, top: (H - w) / 2, width: w, height: w, WebkitMaskImage: LENS, maskImage: LENS }
    : { left: 0, top: 0, width: W, height: H };
  const bw = box.width as number, bh = box.height as number;

  const fi = shot.fadeIn * beatFrames, fo = shot.fadeOut * beatFrames;
  const opacity = Math.min(fi ? ramp(f, 0, fi, 0, 1, inOut) : 1, fo ? ramp(f, frames - fo, frames, 1, 0, inOut) : 1);

  let inner: React.ReactNode = null;
  if (shot.clip || shot.photo) {
    const id = shot.clip ? `clip:${shot.clip}` : `photo:${shot.photo}`;
    const media = data.media[id];
    if (!media) throw new Error(`Media ${id} tidak ada`);
    const [a, b] = shot.cam ?? [[0.5, 0.5, 1], [0.5, 0.5, 1.06]];
    const e = EASE[shot.ease](t), k = (i: number) => a[i] + (b[i] - a[i]) * e;
    // Zoom memakai skala geometris agar kecepatannya terasa tetap.
    const z = a[2] * Math.pow(b[2] / a[2], e);
    const p = place(media.w, media.h, bw, bh, k(0), k(1), z);
    const style: React.CSSProperties = {
      position: "absolute", left: 0, top: 0, width: media.w, height: media.h, maxWidth: "none",
      transformOrigin: "0 0", transform: `translate3d(${p.tx}px, ${p.ty}px, 0) scale(${p.width / media.w})`,
      filter: shot.look === "bulb" ? bulbFilter(f) : undefined, willChange: "transform",
    };
    inner = shot.clip
      ? <OffthreadVideo src={staticFile(media.src)} muted trimBefore={Math.round(shot.from * FPS)} style={style} />
      : <Img src={staticFile(media.src)} style={style} />;
  } else if (shot.horse) inner = <Kuda mode={shot.horse} data={data} beatFrames={beatFrames} cam={shot.cam} frames={frames} />;
  else if (shot.wave === "1860") inner = <Gelombang1860 data={data} scene={scene} shot={shot} beatFrames={beatFrames} />;
  else if (shot.wave === "gw") inner = <GelombangGravitasi data={data} scene={scene} shot={shot} beatFrames={beatFrames} />;

  return (
    <AbsoluteFill style={{ opacity }}>
      {frame === "full" ? null : <AbsoluteFill style={{ background: C.bg }} />}
      <div style={{ position: "absolute", overflow: "hidden", ...box, transform: shot.flip ? "scaleX(-1)" : undefined }}>{inner}</div>
      {frame === "circle" ? <div style={{ position: "absolute", left: W - w - 70, top: (H - w) / 2, width: w, height: w, borderRadius: "50%", boxShadow: "inset 0 0 90px 24px rgba(0,0,0,.6)" }} /> : null}
      {shot.look === "torch" ? <Obor f={f} /> : null}
      {shot.look === "bulb" ? <Pijar f={f} x={W - w + w * 0.5} /> : null}
      {shot.look === "pulse" ? <Satelit f={f} frames={frames} scene={scene} beatFrames={beatFrames} /> : null}
      {shot.dim ? <AbsoluteFill style={{ background: `rgba(6,5,4,${shot.dim})` }} /> : null}
      {shot.scrim === "none" ? null : <Teduh sisi={shot.scrim} penuh={frame === "full"} />}
      {shot.flash ? <AbsoluteFill style={{ background: "#fff4e0", opacity: shot.flash * Math.exp(-f / 2.6) }} /> : null}
    </AbsoluteFill>
  );
};

/** Peneduh di balik teks. */
const Teduh: React.FC<{ sisi: "left" | "bottom" | "corner" | "caption"; penuh: boolean }> = ({ sisi, penuh }) => (
  <AbsoluteFill style={{
    background: [
      (sisi === "left" || sisi === "bottom") && "linear-gradient(0deg, rgba(8,7,6,.9) 0%, rgba(8,7,6,.74) 9%, rgba(8,7,6,.3) 19%, rgba(8,7,6,0) 32%)",
      sisi === "corner" && "radial-gradient(1500px 560px at 0% 86%, rgba(8,7,6,.86) 0%, rgba(8,7,6,.6) 38%, rgba(8,7,6,.2) 72%, rgba(8,7,6,0) 100%)",
      sisi === "caption" && "radial-gradient(1150px 330px at 50% 82%, rgba(8,7,6,.72) 0%, rgba(8,7,6,.5) 45%, rgba(8,7,6,0) 100%), radial-gradient(1000px 170px at 100% 96%, rgba(8,7,6,.82) 0%, rgba(8,7,6,.5) 55%, rgba(8,7,6,0) 100%)",
      sisi === "left" && penuh && "linear-gradient(90deg, rgba(8,7,6,.84) 0%, rgba(8,7,6,.66) 28%, rgba(8,7,6,.3) 52%, rgba(8,7,6,0) 74%)",
      sisi === "bottom" && "linear-gradient(0deg, rgba(8,7,6,.72) 0%, rgba(8,7,6,.5) 26%, rgba(8,7,6,0) 58%)",
    ].filter(Boolean).join(", "),
  }} />
);

const bulbFilter = (f: number) => {
  // Menyala tersendat seperti lampu tua, lalu tenang.
  const on = [0.12, 0.7, 0.2, 0.16, 0.86, 0.5, 0.95, 0.72, 1][Math.min(8, Math.floor(f / 1.5))];
  return `brightness(${(0.1 + 0.92 * on).toFixed(3)}) sepia(.28) saturate(1.25)`;
};
const Pijar: React.FC<{ f: number; x: number }> = ({ f, x }) => {
  const on = ramp(f, 4, 26) * (0.94 + 0.06 * noise1(f / 3));
  return <AbsoluteFill style={{ mixBlendMode: "screen", opacity: on, background: `radial-gradient(620px 560px at ${x}px 400px, rgba(255,176,82,.34), rgba(255,150,60,.12) 45%, transparent 72%)` }} />;
};

const Obor: React.FC<{ f: number }> = ({ f }) => {
  const x = 1120 + 110 * Math.sin(f / 41) + 26 * noise1(f / 7), y = 500 + 46 * Math.sin(f / 29 + 1) + 20 * noise1(f / 6 + 40);
  const r = 860 + 90 * noise1(f / 3.2) + 40 * noise1(f / 1.6 + 9), l = 0.1 * noise1(f / 2.1 + 70);
  return (
    <>
      <AbsoluteFill style={{ background: `radial-gradient(${r}px ${r * 0.86}px at ${x}px ${y}px, rgba(0,0,0,${l}) 0%, rgba(4,2,1,.24) 42%, rgba(4,2,1,.8) 78%, rgba(4,2,1,.94) 100%)` }} />
      <AbsoluteFill style={{ mixBlendMode: "soft-light", background: `radial-gradient(${r}px ${r}px at ${x}px ${y}px, rgba(255,150,60,.5), rgba(255,120,30,.16) 60%, transparent 90%)` }} />
    </>
  );
};

/** Titik satelit yang melintas; lingkaran memancar tepat pada tiap "beep" rekaman Sputnik. */
const Satelit: React.FC<{ f: number; frames: number; scene: SceneT; beatFrames: number }> = ({ f, frames, scene, beatFrames }) => {
  const t = f / frames, x = 1010 + 800 * t, y = 330 - 150 * Math.sin(t * Math.PI * 0.9);
  const rec = scene.recordings[0], beeps: number[] = [];
  if (rec) for (let k = 0; k < rec.loop * 5; k++) beeps.push((rec.at * beatFrames) + (0.05 + 0.73 * k) * FPS);
  return (
    <svg width={W} height={H} style={{ position: "absolute" }}>
      {beeps.map((b, i) => {
        const a = f - b;
        if (a < 0 || a > 30) return null;
        const bx = 1010 + 800 * (b / frames), by = 330 - 150 * Math.sin((b / frames) * Math.PI * 0.9);
        return <circle key={i} cx={bx} cy={by} r={8 + 170 * outExpo(a / 30)} fill="none" stroke={C.text} strokeWidth={2.4} opacity={0.75 * (1 - a / 30) ** 1.4} />;
      })}
      <circle cx={x} cy={y} r={13} fill={C.text} opacity={0.16} />
      <circle cx={x} cy={y} r={5.2} fill="#fff" />
    </svg>
  );
};
