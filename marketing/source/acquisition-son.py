"""Musique et bruitages originaux (synthèse pure, aucun droit à payer) : python3 acquisition-son.py info.json son.wav"""
import json, sys, wave
import numpy as np
I = json.load(open(sys.argv[1])); R = 44100; D = I["dur"]; N = int(R * D); out = np.zeros(N + R * 4); mus = np.zeros(N + R * 4)
rng = np.random.default_rng(4)
T = lambda d: np.arange(int(R * d)) / R
hz = lambda m: 440 * 2 ** ((m - 69) / 12)
def put(b, t, s, g=1.0):
    i = int(t * R)
    if 0 <= i < N: b[i:i + len(s)] += s[:len(b) - i] * g
def note(m, d, kind="ep"):
    t = T(d); f = hz(m); a = np.minimum(1, t / .006) * np.minimum(1, (d - t) / .03)
    if kind == "ep": s = (np.sin(2*np.pi*f*t + 1.2*np.exp(-5*t)*np.sin(4*np.pi*f*t)) + .25*np.sin(4*np.pi*f*t)) * np.exp(-2.2*t)
    elif kind == "pluck": s = sum(np.sin(2*np.pi*f*k*t) / k * np.exp(-(5+3*k)*t) for k in range(1, 6))
    else: s = np.tanh(1.6 * (np.sin(2*np.pi*f*t) + .35*np.sin(4*np.pi*f*t))) * np.exp(-1.5*t)
    return s * a
def kick(): t = T(.28); return np.sin(2*np.pi*(48*t + 9*(1-np.exp(-32*t)))) * np.exp(-11*t)
def noise(d, k): t = T(d); n = rng.standard_normal(len(t)); return np.diff(n, prepend=0) * np.exp(-k*t)
def clap(): t = T(.18); n = rng.standard_normal(len(t)); n = np.convolve(n, [.25, .5, .25], "same"); return np.diff(n, prepend=0) * np.exp(-24*t) + .3*np.sin(2*np.pi*190*t)*np.exp(-30*t)
st = I["style"]; b = 60 / I["bpm"]
P = {"pop": [[60,64,67,71],[57,60,64,67],[65,69,72,76],[67,71,74,77]], "lofi": [[62,65,69,72],[67,71,74,77],[60,64,67,71],[57,60,64,67]],
     "jeu": [[57,60,64],[53,57,60],[60,64,67],[55,59,62]], "house": [[65,68,72,75],[63,67,70,74],[61,65,68,72],[63,67,70,74]]}[st]
beat = 0
while beat * b < D:
    t = beat * b; ch = P[(beat // 4) % 4]; q = beat % 4; root = ch[0] - 24 + (12 if ch[0] < 60 else 0)
    if st == "lofi":
        if q == 0: [put(mus, t + i*.02, note(m, b*3.8), .13) for i, m in enumerate(ch)]
        if q in (0, 2): put(mus, t + (b*.5 if q == 2 else 0), kick(), .5); put(mus, t, note(root, b*1.6, "bass"), .2)
        if q in (1, 3): put(mus, t, clap(), .16)
        for h in (0, .58): put(mus, t + h*b, noise(.05, 80), .035)
    else:
        put(mus, t, kick(), .62)
        if q in (1, 3): put(mus, t, clap(), .22)
        put(mus, t + b/2, noise(.09, 45), .07); put(mus, t + b/4, noise(.03, 120), .03); put(mus, t + 3*b/4, noise(.03, 120), .03)
        put(mus, t + b/2, note(root, b*.45, "bass"), .26)
        if q == 0: put(mus, t, note(root, b*.45, "bass"), .22)
        if st == "house":
            for h in ((.5,) if q % 2 else (.0, .75)): [put(mus, t + h*b, note(m, .25), .1) for m in ch]
        else:
            for h in range(2): put(mus, t + h*b/2, note(ch[(beat*2 + h*2) % len(ch)] + 12, .35, "pluck"), .1)
            if q == 0: [put(mus, t, note(m, b*3.5), .055) for m in ch]
    beat += 1
mus += .18 * np.roll(mus, int(R * b * .75)) * (np.arange(len(mus)) > R * b)
def fx(k):
    if k == "pop": t = T(.1); return .3*np.sin(2*np.pi*(420*t + 2600*t*t))*np.exp(-32*t)
    if k == "recu": t = T(.3); return .3*(np.sin(2*np.pi*880*t)*np.exp(-22*t) + np.where(t > .08, np.sin(2*np.pi*1318*t)*np.exp(-18*(t-.08)), 0))
    if k == "envoi": t = T(.14); return .28*np.sin(2*np.pi*(500*t + 1800*t*t))*np.exp(-18*t)
    if k == "tic": t = T(.07); return .42*np.sin(2*np.pi*1500*t)*np.exp(-60*t)
    if k == "barre": t = T(.16); return .16*noise(.16, 2)*np.sin(np.pi*t/.16)
    if k == "whoosh": t = T(.32); n = np.cumsum(rng.standard_normal(len(t))); n -= np.convolve(n, np.ones(60)/60, "same"); return .07*n*np.sin(np.pi*t/.32)**2
    if k == "boum": t = T(.75); return np.where(t > .21, .75*np.sin(2*np.pi*62*t)*np.exp(-15*(t-.21)), 0)
    if k == "ding": t = T(.9); return .16*sum(np.sin(2*np.pi*f*t)*np.exp(-5*t) for f in (1047, 1568, 2093))
    s = np.zeros(int(R*1.2))
    for i, f in enumerate((1047, 1319, 1568, 2093)): t = T(.8); j = int(i*.06*R); s[j:j+len(t)] += .17*np.sin(2*np.pi*f*t)*np.exp(-6*t)
    return s
duck = np.ones(len(mus))
for t, k in I["sons"]:
    put(out, t, fx(k))
    if k in ("win", "boum"): i = int(t*R); duck[i:i+R//3] = np.minimum(duck[i:i+R//3], np.linspace(.45, 1, R//3))
x = (.62*mus*duck + out)[:N]; f = int(R*.6); x[-f:] *= np.linspace(1, 0, f)
x = np.tanh(x*1.1); x *= .9/np.max(np.abs(x))
w = wave.open(sys.argv[2], "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(R); w.writeframes((x*32767).astype("<i2").tobytes()); w.close()
