#!/usr/bin/env python3
"""Synthesizes assets/music/jingle-bells.m4a.

The melody is "Jingle Bells" (James Lord Pierpont, 1857), which is in the public domain.
The arrangement and the audio are generated here from scratch (music-box bells, soft
chords, sleigh-bell jingle), so the recording is our own. No license is needed.

Usage: python3 scripts/make-music.py [out.m4a]    (needs numpy and ffmpeg on PATH)
"""
import os
import subprocess
import sys
import tempfile
import wave

import numpy as np

SR = 44100
BPM = 120
BEAT = 60.0 / BPM

NOTE = {"C": 0, "D": 2, "E": 4, "F": 5, "G": 7, "A": 9, "B": 11}


def midi(name):
    return 12 * (int(name[-1]) + 1) + NOTE[name[0]]


def freq(m):
    return 440.0 * 2 ** ((m - 69) / 12)


# Chorus in C, 8 bars of 4/4: (note, beats). Octave 5 so it sounds like a music box.
MELODY = [
    # Jingle bells, jingle bells, jingle all the way
    ("E5", 1), ("E5", 1), ("E5", 2),
    ("E5", 1), ("E5", 1), ("E5", 2),
    ("E5", 1), ("G5", 1), ("C5", 1.5), ("D5", 0.5),
    ("E5", 4),
    # Oh what fun it is to ride in a one-horse open sleigh
    ("F5", 1), ("F5", 1), ("F5", 1.5), ("F5", 0.5),
    ("F5", 1), ("E5", 1), ("E5", 1), ("E5", 0.5), ("E5", 0.5),
    ("G5", 1), ("G5", 1), ("F5", 1), ("D5", 1),
    ("C5", 4),
]
# Bass root and chord tones per bar.
BARS = [
    ("C3", ["E4", "G4"]), ("C3", ["E4", "G4"]), ("C3", ["E4", "G4"]), ("C3", ["E4", "G4"]),
    ("F2", ["A3", "C4"]), ("C3", ["E4", "G4"]), ("G2", ["B3", "D4"]), ("C3", ["E4", "G4"]),
]


def bell(f, dur, amp=1.0):
    """Additive bell: fundamental plus inharmonic partials, exponential decay."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    out = np.zeros(n)
    for ratio, a, decay in [(1, 1.0, 3.0), (2.0, 0.45, 4.5), (2.76, 0.3, 6.0), (5.4, 0.15, 9.0), (8.93, 0.06, 14.0)]:
        out += a * np.sin(2 * np.pi * f * ratio * t) * np.exp(-decay * t)
    return amp * out * np.minimum(1.0, t / 0.004)


def soft(f, dur, amp=1.0):
    """Mellow pluck for bass and chords."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    out = np.sin(2 * np.pi * f * t) + 0.3 * np.sin(4 * np.pi * f * t)
    return amp * out * np.exp(-3.5 * t) * np.minimum(1.0, t / 0.01)


def jingle(rng, amp=1.0, dur=0.12):
    """Sleigh bell: high-passed noise burst plus a few metallic resonances."""
    n = int(SR * dur)
    t = np.arange(n) / SR
    spec = np.fft.rfft(rng.standard_normal(n))
    freqs = np.fft.rfftfreq(n, 1 / SR)
    spec *= np.clip((freqs - 4000) / 2000, 0, 1)
    out = np.fft.irfft(spec, n)
    for f in (5200, 6900, 8300):
        out = out + 0.8 * np.sin(2 * np.pi * f * t) * np.exp(-40 * t)
    return amp * out * np.exp(-30 * t) * np.minimum(1.0, t / 0.002)


def main():
    out_path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(
        os.path.dirname(os.path.abspath(__file__)), "..", "assets", "music", "jingle-bells.m4a")
    rng = np.random.default_rng(7)
    bars = len(BARS)
    total = bars * 4 * BEAT + 2.5  # tail for the last note's decay
    mix = np.zeros((int(SR * total), 2))

    def add(sig, start, pan=0.0):
        i = int(start * SR)
        end = min(len(mix), i + len(sig))
        sig = sig[: end - i]
        mix[i:end, 0] += sig * (1 - pan) / 2
        mix[i:end, 1] += sig * (1 + pan) / 2

    pos = 0.0
    for name, beats in MELODY:
        add(bell(freq(midi(name)), 2.2, 0.55), pos * BEAT, pan=0.1)
        pos += beats
    for b, (root, chord) in enumerate(BARS):
        for beat in range(4):
            start = (b * 4 + beat) * BEAT
            if beat % 2 == 0:
                add(soft(freq(midi(root)), 1.2, 0.5), start, pan=-0.2)
            else:
                for c in chord:
                    add(soft(freq(midi(c)), 0.8, 0.12), start, pan=-0.3)
    # Sleigh bells on every eighth, accented on the beat, alternating sides.
    for k in range(bars * 8):
        accent = 1.0 if k % 2 == 0 else 0.5
        add(jingle(rng, 0.12 * accent), k * BEAT / 2, pan=0.4 if k % 4 < 2 else -0.4)

    mix /= max(1e-9, np.abs(mix).max())
    pcm = (mix * 0.9 * 32767).astype("<i2")
    with tempfile.TemporaryDirectory() as d:
        wav = os.path.join(d, "jingle.wav")
        with wave.open(wav, "wb") as w:
            w.setnchannels(2)
            w.setsampwidth(2)
            w.setframerate(SR)
            w.writeframes(pcm.tobytes())
        os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
        subprocess.run([
            "ffmpeg", "-y", "-loglevel", "error", "-i", wav,
            "-af", "aecho=0.8:0.5:70|140:0.3|0.2,loudnorm=I=-16:TP=-1.5:LRA=11",
            "-ar", "44100", "-c:a", "aac", "-b:a", "160k", "-movflags", "+faststart", out_path,
        ], check=True)
    print(f"wrote {out_path} ({total:.1f}s)")


if __name__ == "__main__":
    main()
