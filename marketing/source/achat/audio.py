"""Voix off + musique + bruitages des 5 vidéos « achat ».
python audio.py voix   -> voix/<v>_<i>.wav (Kokoro, voix ff_siwis ; modèles dans $KOKORO)
python audio.py mix    -> temps.json (début de chaque plan, calé sur le tempo) + <v>.wav
Dossier de travail : $TRAVAIL. Musique et bruitages sont synthétisés ici : aucun droit à payer."""
import json, os, sys, numpy as np, soundfile as sf
from scipy.signal import resample_poly, butter, sosfilt
W = os.environ["TRAVAIL"]; SR = 48000; HERE = os.path.dirname(os.path.abspath(__file__))
# p = silence mini après la phrase (s) ; sfx = (nom, décalage depuis le début du plan)
V = json.load(open(HERE + "/videos.json"))
def voix():
    from kokoro_onnx import Kokoro
    k = Kokoro(os.environ["KOKORO"] + "/kokoro-v1.0.onnx", os.environ["KOKORO"] + "/voices-v1.0.bin"); os.makedirs(W + "/voix", exist_ok=True)
    for v, c in V.items():
        for i, s in enumerate(c["plans"]):
            a, sr = k.create(s["dit"], voice="ff_siwis", speed=1.02, lang="fr-fr")
            n = np.where(abs(a) > .01)[0]; a = a[max(0, n[0] - 300):n[-1] + 1800]
            sf.write(f"{W}/voix/{v}_{i}.wav", resample_poly(a, 2, 1), SR)
rng = np.random.default_rng(4)
T = lambda d: np.arange(int(d * SR)) / SR
def bp(x, lo=None, hi=None):
    if lo: x = sosfilt(butter(2, lo, "hp", fs=SR, output="sos"), x)
    if hi: x = sosfilt(butter(2, hi, "lp", fs=SR, output="sos"), x)
    return x
def kick(): t = T(.32); return np.sin(2 * np.pi * (48 * t + 9 * (1 - np.exp(-t * 28)))) * np.exp(-t * 11)
def clap(): t = T(.2); e = sum(np.exp(-np.clip(t - d, 0, 9) * 32) * (t >= d) for d in (0, .011, .023)); return bp(rng.normal(size=t.size) * e, 900, 7500) * .33
def hat(d=.05): t = T(d); return bp(rng.normal(size=t.size) * np.exp(-t * 3.5 / d), 7500) * .2
def note(m, d, kind):
    f = 440 * 2 ** ((m - 69) / 12); t = T(d)
    if kind == "bass": return np.tanh(1.6 * np.sin(2 * np.pi * f * t) + .3 * np.sin(4 * np.pi * f * t)) * np.exp(-t * 2.5) * np.minimum(1, t * 200)
    if kind == "pluck": return sum(np.sin(2 * np.pi * f * h * t) / h ** 1.4 * np.exp(-t * (5 + 2.5 * h)) for h in range(1, 7)) * np.minimum(1, t * 400)
    e = np.minimum(1, t * 12) * np.minimum(1, (d - t) * 8)
    return bp(sum(2 * ((f * x * t + p) % 1) - 1 for x, p in ((.995, 0), (1.005, .3), (1, .6))), None, 1500) * e * .3
def sfx(n):
    if n == "whoosh": t = T(.42); x = rng.normal(size=t.size); e = np.sin(np.pi * t / .42) ** 3; return bp(x * e, 500, 5000) * .5
    if n == "impact": t = T(.7); return (np.sin(2 * np.pi * (38 * t + 5 * (1 - np.exp(-t * 18)))) * np.exp(-t * 5) + bp(rng.normal(size=t.size), None, 1800) * np.exp(-t * 18) * .4) * .8
    if n == "ding": t = T(1.1); return sum(np.sin(2 * np.pi * f * t) * np.exp(-t * d) * a for f, d, a in ((1568, 5, .3), (2093, 4.5, .3), (4186, 9, .12))) * .8
    if n == "tic": t = T(.05); return np.sin(2 * np.pi * 1900 * t) * np.exp(-t * 90) * .5
    if n == "clic": t = T(.09); return bp(rng.normal(size=t.size) * np.exp(-t * 110), 1200, 6000) * 1.3
    if n == "pop": t = T(.12); return np.sin(2 * np.pi * (420 * t + 1900 * t * t)) * np.exp(-t * 30) * .6
    if n == "scratch": t = T(.38); return bp(rng.normal(size=t.size), 700, 3500) * np.abs(np.sin(2 * np.pi * (3 + 9 * t) * t)) * np.exp(-t * 3) * .7
