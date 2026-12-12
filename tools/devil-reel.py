"""Render two original door-camera horror takes from game assets.

Run python tools/devil-reel.py <output directory> with Playwright WebKit
installed. Feed the output directory to devil-audio.py for the sound edit.
Add --landing for a silent daylight inspection clip at half speed instead.
"""
import base64
import functools
import http.server
from pathlib import Path
import subprocess
import sys
import threading

from playwright.sync_api import sync_playwright

repo = Path(__file__).resolve().parents[1]
output = Path(sys.argv[1])
landing = '--landing' in sys.argv[2:]
count = 96 if landing else 116
output.mkdir(exist_ok=True, parents=True)
handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(repo))
server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()

with sync_playwright() as pw:
    browser = pw.webkit.launch()
    page = browser.new_page(viewport={'width':720,'height':720}, device_scale_factor=1)
    page.route('**/blank', lambda route: route.fulfill(content_type='text/html',
               body='<div id="scene" style="width:720px;height:720px"></div>'))
    page.goto(f'http://127.0.0.1:{server.server_port}/blank')
    page.evaluate("""async()=>{
      const root=document.querySelector('#scene');
      const {makeScene}=await import('/src/render/scene.mjs');
      const {actorAt,daySpec,outcome,TYPES}=await import('/src/game/core.mjs');
      const {DEVIL}=await import('/src/game/devil.mjs');
      const {closeup}=await import('/src/ui/closeup.mjs');
      const {performanceFor}=await import('/src/animation/performance.mjs');
      const scene=makeScene(root);
      const ui={scene:root,colorLayer:document.createElement('div'),reaction:document.createElement('div')};
      const screen=document.createElement('canvas');screen.width=screen.height=720;
      const g=screen.getContext('2d');
      let a,plan,daylight;
      window.choose=async ([id,landing])=>{
        daylight=landing;
        a=actorAt(id,TYPES[id].grab+.69,4);
        scene.setup({...daySpec(13),weather:daylight?'sunny':'night'});
        if(!await scene.ready)throw Error('Missing assets');
        plan=performanceFor(a,{kit:DEVIL});
        const r=outcome(a,DEVIL);scene.splash(a.local,'#000',0,r,r.spray.at);
      };
      window.draw=t=>{
        const focus=closeup(ui,a,plan,t,false,false,true);
        scene.frame([a],a.local,0,0,{plan,actTime:t,focus,visual:t*1000});
        g.fillStyle='#100914';g.fillRect(0,0,720,720);
        for(const name of ['background','ground','models','column']){
          const c=root.querySelector('.'+name);
          g.save();
          if(focus&&name!=='models'){
            g.translate(360+720*focus.dx,360+720*focus.dy);
            g.scale(focus.scale,focus.scale);g.translate(-360,-360);
          }
          g.drawImage(c,0,0,720,720);g.restore();
        }
        if(daylight){
          g.fillStyle='#0b1225d9';
          g.beginPath();g.roundRect(22,22,228,46,14);g.fill();
          g.fillStyle='#fff';g.font='bold 21px monospace';
          g.fillText('0'+(a.id==='cautious'?2:1)+'  0.5×  '+t.toFixed(2)+' s',39,52);
          return screen.toDataURL('image/jpeg',.95);
        }
        const grad=g.createRadialGradient(360,320,115,360,335,465);
        grad.addColorStop(0,'rgba(16,12,26,0)');grad.addColorStop(1,'rgba(9,1,11,.90)');
        g.fillStyle=grad;g.fillRect(0,0,720,720);
        g.fillStyle='#0003';for(let y=0;y<720;y+=4)g.fillRect(0,y,720,1);
        g.font='18px monospace';g.fillStyle='#eddaec';
        g.fillText('DOOR CAM   /   0'+(a.id==='cautious'?2:1),32,46);
        g.fillStyle='#ff4358';g.beginPath();g.arc(593,39,6,0,Math.PI*2);g.fill();
        g.fillStyle='#fff';g.fillText('REC',614,46);
        g.fillText('00:00:0'+t.toFixed(2),32,682);
        return screen.toDataURL('image/jpeg',.93);
      };
    }""")
    for i, actor in enumerate(['sprinter','cautious']):
        page.evaluate('args=>choose(args)', [actor, landing])
        for j in range(count):
            data = page.evaluate('t=>draw(t)', 3.25+j/40 if landing else j/20)
            (output/f'{i*count+j:03d}.jpg').write_bytes(base64.b64decode(data.split(',')[1]))
    browser.close()
server.shutdown()

if landing:
    subprocess.run(['ffmpeg','-loglevel','error','-y','-framerate','20',
                    '-i',str(output/'%03d.jpg'),'-frames:v',str(count*2),'-an',
                    '-c:v','libx264','-crf','21','-threads','3','-pix_fmt','yuv420p',
                    '-movflags','+faststart',str(repo/'review/porch-landing-v3.mp4')],check=True)
