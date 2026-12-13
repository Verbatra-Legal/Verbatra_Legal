"""Generates a 62s royalty-free ambient bed (pad + pluck + soft pulse + transition swells).
Usage: python3 music.py out.wav [duration] [comma-separated transition times] [stamp_time or -1]"""
import sys, wave, numpy as np
out_path=sys.argv[1]; T=float(sys.argv[2]) if len(sys.argv)>2 else 62.0
trans=[float(x) for x in (sys.argv[3].split(",") if len(sys.argv)>3 and sys.argv[3] else [])]
stamp=float(sys.argv[4]) if len(sys.argv)>4 else -1
SR=44100; n=int(SR*T); t=np.arange(n)/SR
def note(m): return 440*2**((m-69)/12)
chords=[[57,60,64,67],[53,57,60,64],[48,52,55,59],[55,59,62,65]]
bpm=84; beat=60/bpm; bar=4*beat; out=np.zeros(n); rng=np.random.default_rng(1)
for ci in range(int(T/bar)+1):
    ch=chords[ci%4]; s0=int(ci*bar*SR); s1=min(n,int((ci*bar+bar+0.6)*SR))
    if s0>=n: break
    tt=np.arange(s1-s0)/SR; env=np.minimum(1,tt/0.8)*np.minimum(1,(bar+0.6-tt)/0.8)
    for m in ch:
        f=note(m); out[s0:s1]+=0.035*env*(np.sin(2*np.pi*f*tt)+0.4*np.sin(2*np.pi*f*2.003*tt)+0.25*np.sin(2*np.pi*f*0.5*tt))
for k in range(int(T/(beat/2))):
    t0=k*beat/2
    if t0<6 or t0>T-4: continue
    ch=chords[int(t0/bar)%4]; m=ch[[0,2,1,3,2,1,3,2][k%8]]+12
    s0=int(t0*SR); s1=min(n,s0+int(0.6*SR)); tt=np.arange(s1-s0)/SR
    out[s0:s1]+=0.05*np.exp(-tt*6)*np.sin(2*np.pi*note(m)*tt)*(0.6+0.4*np.sin(2*np.pi*3*tt))
for k in range(int(T/beat)):
    t0=k*beat
    if t0<12 or t0>T-7: continue
    s0=int(t0*SR); s1=min(n,s0+int(0.25*SR)); tt=np.arange(s1-s0)/SR
    out[s0:s1]+=0.16*np.exp(-tt*18)*np.sin(2*np.pi*(55+70*np.exp(-tt*30))*tt)
if stamp>=0:
    s0=int(stamp*SR); L=int(0.5*SR); tt=np.arange(L)/SR
    out[s0:s0+L]+=0.45*np.exp(-tt*14)*np.sin(2*np.pi*(48+90*np.exp(-tt*25))*tt)+0.08*np.exp(-tt*40)*rng.standard_normal(L)
for ts in trans:
    s0=int((ts-0.6)*SR); L=int(0.9*SR)
    if s0<0 or s0+L>n: continue
    tt=np.arange(L)/SR; nz=np.convolve(rng.standard_normal(L),np.ones(40)/40,'same')
    out[s0:s0+L]+=0.25*np.sin(np.pi*tt/0.9)**2*nz
out*=np.minimum(1,t/1.0)*np.minimum(1,(T-t)/2.5); out=out/np.max(np.abs(out))*0.85
st=np.stack([out,np.roll(out,int(0.012*SR))],1); pcm=(st*32767).astype(np.int16)
w=wave.open(out_path,"wb"); w.setnchannels(2); w.setsampwidth(2); w.setframerate(SR); w.writeframes(pcm.tobytes()); w.close()
