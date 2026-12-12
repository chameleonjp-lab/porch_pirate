// Equipment ID 4 belongs to the pit and is never a selectable parcel.
import {GHOST_SCORE} from './patrol.mjs';
export const DEVIL=5,DEVIL_DAY=12,DEVIL_SCORE=-10000,DEVIL_RANK='-SS';
export const DEVIL_TITLE='具現化した悪意';
export const devilAvailable=day=>day>=DEVIL_DAY;
export const devilTime={scream:.24,photo:2.08,foam:3.26,fall:3.94,end:5.84};
export function dailyScore(reports){
 if(reports.some(r=>r.ghost))return GHOST_SCORE;
 return reports.some(r=>r.devil)?DEVIL_SCORE:reports.reduce((total,r)=>total+r.score,0);
}
