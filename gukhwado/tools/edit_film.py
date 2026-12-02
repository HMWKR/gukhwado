"""Build the scored 88-second Gukhwado film from the site's chapter clock, filmCaptions and local media.

Run with Python, Pillow, numpy, Node, FFmpeg and ffprobe installed:
    python tools/edit_film.py
To replace only the soundtrack in the installed MP4, preserving its picture and the preview:
    python tools/edit_film.py --attach-score
Windows uses its installed Noto Korean fonts. Set GUKHWADO_FONT_DIR to another folder
containing the Noto CJK KR variable fonts or Regular/SemiBold Korean OTFs if needed.
"""

from __future__ import annotations

import argparse
import itertools
import json
import math
import os
from pathlib import Path
import subprocess
from functools import lru_cache
from uuid import uuid4

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
ART = ROOT / "public/media/studies"
FILM = ROOT / "public/media/film"
W, H, FPS = 1280, 720, 24
SIZE = W, H
FINAL = FILM / "gukhwado-88s.mp4"
SCORE = ROOT / "production/island-score.m4a"
PREVIEW = ROOT.parent / "기획/04_본편_24장면_미리보기.jpg"

VIDEO = {
    "wake": FILM / "wake.mp4",
    "approach": FILM / "approach.mp4",
    "harbor": FILM / "quay.mp4",
    "village": FILM / "pennant.mp4",
    "school": ROOT / "public/media/school/school-memory.mp4",
    "tide": FILM / "tide.mp4",
    "oysters": FILM / "oysters.mp4",
    "pebbles": ART / "south-shore.mp4",
    "beach": ART / "north-shore.mp4",
    "rock": ART / "fold-shore.mp4",
    "pine": FILM / "pine.mp4",
}
MAPS = {"outline", "shoal", "north"}
MAP_CREDIT = "해안선 도해  ·  © OpenStreetMap contributors  ·  ODbL 1.0"
MEDIA_KIND = {
    "village": "로컬 AI 재구성  ·  구전의 상징",
    "pine": "로컬 AI 재구성  ·  국화리 구전",
    "school": "문헌 기반 창작 장면  ·  경기도문화의전당 기록",
    "wake": "로컬 AI 재구성  ·  항해",
    "pebbles": "남쪽 풀등  ·  로컬 AI 재구성",
    "beach": "북쪽 해빈  ·  로컬 AI 재구성",
    "compare": "남북 해안  ·  로컬 AI 재구성",
    "rock": "GH2  ·  횡와습곡의 창작 재구성",
    "water": "기획서 재구성 삽화  ·  화성시의회 기록",
}


def storyboard():
    module = ROOT / "src/story.mjs"
    code = (
        "import {pathToFileURL} from 'node:url';"
        "const {chapters,filmCaptions}=await import(pathToFileURL(process.argv[1]));"
        "console.log(JSON.stringify({chapters,captions:filmCaptions}));"
    )
    raw = subprocess.check_output(["node", "--input-type=module", "-e", code, str(module)])
    story = json.loads(raw)
    chapters, captions = story["chapters"], story["captions"]
    rows = []
    for chapter_number, chapter in enumerate(chapters, 1):
        for start, end, title, full_text, visual in chapter["beats"]:
            rows.append(
                {
                    "start": start,
                    "end": end,
                    "title": title,
                    "chapter": chapter_number,
                    "label": chapter["label"],
                    "visual": "wake" if start == 0 and visual == "approach" else visual,
                }
            )
    if (
        len(chapters) != 8
        or len(rows) != 24
        or len(rows) != len(captions)
        or rows[0]["start"] != 0
        or rows[-1]["end"] != 88
    ):
        raise ValueError("The editor expects the plan's 8 chapters and 24 scenes in 88 seconds.")
    if any(a["end"] != b["start"] for a, b in zip(rows, rows[1:])):
        raise ValueError("Non-contiguous chapter clock")
    for row, cue in zip(rows, captions):
        if len(cue) not in (2, 3) or cue[0] not in {"title", "line", "lyric", "quiet"}:
            raise ValueError(f"Invalid film caption at {row['start']} seconds: {cue!r}")
        style, text, *detail = cue
        if (style == "quiet") != (text == "") or (detail and style not in {"title", "lyric"}):
            raise ValueError(f"Inconsistent caption at {row['start']} seconds: {cue!r}")
        row.update(style=style, caption=text, detail=detail[0] if detail else "")
    return chapters, rows


