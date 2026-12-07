"""Render the original 40-second sound score and its 14-second viewing loop."""

from pathlib import Path
import wave

import lameenc
import numpy as np
from scipy import signal


SAMPLE_RATE = 44100
LENGTH = 56.08
LOOP_START = 42.0
LOOP_LENGTH = 14.0
RNG = np.random.default_rng(5122026)
frames = round(SAMPLE_RATE * LENGTH)
mix = np.zeros((frames, 2), dtype=np.float32)


def hz(note):
    return 440.0 * 2 ** ((note - 69) / 12)


def time(duration):
    return np.arange(round(duration * SAMPLE_RATE), dtype=np.float64) / SAMPLE_RATE


def ease(value):
    value = np.clip(value, 0, 1)
    return value * value * (3 - 2 * value)


def soft_pan(pan):
    angle = (pan + 1.0) * np.pi / 4
    return np.array((np.cos(angle), np.sin(angle)))


def place(start, stem, level=1, pan=0):
    first = round(start * SAMPLE_RATE)
    last = min(frames, first + len(stem))
    if first >= last:
        return
    values = stem[:last - first]
    if values.ndim == 1:
        values = values[:, None] * soft_pan(pan)
    mix[first:last] += values * level


def pad(start, length, notes, level, attack=2.4, release=2.8):
    t = time(length)
    envelope = ease(t / attack) * ease((length - t) / release)
    for index, note in enumerate(notes):
        omega = 2 * np.pi * hz(note)
        pan = (index - (len(notes) - 1) / 2) * 0.27
        phase = RNG.uniform(0, 2 * np.pi)
        drift = 0.18 * np.sin(2 * np.pi * (0.091 + 0.013 * index) * t + phase)
        beating = 0.9 + 0.1 * np.sin(2 * np.pi * (0.19 + 0.027 * index) * t + phase)
        tone = (
            0.66 * np.sin(omega * t + drift)
            + 0.18 * np.sin(omega * 1.0021 * t + phase)
            + 0.106 * np.sin(omega * 2.0004 * t + phase * 0.32)
            + 0.054 * np.sin(omega * 2.999 * t + drift)
        )
        place(start, tone * envelope * beating, level / (1 + index * 0.26), pan)


def chime(start, note, length, level, pan):
    t = time(length)
    omega = 2 * np.pi * hz(note)
    decay = np.exp(-t / max(0.16, length * 0.33))
    attack = ease(t / 0.032)
    partials = (
        np.sin(omega * t)
        + 0.235 * np.sin(omega * 2.017 * t + 0.26) * np.exp(-t * 1.67)
        + 0.123 * np.sin(omega * 2.793 * t + 1.28) * np.exp(-t * 2.70)
        + 0.082 * np.sin(omega * 4.135 * t + 0.19) * np.exp(-t * 4.7)
    )
    place(start, partials * attack * decay * ease((length - t) / 0.7), level, pan)


def felt(start, note, level, pan):
    length = 3.65
    t = time(length)
    omega = 2 * np.pi * hz(note)
    tone = np.zeros_like(t)
    for harmonic, amplitude in enumerate((0.62, 0.24, 0.09, 0.038, 0.017), 1):
        partial = omega * harmonic * np.sqrt(1 + 0.00046 * harmonic ** 2)
        tone += amplitude * np.sin(partial * t) * np.exp(-t * (0.71 + harmonic * 0.34))
    place(start, tone * ease(t / 0.018) * ease((length - t) / 0.7), level, pan)


def air(start, length, level, pan, low, high):
    t = time(length)
    bands = signal.butter(2, (low, high), fs=SAMPLE_RATE, btype="bandpass", output="sos")
    texture = signal.sosfilt(bands, RNG.normal(0, 1, len(t)))
    arc = np.sin(np.pi * t / length) ** 2
    place(start, texture * arc, level, pan)


# A D-major theme. The two lower voices lead the harmonic rise and the last chord resolves quietly.
pad(0, 8.95, [50, 57, 64, 66], 0.023, attack=4.0)
pad(4.2, 8.65, [45, 57, 61, 64, 71], 0.029)
pad(9.35, 8.6, [47, 54, 62, 66, 69], 0.038)
pad(14.75, 7.7, [43, 55, 59, 66, 69], 0.045)
pad(19.7, 6.25, [45, 52, 57, 62, 64], 0.032, release=2.05)
pad(25.4, 9.65, [38, 50, 57, 62, 66, 69, 76], 0.070, attack=2.85, release=3.0)
pad(31.45, 9.20, [43, 50, 57, 59, 62, 66], 0.047, attack=2.6, release=3.7)
pad(35.2, 6.6, [38, 50, 57, 64, 66], 0.028, attack=2.0, release=2.95)

for start, note, length, level, pan in [
    (0.78, 81, 4.8, 0.049, -0.22),
    (2.66, 86, 4.5, 0.034, 0.28),
    (4.37, 76, 3.6, 0.046, -0.36),
    (6.11, 78, 3.4, 0.042, 0.28),
    (8.3, 81, 3.55, 0.032, 0.41),
    (10.68, 78, 4.1, 0.043, -0.34),
    (13.95, 83, 4.4, 0.038, 0.31),
    (17.4, 81, 4.2, 0.045, -0.26),
    (21.15, 76, 3.8, 0.028, 0.16),
    (25.51, 86, 6.6, 0.128, 0.0),
    (25.71, 93, 5.25, 0.049, 0.38),
    (26.44, 81, 5.0, 0.048, -0.36),
    (30.05, 90, 4.25, 0.042, 0.26),
    (34.06, 81, 4.9, 0.051, -0.21),
    (37.3, 78, 3.8, 0.033, 0.19),
]:
    chime(start, note, length, level, pan)

