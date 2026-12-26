# Builds the game's sound sprite from CC0 sources (plan 3.1/3.2, reworked in 3.5). Run headless
# with Blender's audio library (aud), which decodes and encodes OGG/MP3 without ffmpeg:
#
#   "<blender.exe>" -b --factory-startup -P tools/blender/audio_prep.py -- <downloads dir> <repo root>
#
# <downloads dir> holds the unpacked sources (docs/credits.md says where each comes from):
#   casino/Audio/*.ogg (Kenney Casino Audio), ui/Audio/*.ogg (Kenney Interface Sounds),
#   rpg/OGG/*.ogg (Kenney RPG Audio), jingles/OGG/jingles_*/*.ogg (Kenney Music Jingles).
# Writes:
#   apps/client/public/assets/sfx/sfx.ogg + sfx.mp3   one mono sprite of every effect and music cue
#   apps/client/src/audio/sprite.ts                   sprite offsets, generated (don't edit)
#
# There is no background loop: players talk over the table, so the game only makes sounds for
# things that happen, plus short music cues (new hand, river, all-in, the win).
import os
import sys

import aud
import numpy as np

RATE = 44100
GAP = 0.08  # seconds of silence between sprite entries
C, U, R, J = "casino/Audio/", "ui/Audio/", "rpg/OGG/", "jingles/OGG/jingles_"


def part(file, at=0.0, gain=1.0, lowpass=None, cut=None, rate=1.0, onpeak=False):
    """One layer of a composed sound: a source file placed `at` seconds in, optionally cut short,
    low-passed (Hz) or replayed faster/slower (`rate`, pitch and speed together)."""
    return dict(file=file, at=at, gain=gain, lowpass=lowpass, cut=cut, rate=rate, onpeak=onpeak)


# key -> layers. Variants share a key prefix ("deal_3"); the engine picks one at random.
SOURCES = {
    # Dealing: a crisp card slide across the felt, kept short.
    **{f"deal_{n}": [part(C + f"card-slide-{i}.ogg", cut=0.34)] for n, i in enumerate((1, 2, 3, 4, 5, 6, 8), 1)},
    # Turning a card over: a quick paper flick, then the card snapping onto the felt.
    **{f"flip_{i}": [part(R + "bookFlip3.ogg", gain=0.55, lowpass=6000, cut=0.12), part(C + f"card-place-{i}.ogg", at=0.05, cut=0.25, onpeak=True)] for i in range(1, 5)},
    # Folding: cards flicked away, a short slide that ends in a soft, muffled pat on the muck.
    **{
        f"fold_{i}": [part(C + f"card-slide-{s}.ogg", gain=0.8, lowpass=3500, cut=0.2, rate=0.92), part(C + f"card-place-{p}.ogg", at=0.13, gain=0.45, lowpass=1400, cut=0.15, onpeak=True)]
        for i, (s, p) in enumerate([(2, 1), (4, 3), (6, 2)], 1)
    },
    "shuffle_1": [part(C + "card-shuffle.ogg", cut=1.4)],
    # Checking: two knuckle raps on the wooden rail. A wood hit's first transient, muffled, twice,
    # the second a touch softer and lower like a real hand.
    **{
        f"knock_{i}": [part(R + src, gain=1.0, lowpass=1700, cut=0.07), part(R + src, at=0.15, gain=0.72, lowpass=1500, cut=0.07, rate=0.96)]
        for i, src in enumerate(["footstep00.ogg", "footstep02.ogg", "chop.ogg"], 1)
    },
    # Chips: a single chip laid down (blinds, small bets), a stack set down (bets, gathers), chips
    # clattering together (all-in).
    **{f"lay_{i}": [part(C + f"chip-lay-{i}.ogg")] for i in range(1, 4)},
    **{f"stack_{i}": [part(C + f"chips-stack-{i}.ogg")] for i in range(1, 7)},
    **{f"collide_{i}": [part(C + f"chips-collide-{i}.ogg")] for i in range(1, 5)},
    # Interface.
    **{f"click_{i}": [part(U + f"click_00{i}.ogg")] for i in range(1, 4)},
    "tick_1": [part(U + "tick_001.ogg")],
    "turn_1": [part(U + "bong_001.ogg")],
    **{f"pop_{i}": [part(U + f"pluck_00{i}.ogg")] for i in range(1, 3)},
    # Music cues (short jingles, music bus). The win: a sax line rising D-E-F#-G and landing home;
    # a big pot adds the same line on pizzicato strings an octave below.
    "cuewin_1": [part(J + "SAX/jingles_SAX10.ogg")],
    "cuebigwin_1": [part(J + "SAX/jingles_SAX10.ogg"), part(J + "PIZZA/jingles_PIZZA10.ogg", gain=0.8)],
    "cuestart_1": [part(J + "SAX/jingles_SAX08.ogg")],
    "cueriver_1": [part(J + "PIZZA/jingles_PIZZA16.ogg")],
    "cueallin_1": [part(J + "SAX/jingles_SAX04.ogg")],
}