@lru_cache(maxsize=None)
def font(face, size, bold=False):
    candidates = {
        "serif": [
            "NotoSerifKR-VF.ttf",
            "NotoSerifCJKkr-SemiBold.otf",
            "NotoSerifCJKkr-Regular.otf",
            "batang.ttc",
        ],
        "sans": ["NotoSansKR-VF.ttf", "NotoSansCJKkr-Regular.otf", "malgun.ttf"],
    }
    roots = [
        Path(os.environ.get("GUKHWADO_FONT_DIR", "")),
        Path(os.environ.get("WINDIR", "C:/Windows")) / "Fonts",
        Path("/usr/share/fonts/opentype/noto"),
        Path("/System/Library/Fonts/Supplemental"),
    ]
    for folder in roots:
        for name in candidates[face]:
            path = folder / name
            if path.is_file():
                result = ImageFont.truetype(str(path), size)
                if "-VF" in name:
                    result.set_variation_by_name(
                        "Bold" if bold and face == "sans" else "SemiBold" if bold else "Regular"
                    )
                return result
    raise FileNotFoundError("A Korean Noto font is needed. Set GUKHWADO_FONT_DIR.")


def eased(v):
    v = min(1, max(0, v))
    return v * v * (3 - 2 * v)


@lru_cache(maxsize=3)
def caption_scrim(placement):
    gradient = Image.new("RGBA", (1, H))
    for y in range(H):
        top = 0.72 * (1 - eased((y - 73) / 78))
        if placement == "lower":
            wash = 0.79 * eased((y - 300) / 205)
        elif placement == "upper":
            wash = 0.79 * (1 - eased((y - 275) / 135))
        else:
            wash = 0
        gradient.putpixel((0, y), (8, 22, 28, round(255 * max(top, wash))))
    return gradient.resize(SIZE)


def caption_lines(text, face, max_width):
    """Balance two Korean lines at word boundaries, keeping every source word."""
    if face.getlength(text) <= max_width:
        return [text]
    words = text.split()
    pairs = [(" ".join(words[:i]), " ".join(words[i:])) for i in range(1, len(words))]
    fits = [(a, b) for a, b in pairs if max(face.getlength(a), face.getlength(b)) <= max_width]
    if fits:
        return min(fits, key=lambda pair: abs(face.getlength(pair[0]) - face.getlength(pair[1])))
    lines = []
    line = ""
    for word in words:
        if face.getlength(word) > max_width:
            raise ValueError(f"A caption word exceeds the safe width: {word}")
        combination = (line + " " + word).strip()
        if line and face.getlength(combination) > max_width:
            lines.append(line)
            line = word
        else:
            line = combination
    return [*lines, line]


def draw_subtitle(draw, text):
    # A flat dark backing keeps changing bright sea foam and pale shells from washing out the type.
    face = font("serif", 53, True)
    lines = caption_lines(text, face, W - 184)
    step = 70
    y = H - 67 - face.size - (len(lines) - 1) * step
    for line in lines:
        x = W // 2
        bounds = draw.textbbox((x, y), line, font=face, anchor="mt")
        draw.rectangle(
            (bounds[0] - 16, bounds[1] - 8, bounds[2] + 16, bounds[3] + 9),
            fill=(13, 27, 34, 216),
        )
        draw.text((x, y), line, font=face, fill="#fff9ea", anchor="mt")
        y += step


def draw_title(draw, beat):
    lyric = beat["style"] == "lyric"
    face = font("serif", 90 if lyric else 78, True)
    detail_face = font("sans", 46)
    title = caption_lines(beat["caption"], face, W - 160)
    detail = caption_lines(beat["detail"], detail_face, W - 160) if beat["detail"] else []
    title_step, detail_step = round(face.size * 1.13), 56
    height = title_step * len(title) + (13 + detail_step * len(detail) if detail else 0)
    upper = beat["visual"] == "water"
    y = 136 if upper else H - 55 - height
    x, anchor = (W - 72, "rt") if lyric else (72, "lt")
    for line in title:
        draw.text(
            (x, y), line, font=face, fill="#fff9eb", anchor=anchor,
            stroke_width=1, stroke_fill="#182421",
        )
        y += title_step
    y += 13
    for line in detail:
        draw.text(
            (x, y), line, font=detail_face, fill="#f5eace", anchor=anchor,
            stroke_width=1, stroke_fill="#20282a",
        )
        y += detail_step


