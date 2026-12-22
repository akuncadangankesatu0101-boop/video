import React from "react";
import { AbsoluteFill, Img, staticFile, useCurrentFrame } from "remotion";
import type { RenderData, ShotT } from "../skrip";
import { C, H, SANS, W, inOut, outExpo, ramp } from "./tema";

/** Foto Muybridge: dipotret satu per satu di kisi, satu bingkai diperbesar, lalu dijadikan gerak. */
const CW = 296, CH = 206, GAP = 12, X0 = W - 84 - (4 * CW + 3 * GAP), Y0 = (H - (3 * CH + 2 * GAP)) / 2 - 24;
const FIRST = 1.7, EVERY = 0.5, ANSWER = 8, HERO = 2;

export const Kuda: React.FC<{ mode: "grid" | "gallop"; data: RenderData; beatFrames: number; frames: number; cam?: ShotT["cam"] }> = ({ mode, data, beatFrames, frames, cam }) => {
  const f = useCurrentFrame();
  if (mode === "gallop") {
    const [a, b] = cam ?? [[0.5, 0.5, 1], [0.5, 0.5, 1.08]], t = Math.min(1, f / frames), z = a[2] + (b[2] - a[2]) * t;
    // Satu langkah per ketukan musik. Kaki pertama menapak di gambar ke-4, jadi gambar itu yang jatuh di ketukan.
    const i = Math.floor(((f / beatFrames + 3.5 / 11) % 1) * data.horse.length), w = W * z, h = (W * 672) / 966 * z;
    return (
      <AbsoluteFill style={{ background: C.bg, overflow: "hidden" }}>
        {data.horse.map((src, k) => (
          <Img key={src} src={staticFile(src)} style={{ position: "absolute", width: w, height: h, maxWidth: "none", left: W / 2 - w / 2, top: H / 2 - h * (a[1] + (b[1] - a[1]) * t), opacity: k === i ? 1 : 0, filter: "contrast(1.08)" }} />
        ))}
        <AbsoluteFill style={{ background: "radial-gradient(ellipse at 56% 46%, transparent 40%, rgba(8,7,6,.55) 100%)" }} />
      </AbsoluteFill>
    );
  }
  const ans = ANSWER * beatFrames, k = ramp(f, ans, ans + 14, 0, 1, outExpo);
  return (
    <AbsoluteFill style={{ background: C.bg }}>
      {data.horse.map((src, i) => {
        const at = Math.round((FIRST + EVERY * i) * beatFrames);
        const x = X0 + (i % 4) * (CW + GAP), y = Y0 + Math.floor(i / 4) * (CH + GAP);
        const hero = i === HERO, HW = 1196, HH = (HW * 672) / 966;
        const box = hero
          ? { left: x + (W - 84 - HW - x) * k, top: y + ((H - HH) / 2 - 24 - y) * k, width: CW + (HW - CW) * k, height: CH + (HH - CH) * k, zIndex: 2 }
          : { left: x, top: y, width: CW, height: CH };
        if (f < at) return <div key={src} style={{ position: "absolute", ...box, background: "rgba(245,239,227,.035)" }} />;
        const flash = Math.exp(-(f - at) / 2.4);
        return (
          <div key={src} style={{ position: "absolute", overflow: "hidden", ...box, opacity: hero ? 1 : 1 - 0.9 * k }}>
            <Img src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "cover", filter: "contrast(1.08)" }} />
            <div style={{ position: "absolute", inset: 0, background: "#fff", opacity: 0.85 * flash }} />
            <div style={{ position: "absolute", left: 10, top: 4, fontFamily: SANS, fontWeight: 500, fontSize: 22, color: "#fff", textShadow: "0 1px 6px rgba(0,0,0,.9)", opacity: hero ? 1 - k : 1 }}>{i + 1}</div>
          </div>
        );
      })}
      <Celah f={f} from={ans + 12} />
    </AbsoluteFill>
  );
};

/** Garis tanah dan celah di bawah kaki kuda pada bingkai yang diperbesar. */
const Celah: React.FC<{ f: number; from: number }> = ({ f, from }) => {
  const k = ramp(f, from, from + 16, 0, 1, inOut);
  if (k <= 0) return null;
  const x0 = W - 84 - 1196, w = 1196, HH = (1196 * 672) / 966, y = (H - HH) / 2 - 24 + HH * 0.807;
  return <div style={{ position: "absolute", left: x0, top: y, width: w * k, height: 3, background: C.ember, zIndex: 3 }} />;
};
