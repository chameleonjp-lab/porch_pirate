"""Build a two-part call and response and mouth keys. Only baked files ship."""
from pathlib import Path
import subprocess as sp
import numpy as np
import json,wave
root=Path(__file__).resolve().parents[1]
lines=[
 ('置き配なんかするから\n盗られるんだ、バカめ！','Left it out?','Your loss, fool!'),
 ('俺らへのプレゼント、\nありがとよ！','A present?','Thanks, buddy!'),
 ('カメラさん、見てる？\nで、止められる？','Watching us?','Try and stop us!'),
 ('送料までそっち持ち？\n太っ腹だな！','Free shipping?','So generous!'),
 ('置き配のサイン？\n俺の名前でいいよな？','Need a name?','Put mine down!'),
 ('箱はもらうぜ。\n録画はやるよ！','We get the box!','You get the tape!'),
 ('次はもっとデカいの\n頼んでくれよ！','Hey, next time?','Get a bigger one!'),
 ('星は五つだ！\nまた届けてくれよ！','Five stars!','See you tomorrow!'),
 ('返してほしい？\nじゃあ追いついてみな！','Want it back?','Catch us first!'),
 ('留守番ごくろうさん。\n荷物は俺らに任せな！','Nice work, cam!','We got it now!')]
sr=24000
def audio(cmd,raw=None):
 return np.frombuffer(sp.check_output(['ffmpeg','-v','error']+cmd+['-ar',str(sr),'-ac','1','-f','f32le','-'],input=raw),dtype='<f4').astype(float)
def trim(x):
 k=np.flatnonzero(abs(x)>.009)
 return x[max(0,k[0]-440):k[-1]+720]
def take(words,i,j):
 voice=['rms','awb'][j]
 x=trim(audio(['-f','lavfi','-i','flite=text='+words.replace(',','.')+':voice='+voice]))
 bpm=np.clip(len(x)/(sr*(1.09 if j else .95)),.93,1.55)
 bend=[.965,1.113][j]+[.02,-.024,.04,0][i%4]
 y=trim(audio(['-ar',str(sr),'-ac','1','-f','f32le','-i','pipe:0','-af',f'rubberband=tempo={bpm}:pitch={bend}:formant=preserved:pitchq=quality'],np.pad(x,(3100,3500)).astype('<f4').tobytes()))
 # Accent on the first beat, rising dare, held vowel then a sharp falling answer.
 u=np.linspace(0,1,len(y))
 curve=[1.08,1.17,.93,1.03,.94,1.19,1.22] if words.endswith('?') else [1.12,1.14,.96,1.07,1.16,.93,.84]
 phase=np.cumsum(np.interp(u,np.linspace(0,1,7),curve)+.022*np.sin(34*u+i))
 n=min(int(sr*(1.18 if j else .99)),round(phase[-1]))
 y=np.interp(np.linspace(0,phase[-1],n),phase,y)
 u=np.linspace(0,1,n)
 env=(1+.28*np.cos(15*u+i)+.23*np.sin(3*u))*np.minimum(1,np.minimum(u*100,(1-u)*40))
 return .78*np.tanh(env*y*.215/np.std(y))
rows=[]
for i,(ja,first,last) in enumerate(lines):
 a,b=take(first,i,0),take(last,i,1)
 cut=1.07+.019*(i%3)
 raw=np.r_[a,np.zeros(round(sr*cut)-len(a)),b]
 mix=np.pad(raw,(0,3200))
 for delay,gain in [(.043,.091),(.081,.046),(.124,.032)]:
  n=int(delay*sr)
  mix[n:n+len(raw)]+=gain*raw
 with wave.open(str(root/f'assets/sound/taunt-{i}.wav'),'wb') as w:
  w.setparams((1,2,sr,0,'NONE',''))
  w.writeframes((mix*32767).astype('<i2').tobytes())
 keys=[int(min(9,np.std(mix[t:t+1200])*39)) for t in range(0,len(mix),1200)]
 rows.append(dict(ja=ja,en=first+'\n'+last,cut=cut,mouth=keys))
(root/'src/audio/banter.mjs').write_text('export const banter='+json.dumps(rows,ensure_ascii=False,indent=None).replace('}, {','},\n {')+';\n')
