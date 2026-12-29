#!/usr/bin/env python3
"""Build the "1021 - Vikings in America" YouTube Short from scripted beats.

Pipeline: trim VO silence -> tempo-fit to 120s -> synthesize an original
drone/wind score -> timelined captions (ASS + SRT) -> Ken Burns clips ->
burn-in -> mux. Everything here is generated from scratch, so the master is
copyright-safe (no stock footage, no library music, no scraped images).
"""
from __future__ import annotations

import json
import subprocess
import wave
from pathlib import Path

import numpy as np

HERE = Path(__file__).resolve().parent
ASSETS = HERE / "assets"
WORK = HERE / "work"
OUT = HERE / "final"
import imageio_ffmpeg  # provided by moneyprinterturbo's venv

FF = imageio_ffmpeg.get_ffmpeg_exe()

SR = 48000
W, H, FPS = 1080, 1920, 30
TARGET = 120.0
LEAD = 0.35
GAP = 0.30
TAIL = 2.20
FONT = "/home/user/video/moneyprinterturbo/resource/fonts/BeVietnamPro-Bold.ttf"
FONTDIR = str(Path(FONT).parent)

CAPTION_Y = int(H * 0.68)      # captions sit inside the Shorts UI-safe band (25%-72%)
FONT_SIZE = 66

BEATS = [
    dict(img="img_01.png", vo="vo_01.mp3", motion="in",
         cap="500 years before Columbus, a Viking ship hit a beach in North America. "
             "They built houses. They stayed for years. And they left a date we can still "
             "read: 1021."),
    dict(img="img_02.png", vo="vo_02.mp3", motion="panLR",
         cap="The Norse had already taken Iceland. Then Greenland. In 986, trader Bjarni "
             "Herjolfsson was blown off course and saw land to the west. He never went "
             "ashore \u2014 but he came home with a story, and a ship."),
    dict(img="img_03.png", vo="vo_03.mp3", motion="out",
         cap="Fifteen years later, Leif Erikson bought that ship and sailed west to find it. "
             "He named three coasts: Helluland, Markland, and Vinland \u2014 the land of "
             "grapes. He wintered there around 1000 AD."),
    dict(img="img_04.png", vo="vo_04.mp3", motion="panRL",
         cap="In the 1960s, at L'Anse aux Meadows in Newfoundland, archaeologists found eight "
             "turf-walled buildings, iron nails, and a bronze cloak pin. Norse, without "
             "question \u2014 the only Viking site ever found in the Americas."),
    dict(img="img_05.png", vo="vo_05.mp3", motion="in",
         cap="Then came the proof. In 2021, scientists showed three pieces of wood from the "
             "site had been cut in 1021. The year a solar storm left a mark inside every tree "
             "ring on Earth. The wood kept the timestamp."),
    dict(img="img_06.png", vo="vo_06.mp3", motion="driftUp",
         cap="So why did they leave? Their own sagas say it plainly: too far from home. Too "
             "few people. A crossing of weeks. And one bad winter could end a settlement. So "
             "they went back to Greenland."),
    dict(img="img_07.png", vo="vo_07.mp3", motion="out",
         cap="And Vinland was never empty. The Norse met families who had worked that coast "
             "for thousands of years. The sagas record trade \u2014 and then, very quickly, "
             "arrows."),
    dict(img="img_08.png", vo="vo_08.mp3", motion="panLR",
         cap="So Columbus did not find a new world. He arrived at the edge of one already "
             "found, named, and abandoned. What the Norse left was small, short, forgotten "
             "\u2014 but written down."),
    dict(img="img_09.png", vo="vo_09.mp3", motion="in",
         cap="Remember the year: 1021. Not a legend. Not a saga. A date cut into wood. Follow "
             "for more history that is still arguing with itself."),
]


# ----------------------------------------------------------------- audio io
def decode(path: Path, afilter: str | None = None) -> np.ndarray:
    cmd = [FF, "-v", "error", "-i", str(path)]
    if afilter:
        cmd += ["-af", afilter]
    cmd += ["-f", "f32le", "-ac", "1", "-ar", str(SR), "-"]
    raw = subprocess.run(cmd, capture_output=True, check=True).stdout
    return np.frombuffer(raw, dtype=np.float32).astype(np.float64)


