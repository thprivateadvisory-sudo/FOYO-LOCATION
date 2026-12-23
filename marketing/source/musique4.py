"""Musique et bruitages originaux (synthèse, aucun échantillon, libres de droits).
usage : python3 musique4.py <v> <cues.json> <sortie.wav>"""
import json, sys, wave
import numpy as np
v, cj, out = sys.argv[1:4]
C = json.load(open(cj)); SR = 44100; DUR = C["dur"]; bt = 60 / C["bpm"]; N = int(DUR * SR)
rng = np.random.default_rng(4)
mus = np.zeros((N + SR * 3, 2)); fx = np.zeros_like(mus); duck = np.ones(len(mus))
def T(d): return np.arange(int(d * SR)) / SR
def put(bus, s, t, g=1., pan=0.):
    i = int(t * SR); n = min(len(s), len(bus) - i)
    if n > 0: bus[i:i+n, 0] += s[:n] * g * (1 - max(0, pan)); bus[i:i+n, 1] += s[:n] * g * (1 + min(0, pan))
def lp(x, fc):  # passe-bas doux par FFT
    X = np.fft.rfft(x); f = np.fft.rfftfreq(len(x), 1 / SR); return np.fft.irfft(X / (1 + (f / fc) ** 4), len(x))
def hp(x, fc): return x - lp(x, fc)
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def kick():
    t = T(.32); return np.sin(2 * np.pi * (48 * t + 110 / 32 * (1 - np.exp(-32 * t)))) * np.exp(-t * 11)
def clap():
    t = T(.2); return hp(lp(rng.normal(size=len(t)), 6000), 900) * (np.exp(-t * 26) + .6 * np.exp(-((t - .012) % .012) * 300) * (t < .036)) * .5
def hat(d=.05): t = T(d); return hp(rng.normal(size=len(t)), 7500) * np.exp(-t * 4 / d) * .4
def bass(m, d):
    t = T(d); f = hz(m); return np.tanh(1.6 * (np.sin(2*np.pi*f*t) + .35*np.sin(4*np.pi*f*t))) * np.minimum(1, t*200) * np.minimum(1, (d-t)*60) * np.exp(-t*1.5)
def pluck(m, d=.5, br=6):
    t = T(d); f = hz(m); return sum(np.sin(2*np.pi*f*k*t) / k * np.exp(-t*(4+k*br)) for k in (1, 2, 3, 4)) * np.minimum(1, t*400)
def pad(m, d):
    t = T(d); s = sum(np.sin(2*np.pi*hz(m+x)*t + x*9) + .3*np.sin(4*np.pi*hz(m+x)*t) for x in (-.06, .06)); return s * np.minimum(1, t*6) * np.minimum(1, (d-t)*6)
S = {  # accords (4 temps chacun), style
 "emmenagement": ([[57,60,64,69],[53,57,60,65],[60,64,67,72],[55,59,62,67]], "house"),
 "devine":       ([[50,57,60,65],[50,57,60,65],[46,53,58,62],[45,52,57,61]], "jeu"),
 "petit-appart": ([[53,57,60,64],[52,55,59,62],[50,53,57,60],[48,52,55,59]], "lofi"),
 "bienvenue":    ([[60,64,67,72],[57,60,64,69],[53,57,60,65],[55,59,62,65]], "funk")}[v]
ch, sty = S; nb = int(round(DUR / bt)); end = nb - 2
for b in range(nb):
    t = b * bt; c = ch[(b // 4) % 4]; last = b >= end
    k = (b % 2 == 0) if sty == "lofi" else True
    if k and not last:
        put(mus, kick(), t, .85); i = int(t*SR); n = int(.2*SR); duck[i:i+n] = np.minimum(duck[i:i+n], np.linspace(.45, 1, n))
    if sty == "lofi" and b % 4 == 2 and not last: put(mus, kick(), t + bt*.5, .5)
    if b % 2 == 1 and not last: put(mus, clap(), t, .5)
    if not last:
        for q in ((.5,) if sty == "house" else (0, .5) if sty != "funk" else (0, .25, .5, .75)): put(mus, hat(.09 if q == .5 else .04), t + q*bt, .32 if q == .5 else .16, .25)
    r = c[0] - 12 - (12 if c[0] > 58 else 0)
    if b % 4 == 0: 
        for j, m in enumerate(c): put(mus, pad(m, min(4*bt, DUR - t)), t, .045, (-.4, .4, -.2, .2)[j])
    if last: 
        if b == end: put(mus, bass(r, 2*bt), t, .4)
        continue
    pat = {"house": (.5,), "jeu": (0, .75), "lofi": (0,) if b % 2 == 0 else (.5,), "funk": (0, .5, .75) if b % 2 == 0 else (.25, .5)}[sty]
    for q in pat: put(mus, bass(r + (12 if q == .75 else 0), bt*.45), t + q*bt, .42)
    ar = {"house": (0, .25, .5, .75), "jeu": (0, .5), "lofi": (0, .66), "funk": (.25, .75)}[sty]
    for a, q in enumerate(ar):
        if sty == "funk": [put(mus, pluck(m + 12, .18, 9), t + q*bt, .1, p) for m, p in zip(c, (-.5, .5, -.2, .2))]
        else: put(mus, pluck(c[(b*len(ar) + a*(3 if sty == "house" else 1)) % 4] + 12, .5), t + q*bt, .2, (-.4, .4)[a % 2])
def sfx(k):
    if k == "hit": t = T(.5); return (np.sin(2*np.pi*(42*t + 4*(1-np.exp(-20*t)))) * np.exp(-t*8) + .25*lp(rng.normal(size=len(t)), 1800)*np.exp(-t*30)) * .75
    if k == "whoosh": t = T(.4); return hp(lp(rng.normal(size=len(t)), 4500), 500) * np.sin(np.pi*t/.4)**2 * .4
    if k == "tick": t = T(.05); return np.sin(2*np.pi*1900*t) * np.exp(-t*110) * .35
    if k == "pop": t = T(.12); return np.sin(2*np.pi*(420*t + 2600*t*t)) * np.exp(-t*30) * .45
    if k == "drop": t = T(.35); return np.sin(2*np.pi*(65*t + 3*(1-np.exp(-30*t)))) * np.exp(-t*13) * .8
    if k == "buzz": t = T(.2); return np.tanh(3*np.sin(2*np.pi*110*t)) * np.exp(-t*12) * .22
    if k == "coin": return np.concatenate([pluck(83, .08, 2), pluck(88, .6, 2)]) * .3
    if k == "win":
        s = np.zeros(int(.9*SR))
        for i, m in enumerate((74, 77, 81, 86)): p = pluck(m, .5, 3); a = int(i*.06*SR); s[a:a+len(p)] += p
        return s * .3
for q in C["cues"]:
    lag = -.17 if q["k"] == "whoosh" else (.22 if q["k"] == "drop" else 0)
    put(fx, sfx(q["k"]), max(0, q["t"] + lag), .8)
x = (mus * duck[:, None] * .75 + fx)[:N]
f = int(.7 * SR); x[-f:] *= np.linspace(1, 0, f)[:, None] ** 1.5
x = np.tanh(x * 1.1); x *= .86 / np.abs(x).max()
w = wave.open(out, "wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes((x * 32767).astype("<i2").tobytes()); w.close()
