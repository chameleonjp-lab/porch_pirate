import {GHOST_RANK} from '../game/patrol.mjs';

export function specialResult(grade,caption,score){
 const stamp=document.createElement('section');stamp.className='devilStamp';
 if(grade===GHOST_RANK)stamp.dataset.ghost='true';
 const seal=document.createElement('strong');seal.textContent=grade;
 const label=document.createElement('span');label.textContent=caption;
 const value=document.createElement('b');value.textContent=score+' pt';
 stamp.append(seal,label,value);
 return stamp;
}
