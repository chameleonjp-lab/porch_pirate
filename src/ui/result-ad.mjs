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
 frame.setAttribute('sandbox','allow-scripts allow-popups allow-popups-to-escape-sandbox');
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
  if(!e.source||e.source!==frame.contentWindow)return;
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
  frame.srcdoc=`<!doctype html><meta charset="utf-8">
   <style>html,body{margin:0;padding:0;line-height:0;text-align:center}</style>
   <body><script>
    (function(){
     const report=state=>parent.postMessage("porch:ad-"+state,"https://chameleonjp.com");
     addEventListener("error",event=>{
      if(event.target.tagName==="SCRIPT"&&event.target===document.querySelector("script[src]"))report("unavailable");
     },true);
     const check=setInterval(()=>{
      for(const element of document.body.querySelectorAll("*")){
       const box=element.getBoundingClientRect();
       if(box.width>=40&&box.height>=20){
        clearInterval(check);
        report("ready");
        break;
       }
      }
     },250);
    })();
   </script>`+tag;
  area.append(frame);
 }
 if(doc.hidden)doc.addEventListener('visibilitychange',show);
 else show();
 return dispose;
}
