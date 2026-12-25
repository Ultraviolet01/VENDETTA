#!/usr/bin/env python3
"""Lip-sync tracks for every voice recording -> sound/lips.json (read by js/mouth.js).
Run after adding or replacing a voice file:  python3 tools/lips.py      (needs ffmpeg + numpy)
For 30 frames a second it stores how open the mouth is (loudness of the vowel band) and how wide
(bright "ee/s" sounds spread the lips, dark "oo/o" sounds round them), one character per frame."""
import json, pathlib, re, subprocess, sys
import numpy as np
ROOT = pathlib.Path(__file__).resolve().parent.parent / 'sound'
B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
SR, FPS, N = 16000, 30, 640
VOICE = re.compile(r'^(viper|havoc|siren|gallows)_(attack|heavy|hurt|ko|win|lose|final|taunt|versus)(_\d)?\.mp3$')

def track(f):
    a = np.frombuffer(subprocess.run(['ffmpeg', '-v', 'error', '-i', str(f), '-ac', '1', '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, check=True).stdout, 'f4')
    hop, w = SR // FPS, np.hanning(N); a = np.pad(a, (N // 2, N)); n = max(1, (len(a) - N) // hop)
    S = np.abs(np.fft.rfft(np.stack([a[i * hop:i * hop + N] * w for i in range(n)]), axis=1)) ** 2; fr = np.fft.rfftfreq(N, 1 / SR)
    band = lambda lo, hi: np.sqrt(S[:, (fr >= lo) & (fr < hi)].sum(1))
    voiced, low, mid, hiss = band(250, 3000), band(200, 750), band(1500, 3200), band(4000, 7800)
    ref = np.percentile(voiced, 95) + 1e-9
    o = np.clip((voiced / ref - .07) / .8, 0, 1) ** .65
    o *= 1 - .65 * np.clip(hiss / (voiced + 1e-9) - .35, 0, 1)                    # s, sh, f: teeth nearly closed
    tilt = np.log((mid + 1e-6 * ref) / (low + 1e-6 * ref)); on = o > .12
    c, sp = (np.median(tilt[on]), tilt[on].std() + .25) if on.any() else (0, 1)   # relative to this speaker's own voice
    wide = np.where(on, np.clip(.5 + .32 * (tilt - c) / sp, 0, 1), .5)
    sm = lambda x: np.convolve(np.pad(x, 1, 'edge'), [.2, .6, .2], 'valid')
    enc = lambda x: ''.join(B64[int(round(v * 63))] for v in np.clip(sm(x), 0, 1))
    return {'open': enc(o), 'wide': enc(wide)}

out = {f.name: track(f) for f in sorted(ROOT.glob('*.mp3')) if VOICE.match(f.name)}
out |= {'story/' + f.name: track(f) for f in sorted((ROOT / 'story').glob('*.mp3'))}
(ROOT / 'lips.json').write_text(json.dumps(out, separators=(',', ':')))
print(len(out), 'tracks', (ROOT / 'lips.json').stat().st_size, 'bytes')
