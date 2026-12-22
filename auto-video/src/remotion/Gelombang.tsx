import React, { useLayoutEffect, useRef } from "react";
import { AbsoluteFill, useCurrentFrame } from "remotion";
import type { RenderData, SceneT, ShotT } from "../skrip";
import { C, FPS, H, SANS, W, inOut, ramp } from "./tema";

type P = { data: RenderData; scene: SceneT; shot: ShotT; beatFrames: number };

/** Waktu (detik) di dalam berkas rekaman pada bingkai ini, menurut naskah. */
function recTime(scene: SceneT, shot: ShotT, key: string, f: number, beatFrames: number) {
  return scene.recordings.filter((r) => r.file.includes(key)).map((r) => ({ r, t: r.from + (f - (r.at - shot.at) * beatFrames) / FPS }));
}

const Kanvas: React.FC<{ draw: (c: CanvasRenderingContext2D) => void }> = ({ draw }) => {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const c = ref.current!.getContext("2d")!;
    c.clearRect(0, 0, W, H);
    draw(c);
  });
  return <canvas ref={ref} width={W} height={H} style={{ position: "absolute", inset: 0 }} />;
};

/**
 * Rekaman 9 April 1860. Bentuk gelombangnya digambar dari rekaman aslinya, baris demi baris,
 * seperti jarum fonautograf yang menggores kertas berjelaga, tepat saat suaranya terdengar.
 */
export const Gelombang1860: React.FC<P> = ({ data, scene, shot, beatFrames }) => {
  const f = useCurrentFrame(), s = data.waves["1860"], SR = data.waves["1860sr"][0];
  const rec = recTime(scene, shot, "1860", f, beatFrames)[0];
  const sheet = scene.id === "voice";
  const o = sheet
    ? { x0: 800, x1: W - 84, y0: 120, rows: 17, gap: 49, amp: 25, t0: 0.35, len: 9.85, lw: 1.5 }
    : { x0: -20, x1: W + 20, y0: 130, rows: 6, gap: 165, amp: 74, t0: rec ? rec.r.from : 1.1, len: rec ? Math.min(2.5, rec.r.dur) : 3.2, lw: 2.4 };
  const now = rec ? Math.min(o.t0 + o.len, rec.t) : o.t0 + o.len;
  const per = o.len / o.rows, zoom = sheet ? 1 : 1 + 0.0012 * f;
  return (
    <AbsoluteFill style={{ background: "radial-gradient(1300px 900px at 66% 46%, #1f1812 0%, #120e0b 55%, #0a0908 100%)" }}>
      <AbsoluteFill style={{ transform: `scale(${zoom})` }}>
        <Kanvas draw={(c) => {
          c.lineJoin = "round";
          for (let r = 0; r < o.rows; r++) {
            const y = o.y0 + r * o.gap, a = o.t0 + r * per;
            c.strokeStyle = "rgba(245,239,227,.09)"; c.lineWidth = 1;
            c.beginPath(); c.moveTo(o.x0, y); c.lineTo(o.x1, y); c.stroke();
            const end = Math.min(a + per, now);
            if (end <= a) continue;
            const live = now < a + per && !!rec, age = rec ? Math.min(1, Math.max(0, now - a - per) / 1.2) : 1;
            c.strokeStyle = `rgba(247,240,226,${live ? 1 : 0.9 - 0.28 * age})`; c.lineWidth = o.lw;
            c.beginPath();
            const i0 = Math.floor(a * SR), i1 = Math.floor(end * SR);
            for (let i = i0; i <= i1; i++) {
              const x = o.x0 + ((i / SR - a) / per) * (o.x1 - o.x0), v = y - (s[i] ?? 0) * o.amp;
              i === i0 ? c.moveTo(x, v) : c.lineTo(x, v);
            }
            c.stroke();
            if (live && f % 1 === 0) {
              const x = o.x0 + ((end - a) / per) * (o.x1 - o.x0), v = y - (s[i1] ?? 0) * o.amp, R = sheet ? 34 : 60;
              const g = c.createRadialGradient(x, v, 0, x, v, R);
              g.addColorStop(0, "rgba(255,196,110,.95)"); g.addColorStop(0.16, "rgba(240,168,72,.6)"); g.addColorStop(1, "rgba(240,168,72,0)");
              c.fillStyle = g; c.fillRect(x - R, v - R, 2 * R, 2 * R);
            }
          }
        }} />
      </AbsoluteFill>
      <AbsoluteFill style={{ background: sheet ? "linear-gradient(90deg, #0a0908 38%, rgba(10,9,8,0) 50%)" : "linear-gradient(0deg, rgba(8,7,6,.86) 4%, rgba(8,7,6,.5) 32%, rgba(8,7,6,0) 60%)" }} />
    </AbsoluteFill>
  );
};

