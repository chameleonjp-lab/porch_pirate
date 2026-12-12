// Keep zoomed text readable. Only an unzoomed visual viewport describes
// browser chrome, rather than a user's pinch-to-zoom gesture.
export function visibleFrame(win){
 const v=win.visualViewport;
 if(v&&v.scale&&Math.abs(v.scale-1)>.01)return null;
 const safe=(a,b)=>Math.floor(a>0&&Number.isFinite(a)?Math.min(a,b||a):b);
 const w=safe(v?.width,win.innerWidth),h=safe(v?.height,win.innerHeight);
 if(!(w>0&&h>0))return null;
 return [w,h,...[v?.offsetLeft,v?.offsetTop].map(n=>Math.max(0,Math.round(n||0)))];
}
export function fitBrowser(win,root){
 let current='',pending=false;
 function update(){
  pending=false;
  const rect=visibleFrame(win);
  if(!rect||String(rect)===current)return;
  current=String(rect);
  ['w','h','x','y'].forEach((k,i)=>root.style.setProperty('--view-'+k,rect[i]+'px'));
 }
 function queue(){if(!pending){pending=true;win.requestAnimationFrame(update)}}
 for(const event of ['resize','orientationchange','pageshow'])win.addEventListener(event,queue);
 for(const event of ['resize','scroll'])win.visualViewport?.addEventListener(event,queue);
 update();
}
// The porch, cast and paint all use the same square lens. Bound cropping
// so the near parcel remains in view even on a panoramic display.
export function sensorSize(w,h,zoom=false,uncropped=false){
 if(uncropped)return Math.max(w,h);
 return Math.round(Math.min(Math.max(w,h),h*(zoom?1.36:1.83),w*(zoom?1.82:2.25)));
}