def add(b, x, at, g=1.):
    i = int(at * SR)
    if i < len(b): b[i:i + len(x)] += x[:len(b) - i] * g
def musique(c, dur, plans):
    st = 60 / c["bpm"]; m = np.zeros(int(dur * SR)); k, cl, h, ho = kick(), clap(), hat(), hat(.16); dr = m.copy(); mel = m.copy()
    creux = [(p["t"], p["fin"]) for p in plans if p.get("creux")]
    drop = plans[c["drop"]]["t"]; nb = int(dur / st) + 1; mo = c["motif"]
    for b in range(nb):
        t = b * st; ch = c["accords"][(b // 4) % len(c["accords"])]; calme = any(a - .01 <= t < z for a, z in creux)
        if b % 4 == 0:
            for n in ch: add(mel, note(n, st * 4, "pad"), t, .22)
        if t >= drop - .01 and not calme:
            if c["style"] == "house" or b % 2 == 0: add(dr, k, t, .95)
            if c["style"] == "trap" and b % 4 == 1: add(dr, k, t + st * .5, .8)
            if b % 2 == 1: add(dr, cl, t)
            for s in range(4 if c["style"] == "trap" else 2): add(dr, h, t + s * st / (4 if c["style"] == "trap" else 2), .6 if s % 2 else .4)
            if c["style"] == "house": add(dr, ho, t + st / 2, .6)
            for o in ((0, .75) if c["style"] == "trap" else (.5,) if c["style"] == "house" else (0, .5)): add(mel, note(ch[0] - 24, st * .8, "bass"), t + o * st, .42)
        if not calme:
            for s in range(2):
                n = mo[(b * 2 + s) % len(mo)]
                if n is not None: add(mel, note(ch[n % len(ch)] + 12 * (1 + n // len(ch)), .6, "pluck"), t + s * st / 2, .2)
    # pompage : la grosse caisse creuse un peu les accords
    e = np.ones_like(mel)
    if c["style"] == "house":
        ph = (np.arange(len(mel)) / SR % st) / st; on = np.arange(len(mel)) / SR >= drop; e = np.where(on, .45 + .55 * np.minimum(1, ph * 2.2), 1)
    ec = np.zeros_like(mel); d = int(st * .75 * SR); ec[d:] = mel[:-d] * .22
    return mel * e + ec + dr * .8
def mix():
    out = {}
    for v, c in V.items():
        demi = 60 / c["bpm"] / 2; t = 0; pl = []
        for i, s in enumerate(c["plans"]):
            a, _ = sf.read(f"{W}/voix/{v}_{i}.wav"); avant = s.get("avant", .06)
            d = np.ceil((avant + len(a) / SR + s.get("p", .12)) / demi - 1e-6) * demi
            pl.append({**s, "t": round(t, 4), "fin": round(t + d, 4), "va": round(t + avant, 4), "vb": round(t + avant + len(a) / SR, 4), "_a": a}); t += d
        dur = t; m = musique(c, dur, pl); vo = np.zeros_like(m); fx = np.zeros_like(m)
        for i, p in enumerate(pl):
            a = p.pop("_a"); add(vo, a / np.sqrt(np.mean(a[abs(a) > .02] ** 2)) * .16, p["va"])
            for n, o in p.get("sfx", []): add(fx, sfx(n), p["t"] + (o if o >= 0 else p["fin"] - p["t"] + o))
        env = np.convolve(np.abs(vo) > .015, np.ones(int(.18 * SR)) / int(.18 * SR), "same") > .02
        duck = 1 - .5 * np.convolve(env, np.ones(int(.08 * SR)) / int(.08 * SR), "same")
        m = m / np.sqrt(np.mean(m ** 2)) * .10 * duck; x = np.tanh((vo * 1.05 + m + fx * .3) * 1.25)
        fo = int(.35 * SR); x[-fo:] *= np.linspace(1, 0, fo) ** .7
        sf.write(f"{W}/{v}.wav", np.stack([x, x], 1) * .9, SR); out[v] = {"dur": round(dur, 4), "bpm": c["bpm"], "plans": pl}; print(v, round(dur, 2), [p["t"] for p in pl])
    json.dump(out, open(W + "/temps.json", "w"), ensure_ascii=False)
{"voix": voix, "mix": mix}[sys.argv[1]]()