/** Data asli kedua detektor LIGO untuk GW150914; digambar saat bunyinya terdengar. */
export const GelombangGravitasi: React.FC<P> = ({ data, scene, shot, beatFrames }) => {
  const f = useCurrentFrame(), SR = 4096, T0 = data.waves.gw0[0];
  const passes = recTime(scene, shot, "dinaikkan", f, beatFrames);
  const full = scene.id !== "gravity", a = 1.77, b = 2.07;
  const X0 = full ? -10 : 700, X1 = full ? W + 10 : W - 84, amp = full ? 210 : 135;
  const rows = [{ k: "H1", y: full ? 300 : 330, n: "Hanford, Washington" }, { k: "L1", y: full ? 640 : 700, n: "Livingston, Louisiana" }];
  const px = (t: number) => X0 + ((t - a) / (b - a)) * (X1 - X0);
  const upto = (i: number) => (passes.length ? Math.min(b, Math.max(a, passes[i]?.t ?? a)) : b);
  const merger = 2.0;
  return (
    <AbsoluteFill style={{ background: "radial-gradient(1200px 820px at 68% 50%, #10161c 0%, #0b0d10 55%, #08080a 100%)", transform: full ? `scale(${1 + 0.0014 * f})` : undefined }}>
      {/* Kilau di puncak gelombang, tepat saat kedua lubang hitam menyatu. */}
      {passes.map((p, i) => rows.map((r) => {
        const age = (p.t - merger) * FPS;
        if (age < 0 || age > 45) return null;
        const o = 0.42 * Math.exp(-age / 11), c = i ? "240,168,72" : "207,224,238";
        return <AbsoluteFill key={`${i}${r.k}`} style={{ opacity: o, background: `radial-gradient(${300 + 9 * age}px ${230 + 5 * age}px at ${px(merger)}px ${r.y}px, rgba(${c},.9), rgba(${c},.25) 45%, transparent 100%)` }} />;
      }))}
      <Kanvas draw={(c) => {
        c.lineJoin = "round";
        for (const r of rows) {
          const s = data.waves[r.k];
          c.strokeStyle = "rgba(207,224,238,.14)"; c.lineWidth = 1.5;
          c.beginPath(); c.moveTo(X0, r.y); c.lineTo(X1, r.y); c.stroke();
          const line = (t1: number, color: string, w: number) => {
            if (t1 <= a) return;
            c.strokeStyle = color; c.lineWidth = w; c.beginPath();
            for (let i = Math.ceil((a - T0) * SR), first = true; i <= (t1 - T0) * SR; i++, first = false) {
              const x = px(T0 + i / SR), y = r.y - (s[i] ?? 0) * amp;
              first ? c.moveTo(x, y) : c.lineTo(x, y);
            }
            c.stroke();
          };
          const second = passes[1] && passes[1].t > a;
          line(upto(0), second ? "rgba(207,224,238,.38)" : "#dbe8f2", full ? 5 : 4);
          if (second) line(upto(1), C.ember, 5);
        }
      }} />
      {full ? null : rows.map((r) => (
        <div key={r.k} style={{ position: "absolute", left: X0, top: r.y - 188, fontFamily: SANS, fontWeight: 400, fontSize: 27, color: C.soft, opacity: ramp(f, 4, 16, 0, 1, inOut) }}>{r.n}</div>
      ))}
      {full ? <AbsoluteFill style={{ background: "linear-gradient(0deg, rgba(8,7,6,.86) 4%, rgba(8,7,6,.45) 30%, rgba(8,7,6,0) 58%)" }} /> : null}
    </AbsoluteFill>
  );
};
