"""Short on-scene foley. Orders use only the shipped non-verbal CC0 takes."""
from pathlib import Path
import numpy as np, wave
D=Path(__file__).resolve().parents[1]/'assets/sound'
sr=24000
rnd=np.random.default_rng(21030)
def load(name):
 with wave.open(str(D/(name+'.wav')),'rb') as w:
  return np.frombuffer(w.readframes(w.getnframes()),'<i2').astype(float)/32768
def tape(x,s):return np.interp(np.arange(0,len(x),s),np.arange(len(x)),x)
def save(name,x):
 n=len(x);x=x*np.minimum(1,np.arange(n)/160)*np.minimum(1,np.arange(n)[::-1]/1160)
 x=x/np.max(abs(x))*.86
 with wave.open(str(D/(name+'.wav')),'wb') as w:
  w.setparams((1,2,sr,0,'NONE','not compressed'));w.writeframes((x*32000).astype('<i2').tobytes())
def delay(x,t):return np.pad(x,(int(sr*t),0))[:len(x)]
for i in range(10):
 x=tape(load('cue-squad-m'+str(i)),.88+i*.015)[:int(sr*1.24)]
 x=np.tanh(x*2.1)
 x+=delay(x,.064)*.154+delay(x,.127)*.068
 save('order-'+str(i),x)
for name in ['bike','car','wheel']:
 for action in ['brake','rest','away']:
  if name=='car' and action!='away':continue
  length=dict(rest=.76,brake=.61,away=2.3)[action]
  t=np.arange(int(length*sr))/sr;u=t/length;h=np.pi*2*t
  n=rnd.normal(size=len(t));dust=np.convolve(n,np.ones(11)/11,mode='same')
  if action=='rest':
   x=np.zeros(len(t))
   for j,b in enumerate([0,.066,.18,.29,.34]):
    q=np.maximum(0,t-b)
    x+=((q>0)*(.68*dust+.19*n+np.sin(q*2*np.pi*(133+42*j))*.29)*np.exp(-q*(37+8*j))+.09*(q>0)*np.sin(q*2*np.pi*(970+j*270))*np.exp(-q*12))/(j+1)**.6
   if name=='wheel':x=tape(x,1.38)
  elif action=='brake':
   x=(.55*dust+.18*n+.134*np.sin(h*(1320-535*u+5*np.sin(h*12))))*np.sin(np.pi*u)**1.4
   x+=.23*np.sin(h*(107-34*u))*np.exp(-u*2.8)
  else:
   rev=np.clip(u/.7,0,1)-np.clip((u-.4)*11,0,1)*.24
   f=(42+rev*83)*(1 if name=='car' else 1.38)
   ph=np.cumsum(f)*np.pi*2/sr
   x=.43*dust+.22*np.sin(ph)+.25*np.sin(2*ph)+.13*np.sin(3*ph)+.105*np.sin(5*ph)
   if name=='wheel':
    x=dust*(.35+.51*np.sin(h*(4+u*4))**8)+.17*n
    x+=.37*np.sin(h*745)*np.exp(-t*13)
   x*=np.sin(np.pi*u)**.77*(1-.64*u)
  save(name+'-'+action,x)
