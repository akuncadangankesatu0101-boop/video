import { continueRender, delayRender, Easing, interpolate } from "remotion";
import jost300 from "@fontsource/jost/files/jost-latin-300-normal.woff2";
import jost400 from "@fontsource/jost/files/jost-latin-400-normal.woff2";
import jost500 from "@fontsource/jost/files/jost-latin-500-normal.woff2";
import garamond400 from "@fontsource/eb-garamond/files/eb-garamond-latin-400-normal.woff2";
import garamond500 from "@fontsource/eb-garamond/files/eb-garamond-latin-500-normal.woff2";
import garamondItalic from "@fontsource/eb-garamond/files/eb-garamond-latin-400-italic.woff2";

export const W = 1920, H = 1080, FPS = 24;
export const C = { bg: "#0a0908", text: "#f5efe3", soft: "rgba(245,239,227,.74)", faint: "rgba(245,239,227,.3)", ember: "#f0a848" };
export const SANS = "Jost", SERIF = "EB Garamond";
/** Tepi aman kiri-kanan. */
export const M = 112;

const faces: [string, string, string, string][] = [
  [SANS, jost300, "300", "normal"], [SANS, jost400, "400", "normal"], [SANS, jost500, "500", "normal"],
  [SERIF, garamond400, "400", "normal"], [SERIF, garamond500, "500", "normal"], [SERIF, garamondItalic, "400", "italic"],
];
let started = false;
export function loadFonts() {
  if (started || typeof document === "undefined") return;
  started = true;
  const h = delayRender("Memuat huruf");
  Promise.all(faces.map(async ([family, url, weight, style]) => {
    const f = await new FontFace(family, `url(${url})`, { weight, style }).load();
    document.fonts.add(f);
  })).then(() => continueRender(h));
}

export const outExpo = Easing.out(Easing.exp);
export const outCubic = Easing.out(Easing.cubic);
export const inOut = Easing.inOut(Easing.cubic);
export const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;
export const ramp = (f: number, a: number, b: number, from = 0, to = 1, easing?: (n: number) => number) =>
  b <= a ? (f >= b ? to : from) : interpolate(f, [a, b], [from, to], { ...clamp, easing });
/** Bilangan acak tetap dari sebuah bilangan bulat, untuk kedip api dan butiran. */
export const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
/** Derau halus 1D (dipakai untuk kedip obor). */
export const noise1 = (t: number) => { const i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return rnd(i) * (1 - u) + rnd(i + 1) * u; };
