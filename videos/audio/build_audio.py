"""Builds music (synth, original), SFX and the VO mix at the cue times in src/cues.json. Also writes captions.srt."""
import json, sys, numpy as np, soundfile as sf
from scipy.signal import butter, sosfilt
SR = 44100
cues = json.load(open('src/cues.json')); D = cues['duration']; N = int(D*SR)
BPM = 120; beat = 60/BPM
rng = np.random.default_rng(7)
def lp(x, f): return sosfilt(butter(2, f, 'low', fs=SR, output='sos'), x)
def hp(x, f): return sosfilt(butter(2, f, 'high', fs=SR, output='sos'), x)
def put(buf, x, t, g=1.0):
    i = int(t*SR)
    if i < 0 or i >= len(buf): return
    x = x[:len(buf)-i]; buf[i:i+len(x)] += x*g
def tt(d): return np.arange(int(d*SR))/SR
def kick():
    t = tt(.3); f = 45+90*np.exp(-t*28); ph = 2*np.pi*np.cumsum(f)/SR
    return np.sin(ph)*np.exp(-t*11)
def clap():
    t = tt(.16); return hp(rng.standard_normal(len(t)),1200)*np.exp(-t*30)*.6
def hat():
    t = tt(.05); return hp(rng.standard_normal(len(t)),7000)*np.exp(-t*70)*.35
def bass(f, d):
    t = tt(d); x = lp(2*((t*f)%1)-1, 380)*.7 + np.sin(2*np.pi*f*t)*.5
    return x*np.minimum(1, t*80)*np.exp(-t*2.2)
def pluck(f):
    t = tt(.35); x = (2*((t*f)%1)-1)*.5 + np.sin(2*np.pi*f*2*t)*.25
    return lp(x, 2600)*np.exp(-t*14)*np.minimum(1, t*400)
def pad(f, d):
    t = tt(d); x = sum(np.sin(2*np.pi*f*k*t+ph) for k, ph in ((1,0),(1.004,1),(.996,2)))
    return x*.12*np.minimum(1, t*2)*np.minimum(1, (d-t)*2)
def midi(n): return 440*2**((n-69)/12)
CH = [(45,[57,60,64]),(41,[57,60,65]),(48,[60,64,67]),(43,[59,62,67])]  # Am F C G
music = np.zeros(N)
bars = int(D/(4*beat))
def sec(b):  # section per bar
    if b < 2: return 'intro'
    if b < 5: return 'groove'
    if b < 10: return 'full'
    if b < 13: return 'break'
    if b < 16: return 'full'
    if b < 17: return 'groove'
    return 'end'
for b in range(bars):
    t0 = b*4*beat; s = sec(b); root, tones = CH[(b//1) % 4] if False else CH[(b//1)%4]
    put(music, pad(midi(root+12), 4*beat+.2), t0, 1.0 if s in('intro','break','end') else .6)
    for k in range(4):
        tk = t0+k*beat
        if s in ('groove','full') or (s=='intro' and k==0) or (s=='end' and k==0):
            put(music, kick(), tk, .9 if s!='intro' else .6)
        if s in ('groove','full') and k in (1,3) and (s=='full' or b>=3): put(music, clap(), tk, .5)
        if s in ('groove','full'):
            put(music, hat(), tk+beat/2, .8)
            if s=='full':
                for q in (1,3): put(music, hat(), tk+q*beat/4, .35)
        if s in ('full',): put(music, bass(midi(root), beat*.9), tk, .8); put(music, bass(midi(root), beat*.45), tk+beat/2, .6)
        if s=='break' and k in (0,2): put(music, bass(midi(root), beat*1.8), tk, .6)
    if s != 'end':
        step = 0.25 if s in ('full','groove') else 0.5
        n = int(4/step)
        for j in range(n):
            if s=='intro' and j%4: continue
            note = tones[[0,1,2,1][j%4]] + (12 if (j//4)%2 else 0)
            put(music, pluck(midi(note+ (12 if s=='break' else 0))), t0+j*step*beat, .5 if s!='break' else .4)
    else:
        for j,nn in enumerate(tones): put(music, pluck(midi(nn+12)), t0+j*.12, .5)
# riser into the 5.3x hit (bar 3->4 at t=8) and the end
def riser(d):
    t = tt(d); x = hp(rng.standard_normal(len(t)),1500); return x*(t/d)**2*.5
put(music, riser(2.0), 6.0, .5); put(music, riser(2.0), 24.0, .4)
music = np.tanh(music*1.1); music *= 10**(-17/20)/ (np.sqrt(np.mean(music**2))+1e-9) * 0.7
# --- VO ---
vo = np.zeros(N); duck = np.ones(N)
dur = json.load(open('tts/durations.json'))
for k, st in cues['vo'].items():
    x, sr = sf.read(f'tts/{k}.wav'); assert sr == 24000
    x = np.interp(np.arange(0, len(x), 24000/SR), np.arange(len(x)), x)
    put(vo, x, st)
    a, b2 = int((st-.15)*SR), int((st+len(x)/SR+.3)*SR); duck[a:b2] = 0.45
duck = lp(duck, 6)
vo *= 0.89/np.max(np.abs(vo)); vo = np.tanh(vo*1.05)
# --- SFX ---
sfx = np.zeros(N)
def thud():
    t = tt(.35); f = 40+110*np.exp(-t*30); return (np.sin(2*np.pi*np.cumsum(f)/SR)*np.exp(-t*12)+ hp(rng.standard_normal(len(t)),2500)*np.exp(-t*60)*.4)
def whoosh(d=.35):
    t = tt(d); n = hp(rng.standard_normal(len(t)),400); w = t/d
    return (lp(n,500)*(1-w)+lp(n,6000)*w)*w**1.5*.5
st = cues['stamps']
for tm in [8.0, st['blocked'], st['done'], st['checked'], st['endReady'], 8.5, 14.1, 15.2, 16.9, 29.0, 31.2]:
    put(sfx, thud(), tm, .55 if tm in (8.0, st['endReady'], st['done']) else .35)
for tm in [4.0, 8.0, 10.0, 20.0, 26.0, 34.0]: put(sfx, whoosh(), tm-.3, .5)
mix = music*duck + vo*0.95 + sfx*0.6
# end fade
f = int(1.2*SR); mix[-f:] *= np.linspace(1, 0, f)
mix *= 0.95/np.max(np.abs(mix))
sf.write('out/audio_mix.wav', np.stack([mix, mix], 1), SR)
# --- SRT ---
CAP = {'l1':["Here is a web page, the way a person sees it."],'l2':["An AI agent reads the same facts in a fifth of the text."],'l3':["Every button becomes an action an agent can call."],
 'l4':["With its cost, its undo window,","and whether a person has to say yes."],'l5':["AHTML checks those rules before anything risky runs."],
 'l6':["Risky actions: 0 of 36 with AHTML.","23 of 36 with no rules."],'l7':["Make your site ready for AI agents."]}
def ts(x): h=int(x//3600); m=int(x%3600//60); s=x%60; return f"{h:02d}:{m:02d}:{int(s):02d},{int(round((s%1)*1000)):03d}"
out=[]; i=1
for k, parts in CAP.items():
    s0 = cues['vo'][k]; d = dur[k]; tot = sum(len(p) for p in parts); c = s0
    for p in parts:
        e = c + d*len(p)/tot; out.append(f"{i}\n{ts(c)} --> {ts(e)}\n{p}\n"); i+=1; c = e
open('out/captions.srt','w').write("\n".join(out))
print('ok', D)
