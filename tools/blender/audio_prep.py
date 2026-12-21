# Builds the game's audio from the CC0 sources (plan 3.1/3.2). Run headless with Blender's audio
# library (aud), which decodes and encodes OGG/MP3 without ffmpeg on the machine:
#
#   "<blender.exe>" -b --factory-startup -P tools/blender/audio_prep.py -- <downloads dir> <repo root>
#
# <downloads dir> holds the unpacked sources (see SOURCES; docs/credits.md says where each comes from):
#   casino/Audio/*.ogg (Kenney Casino Audio), ui/Audio/*.ogg (Kenney Interface Sounds),
#   rain/3.ogg (Ylmir "Rain (loopable)"), jazz3/j.wav (Spring Spring "Jazz").
# Writes:
#   apps/client/public/assets/sfx/sfx.ogg + sfx.mp3   one mono sprite of every short effect
#   apps/client/public/assets/sfx/rain.ogg + .mp3     seamless rain loop (ambience bus)
#   apps/client/public/assets/sfx/music.ogg + .mp3    seamless jazz loop (music bus)
#   apps/client/src/audio/sprite.ts                   sprite offsets, generated (don't edit)
import os
import sys

import aud
import numpy as np

RATE = 44100
GAP = 0.08  # seconds of silence between sprite entries

# key -> source file. Variants share a key prefix ("deal_3"); the engine picks one at random.
SOURCES = {
    **{f"deal_{i}": f"casino/Audio/card-slide-{i}.ogg" for i in range(1, 9)},
    **{f"place_{i}": f"casino/Audio/card-place-{i}.ogg" for i in range(1, 5)},
    **{f"shove_{i}": f"casino/Audio/card-shove-{i}.ogg" for i in range(1, 5)},
    **{f"fan_{i}": f"casino/Audio/card-fan-{i}.ogg" for i in range(1, 3)},
    "shuffle_1": "casino/Audio/card-shuffle.ogg",
    **{f"lay_{i}": f"casino/Audio/chip-lay-{i}.ogg" for i in range(1, 4)},
    **{f"handle_{i}": f"casino/Audio/chips-handle-{i}.ogg" for i in range(1, 7)},
    **{f"stack_{i}": f"casino/Audio/chips-stack-{i}.ogg" for i in range(1, 7)},
    **{f"collide_{i}": f"casino/Audio/chips-collide-{i}.ogg" for i in range(1, 5)},
    **{f"glass_{i}": f"ui/Audio/glass_00{i}.ogg" for i in range(1, 7)},
    **{f"click_{i}": f"ui/Audio/click_00{i}.ogg" for i in range(1, 4)},
    "tick_1": "ui/Audio/tick_001.ogg",
    "turn_1": "ui/Audio/bong_001.ogg",
    **{f"confirm_{i}": f"ui/Audio/confirmation_00{i}.ogg" for i in range(1, 3)},
    "bigwin_1": "ui/Audio/maximize_006.ogg",
    **{f"pop_{i}": f"ui/Audio/pluck_00{i}.ogg" for i in range(1, 3)},
}
# Longest a sprite entry may be (the shuffle is 3 s; the first 1.4 s is the riffle).
MAX_LEN = {"shuffle_1": 1.4}


def load(path):
    s = aud.Sound(path)
    rate, ch = s.specs
    d = s.data().astype(np.float32)
    if int(rate) != RATE:
        s = s.resample(RATE, True)
        d = s.data().astype(np.float32)
    return d


def mono(d):
    return d.mean(axis=1) if d.ndim == 2 and d.shape[1] > 1 else d.reshape(-1)


