"""Rebuild the passer's 12 voice clips and their 50 ms mouth envelopes offline."""
from pathlib import Path
import json, subprocess, wave
import numpy as np
from scipy.signal import butter, sosfilt

root = Path(__file__).resolve().parents[1]
sounds = root/'assets/sound'
hz = 24000
shouts = ['Hey!', 'Cut it out!', 'Enough!', 'Stop it!']
lines = ['My shirt is ruined!', 'I can not see!', 'My ears are ringing!', 'Not again!']
keys = {}

def decode(args, data=None):
    command = ['ffmpeg','-v','error',*args,'-ar',str(hz),'-ac','1','-f','f32le','-']
    return np.frombuffer(subprocess.check_output(command,input=data),'<f4').astype(float)

def trim(x):
    voiced = np.flatnonzero(abs(x)>.008)
    return x[max(0,voiced[0]-260):voiced[-1]+530]

def voice(words, i, angry):
    x = trim(decode(['-f','lavfi','-i',f'flite=text={words}:voice=slt']))
    max_len = .56 if angry else 1.19
    pace = max(1.025,len(x)/(hz*max_len))
    pitch = ([1.32,1.23,1.28,1.21] if angry else [1.12,1.15,1.10,1.17])[i]
    effect = f'rubberband=tempo={pace}:pitch={pitch}:formant=preserved:pitchq=quality'
    x = trim(decode(['-ar',str(hz),'-ac','1','-f','f32le','-i','pipe:0','-af',effect],
                    np.pad(x,(3100,3500)).astype('<f4').tobytes()))
    u = np.linspace(0,1,len(x))
    # Strong onset for the reprimand, then let the last vowel fall.
    shape = [1.07,1.15,1.05,.97,.89] if angry else [1.01,1.04,.98,1.03,.92]
    t = np.cumsum(np.interp(u,np.linspace(0,1,5),shape)+.015*np.sin(33*u+i))
    y = np.interp(np.linspace(0,t[-1],len(x)),t,x)
    if angry:
        y += .47*sosfilt(butter(2,[650,3900],fs=hz,btype='bandpass',output='sos'),y)
        y *= 1.23-.34*u+.079*np.sin(2*np.pi*43*u)
        # Layer a short breath and a rough voiced attack underneath the words.
        take = ['reaction-f3','terror-f','reaction-f2','reaction-f3'][i]
        raw = decode(['-i',str(sounds/(take+'.wav'))])
        raw = raw[int(hz*[.32,.08,.02,.19][i]):]
        length = len(y)
        u = np.linspace(0,1,length)
        cry = np.interp(np.arange(length)*1.12,np.arange(len(raw)),raw,right=0)
        emphasis = np.convolve(abs(y),np.ones(385)/385,mode='same')
        layer = cry*np.minimum(1,emphasis/np.std(y)*1.35)*(1-u**3)
        y += layer*np.std(y)/np.std(layer)*[.53,.43,.51,.48][i]
        y = np.interp(np.arange(0,length,[.76,.94,.91,.96][i]),np.arange(length),y)
    return y

def save(group,i,x):
    x = sosfilt(butter(2,105,fs=hz,btype='highpass',output='sos'),x)
    y = np.tanh(x*(.26 if group=='shout' else .212)/np.std(x))
    t = np.arange(len(y))/hz
    y *= np.minimum(1,t/.008)*np.minimum(1,t[::-1]/.029)
    y *= .90/np.max(abs(y))
    name = f'passer-{group}-{i}'
    with wave.open(str(sounds/(name+'.wav')),'wb') as w:
        w.setparams((1,2,hz,0,'NONE',''))
        w.writeframes((y*32767).astype('<i2').tobytes())
    keys[name] = ''.join(str(min(9,round(32*np.std(y[t:t+1200])))) for t in range(0,len(y),1200))
    print(name,round(len(y)/hz,3),keys[name])

for i,(name,start,end,rate) in enumerate([
    ('reaction-f1',.024,.622,1.15),('reaction-f3',.079,.67,1.12),
    ('terror-f',.366,.936,1.08),('reaction-f2',.018,.38,.91)
]):
    source = decode(['-i',str(sounds/(name+'.wav'))])[int(start*hz):int(end*hz)]
    save('scream',i,np.interp(np.arange(0,len(source)-1,rate),np.arange(len(source)),source))
    save('shout',i,voice(shouts[i],i,True))
    save('line',i,voice(lines[i],i,False))
(root/'src/audio/passer-mouth.mjs').write_text('export const mouth='+json.dumps(keys,indent=1)+';\n')
