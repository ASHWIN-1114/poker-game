# Builds the emote and throwable sprite from CC0 recordings plus a few synthesized layers (F47). Run
# headless with Blender's audio library, like audio_prep.py (whose helpers it reuses):
#
#   "<blender.exe>" -b --factory-startup -P tools/audio/emote_prep.py -- <downloads dir> <repo root>
#
# <downloads dir> holds BigSoundBank recordings as <id>.ogg (https://bigsoundbank.com/UPLOAD/ogg/<id>.ogg,
# all CC0; docs/credits.md). Writes:
#   apps/client/public/assets/sfx/emotes.ogg + emotes.mp3   one mono sprite, one clip per emote / throw sound
#   apps/client/src/audio/emoteSprite.ts                    offsets, generated (don't edit)
#
# Every clip is levelled to the same loudness (loudest 100 ms), so gains in emoteSfx.ts mean something.
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from audio_prep import GAP, RATE, load, lowpass, mono, resample, trim, write  # noqa: E402

rng = np.random.default_rng(7)
CACHE = {}


def rec(num, src_at=0.0, cut=None, at=0.0, gain=1.0, rate=1.0, lp=None, hp=None, fade=0.08):
    """A recording: `cut` seconds from `src_at`, peak-normalised, replayed at `rate`, placed `at`."""
    return ("rec", dict(num=num, src_at=src_at, cut=cut, at=at, gain=gain, rate=rate, lp=lp, hp=hp, fade=fade))


def syn(x, at=0.0, gain=1.0):
    return ("syn", dict(x=x, at=at, gain=gain))


# --- synthesized layers -------------------------------------------------------------------------
def T(dur):
    return np.arange(int(dur * RATE)) / RATE


def decay(dur, k=5.0, attack=0.004):
    t = T(dur)
    return np.minimum(1, t / attack) * np.exp(-k * t / dur) * np.minimum(1, (dur - t) / 0.01)


def note(freq, dur, k=5.0, kind="bell"):
    """bell: sine with stretched partials; pluck: marimba-like; lead: soft saw."""
    t = T(dur)
    if kind == "bell":
        x = np.sin(2 * np.pi * freq * t) + 0.35 * np.sin(2 * np.pi * freq * 2.76 * t) * np.exp(-9 * t) + 0.15 * np.sin(2 * np.pi * freq * 5.4 * t) * np.exp(-16 * t)
    elif kind == "pluck":
        x = np.sin(2 * np.pi * freq * t) + 0.5 * np.sin(2 * np.pi * freq * 4 * t) * np.exp(-30 * t)
    else:
        x = sum(np.sin(2 * np.pi * freq * h * t) / h for h in range(1, 9))
    return x * decay(dur, k)


def glide(f0, f1, dur, k=3.0, harm=1):
    t = T(dur)
    ph = 2 * np.pi * np.cumsum(f0 * (f1 / f0) ** (t / dur)) / RATE
    return sum(np.sin(ph * h) / h for h in range(1, harm + 1)) * decay(dur, k)


def seq(freqs, step, dur, kind="bell", k=5.0):
    out = np.zeros(int((step * (len(freqs) - 1) + dur) * RATE) + 1)
    for i, f in enumerate(freqs):
        x = note(f, dur, k, kind)
        a = int(i * step * RATE)
        out[a : a + len(x)] += x
    return out


def noise(dur, lo, hi, k=4.0, attack=0.004):
    x = rng.standard_normal(int(dur * RATE))
    f = np.fft.rfftfreq(len(x), 1 / RATE)
    s = np.fft.rfft(x) / (1 + (f / hi) ** 4) * (1 - 1 / (1 + (f / max(lo, 1)) ** 4))
    x = np.fft.irfft(s, len(x))
    return x / np.abs(x).max() * decay(dur, k, attack)


def shimmer(n, dur, lo=2000, hi=6500):
    """Fairy dust: many tiny bells at random from a major pentatonic."""
    scale = [f for o in range(1, 5) for f in np.array([523.25, 587.33, 659.25, 783.99, 880.0]) * 2**o if lo <= f <= hi]
    out = np.zeros(int((dur + 0.6) * RATE))
    for i in range(n):
        x = note(rng.choice(scale), 0.5, 6) * rng.uniform(0.3, 1)
        a = int(dur * (i / n) ** 1.3 * RATE)
        out[a : a + len(x)] += x
    return out


