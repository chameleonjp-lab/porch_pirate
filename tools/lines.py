"""Build English game dialogue and jaw timing with Kokoro-82M v1.0.
Supply ONNX, voices-v1.0.bin and config.json. No runtime TTS/network."""
import json, sys, wave
from pathlib import Path
import numpy as np
from scipy.signal import butter,sosfilt
import onnxruntime as ort
out=Path(__file__).resolve().parents[1]
opt=ort.SessionOptions()
opt.intra_op_num_threads=3
sess=ort.InferenceSession(sys.argv[1],sess_options=opt,providers=['CPUExecutionProvider'])
styles=np.load(sys.argv[2],allow_pickle=False)
vocab=json.load(open(sys.argv[3]))['vocab']
# Type, stage direction, original line, Japanese subtitle and US phonemes.
lines=[
 ('angry','protest',"Hey! Cut it out!",'おい！ やめろよ！','hˈA! kˈʌt ɪt ˈaʊt!'),
 ('angry','curse',"Damn it!",'くそっ！','dˈæm ɪt!'),
 ('angry','protest',"Are you kidding me?!",'ふざけてんのか！','ɑɹ ju kˈɪdɪŋ mˈi?!'),
 ('angry','curse',"What the hell?!",'なんだよこれ！','wˌʌt ðə hˈɛl?!'),
 ('angry','protest',"Hey! I see you!",'おい！ 見えてるぞ！','hˈA! aɪ sˈi jˈu!'),
 ('angry','curse',"Oh, screw this!",'もう、やってらんない！','ˈO, skɹˈu ðɪs!'),
 ('angry','protest',"You're gonna pay for this!",'弁償しろよ！','jʊɹ ɡˌʌnə pˈA fɚ ðˈɪs!'),
 ('scream','shout',"Oh my God!",'うわあっ、マジか！','ˌO maɪ ɡˈɑd!'),
 ('scream','panic',"Get it off! Get it off!",'取って！ 早く取って！','ɡˈɛt ɪt ˈɔf! ɡˈɛt ɪt ˈɔf!'),
 ('scream','duck',"Make it stop!",'もう止めて！','mˈAk ɪt stˈɑp!'),
 ('scream','shout',"What was that?!",'今の何！？','wˈʌt wəz ðˈæt?!'),
 ('scream','panic',"No! No! No!",'やだ！ やだ！ やだ！','nˈO! nˈO! nˈO!'),
 ('scream','duck',"Oh, help me!",'うわっ、助けて！','ˈO, hˈɛlp mi!'),
 ('scream','shout',"Holy crap!",'うわっ、なんだよ！','hˈOli kɹˈæp!'),
 ('lament','stare',"Oh, come on!",'……勘弁してよ。','ˈO, kʌm ˈɑn!'),
 ('lament','stare',"Why me?!",'……なんで私が！？','wˈaɪ mˈi?!'),
 ('lament','shout',"This is the worst!",'もう最悪だ！','ðˌɪs ɪz ðə wˈɝst!'),
 ('lament','stare',"I can't believe this!",'……信じられない。','aɪ kˈænt bəlˈiv ðɪs!'),
 ('lament','panic',"What a nightmare!",'悪夢だ！','wˌʌt ə nˈaɪtmɛɹ!'),
 ('lament','stare',"Oh, not again!",'またかよ……。','ˈO, nˌɑt əɡˈɛn!')
]
sr=24000
data={}
for i,(feeling,kind,en,ja,phones) in enumerate(lines):
 for sex in 'mf':
  # Keep a consistent voice within each take. Project the stressed syllables
  # with a short pitch lift, then taper off the ends of the lamentations.
  speaker={'m':['am_fenrir','am_michael','am_puck'],'f':['af_bella','af_heart','af_nicole']}[sex][i%3]
  ipa=phones.replace('ɝ','ɜɹ').replace('aɪ','I').replace('aʊ','W')
  tokens=np.array([[0]+[vocab[p] for p in ipa]+[0]],np.int64)
  speed={'angry':1.00,'scream':1.09,'lament':.97}[feeling]
  clip=sess.run(None,dict(tokens=tokens,style=styles[speaker][len(ipa)].reshape(1,256),speed=np.array([speed],np.float32)))[0].flatten().astype(float)
  clip=sosfilt(butter(2,[86,9300],fs=sr,btype='bandpass',output='sos'),clip)
  on=np.where(abs(clip)>.012)[0]
  clip=clip[max(0,on[0]-600):on[-1]+1530]
  t=np.linspace(0,1,len(clip))
  factor={'scream':.115,'angry':.069,'lament':.028}[feeling]
  rate=1+factor*(.81+np.sin(t*4.7)*.41+.17*np.sin(t*17+i))
  clip=np.interp(np.cumsum(rate)[:int(len(t)/np.mean(rate))],np.arange(len(t)),clip)
  t=np.linspace(0,1,len(clip))
  clip*=1+.16*np.exp(-((t-.21)/.14)**2)+.08*np.sin(t*16)
  clip=np.tanh(clip*.235/np.sqrt(np.mean(clip**2)))
  clip*=.84/np.max(abs(clip))
  clip*=np.minimum(1,np.arange(len(clip))/180)*np.minimum(1,np.arange(len(clip))[::-1]/390)
  name=f'{sex}{i:02d}'
  with wave.open(str(out/'assets/sound'/('say-'+name+'.wav')),'wb') as f:
   f.setparams((1,2,sr,0,'NONE','not compressed'))
   f.writeframes((clip*32767).astype('<i2').tobytes())
  mouth=[round(min(1,np.mean(x*x)**.5*4.15)*9) for x in (clip[j:j+1200] for j in range(0,len(clip),1200))]
  data[name]=[ja,''.join(map(str,mouth)),kind,feeling,en]
  print(name,en,round(len(clip)/sr,2),flush=True)
(out/'src/audio/dialogue.mjs').write_text('// English takes and jaw envelopes from tools/lines.py\nexport const readings='+json.dumps(data,ensure_ascii=False,indent=1)+';\n')
