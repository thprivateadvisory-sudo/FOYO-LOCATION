"""Bande-son originale (synthèse, libre de droits) : python3 son-nouvelan.py <v> <durée> <repères.json> <sortie.wav>"""
import sys, json, wave, numpy as np
v, dur, ev, out = sys.argv[1], float(sys.argv[2]), json.load(open(sys.argv[3])), sys.argv[4]
SR = 44100; n = int(dur * SR); mus = np.zeros(n); fx = np.zeros(n); R = np.random.default_rng(7)
T = lambda d: np.arange(int(d * SR)) / SR
def put(b, t, s, g=1.0):
    i = int(t * SR)
    if 0 <= i < n: s = s[:n - i]; b[i:i + len(s)] += s * g
def lp(x, k): return np.convolve(x, np.ones(k) / k, "same")
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def kick(): t = T(.32); return np.sin(2 * np.pi * (45 * t + 9 * (1 - np.exp(-t * 28)))) * np.exp(-t * 11)
def clap(): t = T(.2); x = R.standard_normal(len(t)); return (x - lp(x, 25)) * np.exp(-t * 26) * .5
def hat(): t = T(.05); x = R.standard_normal(len(t)); return (x - lp(x, 4)) * np.exp(-t * 90) * .3
def pluck(m, d=.5): t = T(d); f = hz(m); return sum(np.sin(2 * np.pi * f * h * t) / h ** 1.6 * np.exp(-t * (5 + 3 * h)) for h in (1, 2, 3, 4)) * np.minimum(1, t * 300)
def bass(m, d): t = T(d); f = hz(m); return np.tanh(1.6 * np.sin(2 * np.pi * f * t) + .4 * np.sin(4 * np.pi * f * t)) * np.minimum(1, t * 200) * np.minimum(1, (d - t) * 60) * np.exp(-t * 2)
def pad(ns, d): t = T(d); e = np.minimum(1, t * 6) * np.minimum(1, (d - t) * 6); return sum(np.sin(2 * np.pi * hz(m) * t) + .3 * np.sin(2 * np.pi * hz(m) * 2.003 * t) for m in ns) / len(ns) * e
bpm, ch, doux = {"minuit": (120, [[57,60,64],[53,57,60],[60,64,67],[55,59,62]], 0), "decompte": (100, [[60,64,67],[57,60,64],[53,57,60],[55,59,62]], 0),
  "resolutions": (112, [[60,64,67],[65,69,72],[57,60,64],[55,59,62]], 0), "voeux": (120, [[60,64,67],[67,71,74],[57,60,64],[53,57,60]], 0), "maman": (86, [[62,65,69,72],[55,59,62,65],[60,64,67,71],[57,60,64,67]], 1)}[v]
b = 60 / bpm; off = {"decompte": 1.8 % (2 * b), "voeux": 2.1 - 2}.get(v, 0)
for k in range(-2, int(dur / b) + 2):
    t = off + k * b; c = ch[(k // 4) % 4]
    if t >= -1e-9:
        if k % 4 == 0: put(mus, t, pad(c, 4 * b), .16)
        put(mus, t, kick(), .8 if not doux else (.55 if k % 2 == 0 else 0))
        if k % 2: put(mus, t, clap(), .45 if not doux else .22)
        put(mus, t, bass(c[0] - 24, b * .8), .3)
    for h in range(2 if doux else 4):
        th = t + h * b / (2 if doux else 4)
        if th >= 0:
            put(mus, th, hat(), .35 if h % 2 else .2)
            if (h + k) % 3 != 1: put(mus, th, pluck(c[(h * 2 + k) % len(c)] + 12, .4), .13)
def son(s):
    if s == "choc": t = T(.7); return np.sin(2 * np.pi * (38 * t + 14 * (1 - np.exp(-t * 18)))) * np.exp(-t * 6) * .8 + lp(R.standard_normal(len(t)), 8) * np.exp(-t * 14) * .5
    if s == "woosh": t = T(.4); return lp(R.standard_normal(len(t)), 10) * np.sin(np.pi * t / .4) ** 2 * .8
    if s == "pop": t = T(.13); return np.sin(2 * np.pi * (400 * t + 1800 * t * t)) * np.exp(-t * 28) * .6
    if s == "coche": t = T(.22); x = R.standard_normal(len(t)); return (x - lp(x, 9)) * (np.sin(np.pi * np.minimum(1, t / .08)) + np.sin(np.pi * np.clip((t - .1) / .12, 0, 1))) * .22
    if s == "ding": t = T(1.2); return sum(np.sin(2 * np.pi * f * t) * a for f, a in ((1318, .3), (1976, .2), (2637, .1))) * np.exp(-t * 4)
    if s == "envoi": t = T(.16); return np.sin(2 * np.pi * (500 * t + 2200 * t * t)) * np.exp(-t * 18) * .5
    if s == "recu": t = T(.3); return (np.sin(2 * np.pi * 880 * t) * np.exp(-t * 22) + np.where(t > .09, np.sin(2 * np.pi * 1174 * t) * np.exp(-(t - .09) * 16), 0)) * .4
    if s == "feu":
        z = np.zeros(int(2.6 * SR))
        for k in range(9):
            t = T(.9); x = lp(R.standard_normal(len(t)), 30) * np.exp(-t * 7) * 2.2 + R.standard_normal(len(t)) * (R.random(len(t)) > .996) * np.exp(-t * 3) * .7
            i = int(k * .2 * SR); m = min(len(x), len(z) - i); z[i:i + m] += x[:m] * (.9 if k == 0 else .5)
        return z
for t, s in ev:
    put(fx, t, son(s), .75)
    if s in ("choc", "feu"): # la musique s'efface un instant sous l'impact
        i = int(t * SR); m = min(int(.25 * SR), n - i); mus[i:i + m] *= np.linspace(.4, 1, m)
if v == "minuit": # tic-tac d'ouverture
    mus[:int(2.6 * SR)] *= .25
    for k in range(10): t = T(.04); put(fx, k * .26, np.sin(2 * np.pi * (1900 if k % 2 else 2500) * t) * np.exp(-t * 130), .6)
if v == "voeux": mus[:int(2.1 * SR)] *= .15 # silence avant minuit
x = mus * (.5 if doux else .6) + fx
f = int(.7 * SR); x[-f:] *= np.linspace(1, 0, f); x = np.tanh(x * 1.1); x *= .89 / np.abs(x).max()
w = wave.open(out, "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes()); w.close()