def load(path):
    s = aud.Sound(path)
    rate, ch = s.specs
    if int(rate) != RATE:
        s = s.resample(RATE, True)
    return s.data().astype(np.float32)


def mono(d):
    return d.mean(axis=1) if d.ndim == 2 and d.shape[1] > 1 else d.reshape(-1)


def start(x, rel_db=-20.0, pad=0.008):
    """Index where the sound really starts: the first sample within `rel_db` of its peak (so quiet
    pre-roll noise in a recording doesn't delay the hit), less a little pad."""
    idx = np.where(np.abs(x) > np.abs(x).max() * 10 ** (rel_db / 20))[0]
    return max(0, idx[0] - int(pad * RATE)) if len(idx) else 0


def trim(x, thresh_db=-50.0, pad=0.01):
    """Cut leading/trailing silence, then a 3 ms fade in and a 15 ms fade out."""
    idx = np.where(np.abs(x) > 10 ** (thresh_db / 20))[0]
    if len(idx) == 0:
        return x
    x = x[max(0, idx[0] - int(pad * RATE)) : min(len(x), idx[-1] + int(pad * RATE))].copy()
    fi, fo = min(int(0.003 * RATE), len(x) // 4), min(int(0.015 * RATE), len(x) // 4)
    x[:fi] *= np.linspace(0, 1, fi)
    x[-fo:] *= np.linspace(1, 0, fo)
    return x


def lowpass(x, hz):
    """Smooth 4th-order-like low-pass in the frequency domain (muffles a hit into a knuckle rap)."""
    f = np.fft.rfftfreq(len(x), 1 / RATE)
    return np.fft.irfft(np.fft.rfft(x) / (1 + (f / hz) ** 4), len(x)).astype(np.float32)


def resample(x, rate):
    """Play `rate` times faster (pitch up) or slower (pitch down)."""
    if rate == 1.0:
        return x
    n = int(len(x) / rate)
    return np.interp(np.arange(n) * rate, np.arange(len(x)), x).astype(np.float32)


def layer(src, p):
    x = mono(load(os.path.join(src, p["file"])))
    x = x[max(0, int(np.argmax(np.abs(x))) - int(0.012 * RATE)) if p["onpeak"] else start(x) :].copy()
    if p["cut"]:
        x = x[: int(p["cut"] * RATE)].copy()
        fo = min(int(0.03 * RATE), len(x) // 3)
        x[-fo:] *= np.linspace(1, 0, fo) ** 2
    if p["lowpass"]:
        x = lowpass(x, p["lowpass"])
    return resample(x, p["rate"]) * p["gain"]


def compose(src, parts):
    xs = [(int(p["at"] * RATE), layer(src, p)) for p in parts]
    out = np.zeros(max(a + len(x) for a, x in xs), dtype=np.float32)
    for a, x in xs:
        out[a : a + len(x)] += x
    return out


def normalize_peak(x, peak_db=-1.0):
    p = np.abs(x).max()
    return x if p == 0 else x * (10 ** (peak_db / 20) / p)


def write(data, path, bitrate):
    data = np.clip(data, -1, 1).astype(np.float32).reshape(-1, 1)
    s = aud.Sound.buffer(data, float(RATE))
    for ext, container, codec in (("ogg", aud.CONTAINER_OGG, aud.CODEC_VORBIS), ("mp3", aud.CONTAINER_MP3, aud.CODEC_MP3)):
        s.write(f"{path}.{ext}", rate=RATE, channels=aud.CHANNELS_MONO, format=aud.FORMAT_S16, container=container, codec=codec, bitrate=bitrate)
    print(f"  {os.path.basename(path)}: {len(data) / RATE:.1f}s, ogg {os.path.getsize(path + '.ogg') // 1024} KB, mp3 {os.path.getsize(path + '.mp3') // 1024} KB")


def main():
    args = sys.argv[sys.argv.index("--") + 1 :]
    src, repo = args[0], args[1]
    out = os.path.join(repo, "apps", "client", "public", "assets", "sfx")
    os.makedirs(out, exist_ok=True)

    # Each entry: composed, trimmed, peak-normalised; levels are set in code (mixer.ts).
    parts, sprite, t = [], {}, 0.0
    gap = np.zeros(int(GAP * RATE), dtype=np.float32)
    for key, layers in SOURCES.items():
        x = normalize_peak(trim(compose(src, layers)))
        sprite[key] = (round(t * 1000), round(len(x) / RATE * 1000))
        parts += [x, gap]
        t += (len(x) + len(gap)) / RATE
    print("sprite:")
    write(np.concatenate(parts), os.path.join(out, "sfx"), 96000)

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


if __name__ == "__main__":
    main()