for start, note, level, pan in [
    (3.55, 62, 0.049, -0.16), (4.92, 66, 0.036, 0.30), (6.75, 69, 0.048, 0.22),
    (7.81, 76, 0.033, -0.45), (9.07, 73, 0.043, 0.20), (11.45, 66, 0.055, -0.27),
    (12.57, 69, 0.044, 0.18), (15.53, 71, 0.050, -0.23), (17.94, 74, 0.047, 0.30),
    (19.18, 78, 0.041, 0.23), (20.78, 76, 0.051, -0.33), (22.0, 73, 0.036, 0.32),
    (27.51, 62, 0.092, -0.19), (28.16, 69, 0.067, 0.15), (29.05, 74, 0.072, -0.37),
    (30.31, 78, 0.062, 0.30), (31.85, 76, 0.057, 0.27), (33.32, 69, 0.068, -0.21),
    (35.04, 66, 0.052, 0.24), (36.92, 64, 0.043, -0.27), (38.15, 62, 0.044, 0.08),
]:
    felt(start, note, level, pan)

air(3.1, 4.5, 0.057, -0.59, 240, 1850)
air(4.87, 5.85, 0.077, 0.57, 400, 3250)
air(7.45, 2.95, 0.023, -0.5, 980, 4500)
air(12.2, 7.7, 0.022, 0.0, 270, 1300)
air(25.55, 3.25, 0.023, 0.2, 480, 2770)

# A filtered stereo impulse and early reflections give the bells a quiet spatial tail.
impulse_time = time(3.45)
wet = np.zeros_like(mix)
for channel in range(2):
    noise = RNG.normal(0, 1, len(impulse_time))
    highcut = signal.butter(1, 3300, fs=SAMPLE_RATE, output="sos")
    impulse = signal.sosfilt(highcut, noise) * np.exp(-impulse_time * 2.0) * ease(impulse_time / 0.074)
    impulse /= np.linalg.norm(impulse) + 1e-8
    impulse *= 0.56
    impulse[round(SAMPLE_RATE * (0.063 + channel * 0.027))] += 0.195
    input_channel = mix[:, channel] + mix[:, 1 - channel] * 0.32
    wet[:, channel] = signal.fftconvolve(input_channel, impulse)[:frames]
mix += wet * 0.42

timeline = time(LENGTH)
hush = 1.0 - 0.47 * ease((timeline - 23.2) / 1.55) * ease((26.18 - timeline) / 0.67)
mix *= (hush * ease((42.10 - timeline) / 2.6))[:, None]

# Periodic oscillators form a seamless, much quieter continuation during free viewing.
loop_time = timeline - LOOP_START
fade_to_loop = ease((timeline - 39.3) / 2.50)
seam = ease(np.abs(np.sin(np.pi * loop_time / LOOP_LENGTH)) / 0.012)
for index, note in enumerate((38, 50, 57, 64, 66, 69)):
    periodic = round(hz(note) * LOOP_LENGTH) / LOOP_LENGTH
    omega = 2 * np.pi * periodic * loop_time
    motion = 0.50 + 0.50 * np.sin(2 * np.pi * loop_time / LOOP_LENGTH + index * 0.67)
    tone = np.sin(omega + index * 0.34) + 0.18 * np.sin(omega * 2 + index)
    pan = (index - 2.5) * 0.22
    mix += (tone * motion * fade_to_loop * seam * (0.011 / (1 + index * 0.29)))[:, None] * soft_pan(pan)

mix *= 0.71 / (np.max(np.abs(mix)) + 1e-9)
encoder = lameenc.Encoder()
encoder.set_bit_rate(128)
encoder.set_in_sample_rate(SAMPLE_RATE)
encoder.set_channels(2)
encoder.set_quality(2)
pcm = np.round(mix * 32767).astype("<i2")
target = Path(__file__).resolve().parents[1] / "public" / "audio" / "aquamarine-starlight.mp3"
target.parent.mkdir(parents=True, exist_ok=True)
target.write_bytes(encoder.encode(pcm.tobytes()) + encoder.flush())
fallback = signal.resample_poly(mix.mean(axis=1), 80, 147)
fallback_pcm = np.round(fallback * 32767).astype("<i2")
with wave.open(str(target.with_suffix(".wav")), "wb") as wav:
    wav.setnchannels(1)
    wav.setsampwidth(2)
    wav.setframerate(24000)
    wav.writeframes(fallback_pcm.tobytes())
for first, last in [(0, 4), (4, 10), (23, 25), (27, 34), (42, 56)]:
    rms = np.sqrt(np.mean(mix[first * SAMPLE_RATE:last * SAMPLE_RATE] ** 2))
    print(f"{first:02d}–{last:02d} s  {20 * np.log10(rms):.1f} dBFS RMS")
print(f"{target.name} · {target.stat().st_size / 1024:.0f} KiB")
