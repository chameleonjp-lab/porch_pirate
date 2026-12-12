export const PATROL=7,SQUAD=8,GHOST=9,GHOST_RANK='-SSS',GHOST_SCORE=-20000;
export const patrolTime={burst:.22,arrive:2.24,stop:4.17,hands:4.68,down:6.56,photo:6.74,end:7.87};
export const squadTime={burst:.14,fall:1.72,wake:4.72,run:5.71,stop:7.08,down:10.1,photo:10.38,escort:10.68,walk:12.48,door:15.96,boarded:17.02,depart:19.61,end:21.09};
export const ghostTime={burst:.32,fall:4.92,wake:7.92,run:8.92,photo:3.25,end:14.26};
export const timeFor=kit=>kit===SQUAD?squadTime:kit===GHOST?ghostTime:patrolTime;
export const isPatrol=plan=>plan?.kit===PATROL;
export const isScene=plan=>[PATROL,SQUAD,GHOST].includes(plan?.kit);
export const available=(owned,id)=>id===SQUAD?owned.includes(PATROL):id===GHOST?owned.includes(SQUAD):true;
