"""Original short game sound. Use the existing game mixer for volume and mute."""
from pathlib import Path
import math,random,struct,wave
path=Path(__file__).resolve().parents[1]/'assets/sound/patrol.wav'
rnd=random.Random(731)
hz=24000
twopi=2*math.pi
sat=lambda t:max(0,min(1,t))
low=phase=motor=0
with wave.open(str(path),'wb') as out:
 out.setparams((1,2,hz,0,'NONE',''))
 frames=bytearray()
 for i in range(int(hz*4.54)):
  t=i/hz
  white=rnd.uniform(-1,1)
  low+=.138*(white-low)
  thump=.57*math.sin(twopi*(49*t+7*(1-math.exp(-15*t))))*math.exp(-5.8*t)
  blast=thump+low*1.13*math.exp(-4.5*t)+white*.41*math.exp(-17*t)
  freq=840+331*math.sin(twopi*(.67*min(t,2.22)+2.31*max(0,t-2.22))-.83)
  phase+=twopi*freq/hz
  motor+=twopi*(84+35*math.sin(t*2.36))/hz
  level=sat((t-.25)/1.56)*sat((4.54-t)/1.56)
  signal=.37*math.sin(phase)+.054*math.sin(phase*2)+.025*math.sin(phase*3)
  engine=(.13*math.sin(motor)+.06*math.sin(motor*2)+.18*low)*sat((3-t)/.97)
  sample=math.tanh((blast+level*(signal+engine))*1.28)*sat(t/.004)*sat((4.54-t)/.11)
  frames+=struct.pack('<h',round(sample*29000))
 out.writeframes(frames)
