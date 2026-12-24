"""Musique et bruitages des vidéos de Noël : python3 noel_musique.py <v> sortie.wav
Airs traditionnels du domaine public, joués par un petit synthé maison : aucun droit à payer."""
import sys,wave,numpy as np
SR=44100;D=16;v,out=sys.argv[1:3];N=SR*D;L=np.zeros(N+SR*3);Rr=np.zeros(N+SR*3);rng=np.random.default_rng(7)
NT=dict(zip("C C# D Eb E F F# G G# A Bb B".split(),range(12)))
def hz(n): return 440*2**((NT[n[:-1]]+12*(int(n[-1])+1)-69)/12)
def put(s,t,g=1,pan=0):
    i=int(t*SR);
    if i<0 or i>=N:return
    s=s[:len(L)-i];L[i:i+len(s)]+=s*g*(1-max(0,pan));Rr[i:i+len(s)]+=s*g*(1+min(0,pan))
def T(d):return np.arange(int(d*SR))/SR
def bell(n,t,g=.22,d=1.5,pan=0):
    x=T(d);f=hz(n);a=np.minimum(1,x/.003)
    put(a*(np.sin(2*np.pi*f*x)*np.exp(-3*x)+.45*np.sin(2*np.pi*2*f*x)*np.exp(-5*x)+.22*np.sin(2*np.pi*4.02*f*x)*np.exp(-9*x)),t,g,pan)
def bass(n,t,d=.4,g=.28):
    x=T(d);f=hz(n);put(np.minimum(1,x/.006)*np.exp(-4*x/d)*(np.sin(2*np.pi*f*x)+.35*np.sin(4*np.pi*f*x)),t,g)
def pad(ns,t,d,g=.035):
    x=T(d);e=np.minimum(1,x/.15)*np.minimum(1,(d-x)/.2)
    for n in ns:put(e*sum(np.sin(2*np.pi*hz(n)*k*x*q)/k for k in(1,2,3) for q in(1,1.004)),t,g)
def kick(t,g=.5):x=T(.25);put(np.sin(2*np.pi*(48*x+7*(1-np.exp(-30*x))))*np.exp(-14*x),t,g)
def hp(s):return np.diff(s,prepend=0)
def jing(t,g=.09):x=T(.16);put((hp(rng.normal(size=len(x)))*.5+sum(np.sin(2*np.pi*f*x) for f in(5200,6750,8100))*.25)*np.exp(-28*x),t,g,.2)
def clap(t,g=.2):x=T(.15);put(hp(rng.normal(size=len(x)))*np.exp(-26*x),t,g)
def ding(t):bell("E6",t,.2,.6);bell("A6",t+.09,.2,.8)
def popp(t,g=.35):x=T(.12);put(np.sin(2*np.pi*(350*x+2600*x*x))*np.exp(-26*x),t,g)
def whoosh(t,g=.25):
    x=T(.4);s=np.convolve(rng.normal(size=len(x)),np.ones(14)/14,'same');put(s*np.sin(np.pi*x/.4)**2,t-.15,g*1.6)
def boom(t,g=.8):x=T(.7);put(np.sin(2*np.pi*(38*x+9*(1-np.exp(-18*x))))*np.exp(-6*x)+.25*np.convolve(rng.normal(size=len(x)),np.ones(8)/8,'same')*np.exp(-18*x),t,g)
def mel(s,t,b,g=.22,o=0):
    for w in s.split():
        n,d=w.split(":");d=float(d)
        if n!="-" and t<15.4:
            n=n[:-1]+str(int(n[-1])+o);bell(n,t,g);bell(n[:-1]+str(int(n[-1])+1),t,g*.22,.7,.3)
        t+=d*b
    return t
CH=dict(C=("C3","G3 C4 E4"),F=("F2","A3 C4 F4"),G=("G2","G3 B3 D4"),D=("D3","F#3 A3 D4"),Am=("A2","A3 C4 E4"),Dm=("D3","A3 D4 F4"),E=("E2","G#3 B3 E4"),A=("A2","A3 C#4 E4"))
def comp4(ch,t0,bar,drums=True):
    b=bar/4
    for i,c in enumerate(ch.split()):
        t=t0+i*bar;r,p=CH[c];p=p.split();pad(p,t,bar)
        for k in range(4):
            bass(r if k%2==0 else "G2" if c=="C" else r,t+k*b,b*.9,.26 if k%2==0 else .14)
            if drums:
                (kick if k%2==0 else clap)(t+k*b);jing(t+k*b);jing(t+(k+.5)*b,.06)
def comp3(ch,t0,bar,drums=True):
    b=bar/3
    for i,c in enumerate(ch.split()):
        t=t0+i*bar;r,p=CH[c];p=p.split();pad(p,t,bar);bass(r,t,b*1.4)
        if drums:
            kick(t,.4)
            for k in(1,2):jing(t+k*b,.1);[bell(n,t+k*b,.035,.4) for n in p]
