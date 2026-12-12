"""Prepare voice tracks and mouth envelopes from CC0 non-verbal cries only.
Input: shipped gasps, pain yells and two terror tracks. No speech synthesis."""
from pathlib import Path
import numpy as np, wave, sys, json
from scipy.signal import butter,sosfilt
root=Path(__file__).resolve().parents[1]
audio=root/'assets/sound'
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
sr=24000
def read(name):
 with wave.open(str(audio/(name+'.wav'))) as f:
  assert f.getframerate()==sr
  return np.frombuffer(f.readframes(f.getnframes()),'<i2')/32768
def save(path,x):
 with wave.open(str(path)+'.wav','wb') as f:
  f.setparams((1,2,sr,0,'NONE',''));f.writeframes((x*32767).astype('<i2').tobytes())
def filt(x,lo=110,hi=7500):return sosfilt(butter(2,[lo,hi],fs=sr,btype='bandpass',output='sos'),x)
def rms(x):return np.sqrt((x*x).mean()+1e-12)
def edge(x,a=.008,b=.045):
 t=np.arange(len(x))/sr
 return x*np.minimum(1,t/a)*np.minimum(1,t[::-1]/b)
def finish(x,level=.24):
 x=filt(x)
 for i,j in [(427,.089),(921,.054),(1610,.025)]:x[i:]+=j*x[:-i]
 x=edge(np.tanh(x*level/rms(x)),.006,.037)
 return x*(.92/max(abs(x)))
def curve(x):
 return ''.join(str(min(9,round(rms(x[n:n+1200])*39))) for n in range(0,len(x),1200))
def take(which,start,end,rate,rise,rough=0):
 x=bank[which][round(start*sr):round(end*sr)]
 t=np.arange(len(x)*1.55)/sr
 v=rate+rise*(.49-np.minimum(1,t*sr/len(x)))+.017*np.sin(39*t)+.015*np.cos(56*t)
 idx=np.cumsum(v);idx=idx[idx<len(x)-1];t=t[:len(idx)]
 y=np.interp(idx,np.arange(len(x)),x)
 y+=rough*filt(y,760,4200)
 y*=1+rough*.38*np.sin(2*np.pi*(39*t+1.6*np.sin(7*t)))
 return edge(y)/rms(y)
def mix(target,at,clip,weight):
 n=round(sr*at);m=min(len(clip),len(target)-n)
 if m>0:target[n:n+m]+=weight*edge(clip[:m],.008,.043)
def vocal(duration,mode,seed):
 t=np.arange(round(duration*sr))/sr;y=np.zeros(len(t))
 rng=np.random.default_rng(seed)
 speed=rng.uniform(.925,1.10)
 if mode=='rage':
  mix(y,0,take(2,0,.53,.91*speed,.25,.43),.91)
  mix(y,.39,take(3,.018,.87,.88*speed,.25,.55),1.16)
  mix(y,1.29,take(1,.19,.71,1.12,-.13),.35)
  mix(y,1.59,take(4,.23,1.67,.90,.27,.45),.94)
 elif mode=='zap':
  mix(y,0,take(3,.015,.92,1.13*speed,-.16,.38),1.12)
  mix(y,.63,take(2,.015,.55,1.08,.27,.19),.77)
  y*=.9+.1*np.sin(2*np.pi*22*t)
 elif mode=='haunt':
  mix(y,0,take(1,.04,.58,1.17,-.23),.44)
  mix(y,.33,take(4,0,2.74,1.035,-.075,.16),.92)
  mix(y,2.82,take(1,.13,.71,.96,-.23),.4)
  mix(y,3.19,take(4,.44,2.77,1.10,.18,.29),1.03)
  y*=1+.075*np.sin(31*t+np.sin(9*t))
 else:
  # Each cadence has a separate attack, pitch contour, break and release.
  e=mode=='fear';o=mode=='rage2'
  a=3 if e else 2 if o else 1
  mix(y,0,take(a,0,.93,speed*(1.05 if e else .95),rng.uniform(-.13,.23),.37 if o else .16),1)
  b=(.66 if e else .42 if o else .69)+rng.uniform(-.08,.09)
  mix(y,b,take(4 if e else 3,rng.uniform(.0,.15),1.61 if e else .86,speed*.96,.255,.38 if o else .11),1 if e or o else .72)
  if duration>1.48:mix(y,duration-.434,take(1 if e else 2,.09,.59,speed,.13),.43)
 return finish(y,.276 if mode=='rage' else .241)
meta=root/'src/audio/dialogue.mjs'
lines=json.loads(meta.read_text().split('export const readings=')[1].strip().rstrip(';'))
new={}
for row in (root/'tools/encounters.txt').read_text().splitlines():
 if row.startswith('# '):group=row[2:].strip();new[group]=[]
 elif row.strip():new[group].append(row.split('|')+['',''])
for sex in 'mf':
 bank=[None]+[read('reaction-'+sex+str(n)) for n in [1,2,3]]+[read('terror-'+sex)]
 for kit,mode,dur in [(7,'rage',3),(8,'zap',1),(9,'haunt',5)]:
  y=vocal(dur,mode,kit*100+ord(sex));save(out/(str(kit)+sex),y)
 for key,data in lines.items():
  if key[0]!=sex:continue
  mode={'angry':'rage2','scream':'fear'}.get(data[3],'gasp')
  y=vocal(len(data[1])*.05,mode,30*ord(sex)+int(key[1:]))
  save(audio/('say-'+key),y);data[1]=curve(y)
 for j,(group,rows) in enumerate(new.items()):
  for i,row in enumerate(rows):
   if group in ['smoke','zap','chill']:
    y=read('scene-'+str({'smoke':7,'zap':8,'chill':9}[group])+'-'+sex) if '--final' in sys.argv else np.zeros(24000)
   else:
    mode='fear' if group=='ghost' or group=='squad' and i%2 else 'rage2' if i%3 or group=='extra' else 'gasp'
    y=vocal(1.15+((i*7+j*3)%11)*.05,mode,200*ord(sex)+j*11+i)
    save(audio/('cue-'+group+'-'+sex+str(i)),y)
   row[2+(sex=='f')]=curve(y)
meta.write_text('// Non-verbal performance envelopes, 50 ms per step.\nexport const readings='+json.dumps(lines,indent=1,ensure_ascii=False)+';\n')
(root/'src/audio/replies.mjs').write_text('export const replies='+json.dumps(new,indent=1,ensure_ascii=False)+';\n')
rng=np.random.default_rng(129)
def time(t):return np.arange(round(t*sr))/sr
t=time(1.2)
save(audio/'zap',finish((np.sin(2*np.pi*87*t)+.3*np.sin(2*np.pi*833*t)+.54*filt(rng.normal(size=len(t)),510,6900))*(.25+np.sin(67*t)**8)*np.clip(5*(1.2-t),0,1)))
t=time(4.4)
def siren(f,h,z):return np.sin(np.cumsum(2*np.pi/sr*(f+z*np.sin(2*np.pi*h*t))))
save(audio/'dispatch',finish((siren(841,.76,300)+.75*siren(908,2.2,288)+.22*siren(109,.3,22))*np.minimum(1,t*.6)*np.minimum(1,(4.4-t)*.61)))
t=time(5.46)
save(audio/'haunt',finish((filt(rng.normal(size=len(t)),275,1680)*.65+.35*np.sin(2*np.pi*157*t+2*np.sin(4*t))+.12*np.sin(2*np.pi*322*t-11*t**1.28))*(.54+.21*np.sin(4*t))*(1-np.exp(-7*t))*np.clip((5.46-t)/1.88,0,1)))