def crickets(dur):
    t = T(dur)
    chirp = np.sin(2 * np.pi * 4300 * t) * (np.sin(2 * np.pi * 32 * t) > 0) * ((t % 0.62) < 0.3)
    return chirp * np.minimum(1, t / 0.05) * np.minimum(1, (dur - t) / 0.2)


def boom(dur, f=80, tail=420):
    """Explosion body: a sub drop, a crunchy blast and a long rolling rumble."""
    t = T(dur)
    rumble = noise(dur, 25, tail, 3.2, 0.01) * (1 + 0.5 * np.sin(2 * np.pi * 5.3 * t + 3 * np.sin(2 * np.pi * 1.7 * t)))
    grit = noise(dur, 250, 2200, 5, 0.002) * (1 + 0.6 * np.sign(np.sin(2 * np.pi * 13 * t + 5 * np.sin(2 * np.pi * 3.1 * t))))
    x = rumble * 1.2 + grit * 0.9
    sub = glide(f * 1.6, 28, min(dur, 1.1), 3)
    x[: len(sub)] += sub * 1.2
    crack = noise(0.4, 400, 6500, 5, 0.001)
    x[: len(crack)] += crack * 1.5
    return np.tanh(2.2 * x)


# key -> (layers, reverb wet 0..1). Variants share a prefix, as in audio_prep.py.
RAINBOW = [523.25, 587.33, 659.25, 783.99, 880.0, 1046.5]
CLIPS = {
    # --- emotes: short, one clear idea each
    "wave_1": ([syn(seq([784, 1046.5], 0.16, 0.5, "pluck"), gain=0.8), rec("1801", 0.2, 0.4, gain=0.35, rate=1.7), rec("1801", 0.2, 0.4, at=0.2, gain=0.3, rate=1.9)], 0.15),
    "laugh_1": ([rec("0475", 0.02, 1.25, fade=0.25)], 0.05),
    "laugh_2": ([rec("2094", 0.55, 1.2, fade=0.25)], 0.05),
    "cry_1": ([rec("0233", 2.14, 1.35, fade=0.3)], 0.05),
    "angry_1": ([rec("0228", 0.2, 1.0, gain=0.8, rate=1.25, hp=500, fade=0.4), syn(glide(95, 160, 0.6, 1.5, 9), gain=0.4)], 0.05),
    "clap_1": ([rec("0814", 0.3, 1.6, fade=0.7)], 0.1),
    "thumbs_1": ([rec("0479", 0.0, 0.9, fade=0.5), syn(glide(380, 900, 0.12, 2), gain=0.6)], 0.1),
    "think_1": ([rec("2137", 0.0, 0.95, gain=0.7, fade=0.05), syn(seq([392, 466.2, 440], 0.28, 0.4, "pluck"), gain=0.6)], 0.1),
    "cool_1": ([syn(np.tanh(1.6 * seq([98, 98, 116.5, 130.8], 0.17, 0.32, "lead", 4)), gain=0.8), syn(noise(0.09, 1500, 4500, 6), at=0.17, gain=0.9), syn(noise(0.09, 1500, 4500, 6), at=0.51, gain=0.9)], 0.18),
    "shock_1": ([rec("1663", 0.08, 1.0, fade=0.3)], 0.12),
    "sweat_1": ([rec("1405", 1.9, 1.0, gain=1.0, fade=0.3), syn(glide(700, 1700, 0.07, 2), gain=0.35), syn(glide(800, 1900, 0.07, 2), at=0.16, gain=0.3)], 0.05),
    "money_1": ([rec("1783", gain=0.7), rec("0479", 0.0, 0.7, at=0.1, gain=0.8, rate=1.15, fade=0.4), rec("0193", 0.05, 0.75, at=0.2, gain=0.8, fade=0.3)], 0.08),
    "poker_1": ([syn(crickets(1.5), gain=0.7)], 0.2),
    "fire_1": ([rec("1340", 0.05, 1.2, fade=0.5), syn(noise(0.9, 120, 1800, 3, 0.12), gain=0.5)], 0.05),
    "skull_1": ([rec("0135", 0.0, 1.0, rate=0.55, fade=0.5), syn(glide(110, 55, 1.4, 2.5, 4), gain=0.4)], 0.3),
    "eyes_1": ([syn(glide(300, 620, 0.16, 2, 3), gain=0.8), syn(glide(300, 760, 0.18, 2, 3), at=0.24, gain=0.8)], 0.1),
    "pray_1": ([rec("2703", 0.0, 1.6, gain=0.7, fade=0.9), syn(seq([523.25, 659.25, 783.99], 0.0, 1.5, "bell", 3), gain=0.25)], 0.35),
    "gg_1": ([rec("1325", gain=1.0), rec("0236", 0.1, 1.2, at=0.12, gain=0.55, fade=0.5)], 0.08),
    "sleep_1": ([rec("0170", 0.35, 1.4, fade=0.3)], 0.05),
    "clown_1": ([rec("1086", 0.05, 0.3, fade=0.05), rec("1086", 1.15, 0.42, at=0.34, fade=0.1)], 0.05),
    "crossed_1": ([rec("2079", 0.15, 1.7, gain=0.8, fade=0.6), syn(seq([659.25, 783.99, 987.77], 0.12, 0.8), gain=0.3)], 0.2),
    # The dab: a swish into the pose, an 808 with a snare as it locks, ice cracking, then the air horn.
    "dab_1": (
        [
            rec("1795", 0.28, 0.35, gain=0.6, rate=1.3),
            syn(np.tanh(2.5 * glide(130, 42, 1.1, 3.2)), at=0.22, gain=1.0),
            rec("2307", 0.0, 0.3, at=0.22, gain=0.9),
            syn(noise(0.22, 900, 6000, 5, 0.001), at=0.22, gain=0.6),
            rec("1335", 0.0, 0.7, at=0.3, gain=0.4, rate=1.2),
            syn(shimmer(9, 0.5, 3000, 9000), at=0.32, gain=0.12),
            rec("1831", 0.0, 0.16, at=0.62, gain=0.5, fade=0.03),
            rec("1831", 0.0, 0.16, at=0.8, gain=0.5, fade=0.03),
            rec("1831", 0.0, 0.6, at=0.98, gain=0.55, fade=0.25),
        ],
        0.14,
    ),
    # The LG TV: it zaps on, six colours pour in as six rising notes, a swell, then it bursts into sparkles.
    # Keep in step with LGTV_BURST in shared/emotes.ts (1.7 s).
    "lgtv_1": (
        [
            rec("2134", 0.0, 0.3, gain=0.35),
            syn(seq(RAINBOW, 0.16, 0.7, "bell", 4), at=0.3, gain=0.5),
            syn(noise(0.6, 600, 7000, 0.5, 0.58), at=1.1, gain=0.22),
            syn(glide(260, 1040, 0.6, 0.6, 4), at=1.1, gain=0.18),
            rec("1997", 0.0, 0.3, at=1.7, gain=0.6),
            syn(np.tanh(1.5 * glide(150, 50, 0.5, 4)), at=1.7, gain=0.55),
            syn(seq([1046.5, 1318.5, 1568, 2093], 0.0, 1.3, "bell", 3.5), at=1.7, gain=0.2),
            syn(shimmer(30, 1.1), at=1.72, gain=0.28),
            rec("2089", 0.1, 1.4, at=1.75, gain=0.4, fade=0.7),
        ],
        0.25,
    ),
    # --- throws leaving the hand
    "whoosh_1": ([rec("0572", 0.05, 0.4, rate=1.1)], 0.03),
    "whoosh_2": ([rec("1795", 0.25, 0.4, rate=1.1)], 0.03),
    "whoosh_3": ([rec("1799", 0.05, 0.4, rate=1.5)], 0.03),
    "fuse_1": ([rec("1278", 0.6, 1.25, fade=0.05)], 0.0),
    # A real propeller pass replayed three times faster, with the siren of a dive swelling over it (2.1 s).
    "dive_1": ([rec("3006", 0.6, 6.3, rate=3.0, gain=1.0, fade=0.05), "SIREN"], 0.05),
    # --- throws landing
    "tomato_1": ([rec("2338", 0.0, 0.25, rate=1.7, gain=0.6), rec("0495", 1.55, 0.55, gain=0.9, lp=3500), syn(noise(0.22, 200, 1500, 5), gain=0.9), syn(glide(500, 120, 0.2, 3), gain=0.3)], 0.05),
    "tomato_2": ([rec("2338", 0.0, 0.25, rate=1.9, gain=0.6), rec("0495", 3.3, 0.5, gain=0.9, lp=3500), syn(noise(0.26, 180, 1300, 5), gain=0.9), syn(glide(420, 100, 0.2, 3), gain=0.3)], 0.05),
    "egg_1": ([rec("1121", 0.12, 0.35, gain=0.9), rec("0495", 1.55, 0.45, at=0.07, gain=0.7, lp=3000), syn(noise(0.15, 250, 1600, 5), at=0.05, gain=0.5)], 0.05),
    "pie_1": ([rec("2338", 0.0, 0.35, rate=1.3, gain=0.8), syn(noise(0.4, 120, 1100, 4), gain=1.0), rec("0495", 1.55, 0.5, at=0.05, gain=0.6, lp=2200), rec("1382", 0.02, 0.6, at=0.38, gain=0.4, fade=0.3)], 0.06),
    "poop_1": ([rec("2338", 0.0, 0.2, rate=1.6, gain=0.5), syn(noise(0.16, 150, 1200, 5), gain=0.7), rec("1031", 0.15, 1.0, at=0.14, gain=1.0), rec("0822", 4.4, 1.2, at=1.05, gain=0.3, fade=0.5)], 0.04),
    "poop_2": ([rec("2338", 0.0, 0.2, rate=1.6, gain=0.5), syn(noise(0.16, 150, 1200, 5), gain=0.7), rec("0240", 0.0, 0.4, at=0.14), rec("0241", 0.0, 0.2, at=0.6, gain=0.8), rec("0822", 4.4, 1.3, at=0.85, gain=0.3, fade=0.5)], 0.04),
    "bomb_1": ([syn(boom(1.8), gain=1.0), rec("1808", gain=0.9), rec("1806", at=0.03, gain=0.7), rec("1341", 0.1, 1.2, at=0.1, gain=0.4, fade=0.7)], 0.22),
    # Into the buildings: the blast, windows, a floor of steel coming down, a second fuel blast, rubble.
    "crash_1": (
        [
            syn(boom(3.0, 95, 520), gain=1.0),
            rec("1808", gain=0.9),
            rec("1806", at=0.02, gain=0.8),
            rec("0771", 0.08, 1.1, at=0.05, gain=0.75, fade=0.4),
            rec("1591", 0.0, 0.7, at=0.22, gain=0.55),
            rec("1776", 0.0, 1.4, at=0.35, gain=0.6, fade=0.7),
            rec("1774", 0.05, 1.2, at=0.8, gain=0.5, rate=0.8, fade=0.6),
            syn(boom(1.4, 70, 350), at=0.75, gain=0.7),
            rec("1341", 0.1, 2.0, at=0.4, gain=0.4, fade=1.2),
        ],
        0.25,
    ),
    "rose_1": ([rec("2089", 0.05, 1.5, gain=0.6, fade=0.7), syn(seq([783.99, 987.77, 1174.7, 1568], 0.09, 0.9), gain=0.4)], 0.3),
    "kiss_1": ([rec("2201", gain=1.0), rec("2196", at=0.0, gain=0.4), syn(seq([880, 1108.7, 1318.5], 0.08, 0.6), at=0.24, gain=0.3)], 0.15),
    "confetti_1": ([rec("1997", 0.0, 0.3, gain=1.0), syn(noise(0.12, 500, 6000, 5, 0.001), gain=0.8), rec("1557", 0.0, 1.3, at=0.14, gain=0.45), syn(shimmer(16, 0.9), at=0.1, gain=0.18)], 0.12),
    "confetti_2": ([rec("1998", 0.0, 0.3, gain=1.0), syn(noise(0.12, 500, 6000, 5, 0.001), gain=0.8), rec("1553", 0.0, 0.8, at=0.14, gain=0.45), syn(shimmer(16, 0.9), at=0.1, gain=0.18)], 0.12),
}