def caption_layer(beat):
    style = beat["style"]
    placement = "upper" if beat["visual"] == "water" else "lower"
    layer = caption_scrim(placement if style in {"title", "lyric"} else "plain").copy()
    draw = ImageDraw.Draw(layer)
    tag = MEDIA_KIND.get(beat["visual"], MAP_CREDIT if beat["visual"] in MAPS else "로컬 AI 창작 영상")
    chapter = f"{beat['chapter']:02d}장   {beat['label']}"
    if beat["start"] == 0:
        chapter = "국화도   ·   " + chapter
    draw.text((62, 35), chapter, font=font("sans", 30, True), fill="#f5f2e8", anchor="lt")
    draw.text((W - 62, 39), tag, font=font("sans", 25), fill="#e5ede9", anchor="rt")
    if beat["visual"] == "school":
        closed = beat["start"] == 16
        if not closed:
            draw.text((72, 244), "2011년 9월 1일", font=font("sans", 36), fill="#f2e4c8", anchor="lt",
                      stroke_width=1, stroke_fill="#242d2d")
        draw.text((70, 296), "1995년" if closed else "18:40", font=font("serif", 67, True),
                  fill="#ffedc8", anchor="lt", stroke_width=1, stroke_fill="#222a2b")
    if style == "line":
        draw_subtitle(draw, beat["caption"])
    elif style in {"title", "lyric"}:
        draw_title(draw, beat)
    return layer


@lru_cache(maxsize=6)
def still(name):
    with Image.open(ART / name) as image:
        return image.convert("RGB")


def framed(image, size=SIZE, zoom=1, focus=(0.5, 0.5)):
    width, height = size
    iw, ih = image.size
    scale = max(width / iw, height / ih) * zoom
    cw, ch = width / scale, height / scale
    cx = min(iw - cw / 2, max(cw / 2, focus[0] * iw))
    cy = min(ih - ch / 2, max(ch / 2, focus[1] * ih))
    return image.transform(
        size,
        Image.Transform.EXTENT,
        (cx - cw / 2, cy - ch / 2, cx + cw / 2, cy + ch / 2),
        Image.Resampling.BICUBIC,
    )