def write_wav(path: Path, stereo: np.ndarray) -> None:
    data = np.clip(stereo, -1.0, 1.0)
    pcm = (data * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as fh:
        fh.setnchannels(pcm.shape[1])
        fh.setsampwidth(2)
        fh.setframerate(SR)
        fh.writeframes(pcm.tobytes())


def trim_silence(a: np.ndarray, thresh_db: float = -46.0, pad: float = 0.045) -> np.ndarray:
    win = max(1, int(0.01 * SR))
    env = np.convolve(np.abs(a), np.ones(win) / win, mode="same")
    idx = np.where(env > 10 ** (thresh_db / 20))[0]
    if idx.size == 0:
        return a
    lo = max(0, idx[0] - int(pad * SR))
    hi = min(len(a), idx[-1] + int(pad * SR))
    return a[lo:hi]


# ----------------------------------------------------------------- music
def music_bed(total: float, hits: list[float]) -> np.ndarray:
    """Original score: brawling wind, a low fifth drone and scene-start impacts."""
    n = int(total * SR)
    t = np.arange(n) / SR
    rng = np.random.default_rng(1021)

    # brown-noise wind, band shaped by a one-pole smoother
    white = rng.standard_normal(n)
    brown = np.cumsum(white)
    brown -= np.convolve(brown, np.ones(2048) / 2048, mode="same")
    brown /= np.max(np.abs(brown)) + 1e-9
    gust = 0.55 + 0.45 * np.sin(2 * np.pi * 0.037 * t + 0.8) * np.sin(2 * np.pi * 0.011 * t)
    wind = brown * gust * 0.055

    # drone: 55 Hz root + fifth + octave, slow beating
    drone = np.zeros(n)
    for freq, amp in ((55.0, 0.030), (82.5, 0.017), (110.0, 0.012), (164.81, 0.006)):
        lfo = 0.7 + 0.3 * np.sin(2 * np.pi * 0.05 * t + freq * 0.01)
        drone += amp * lfo * np.sin(2 * np.pi * freq * t)
    drone *= np.clip(1.15 - 0.35 * np.sin(2 * np.pi * 0.02 * t), 0.4, 1.2)

    bed = wind + drone

    # impacts on every scene change: soft low thump + air burst
    for hit in hits:
        start = int(hit * SR)
        if start >= n:
            continue
        length = min(int(0.75 * SR), n - start)
        tt = np.arange(length) / SR
        env = np.exp(-tt * 7.5)
        thump = 0.20 * env * np.sin(2 * np.pi * (58 - 18 * tt) * tt)
        burst_env = np.exp(-tt * 26)
        burst = 0.07 * burst_env * rng.standard_normal(length)
        bed[start:start + length] += thump + burst

    fade_in = int(1.4 * SR)
    fade_out = int(3.0 * SR)
    bed[:fade_in] *= np.linspace(0, 1, fade_in) ** 1.5
    bed[-fade_out:] *= np.linspace(1, 0, fade_out) ** 1.2
    return bed


def duck(music: np.ndarray, vo_env: np.ndarray, depth: float = 0.62) -> np.ndarray:
    win = int(0.12 * SR)
    smooth = np.convolve(vo_env, np.ones(win) / win, mode="same")
    smooth = np.clip(smooth / (np.max(smooth) + 1e-9) * 2.2, 0, 1)
    return music * (1.0 - depth * smooth)


# ----------------------------------------------------------------- captions
BREAK_CHARS = (",", ".", ":", ";", "!", "?")
MIN_CARD = 26          # never emit a card shorter than this unless it ends a sentence
MAX_CARD = 46          # characters before we force a break
MAX_LINE = 24          # characters per rendered line at 66px on a 1080px frame


def _balanced(text: str, max_line: int = MAX_LINE) -> str:
    """Wrap one caption card into at most two visually balanced lines (ASS \\N)."""
    text = text.strip()
    if len(text) <= max_line or "\\N" in text:
        return text
    words = text.split()
    best = None
    for i in range(1, len(words)):
        a, b = " ".join(words[:i]), " ".join(words[i:])
        if max(len(a), len(b)) > max_line + 6:
            continue
        score = abs(len(a) - len(b))
        if best is None or score < best[0]:
            best = (score, a, b)
    if best is None:
        mid = max(len(words) // 2, 1)
        best = (0, " ".join(words[:mid]), " ".join(words[mid:]))
    return best[1] + "\\N" + best[2]


def group_words(text: str) -> list[str]:
    """Pack a beat into caption cards: break at punctuation, never orphan a stub."""
    tokens = text.split()
    cards: list[str] = []
    cur: list[str] = []

    def flush() -> None:
        if cur:
            cards.append(" ".join(cur).strip())
            cur.clear()

    for i, tok in enumerate(tokens):
        cur.append(tok)
        size = len(" ".join(cur))
        rest = " ".join(tokens[i + 1:])
        at_punct = tok.endswith(BREAK_CHARS)
        if not at_punct and size < MAX_CARD:
            continue
        if at_punct and size < MIN_CARD and rest:
            continue                      # too early to break, keep reading
        if rest and len(rest) < 14:
            continue                      # absorb the tail instead of orphaning it
        flush()
    flush()
    cleaned = [card.lstrip("\u2014\u2013-,;: ").strip() for card in cards]
    return [_balanced(card) for card in cleaned if card]


def ass_time(s: float) -> str:
    h, rem = divmod(max(s, 0), 3600)
    m, sec = divmod(rem, 60)
    return f"{int(h)}:{int(m):02d}:{sec:05.2f}"


def srt_time(s: float) -> str:
    m, sec = divmod(max(s, 0), 60)
    h, m = divmod(int(m), 60)
    ms = int(round((sec - int(sec)) * 1000))
    return f"{h:02d}:{m:02d}:{int(sec):02d},{ms:03d}"


def build_caption_events(scenes: list[dict]) -> list[dict]:
    events = []
    for idx, sc in enumerate(scenes):
        groups = group_words(sc["cap"])
        lead = 3.25 if idx == 0 else 0.10      # scene 1: the hook card is the caption
        span = sc["vo_dur"] - lead
        weights = np.array([len(g) + 3 * g.count(",") + 6 * g.count(".") for g in groups], float)
        weights = weights / weights.sum() * span
        cursor = sc["start"] + lead
        for group, dur in zip(groups, weights):
            start = cursor
            end = cursor + dur + (0.06 if idx else 0.16)
            if end - start < 0.6:
                end = start + 0.6
            events.append(dict(start=start, end=end, text=group))
            cursor += dur
    events.sort(key=lambda e: e["start"])
    for cur, nxt in zip(events, events[1:]):        # never stack two caption cards
        cur["end"] = min(cur["end"], nxt["start"] - 0.03)
    return events


def write_ass(events: list[dict], path: Path, title_events: list[dict]) -> None:
    head = f"""[Script Info]
ScriptType: v4.00+
PlayResX: {W}
PlayResY: {H}
WrapStyle: 0
ScaledBorderAndShadow: yes
YCbCr Matrix: TV.709
"""
    style = f"""
[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Cap,Be Vietnam Pro,{FONT_SIZE},&H00FFFFFF,&H00FFFFFF,&H00101010,&H8C000000,-1,0,0,0,100,100,0.6,0,1,5,2,2,70,70,{H - CAPTION_Y},1
Style: Big,Be Vietnam Pro,104,&H00FFFFFF,&H00FFFFFF,&H00101010,&H96000000,-1,0,0,0,100,100,2,0,1,6,3,5,60,60,0,1
Style: BigTop,Be Vietnam Pro,124,&H00FFFFFF,&H00FFFFFF,&H00101010,&H96000000,-1,0,0,0,100,100,3,0,1,6,3,8,60,60,300,1
Style: Sub,Be Vietnam Pro,44,&H00EDE3D6,&H00FFFFFF,&H00101010,&H96000000,-1,0,0,0,100,100,2,0,1,3,1,8,60,60,240,1
Style: Note,Be Vietnam Pro,44,&H00EDE3D6,&H00FFFFFF,&H00101010,&H96000000,-1,0,0,0,100,100,2,0,1,3,1,8,60,60,520,1
"""
    lines = [head, style, "[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n"]
    for ev in sorted(events, key=lambda e: e["start"]):
        lines.append(
            f"Dialogue: 0,{ass_time(ev['start'])},{ass_time(ev['end'])},Cap,,0,0,0,,"
            f"{{\\blur1\\fad(90,90)}}{ev['text']}\n"
        )
    for ev in title_events:
        lines.append(
            f"Dialogue: 0,{ass_time(ev['start'])},{ass_time(ev['end'])},{ev['style']},,0,0,0,,"
            f"{{\\blur1.2\\fad(220,220)}}{ev['text']}\n"
        )
    path.write_text("".join(lines), encoding="utf-8")


def write_srt(events: list[dict], path: Path) -> None:
    out = []
    for i, ev in enumerate(sorted(events, key=lambda e: e["start"]), 1):
        out.append(f"{i}\n{srt_time(ev['start'])} --> {srt_time(ev['end'])}\n"
                   f"{ev['text'].replace(chr(92) + 'N', chr(10))}\n\n")
    path.write_text("".join(out), encoding="utf-8")


# ----------------------------------------------------------------- video
def motion_expr(kind: str, dur: float) -> str:
    frames = max(int(dur * FPS), 2)
    if kind == "in":
        z = f"min(1.0+{0.16 / frames:.6f}*on,1.16)"
        x, y = "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"
    elif kind == "out":
        z = f"max(1.16-{0.16 / frames:.6f}*on,1.0)"
        x, y = "iw/2-(iw/zoom/2)", "ih/2-(ih/zoom/2)"
    elif kind == "panLR":
        z = "1.12"
        x, y = f"(iw-iw/zoom)*on/{frames}", "ih/2-(ih/zoom/2)"
    elif kind == "panRL":
        z = "1.12"
        x, y = f"(iw-iw/zoom)*(1-on/{frames})", "ih/2-(ih/zoom/2)"
    else:  # driftUp
        z = "1.10"
        x, y = "iw/2-(iw/zoom/2)", f"(ih-ih/zoom)*(0.75-0.5*on/{frames})"
    return f"zoompan=z='{z}':x='{x}':y='{y}':d=1:s={W}x{H}:fps={FPS}"


def build_clip(scene: dict, path: Path) -> None:
    dur = scene["dur"]
    vf = ",".join([
        f"scale={W * 2}:{H * 2}:flags=lanczos",
        motion_expr(scene["motion"], dur),
        "unsharp=5:5:0.55:5:5:0.0",
        "eq=contrast=1.04:saturation=1.05:brightness=-0.015",
        "vignette=PI/4.6",
        "noise=alls=3:allf=t+u",
        "format=yuv420p",
    ])
    subprocess.run([
        FF, "-y", "-v", "error",
        "-loop", "1", "-framerate", str(FPS), "-t", f"{dur:.3f}", "-i", str(ASSETS / scene["img"]),
        "-vf", vf, "-r", str(FPS), "-c:v", "libx264", "-preset", "veryfast", "-crf", "17",
        "-pix_fmt", "yuv420p", str(path),
    ], check=True)


def concat(clips: list[Path], path: Path) -> None:
    listing = WORK / "clips.txt"
    listing.write_text("".join(f"file '{c}'\n" for c in clips), encoding="utf-8")
    subprocess.run([
        FF, "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(listing),
        "-c", "copy", str(path),
    ], check=True)


def main() -> None:
    for d in (WORK, OUT):
        d.mkdir(parents=True, exist_ok=True)

    # 1. voice: trim silence, then tempo-fit so the edit lands on TARGET
    raws = {b["vo"]: trim_silence(decode(ASSETS / b["vo"])) for b in BEATS}
    speech = sum(len(v) for v in raws.values()) / SR
    budget = TARGET - LEAD - GAP * (len(BEATS) - 1) - TAIL
    tempo = min(max(speech / budget, 1.0), 1.24)
    print(f"speech {speech:.2f}s  budget {budget:.2f}s  tempo {tempo:.4f}")

    clips = {}
    for name, arr in raws.items():
        tmp = WORK / (name.replace(".mp3", "_trim.wav"))
        write_wav(tmp, np.stack([arr, arr], axis=1))
        if tempo > 1.001:
            arr = decode(tmp, afilter=f"atempo={tempo:.6f}")
        clips[name] = arr

    # 2. timeline
    scenes, cursor = [], LEAD
    for beat in BEATS:
        vo = clips[beat["vo"]]
        vo_dur = len(vo) / SR
        scenes.append(dict(beat, vo=vo, vo_dur=vo_dur, start=cursor,
                           dur=vo_dur + GAP, hit=cursor))
        cursor += vo_dur + GAP
    scenes[-1]["dur"] += TAIL
    total = sum(s["dur"] for s in scenes)
    print(f"timeline {total:.2f}s across {len(scenes)} scenes")

    # 3. audio master
    n = int(total * SR)
    vo_track = np.zeros(n)
    vo_env = np.zeros(n)
    for sc in scenes:
        start = int(sc["start"] * SR)
        end = min(start + len(sc["vo"]), n)
        vo_track[start:end] += sc["vo"][: end - start]
        vo_env[start:end] = np.maximum(vo_env[start:end], np.abs(sc["vo"][: end - start]))
    bed = duck(music_bed(total, [s["hit"] for s in scenes]) * 2.6, vo_env)
    mix = np.stack([vo_track + bed, vo_track + np.roll(bed, 96)], axis=1)
    mix /= max(1.0, np.max(np.abs(mix)) / 0.97)
    write_wav(WORK / "master.wav", mix)

    # 4. captions
    events = build_caption_events(scenes)
    end_start = scenes[-1]["start"] + scenes[-1]["vo_dur"] * 0.60
    titles = [
        dict(start=0.20, end=3.9, style="Sub", text="1021 AD \u00b7 NORTH AMERICA"),
        dict(start=0.60, end=3.55, style="Big",
             text="THEY BEAT\\NCOLUMBUS\\NBY 500 YEARS"),
        dict(start=end_start, end=total - 0.05, style="BigTop", text="1021 AD"),
        dict(start=end_start + 0.25, end=total - 0.05, style="Note",
             text="L'Anse aux Meadows \u00b7 Newfoundland"),
    ]
    write_ass(events, WORK / "captions.ass", titles)
    write_srt(events, OUT / "1021-vikings.srt")

    # 5. picture
    import os
    reuse_picture = os.environ.get("SKIP_PICTURE") == "1" and (WORK / "picture.mp4").exists()
    paths = []
    for i, sc in enumerate(scenes if not reuse_picture else []):
        p = WORK / f"clip_{i + 1:02d}.mp4"
        build_clip(sc, p)
        paths.append(p)
        print(f"  clip {i + 1}/{len(scenes)} {sc['dur']:.2f}s {sc['motion']}")
    if paths:
        concat(paths, WORK / "picture.mp4")
    else:
        print("  reusing work/picture.mp4")

    # 6. two-pass loudness to YouTube's -14 LUFS reference
    probe = subprocess.run([
        FF, "-y", "-v", "info", "-i", str(WORK / "master.wav"),
        "-af", "loudnorm=I=-14:TP=-1.5:LRA=11:print_format=json", "-f", "null", "-",
    ], capture_output=True, text=True)
    stats = json.loads(probe.stderr[probe.stderr.rindex("{"):probe.stderr.rindex("}") + 1])
    gain_filter = (
        f"loudnorm=I=-14:TP=-1.5:LRA=11:measured_I={stats['input_i']}"
        f":measured_TP={stats['input_tp']}:measured_LRA={stats['input_lra']}"
        f":measured_thresh={stats['input_thresh']}:offset={stats['target_offset']}:linear=true"
        ",alimiter=limit=0.891"
    )

    # 7. final: burn captions, fades, normalised audio, faststart
    out = OUT / "1021-vikings-shorts.mp4"
    fade_out_start = max(total - 0.8, 0)
    vf = (
        f"ass={WORK / 'captions.ass'}:fontsdir={FONTDIR},"
        f"fade=t=in:st=0:d=0.55,fade=t=out:st={fade_out_start:.2f}:d=0.8,"
        "format=yuv420p"
    )
    subprocess.run([
        FF, "-y", "-v", "error",
        "-i", str(WORK / "picture.mp4"), "-i", str(WORK / "master.wav"),
        "-vf", vf, "-af", gain_filter,
        "-c:v", "libx264", "-preset", "medium", "-crf", "23", "-profile:v", "high",
        "-level", "4.2", "-g", "60", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "160k", "-ar", "48000",
        "-shortest", "-movflags", "+faststart", str(out),
    ], check=True)
    print(f"wrote {out} ({out.stat().st_size / 1e6:.1f} MB)")


if __name__ == "__main__":
    main()