def siren(dur=2.1):
    """The wail of a diving plane: a rough tone climbing faster and faster, swelling to the end."""
    t = T(dur)
    k = t / dur
    f = 330 + 620 * k**1.7 + 8 * np.sin(2 * np.pi * 11 * t)
    ph = 2 * np.pi * np.cumsum(f) / RATE
    x = sum(np.sin(ph * h) / h for h in range(1, 7))
    return x * (0.08 + 0.92 * k**1.8) * np.minimum(1, (dur - t) / 0.02)


def one(src, spec):
    if spec == "SIREN":
        spec = syn(siren(), gain=0.5)
    kind, p = spec
    if kind == "syn":
        x = np.asarray(p["x"], dtype=np.float64)
        return p["at"], x / max(1e-9, np.abs(x).max()) * p["gain"]
    if p["num"] not in CACHE:
        CACHE[p["num"]] = mono(load(os.path.join(src, p["num"] + ".ogg")))
    x = CACHE[p["num"]]
    a = int(p["src_at"] * RATE)
    x = x[a : a + int(p["cut"] * RATE) if p["cut"] else None].astype(np.float64)
    x = resample(x, p["rate"]).astype(np.float64)
    if p["lp"]:
        x = np.asarray(lowpass(x, p["lp"]), dtype=np.float64)
    if p["hp"]:
        x = x - lowpass(x, p["hp"])
    x = x / max(1e-9, np.abs(x).max())
    fi, fo = min(int(0.004 * RATE), len(x) // 4), min(int(p["fade"] * RATE), len(x) // 2)
    x[:fi] *= np.linspace(0, 1, fi)
    x[-fo:] *= np.linspace(1, 0, fo) ** 1.5
    return p["at"], x * p["gain"]


def reverb(x, wet, dur=0.9):
    """A small warm room: convolution with decaying, darkened noise."""
    if wet <= 0:
        return x
    n = int(dur * RATE)
    ir = lowpass(rng.standard_normal(n), 3800) * np.exp(-6.5 * np.arange(n) / n)
    ir /= np.sqrt((ir**2).sum())
    m = len(x) + n
    size = 1 << int(np.ceil(np.log2(m)))
    y = np.fft.irfft(np.fft.rfft(x, size) * np.fft.rfft(ir, size), size)[:m]
    out = np.concatenate([x, np.zeros(n)]) + wet * y
    return out


def level(x, target_db=-13.0):
    """Same loudness for every clip: loudest 100 ms at `target_db` RMS, soft-clipped below full scale.
    Measured without the lows (under ~220 Hz), which laptop speakers barely play."""
    w = int(0.1 * RATE)
    heard = x - lowpass(x, 220)
    e = np.convolve(np.pad(heard, (0, w)) ** 2, np.ones(w) / w, "valid")
    x = x * 10 ** (target_db / 20) / np.sqrt(e.max() + 1e-12)
    return (0.89 * np.tanh(x / 0.89)).astype(np.float32)


def main():
    args = sys.argv[sys.argv.index("--") + 1 :]
    src, repo = args[0], args[1]
    parts, sprite, t = [], {}, 0.0
    gap = np.zeros(int(GAP * RATE), dtype=np.float32)
    for key, (layers, wet) in CLIPS.items():
        xs = [(int(at * RATE), x) for at, x in (one(src, s) for s in layers)]
        out = np.zeros(max(a + len(x) for a, x in xs))
        for a, x in xs:
            out[a : a + len(x)] += x
        x = trim(level(reverb(out, wet)), thresh_db=-42)
        sprite[key] = (round(t * 1000), round(len(x) / RATE * 1000))
        parts += [x, gap]
        t += (len(x) + len(gap)) / RATE
    write(np.concatenate(parts), os.path.join(repo, "apps", "client", "public", "assets", "sfx", "emotes"), 96000)
    lines = [
        "// Generated by tools/audio/emote_prep.py: offsets into /assets/sfx/emotes.(ogg|mp3). Don't edit.",
        "export const EMOTE_SPRITE: Record<string, [number, number]> = {",
        *[f'  "{k}": [{a}, {d}],' for k, (a, d) in sprite.items()],
        "};",
        "",
    ]
    with open(os.path.join(repo, "apps", "client", "src", "audio", "emoteSprite.ts"), "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines))
    print(f"emoteSprite.ts: {len(sprite)} entries")


if __name__ == "__main__":
    main()