if v=="friteuses":   # Jingle Bells (1857)
    comp4("C C C C F C G C",0,2)
    mel("E5:1 E5:1 E5:2 E5:1 E5:1 E5:2 E5:1 G5:1 C5:1.5 D5:.5 E5:4 F5:1 F5:1 F5:1.5 F5:.5 F5:1 E5:1 E5:1 E5:.5 E5:.5 G5:1 G5:1 F5:1 D5:1 C5:4",0,.5)
    whoosh(2);popp(2.05,.5);popp(4,.5);[popp(x) for x in(6.5,7,9.5,10,10.5)];whoosh(6);whoosh(9);boom(12.3,.5);ding(14.6)
elif v=="programme":  # Douce nuit (1818), 3 temps, 2 s par mesure
    comp3("C C C C G G C C",0,2,False)
    mel("G4:1.5 A4:.5 G4:1 E4:3 G4:1.5 A4:.5 G4:1 E4:3 D5:2 D5:1 B4:3 C5:2 C5:1 G4:3",0,2/3,.26,0)
    for i in range(24):jing(i*2/3,.05 if i%3 else .09)
    for i in range(8):kick(i*2,.35);[bell(n,i*2+(k+.5)*2/3,.05,.8,.4) for k,n in enumerate(CH["C C C C G G C C".split()[i]][1].split())]
    [whoosh(2*k,.16) for k in range(1,7)];popp(.7);[popp(2*k+.55,.2) for k in range(1,6)];ding(14.6)
elif v=="oubli":      # Carol of the Bells (Leontovytch, 1916) puis We Wish You a Merry Christmas
    for i in range(5):
        t=i;[bell(n,t+k,.2,.8) for n,k in(("C6",0),("B5",1/3),("C6",.5),("A5",2/3))]
        if i:bass(["A2","A2","G2","F2","E2"][i],t,.9,.3)
        for k in range(6):put(hp(rng.normal(size=1500))*np.exp(-np.arange(1500)/300),t+k/6,.05)
    [ding(x) for x in(.02,1,2)];popp(3,.25);popp(4,.5)
    boom(5,.5);boom(5.5,1);[bass(n,5.5+.35*i,.5,.35) for i,n in enumerate(("E3","Eb3","D3"))]
    comp3("C F D G E Am G C C",7,1);mel("G4:1",7-1/3,1/3)
    mel("C5:1 C5:.5 D5:.5 C5:.5 B4:.5 A4:1 A4:1 A4:1 D5:1 D5:.5 E5:.5 D5:.5 C5:.5 B4:1 G4:1 G4:1 E5:1 E5:.5 F5:.5 E5:.5 D5:.5 C5:1 A4:1 G4:.5 G4:.5 A4:1 D5:1 B4:1 C5:3",7,1/3)
    [whoosh(x) for x in(7.3,8.7,11,12,13)];popp(9.75,.5);ding(14.6)
else:                 # We Wish You a Merry Christmas (traditionnel), 3 temps, 1 s par mesure
    comp3("C F D G E Am",0,1,False);mel("C5:1 C5:.5 D5:.5 C5:.5 B4:.5 A4:1 A4:1 A4:1 D5:1 D5:.5 E5:.5 D5:.5 C5:.5 B4:1 G4:1 G4:1 E5:1 E5:.5 F5:.5 E5:.5 D5:.5 C5:1 A4:1 G4:1",0,1/3)
    for a in(.6,1.4,2.4,3.3,4.2,5.2):
        for k in range(6):put(np.convolve(rng.normal(size=3000),np.ones(3)/3,'same')*np.sin(np.pi*np.arange(3000)/3000),a+k*.11,.035)
    boom(6.05,1.1);clap(6.05,.5)
    comp3("C F D G E Am G C C",7,1);mel("G4:1",7-1/3,1/3)
    mel("C5:1 C5:.5 D5:.5 C5:.5 B4:.5 A4:1 A4:1 A4:1 D5:1 D5:.5 E5:.5 D5:.5 C5:.5 B4:1 G4:1 G4:1 E5:1 E5:.5 F5:.5 E5:.5 D5:.5 C5:1 A4:1 G4:.5 G4:.5 A4:1 D5:1 B4:1 C5:3",7,1/3)
    [popp(x) for x in(8,9,10)];whoosh(7);whoosh(11);whoosh(11.7);boom(12,.5);ding(14.6)
S=np.stack([L,Rr],1);w=S.copy()
for d,g in((.031,.16),(.047,.13),(.083,.1),(.13,.07),(.21,.04)):   # petite réverbération
    k=int(d*SR);w[k:]+=S[:-k][:,::-1]*g
w=w[:N];w[-int(.5*SR):]*=np.linspace(1,0,int(.5*SR))[:,None]
w=np.tanh(w/np.percentile(np.abs(w),99.7)*.8);w*=.89/np.abs(w).max()
f=wave.open(out,"wb");f.setnchannels(2);f.setsampwidth(2);f.setframerate(SR);f.writeframes((w*32767).astype("<i2").tobytes());f.close()
