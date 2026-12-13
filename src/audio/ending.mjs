// Public-domain scores, Breitkopf & Härtel. See assets/ending/CREDITS.txt.
// Mozart K.525 I, first two bars, in brass octaves with the last G held.
// Beethoven Op.125 IV, Freude theme, arranged here for bells and strings.
export const sampleRate=22050;
const call=[[67,1],[62,.5],[67,.5],[67,1],[62,.5],[67,.5],[71,.5],[74,.5],[79,3]];
const head=[66,66,67,69,69,67,66,64,62,62,64,66];
const answer=[[64,1.5],[62,.5],[62,2]];
const tune=[...head,[66,1.5],[64,.5],[64,2],...head,...answer,
 64,64,66,62,64,[66,.5],[67,.5],66,62,64,[66,.5],[67,.5],66,64,62,64,[57,2],
 ...head,...answer];
const chords=[
 [50,57,62],[45,52,61],[47,54,62],[45,52,61],
 [50,57,62],[45,52,61],[43,55,59],[50,57,62],
 [45,52,61],[50,57,62],[43,55,59],[45,52,61],
 [50,57,62],[45,52,61],[43,55,59],[50,57,62]
];
export function endingSamples(loop){
 const beat=loop?.5:.625;
 const out=new Float32Array(sampleRate*(loop?32:5));
 function note(start,length,key,level,timbre){
  const offset=Math.round(start*beat*sampleRate),size=Math.round(length*beat*sampleRate);
  const omega=2*Math.PI*440*2**((key-69)/12)/sampleRate;
  const brass=timbre==='brass',bell=timbre==='bell';
  const attack=sampleRate*(brass?.032:bell?.006:.17);
  const release=Math.min(size*.36,sampleRate*(brass?.12:.25));
  for(let j=0;j<size&&offset+j<out.length;j++){
   const x=j*omega,t=j/sampleRate;
   const amp=level*Math.min(1,j/attack,(size-j)/release);
   const wave=brass?
    (.72*Math.sin(x)+.37*Math.sin(2*x)+.25*Math.sin(3*x)+.11*Math.sin(4*x))*(.7+.3*Math.exp(-7*t)):
    bell?(Math.sin(x)+.35*Math.sin(2.001*x)+.14*Math.sin(4.02*x)*Math.exp(-6*t))*Math.exp(-2.65*t):
    .55*Math.sin(x)+.44*Math.sin(x*1.003)+.17*Math.sin(x*2);
   out[offset+j]+=wave*amp;
  }
 }
 let at=0;
 for(const item of loop?tune:call){
  const [key,duration]=Array.isArray(item)?item:[item,1];
  if(loop){
   note(at,duration+.62,key+12,.16,'bell');
   note(at,duration+.15,key,.21,'strings');
  }else{
   note(at,duration,key,.32,'brass');
   note(at,duration,key-12,.2,'brass');
   note(at,duration,key-24,.12,'brass');
  }
  at+=duration;
 }
 if(loop)chords.forEach((chord,bar)=>chord.forEach((key,i)=>note(4*bar,4,key,i?.072:.115,'strings')));
 for(let j=0;j<out.length;j++){
  const echo=(out[j-2453]||0)*.17+(out[j-3929]||0)*.09;
  out[j]=Math.tanh(out[j]+echo)*Math.min(1,(out.length-j-1)/2205);
 }
 return out;
}
