// Draw without replacement. Keep the bag across visits and day boundaries.
export function shuffledTakes(random=Math.random){
 let bag=[],last;
 return ()=>{
  if(!bag.length){
   bag=Array.from({length:20},(_,i)=>i);
   for(let n=bag.length-1;n>0;n--){
    const j=Math.floor(random()*(n+1));
    [bag[n],bag[j]]=[bag[j],bag[n]];
   }
   if(bag.at(-1)===last)[bag[0],bag[19]]=[bag[19],bag[0]];
  }
  last=bag.pop();return last;
 };
}
export const drawTake=shuffledTakes();