def trim(x, thresh_db=-50.0, pad=0.01):
    """Cut leading/trailing silence, then a 3 ms fade in and a 15 ms fade out."""
    t = 10 ** (thresh_db / 20)
    idx = np.where(np.abs(x) > t)[0]
    if len(idx) == 0:
        return x
    a = max(0, idx[0] - int(pad * RATE))
    b = min(len(x), idx[-1] + int(pad * RATE))
    x = x[a:b].copy()
    fi, fo = min(int(0.003 * RATE), len(x) // 4), min(int(0.015 * RATE), len(x) // 4)
    x[:fi] *= np.linspace(0, 1, fi)
    x[-fo:] *= np.linspace(1, 0, fo)
    return x


def normalize_peak(x, peak_db=-1.0):
    p = np.abs(x).max()
    return x if p == 0 else x * (10 ** (peak_db / 20) / p)


def seamless(d, xfade):
    """Make a loop: the last `xfade` seconds fade into the first, then the head is cut."""
    n = int(xfade * RATE)
    head, body = d[:n], d[n:]
    w = np.linspace(0, 1, n).reshape(-1, 1) if d.ndim == 2 else np.linspace(0, 1, n)
    body = body.copy()
    body[-n:] = body[-n:] * (1 - w) + head * w
    return body


def rms_db(x):
    return 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)


def write(data, path, channels, bitrate):
    data = np.clip(data, -1, 1).astype(np.float32)
    if data.ndim == 1:
        data = data.reshape(-1, 1)
    s = aud.Sound.buffer(data, float(RATE))
    ch = aud.CHANNELS_MONO if channels == 1 else aud.CHANNELS_STEREO
    s.write(path + ".ogg", rate=RATE, channels=ch, format=aud.FORMAT_S16, container=aud.CONTAINER_OGG, codec=aud.CODEC_VORBIS, bitrate=bitrate)
    s.write(path + ".mp3", rate=RATE, channels=ch, format=aud.FORMAT_S16, container=aud.CONTAINER_MP3, codec=aud.CODEC_MP3, bitrate=bitrate)
    print(f"  {os.path.basename(path)}: {len(data) / RATE:.1f}s, ogg {os.path.getsize(path + '.ogg') // 1024} KB, mp3 {os.path.getsize(path + '.mp3') // 1024} KB")


def main():
    args = sys.argv[sys.argv.index("--") + 1 :]
    src, repo = args[0], args[1]
    out = os.path.join(repo, "apps", "client", "public", "assets", "sfx")
    os.makedirs(out, exist_ok=True)

    # 1. Effects sprite (mono). Each entry: trimmed, peak-normalised; levels are set in code (sfx.ts).
    parts, sprite, t = [], {}, 0.0
    gap = np.zeros(int(GAP * RATE), dtype=np.float32)
    for key, rel in SOURCES.items():
        x = trim(mono(load(os.path.join(src, rel))))
        if key in MAX_LEN:
            n = int(MAX_LEN[key] * RATE)
            x = x[:n].copy()
            fo = int(0.12 * RATE)
            x[-fo:] *= np.linspace(1, 0, fo)
        x = normalize_peak(x)
        sprite[key] = (round(t * 1000), round(len(x) / RATE * 1000))
        parts += [x, gap]
        t += (len(x) + len(gap)) / RATE
    print("sprite:")
    write(np.concatenate(parts), os.path.join(out, "sfx"), 1, 96000)

    # 2. Rain loop (stereo): ~-24 dB RMS so the ambience bus starts from a known level.
    rain = seamless(load(os.path.join(src, "rain/3.ogg")), 2.0)
    rain *= 10 ** ((-24 - rms_db(rain)) / 20)
    write(rain, os.path.join(out, "rain"), 2, 96000)

    # 3. Music loop (stereo): -20 dB RMS, 3 s crossfade at the seam.
    music = seamless(load(os.path.join(src, "jazz3/j.wav")), 3.0)
    music *= 10 ** ((-20 - rms_db(music)) / 20)
    write(music, os.path.join(out, "music"), 2, 112000)

    # 4. Offsets for the engine.
    lines = [
        "// Generated by tools/blender/audio_prep.py: offsets into /assets/sfx/sfx.(ogg|mp3). Don't edit.",
        "export const SPRITE: Record<string, [number, number]> = {",
        *[f'  "{k}": [{a}, {d}],' for k, (a, d) in sprite.items()],
        "};",
        "",
    ]
    with open(os.path.join(repo, "apps", "client", "src", "audio", "sprite.ts"), "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines))
    print(f"sprite.ts: {len(sprite)} entries")


main()