def surface(visual, p):
    t = eased(p)
    if visual == "compare":
        out = Image.new("RGB", SIZE, "#e4dbbd")
        half = W // 2 - 2
        out.paste(
            framed(still("south-shore.webp"), (half, H), 1.02 + 0.035 * t, (0.48, 0.52)), (0, 0)
        )
        out.paste(
            framed(still("north-shore.webp"), (half, H), 1.02 + 0.035 * t, (0.54, 0.5)),
            (W - half, 0),
        )
        d = ImageDraw.Draw(out)
        for x, label in [(63, "남쪽   GH3  ·  풀등"), (W // 2 + 45, "북쪽   GH8  ·  해변")]:
            f = font("sans", 27, True)
            width = round(d.textlength(label, font=f))
            d.rectangle((x - 11, 115, x + width + 12, 157), fill="#263b3a")
            d.text((x, 123), label, font=f, fill="#f9f1dc", anchor="lt")
        return out
    if visual == "water":
        return framed(still("water.webp"), zoom=1.01 + 0.065 * t, focus=(0.55, 0.52))
    raise ValueError(f"No editor for the scene {visual!r}")


@lru_cache(maxsize=1)
def map_paper():
    rng = np.random.default_rng(273)
    y, x = np.mgrid[0:H, 0:W]
    shade = 1 - np.minimum(
        0.9, np.sqrt(((x - W * 0.48) / W) ** 2 + ((y - H * 0.41) / H) ** 2) * 0.63
    )
    grain = rng.normal(0, 1.26, (H, W))
    dark, light = (20, 54, 61), (52, 100, 103)
    shade += 0.063 * np.sin(x / 158 + y / 135)
    rgb = (
        np.array(dark)[None, None, :]
        + (np.array(light) - np.array(dark))[None, None, :] * shade[:, :, None]
    )
    return Image.fromarray(np.clip(rgb + grain[:, :, None], 0, 255).astype(np.uint8))


@lru_cache(maxsize=1)
def coast():
    data = json.loads((ROOT / "public/media/coastline.json").read_text(encoding="utf8"))
    islands = data["islands"]
    links = {}
    for key in ("south", "north"):
        _, a, b = min((math.dist(a, b), a, b) for a in islands["main"] for b in islands[key])
        links[key] = (a, b)
    return islands, links, data["harbor"]


def map_frame(beat, clock, sea):
    t = eased((clock - beat["start"]) / (beat["end"] - beat["start"]))
    key = beat["visual"]
    if key == "shoal":
        focus_y, scale = 441 + 45 * t, 1.33 + 0.14 * t
    elif key == "north":
        a = eased((clock - 53) / 7)
        focus_y, scale = 397 - 81 * a, 1.07 + 0.27 * a
    else:
        focus_y, scale = 403, 1.06

    def pos(point):
        return (round(651 + (point[0] - 262) * scale), round(298 + (point[1] - focus_y) * scale))

    # The close crop shows only water from our local approach shot. The registered
    # coordinates and labels above it come independently from the source coastline.
    base = Image.blend(sea, map_paper(), 0.22)
    d = ImageDraw.Draw(base)
    islands, bridges, harbor = coast()
    if clock < 12:
        water = 0.08
    elif clock < 35:
        water = eased((clock - 31) / 4)
    elif clock < 68:
        water = 1
    else:
        water = 1 - eased((clock - 68) / 3)
    for side, (a, b) in bridges.items():
        start = np.array(pos(a), dtype=float)
        end = np.array(pos(b), dtype=float)
        axis = end - start
        normal = np.array([-axis[1], axis[0]]) / max(np.linalg.norm(axis), 1)
        bank = []
        for direction in (1, -1):
            for i in range(17) if direction == 1 else range(16, -1, -1):
                v = i / 16
                width = (3.4 + 4.4 * abs(v - 0.5) * 2) * water
                c = start + axis * v + normal * (1.6 * math.sin(math.pi * v) + direction * width)
                bank.append(tuple(np.rint(c).astype(int)))
        if water > 0.025:
            wet = np.array([58, 105, 105])
            dry = np.array([214, 189, 137])
            d.polygon(bank, fill=tuple(np.rint(wet * (1 - water) + dry * water).astype(int)))
    for name, poly in islands.items():
        pts = [pos(p) for p in poly]
        d.polygon(pts, fill="#91a499")
        d.line(pts, fill="#eeead7", width=2, joint="curve")
    hx, hy = pos(harbor)
    d.ellipse((hx - 5, hy - 5, hx + 5, hy + 5), fill="#de9b6a", outline="#faf1cc", width=1)
    labels = [
        ("north", (263, 241), "북쪽  매박섬", 1),
        ("main", (235, 434), "국화도 본섬", -1),
        ("south", (184, 575), "남쪽  도지섬", -1),
    ]
    for name, p, label, sign in labels:
        x, y = pos(p)
        if not 79 < y < 485:
            continue
        xr = x + sign * (105 if name == "main" else 78)
        d.line((x + sign * 8, y, xr, y), fill="#a0b8ac", width=1)
        d.text(
            (xr + sign * 12, y),
            label,
            font=font("sans", 26, True),
            fill="#fcf3d6",
            anchor="lm" if sign > 0 else "rm",
        )
    if 79 < hy < 484 and key != "north":
        d.text((hx + 15, hy + 4), "국화항", font=font("sans", 20), fill="#f8d4af", anchor="lm")
    return base


def probe(path):
    fields = (
        "stream=codec_type,codec_name,profile,width,height,nb_frames,avg_frame_rate,pix_fmt,"
        "sample_rate,channels,duration:format=duration:chapter=start_time,end_time:chapter_tags=title"
    )
    return json.loads(
        subprocess.check_output(
            ["ffprobe", "-v", "error", "-show_entries", fields, "-of", "json", str(path)]
        )
    )


def scene_preview(video, beats, destination):
    width, height, footer = 384, 216, 21
    numbers = [(beat["start"] + beat["end"]) * FPS // 2 for beat in beats]
    select = "+".join(f"eq(n\\,{number})" for number in numbers)
    raw = subprocess.check_output(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-threads",
            "3",
            "-i",
            str(video),
            "-map",
            "0:v:0",
            "-vf",
            f"select={select},scale={width}:{height}:flags=lanczos",
            "-fps_mode",
            "vfr",
            "-f",
            "rawvideo",
            "-pix_fmt",
            "rgb24",
            "pipe:1",
        ]
    )
    frame_size = width * height * 3
    if len(raw) != frame_size * len(beats):
        raise RuntimeError("Missing an edited scene in the contact sheet")
    rows = math.ceil(len(beats) / 4)
    sheet = Image.new("RGB", (4 * width, rows * (height + footer)), "#14242a")
    draw = ImageDraw.Draw(sheet)
    for index, beat in enumerate(beats):
        x, y = (index % 4) * width, (index // 4) * (height + footer)
        data = raw[index * frame_size : (index + 1) * frame_size]
        sheet.paste(Image.frombytes("RGB", (width, height), data), (x, y))
        caption = f"{index + 1:02d}    {beat['start']:02d}–{beat['end']:02d}초"
        draw.text(
            (x + 10, y + height + 2), caption, fill="#f1e7cd", font=font("sans", 14), anchor="lt"
        )
    sheet.save(destination, quality=93, subsampling=0)


def video_frames(file, length, repeated, *, water_only=False):
    duration = float(probe(file)["format"]["duration"])
    # Reprise the end of the first harbor motif. Adjacent pine scenes share one continuous shot.
    trim = max(0, duration - length) if repeated else 0
    factor = length / max(0.001, duration - trim)
    cadence = f"fps={FPS}"
    if file in (VIDEO["pebbles"], VIDEO["rock"]) and factor > 1.25:
        # Blend adjacent source exposures when these quiet, continuous close-ups slow down.
        cadence = f"framerate=fps={FPS}:interp_start=0:interp_end=255:flags=0"
    water_crop = "crop=trunc(iw*0.39/2)*2:trunc(ih*0.39/2)*2:trunc(iw*0.30):ih-oh-2," if water_only else ""
    chain = (
        f"trim=start={trim:.7f},setpts=(PTS-STARTPTS)*{factor:.8f},"
        f"{water_crop}"
        f"scale={W}:{H}:force_original_aspect_ratio=increase,crop={W}:{H},setsar=1,"
        f"{cadence},tpad=stop_mode=clone:stop_duration=0.3,format=rgb24"
    )
    args = [
        "ffmpeg",
        "-nostdin",
        "-hide_banner",
        "-loglevel",
        "error",
        "-threads",
        "3",
        "-i",
        str(file),
        "-an",
        "-vf",
        chain,
        "-frames:v",
        str(length * FPS),
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "pipe:1",
    ]
    proc = subprocess.Popen(args, stdout=subprocess.PIPE)
    try:
        for _ in range(length * FPS):
            raw = proc.stdout.read(W * H * 3)
            if len(raw) != W * H * 3:
                raise RuntimeError(f"Short decode from {file.name}")
            yield Image.frombytes("RGB", SIZE, raw)
        if proc.wait() != 0:
            raise RuntimeError(f"FFmpeg could not decode {file.name}")
    finally:
        proc.stdout.close()
        if proc.poll() is None:
            proc.terminate()
            proc.wait()


def edit(chapters, beats, temp):
    meta = Path(temp) / "chapters.ffmeta"
    lines = [
        ";FFMETADATA1",
        "title=섬을 읽는 여행 · 국화도",
        "artist=국화도 섬 이야기 웹",
        "comment=로컬 LTX-2.5 항해·해안·지질 창작 영상, 문헌에 따른 학교 공연 재구성, 기획서 재구성 삽화. 해안선 © OpenStreetMap contributors, ODbL 1.0 — https://www.openstreetmap.org/copyright",
    ]
    for c in chapters:
        lines += [
            "[CHAPTER]",
            "TIMEBASE=1/1000",
            f"START={1000 * c['beats'][0][0]}",
            f"END={1000 * c['beats'][-1][1]}",
            f"title={c['label']} · {c['title']}",
        ]
    meta.write_text("\n".join(lines) + "\n", encoding="utf8")
    dest = Path(temp) / "gukhwado-88s.mp4"
    chapter_starts = ",".join(str(c["beats"][0][0]) for c in chapters)
    args = [
        "ffmpeg",
        "-nostdin",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgb24",
        "-s:v",
        f"{W}x{H}",
        "-r",
        str(FPS),
        "-i",
        "pipe:0",
        "-f",
        "ffmetadata",
        "-i",
        str(meta),
        "-map",
        "0:v:0",
        "-an",
        "-map_metadata",
        "1",
        "-map_chapters",
        "1",
        "-c:v",
        "libx264",
        "-threads",
        "4",
        "-preset",
        "medium",
        "-crf",
        "22",
        "-vf",
        "scale=out_color_matrix=bt709,format=yuv420p",
        "-pix_fmt",
        "yuv420p",
        "-colorspace",
        "bt709",
        "-color_primaries",
        "bt709",
        "-color_trc",
        "bt709",
        "-g",
        str(FPS * 2),
        "-force_key_frames",
        chapter_starts,
        "-movflags",
        "+faststart+use_metadata_tags",
        str(dest),
    ]
    proc = subprocess.Popen(args, stdin=subprocess.PIPE)
    transition = None
    used = set()
    try:
        for visual, group in itertools.groupby(beats, key=lambda b: b["visual"]):
            group = list(group)
            start = group[0]["start"]
            end = group[-1]["end"]
            duration = end - start
            moving = visual in VIDEO
            source = video_frames(VIDEO[visual], duration, visual in used) if moving else None
            if visual in MAPS:
                source = video_frames(VIDEO["approach"], duration, False, water_only=True)
            used.add(visual)
            try:
                for beat in group:
                    overlay = caption_layer(beat)
                    print(f"{beat['start']:02d}-{beat['end']:02d}  {beat['title']}", flush=True)
                    for f in range(beat["start"] * FPS, beat["end"] * FPS):
                        clock = f / FPS
                        pos = (f - start * FPS) / max(1, duration * FPS - 1)
                        if moving:
                            frame = next(source)
                        elif visual in MAPS:
                            frame = map_frame(beat, clock, next(source))
                        else:
                            frame = surface(visual, pos)
                        first = f - start * FPS
                        if transition is not None and first < 6:
                            frame = Image.blend(transition, frame, eased((first + 1) / 6))
                        if f + 1 == end * FPS:
                            transition = frame.copy()
                        frame.paste(overlay, (0, 0), overlay)
                        proc.stdin.write(frame.tobytes())
                if source is not None and next(source, None) is not None:
                    raise RuntimeError(f"Unexpected extra source frame from {visual}")
            finally:
                if source is not None:
                    source.close()
        proc.stdin.close()
        if proc.wait() != 0:
            raise RuntimeError("FFmpeg could not finish the film")
    finally:
        if proc.poll() is None:
            proc.terminate()
            proc.wait()
    return dest


def stream_digest(path, selector):
    return subprocess.check_output(
        [
            "ffmpeg",
            "-nostdin",
            "-v",
            "error",
            "-i",
            str(path),
            "-map",
            selector,
            "-c",
            "copy",
            "-f",
            "hash",
            "-hash",
            "sha256",
            "-",
        ]
    ).strip()


def video_packet_clock(path):
    return subprocess.check_output(
        [
            "ffprobe",
            "-v",
            "error",
            "-select_streams",
            "v:0",
            "-show_packets",
            "-show_entries",
            "packet=pts,dts,duration,size,flags",
            "-of",
            "compact=p=0:nk=1",
            str(path),
        ]
    )


def attach_score(source, score, dest, chapters):
    audio = [s for s in probe(score)["streams"] if s["codec_type"] == "audio"]
    if (
        len(audio) != 1
        or audio[0]["codec_name"] != "aac"
        or audio[0]["profile"] != "LC"
        or audio[0]["channels"] != 2
        or audio[0]["sample_rate"] != "48000"
        or abs(float(audio[0]["duration"]) - 88) > 0.001
    ):
        raise ValueError("The production score must be 88 seconds of 48 kHz stereo AAC-LC.")
    subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-y",
            "-v",
            "error",
            "-i",
            str(source),
            "-i",
            str(score),
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c",
            "copy",
            "-map_metadata",
            "0",
            "-map_chapters",
            "0",
            "-metadata:s:a:0",
            "handler_name=국화도 · 창작 음악과 파도음",
            "-movflags",
            "+faststart+use_metadata_tags",
            str(dest),
        ],
        check=True,
    )
    if (
        stream_digest(source, "0:v:0") != stream_digest(dest, "0:v:0")
        or video_packet_clock(source) != video_packet_clock(dest)
        or stream_digest(score, "0:a:0") != stream_digest(dest, "0:a:0")
    ):
        raise RuntimeError(
            "The stream-copy mux changed a picture packet, timestamp or audio packet."
        )
    data = probe(dest)
    video = next(s for s in data["streams"] if s["codec_type"] == "video")
    exported_audio = [s for s in data["streams"] if s["codec_type"] == "audio"]
    chapter_clock = [
        (float(c["start_time"]), float(c["end_time"]), c["tags"]["title"])
        for c in data.get("chapters", [])
    ]
    expected_clock = [
        (c["beats"][0][0], c["beats"][-1][1], f"{c['label']} · {c['title']}") for c in chapters
    ]
    if (
        video["codec_name"] != "h264"
        or int(video["nb_frames"]) != 88 * FPS
        or video["avg_frame_rate"] != "24/1"
        or [video["width"], video["height"]] != [W, H]
        or video["pix_fmt"] != "yuv420p"
        or abs(float(data["format"]["duration"]) - 88) > 0.001
        or chapter_clock != expected_clock
        or len(exported_audio) != 1
        or exported_audio[0]["codec_name"] != "aac"
        or abs(float(exported_audio[0]["duration"]) - 88) > 0.001
    ):
        raise RuntimeError(f"Unexpected film format: {data}")
    subprocess.run(
        [
            "ffmpeg",
            "-nostdin",
            "-hide_banner",
            "-loglevel",
            "error",
            "-xerror",
            "-i",
            str(dest),
            "-map",
            "0:v:0",
            "-map",
            "0:a:0",
            "-threads",
            "3",
            "-f",
            "null",
            "-",
        ],
        check=True,
    )
    return dest


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--attach-score",
        action="store_true",
        help="Copy the existing video and production score into the final MP4.",
    )
    args = parser.parse_args()
    chapters, beats = storyboard()
    inputs = [FINAL, SCORE] if args.attach_score else [*VIDEO.values(), SCORE]
    for path in inputs:
        if not path.is_file():
            raise FileNotFoundError(f"Missing local film input: {path}")
    # Same-volume staging gives readers the complete, validated film in one replacement.
    temp = ROOT / f".film-edit-{uuid4().hex}"
    temp.mkdir(mode=0o755)
    try:
        rendered = FINAL if args.attach_score else edit(chapters, beats, temp)
        scored = attach_score(rendered, SCORE, temp / "scored.mp4", chapters)
        if not args.attach_score and PREVIEW.parent.is_dir():
            scene_preview(scored, beats, temp / PREVIEW.name)
        os.replace(scored, FINAL)
        if (temp / PREVIEW.name).is_file():
            os.replace(temp / PREVIEW.name, PREVIEW)
    finally:
        (temp / FINAL.name).unlink(missing_ok=True)
        (temp / "scored.mp4").unlink(missing_ok=True)
        (temp / PREVIEW.name).unlink(missing_ok=True)
        (temp / "chapters.ffmeta").unlink(missing_ok=True)
        temp.rmdir()
    print(
        f"Verified {FINAL.name} · 88.000 s · {W}×{H} · 24 fps · AAC stereo · {FINAL.stat().st_size:,} bytes"
    )
