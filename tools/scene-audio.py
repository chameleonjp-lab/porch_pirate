"""Offline ADR and foley editing for a moving cast. Pass a directory with
the original say-*.wav from lines.py, before this edit. Only finished mono
24 kHz tracks and their 50 ms mouth envelopes are loaded on the phone.
Requires Python, NumPy, SciPy and FFmpeg with rubberband."""
from pathlib import Path
import json,sys,wave,subprocess
import numpy as np
from scipy.signal import butter,sosfilt
dst=Path(__file__).resolve().parents[1]
src=Path(sys.argv[1])
sr=24000
meta=dst/'src/audio/dialogue.mjs'
lines=json.loads(meta.read_text().split('export const readings=')[1].strip().rstrip(';'))
def read(path):
 with wave.open(str(path)) as w:
  assert (w.getnchannels(),w.getsampwidth(),w.getframerate())==(1,2,sr)
  return np.frombuffer(w.readframes(w.getnframes()),dtype='<i2')/32768
def rms(x):return np.sqrt(np.mean(x*x)+1e-13)
def filt(x,lo,hi):
 return sosfilt(butter(2,(lo,hi),fs=sr,btype='bandpass',output='sos'),x)
def edge(x,a=.01,b=.03):
 j=np.arange(len(x))
 return x*np.minimum(1,j/(sr*a))*np.minimum(1,j[::-1]/(sr*b))
def project(x,st,tempo):
 # Separate vocal pitch and speed from the resonances of each performer's voice.
 p=subprocess.run(['ffmpeg','-nostdin','-v','error','-f','f32le','-ar',str(sr),'-ac','1','-i','pipe:0',
  '-af',f'rubberband=pitch={2**(st/12)}:tempo={tempo}:formant=preserved:pitchq=quality',
  '-f','f32le','pipe:1'],input=np.pad(x,(2400,4800)).astype('<f4').tobytes(),stdout=subprocess.PIPE,check=True)
 v=np.frombuffer(p.stdout,dtype='<f4').astype(float)
 k=np.flatnonzero(np.abs(v)>.009)
 return edge(v[max(0,k[0]-320):k[-1]+650],.006,.019)
# Each line has its own accent marks (fractional positions in the take).
beats=[[.13,.55,.80],[.27,.76],[.15,.50,.92],[.11,.71],[.13,.64,.9],[.22,.54,.8],[.15,.47,.74],
 [.1,.49,.72],[.07,.32,.55,.84],[.08,.38,.8],[.16,.78],[.12,.43,.76],[.13,.48,.79],[.14,.73],
 [.18,.75],[.24,.72],[.25,.67],[.24,.65],[.10,.48,.75],[.16,.56]]
for key,info in lines.items():
 sex=key[0];m=sex=='m';i=int(key[1:]);kind=info[2];feeling=info[3]
 scream=feeling=='scream';anger=feeling=='angry';quiet=kind=='stare'
 rng=np.random.default_rng(901+i+100*m)
 voice=read(src/('say-'+key+'.wav'))
 # A barked consonant, a rising panic cry, or an exhale with the pitch falling.
 pitch=((3.6 if m else 2.55) if scream else (2.15 if m else 1.55) if anger else -.75 if quiet else 1.1)
 tempo=[1.05,.89,1.09,.94,1.01,.96,1.1,.86,1.05,.9,.93,.84,.89,.91,.96,.91,1,.94,.94,.96][i]
 take=project(voice,pitch,tempo)
 t=np.linspace(0,1,len(take));seconds=t*len(take)/sr
 peaks=sum(np.exp(-((t-p)/(.064 if anger else .09))**2) for p in beats[i])
 speed=np.interp(t,[0,.16,.5,.78,1],([1.02,1.10,.95,1.05,.84] if scream else [1.10,.98,1.06,.94,.87] if anger else [1.02,1.05,1.0,.96,.89]))
 # Hold the open vowels. Add small breaks in register and breathing.
 speed+=.035*np.sin(36*seconds+i)*(.35+peaks) if scream else .012*np.sin(seconds*32+i)
 speed-=.068*peaks
 cursor=np.cumsum(speed)
 v=np.interp(np.arange(cursor[-1]),cursor,take)
 u=np.linspace(0,1,len(v));peaks=np.interp(u,t,peaks)
 v*=.70+.54*peaks if not quiet else 1.08-.46*u
 v+=filt(v,1260,4900)*(.41 if anger else .28 if scream else .06)
 if not quiet:
  # Strained air and short irregular closures on loud vowels only.
  env=np.sqrt(np.maximum(0,np.convolve(v*v,np.ones(360)/360,mode='same')))
  sec=np.arange(len(v))/sr
  v+=filt(rng.normal(size=len(v)),850,6300)*env*(.093 if anger else .061)
  v*=1+.105*peaks*np.sin(2*np.pi*(43*sec+3*np.sin(sec*8)))
 v=edge(np.tanh(.213*v/rms(v)),.004,.025)
 # Cut a real breath / voice break into the end of the line. Do not stretch
 # a spoken syllable into a scream. These are the same CC0 voices as the onset.
 stem='1' if quiet or kind in ['curse','duck'] else '3' if scream else '2'
 raw=read(dst/'assets/sound'/('reaction-'+sex+stem+'.wav'))
 start={'1':.38,'2':(.045 if m else .142),'3':(.21 if m else .465)}[stem]
 tail=edge(raw[int(sr*start):],.044,.071)
 tail=tail[:int(sr*(.39 if quiet or scream else .23))]
 tail=edge(tail,.044,.063)
 strength=.044 if quiet else .119 if scream else .081 if anger else .068
 tail*=strength/rms(tail)
 overlap=int(sr*(.105 if not quiet else .026))
 at=len(v)-overlap
 sound=np.pad(v,(0,max(0,len(tail)-overlap)+1100))
 sound[at:at+len(tail)]+=tail
 # A single very early house reflection and a quieter diffuse return.
 dry=sound.copy()
 for latency,weight in [(.018,.088),(.036,.045)]:
  j=round(sr*latency);sound[j:]+=weight*filt(dry[:-j],200,3700)
 sound=edge(np.tanh(sound*.244/rms(sound)),.004,.024)
 sound*=.91/max(abs(sound))
 with wave.open(str(dst/'assets/sound'/('say-'+key+'.wav')),'wb') as w:
  w.setparams((1,2,sr,0,'NONE','not compressed'));w.writeframes((sound*32767).astype('<i2').tobytes())
 info[1]=''.join(str(min(9,round(rms(sound[k:k+1200])*36))) for k in range(0,len(sound),1200))
 print(key,len(sound)/sr,round(rms(sound),3),info[1])
meta.write_text('// Edited reactions and 50 ms jaw timing from tools/scene-audio.py\nexport const readings='+json.dumps(lines,indent=1,ensure_ascii=False)+';\n')
