"""Deterministic original audio for the fictional game; no external recordings."""
import math,random,struct,wave
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfilt
out=Path(__file__).resolve().parents[1]/'assets/sound'
sr=24000
rng=np.random.default_rng(21901)
def lp(v,f):return sosfilt(butter(2,f,fs=sr,btype='lowpass',output='sos'),v)
def bp(v,lo,hi):return sosfilt(butter(2,[lo,hi],fs=sr,btype='bandpass',output='sos'),v)
def env(t,d,attack):return np.clip(t/attack,0,1)*np.clip((d-t)/.067,0,1)
def save(name,v):
 v=np.tanh(v*1.22); v*=.72/max(.0001,np.max(np.abs(v)))
 with wave.open(str(out/(name+'.wav')),'wb') as f:
  f.setparams((1,2,sr,0,'NONE','not compressed'));f.writeframes((v*32767).astype('<i2').tobytes())
def shout(name,d,f0,angry=False):
 t=np.arange(int(d*sr))/sr
 pitch=f0*(.94+.38*np.exp(-((t-.10)/.10)**2)-.23*t/d+.033*np.sin(2*np.pi*19*t))*(1+.05*np.sin(2*np.pi*5.5*t))
 ph=np.cumsum(pitch)/sr
 pulse=np.sin(ph*2*np.pi)+.35*np.sin(ph*4*np.pi)+.13*np.sin(ph*6*np.pi)
 voice=np.tanh(pulse*2.9)+.27*rng.normal(0,1,len(t))
 vowels=(bp(voice,510,1020)*1.32+bp(voice,1230,2220)*.84+bp(voice,2460,3160)*.42)+voice*.18
 if angry:
  rough=.68+.32*np.sin(2*np.pi*22*t)**2
  vowels*=rough*(.31+.69*(np.sin(np.pi*np.minimum(1,t/.67))**.66))
 else:
  vowels*=.69+.31*np.cos(t*2*np.pi*4)
 save(name,vowels*env(t,d,.023))
for name,d,f,a in [('shout',.77,335,False),('yelp',.50,254,False),('angry',.81,176,True),('angry-low',.67,138,True)]:shout(name,d,f,a)
t=np.arange(int(.51*sr))/sr
noise=rng.normal(0,1,len(t));v=lp(noise,4600)*np.exp(-t*11)+.39*np.sin(2*np.pi*(102*t-50*t*t))*np.exp(-t*19)
for tap,g in [(.065,.53),(.111,.22),(.191,.17),(.297,.08),(.351,.06)]:
 q=np.maximum(0,t-tap)
 v+=g*bp(noise,780,4100)*np.exp(-q*85)*(t>=tap)
save('wet',v*env(t,.51,.008))
for name,d,fc,decay in [('cardboard',.26,3500,16),('door',.29,650,18)]:
 t=np.arange(int(d*sr))/sr;noise=rng.normal(0,1,len(t))
 v=lp(noise,fc)*np.exp(-t*decay)+.31*np.sin(2*np.pi*(96*t-36*t*t))*np.exp(-t*30)
 if name=='cardboard':
  # Fingers slide along kraft paper. No bass impact or rigid knock.
  rub=bp(noise,580,3850)
  v=.26*rub*(np.exp(-((t-.058)/.029)**2)+.6*np.exp(-((t-.157)/.038)**2))
  v+=.08*bp(noise,145,590)*np.exp(-((t-.10)/.055)**2)
 save(name,v*env(t,d,.009))
# Short original English exclamations, synthesized locally with libflite.
# No recording from the reference video is used.
import subprocess
for key,voice,words,speed in [
 ('hey','kal','Hey! What the heck!',1.21),('what','slt','Oh! What was that?',1.15),
 ('no','rms','No! Come on!',1.24),('look','awb','Hey! Look at this!',1.14),
]:
 command=['ffmpeg','-v','error','-f','lavfi','-i',f'flite=text={words}:voice={voice}',
          '-af',f'atempo={speed},silenceremove=start_periods=1:start_duration=0.02:start_threshold=-43dB,acompressor=threshold=0.12:ratio=3',
          '-ar',str(sr),'-ac','1','-f','f32le','-']
 data=np.frombuffer(subprocess.check_output(command),dtype='<f4').astype(float)
 t=np.arange(len(data))/sr
 save(key,data*np.minimum(1,t/.013))
