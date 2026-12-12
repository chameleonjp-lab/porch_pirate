// Use a single placement per completed day. Device type is independent
// of orientation and of the width of the result dialog on a desktop.
const phone = {
 width:320,height:50,
 tag:'<!-- admax -->\n<script src="https://adm.shinobi.jp/s/e93358fefa47a7a7a0ca0e7fa7bef6ef"></script>\n<!-- admax -->'
};
const desktop = {
 width:300,height:250,
 tag:'<!-- admax -->\n<script src="https://adm.shinobi.jp/s/4fcb0938236c460dd4075ec83b1deadb"></script>\n<!-- admax -->'
};

export function placement(win){
 const nav=win.navigator;
 const mobile=nav.userAgentData?.mobile===true||
  /iPhone|iPod|Android.+Mobile|Windows Phone/i.test(nav.userAgent)||
  (nav.maxTouchPoints>0&&win.matchMedia('(pointer: coarse)').matches&&
   Math.min(win.screen.width,win.screen.height)<=600);
 return mobile?phone:desktop;
}

// AdMax writes into a blank child document. The tag and that child need
// the same origin as each other, never the origin of the game. Only load
// this outer frame from data: (unique opaque origin), not srcdoc or a site URL.
function adDocument(tag){
 const layout='<style>html,body{margin:0;overflow:hidden;line-height:0;text-align:center}iframe{border:0}</style>';
 const content=`<!doctype html><meta charset="utf-8">${layout}<body><script>
   const report=state=>parent.reportAd(state);
   addEventListener('error',event=>{
    if(event.target===document.querySelector('script[src]'))report('unavailable');
   },true);
   // An empty iframe has the same dimensions as a loaded banner.
   function hasBanner(doc,depth=0){
    for(const node of doc.querySelectorAll('img,iframe,video,canvas,object,a[href]')){
     const rect=node.getBoundingClientRect(),style=doc.defaultView.getComputedStyle(node);
     if(rect.width<40||rect.height<20||style.visibility!=='visible'||Number(style.opacity)===0)continue;
     if(node.tagName==='IMG'&&!node.naturalWidth)continue;
     if(node.tagName==='A'&&!node.textContent.trim()&&style.backgroundImage==='none')continue;
     if(node.tagName==='IFRAME'){
      const child=node.contentDocument;
      if(child ? depth>=3||!hasBanner(child,depth+1) : !/^https?:/i.test(node.src))continue;
     }
     return true;
    }
    return false;
   }
   const check=setInterval(()=>{
    if(hasBanner(document)){
     clearInterval(check);
     report('ready');
    }
   },250);
  </script>${tag}`;
 // A nested srcdoc inherits the HTTPS base for protocol-relative asset URLs.
 const wrapper=`<!doctype html><meta charset="utf-8"><base href="https://chameleonjp.com/">${layout}
  <script>function reportAd(state){parent.postMessage('porch:ad-'+state,'https://chameleonjp.com')}</script>
  <body><iframe title="AdMax" style="width:100vw;height:100vh" srcdoc="${content.replaceAll('&','&amp;').replaceAll('"','&quot;')}"></iframe>`;
 return 'data:text/html;charset=utf-8,'+encodeURIComponent(wrapper);
}

// The supplied synchronous tag can call document.write. Give it a
// disposable document, isolated from game storage and the share canvas.
export function mountResultAd(container,labels){
 const doc=container.ownerDocument,win=doc?.defaultView;
 if(!win||win.location.origin!=='https://chameleonjp.com'||
    !/^\/porch_pirate\/(?:index\.html|play\.html)?$/.test(win.location.pathname))return;
 const {width,height,tag}=placement(win);
 const area=doc.createElement('aside');
 area.className='result-ad';
 area.setAttribute('aria-label',labels.ad);
 const label=doc.createElement('span'),dismiss=doc.createElement('button');
 label.textContent=labels.ad;
 dismiss.textContent='×';
 dismiss.setAttribute('aria-label',labels.close+' · '+labels.ad);
 const frame=doc.createElement('iframe');
 frame.width=String(width);frame.height=String(height);frame.title=labels.ad;
 frame.setAttribute('sandbox','allow-same-origin allow-scripts allow-popups allow-popups-to-escape-sandbox');
 frame.referrerPolicy='strict-origin';
 let observer,timeout;
 const dispose=()=>{
  observer?.disconnect();
  win.clearTimeout?.(timeout);
  win.removeEventListener('message',onMessage);
  doc.removeEventListener('visibilitychange',show);
  area.remove();
 };
 function onMessage(e){
  if(e.origin!=='null'||!e.source||e.source!==frame.contentWindow)return;
  if(e.data==='porch:ad-unavailable')dispose();
  if(e.data==='porch:ad-ready')win.clearTimeout?.(timeout);
 }
 function show(){
  if(doc.hidden)return;
  doc.removeEventListener('visibilitychange',show);
  area.append(label,dismiss);
  container.prepend(area);
  // Measure the safe area, including the dialog's scrollbar. Never clip
  // a creative or replace it with a different ad on rotation.
  if(area.clientWidth<width){dispose();return}
  if(win.ResizeObserver){
   observer=new win.ResizeObserver(()=>{if(area.clientWidth<width)dispose()});
   observer.observe(area);
  }
  dismiss.addEventListener('click',dispose);
  win.addEventListener('message',onMessage);
  // The frame has an opaque origin. It reports only whether content
  // appeared, without exposing either document to the other.
  timeout=win.setTimeout?.(dispose,8000);
  frame.src=adDocument(tag);
  area.append(frame);
 }
 if(doc.hidden)doc.addEventListener('visibilitychange',show);
 else show();
 return dispose;
}
