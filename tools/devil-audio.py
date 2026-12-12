"""Build the horror reel and export the two game cries from its PCM master.

Usage: python tools/devil-audio.py /path/to/cc0/sounds/players /path/to/frames
Frames are the 232 consecutive 20 fps JPEGs from devil-reel.py.
Source revision, cast and terms are in assets/models/ASSET-NOTES.txt.
Requires NumPy, SciPy and FFmpeg with rubberband.
"""
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess, sys, wave
import numpy as np
from scipy.signal import butter, sosfilt

repo = Path(__file__).resolve().parents[1]
players, frames = map(Path, sys.argv[1:])
sr = 24000
track = np.zeros(2*116*sr//20)
ff = ['ffmpeg', '-nostdin', '-loglevel', 'error', '-y']

def band(x, low, high):
    return sosfilt(butter(2, (low, high), fs=sr, btype='bandpass', output='sos'), x)

def cry(sex):
    # Keep the attack sharp. Extend the open vowel independently of the
    # resonances, bend the pitch, break briefly and cut to a second take.
    def take(name, start, end, length, pitch):
        sound = players/sex/(name+'.ogg')
        filters = (f'atrim=start={start}:end={end},asetpts=N/SR/TB,apad=pad_dur=0.3,'
                   f'rubberband=tempo={(end-start)/length}:pitch={pitch}:formant=preserved:pitchq=quality')
        data = subprocess.check_output(ff+['-i', str(sound), '-af', filters,
                                           '-ac','1','-ar',str(sr),'-f','f32le','pipe:1'])
        v = np.frombuffer(data,dtype='<f4').astype(float)[:round(sr*length)]
        u = np.arange(len(v))/sr
        return v*np.minimum(1,u/.014)*np.minimum(1,u[::-1]/.09)

    male = sex=='male'
    a = take('falldeath',.19 if male else .04,1.38 if male else 1.50,2.28,1.12 if male else 1.065)
    b = take('death',.025,.71 if male else .92,.96,1.06 if male else 1.09)
    z = np.zeros(3*sr)
    z[:len(a)] = a
    z[-len(b):] += b
    t = np.arange(len(z))/sr
    rate = np.interp(t,[0,.18,.61,1.18,1.56,2.02,2.14,2.49,2.78,3],
                     [.94,1,1.08,.98,1.10,.94,1.03,1.05,.97,.81])
    rate += .018*np.sin(41*t)+.011*np.sin(91*t)
    cursor = np.cumsum(rate)
    z = np.interp(cursor/cursor[-1]*(len(z)-1),np.arange(len(z)),z)
    # Distress comes from register breaks and uneven airflow, not gain.
    env = np.sqrt(np.convolve(z*z,np.ones(384)/384,mode='same')+1e-9)
    z *= .32/(.09+env)
    z += .36*band(z,1350,4900)
    z *= (1+.112*np.sin(2*np.pi*43*t+2*np.sin(11*t)))*(1-.78*np.exp(-((t-2.035)/.047)**2))
    noise = np.random.default_rng(47+int(male)).normal(size=len(z))
    z += .11*band(noise,1600,7100)*np.minimum(env,.31)
    dry = z.copy()
    for delay,level in [(.026,.13),(.058,.08),(.113,.047)]:
        n=round(sr*delay)
        z[n:] += level*band(dry[:-n],190,4700)
    z = np.tanh(z)*np.minimum(1,t/.012)*np.minimum(1,t[::-1]/.091)
    return z*.89/max(abs(z))

def write(path,v):
    with wave.open(str(path),'wb') as w:
        w.setparams((1,2,sr,0,'NONE','not compressed'))
        w.writeframes(np.rint(v*32767).astype('<i2').tobytes())

starts = [int(.24*sr),116*sr//20+int(.24*sr)]
for at,sex in zip(starts,('male','female')):
    track[at:at+3*sr]=cry(sex)

with TemporaryDirectory() as temp:
    master=Path(temp)/'horror.mkv'
    wav=Path(temp)/'sound.wav'
    write(wav,track)
    subprocess.run(ff+['-framerate','20','-i',str(frames/'%03d.jpg'),'-i',str(wav),
                       '-c:v','libx264','-pix_fmt','yuv420p','-crf','19','-threads','3',
                       '-c:a','pcm_s16le',str(master)],check=True)
    for sex,at in zip('mf',starts):
        dest=repo/'assets'/'sound'/('terror-'+sex+'.wav')
        data=subprocess.check_output(ff+['-i',str(master),'-vn','-af',
             f'atrim=start_sample={at}:end_sample={at+3*sr}', '-f','s16le','pipe:1'])
        samples=np.frombuffer(data,dtype='<i2')
        assert len(samples)==sr*3 and np.array_equal(samples,np.rint(track[at:at+3*sr]*32767))
        write(dest,samples/32767)
        print(sex,'50 ms mouth', ''.join(str(min(9,round(np.std(s)/840))) for s in samples.reshape(60,-1)))
    # The review copy also plays the in-game result loop once with a real
    # Day 12 WebKit share card. Only the two voices above ship with the game.
    music = subprocess.check_output(['node','--input-type=module','-e',
        "import {renderFanfare} from './src/audio/fanfare.mjs';"
        "process.stdout.write(Buffer.from(renderFanfare('-SS').buffer))"],cwd=repo)
    theme=Path(temp)/'theme.wav'
    write(theme,np.frombuffer(music,dtype='<f4'))
    filters=('[1:v]scale=720:378,pad=720:720:0:171:color=0x1c0912,setsar=1,format=yuv420p[card];'
             '[0:v]setsar=1[v];[v][0:a][card][2:a]concat=n=2:v=1:a=1[video][audio]')
    subprocess.run(ff+['-i',str(master),'-loop','1','-framerate','20','-t','12',
                       '-i',str(repo/'review'/'devil-share.jpg'),'-i',str(theme),
                       '-filter_complex',filters,'-map','[video]','-map','[audio]',
                       '-c:v','libx264','-crf','25','-threads','3','-pix_fmt','yuv420p',
                       '-c:a','aac','-b:a','112k','-movflags','+faststart',
                       str(repo/'review'/'devil.mp4')],check=True)
