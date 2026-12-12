"""Usage: python tools/footsteps.py <directory containing Kenney Impact Sounds>.
Build a heel, forefoot and quiet sole rub for each step (see assets/models/ASSET-NOTES.txt)."""
from pathlib import Path
import sys, subprocess, wave
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly
out = Path(__file__).resolve().parents[1] / 'assets/sound'
sr = 24000
rng = np.random.default_rng(5403)
def band(audio,low,high):
    return sosfilt(butter(2,[low,high],btype='bandpass',fs=sr,output='sos'),audio)
def read(m,i):
    name = Path(sys.argv[1]) / f'footstep_{m}_00{i}.ogg'
    raw = subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(name),'-f','f32le','-ar',str(sr),'-ac','1','-'])
    return np.frombuffer(raw,dtype='<f4').astype(float)
def unit(v):
    return v / max(.0001,np.max(np.abs(v)))
bank = {k:[read(k,i) for i in range(5)] for k in ['wood','concrete','grass']}
for kind,tag in [('wood','shoe-deck'),('concrete','shoe'),('grass','shoe-grass')]:
    wood = kind=='wood'
    grassy = kind=='grass'
    for i,step in enumerate(bank[kind]):
        t = np.arange(int(sr*rng.uniform(.232,.282))) / sr
        def layer(sound,delay,rate,lo,hi,attack):
            q=t-delay
            v=resample_poly(sound,100,round(rate*100))
            a=band(np.interp(q*sr,np.arange(len(v)),v,left=0,right=0),lo,hi)
            return unit(a*np.clip(q/attack,0,1))
        # The first contact is dull. The forefoot has a second, softer texture.
        heel=layer(step,0,rng.uniform(.77,.96),48,1500 if wood else 2400,.005)
        toe=layer(bank[kind][(i+2)%5],rng.uniform(.044,.079),rng.uniform(.69,.87),81,3600,.009)
        rub=layer(bank['grass'][(i+3)%5],.018,.61,1400,5800,.014)
        noise=rng.normal(size=len(t))
        cloth=unit(band(noise,630,3600)*np.exp(-((t-.096)/.065)**2))
        body=unit(band(noise,65,315)*np.exp(-t*26)*np.minimum(1,t/.012))
        signal=.69*heel+body*(.49 if wood else .36)+toe*rng.uniform(.32,.6)+rub*(.29 if grassy else .106)+.048*cloth
        if grassy:
            # Mute the attack and both heel impacts. Leaves brushing the sole
            # build up over the contact, with a little soft pressure below.
            wash=layer(step,.008,.82,410,4700,.046)
            brush=layer(bank['grass'][(i+2)%5],.055,.77,690,5500,.036)
            soft=unit(band(noise,86,255)*np.exp(-((t-.074)/.052)**2))
            signal=(.66*wash+.47*brush+.33*cloth+.31*soft)*np.sin(np.pi*t/t[-1])**1.07
        signal*=np.clip(t/.002,0,1)*np.clip((t[-1]-t)/.055,0,1)
        signal=band(np.tanh(signal),39,7700)
        signal*=np.clip((t[-1]-t)/.018,0,1)
        signal=unit(signal)*rng.uniform(.49,.61)
        name=tag+(str(i) if i else '')
        with wave.open(str(out/(name+'.wav')),'wb') as f:
            f.setparams((1,2,sr,0,'NONE','not compressed'))
            f.writeframes((signal*32767).astype('<i2').tobytes())
