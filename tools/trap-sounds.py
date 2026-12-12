"""Original stylized effects with noise envelopes. No external samples."""
import numpy as np
from scipy.signal import butter,sosfilt
from scipy.io.wavfile import write
from pathlib import Path
rate=24000
rng=np.random.default_rng(137)
t=np.arange(rate)/rate
def noise(f):
    a=sosfilt(butter(2,f,fs=rate,output='sos'),rng.normal(size=len(t)))
    return a/a.std()
def env(delay,attack,tail):
    u=np.maximum(0,t-delay)
    return (1-np.exp(-u/attack))*np.exp(-u/tail)
def save(name,w):
    w=np.tanh(w)*np.minimum(1,(1-t)*15)
    write(Path(__file__).resolve().parents[1]/'assets/sound'/(name+'.wav'),rate,(w*14500/max(abs(w))).astype('<i2'))
save('dust',noise(1550)*env(0,.03,.22)*.38+noise(245)*env(.01,.015,.11)*.88+noise(6100)*env(.05,.068,.27)*.09)
save('earth',noise(130)*env(.12,.021,.13)+noise(750)*env(.015,.017,.19)*.32+noise(320)*env(.37,.007,.12)*.4)
save('pops',sum((noise(rng.uniform(1000,3100))*.48+noise(490)*.52)*env(d,.0016,rng.uniform(.014,.051)) for d in [0,.062,.12,.256,.297,.36,.52,.61]))
