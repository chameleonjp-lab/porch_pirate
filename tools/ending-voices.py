"""Render 4 s of Japanese crowd speech. Run from the repository root.
Uses pyopenjtalk-plus (Mei, CC BY 3.0), pyworld, numpy, scipy and ffmpeg.
No online voice service. Only the rendered speech is shipped.
"""
import subprocess
import numpy as np
from scipy import signal, ndimage
import pyopenjtalk
import pyworld as world

# もう置き配泥棒なんてやってられるか！
line = "もう！ おきはいどろぼうなんて、やってられるかあっ！"
speech, rate = pyopenjtalk.tts(line)
samples = signal.resample_poly(speech / 32768, 1, 2)
rate = int(rate / 2)
active = np.flatnonzero(abs(samples) > .02)
samples = samples[active[0]-240:active[-1]+240]
f0, times = world.dio(samples, rate, f0_floor=105)
f0 = world.stonemask(samples, f0, times, rate)
spectrum = world.cheaptrick(samples, f0, times, rate)
air = world.d4c(samples, f0, times, rate)
bins = np.arange(spectrum.shape[1])
rng = np.random.default_rng(241)
mix = np.zeros(rate*4)

# Vocal tract length, fundamental pitch and timing vary independently.
# A raised attack with a hard final vowel and a coarse group response.
for i,(formant, pitch, delay, gain) in enumerate([
    (.816, 158, .010, 1), (1.00, 291, .029, .96),
    (.87, 185, .061, .47), (1.05, 322, .09, .38),
    (.79, 139, .108, .41), (.96, 258, .074, .46)
]):
    waves = np.array([np.interp(bins/formant, bins, frame) for frame in spectrum])
    u = times/times[-1]
    force = np.interp(u, [0,.06,.23,.44,.6,.72,.93,1], [1.23,.91,1.14,.96,1,1.18,1.26,.85])
    jit = .019*np.sin(times*39+i)+rng.normal(0,.018,len(times))
    freq = np.where(f0>0,pitch*(.32+.68*f0/np.median(f0[f0>0]))*force*(1+jit),0)
    raw = world.synthesize(freq,waves,air,rate)
    raw = signal.sosfilt(signal.butter(2,95,fs=rate,btype='high',output='sos'),raw)
    raw += .52*np.diff(raw,prepend=0)
    power = ndimage.gaussian_filter1d(raw*raw,210)
    raw = np.tanh(.58*raw / (.046+np.sqrt(power)))
    start = round(rate*delay)
    n = len(mix)-start-int(rate*(.025+.022*(i%3)))
    mix[start:start+n] += gain*signal.resample(raw,n)
for delay, gain in [(.048,.095),(.078,.064),(.137,.044)]:
    lag = round(rate*delay)
    mix[lag:] += gain*mix[:-lag]
mix = np.tanh(.8*mix)
mix[-1200:] *= np.linspace(1,0,1200)
subprocess.run(['ffmpeg','-y','-loglevel','error','-f','f32le','-ar',str(rate),
                '-i','pipe:0','-b:a','96k','assets/ending/shout.mp3'],
               input=(mix*.92).astype('<f4').tobytes(),check=True)
