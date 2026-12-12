// IDs 1–7 are persistent purchases shared by ink, powder and both ink bursts.
// ID 0 always restores the equipped kit's own original colour.
export const COLOR_COST=6000;
export const colors=[
 {name:'初期色'},
 {name:'蛍光ピンク',hex:'#ff1384'},
 {name:'蛍光オレンジ',hex:'#ff6410'},
 {name:'蛍光イエロー',hex:'#f5ff18'},
 {name:'蛍光グリーン',hex:'#31ff36'},
 {name:'蛍光パープル',hex:'#ae46ff'},
 {name:'黒',hex:'#080a10'},
 {name:'白',hex:'#ffffff'}
];
const bright=new Set(colors.slice(1,6).map(c=>c.hex));
export const fluorescent=hex=>bright.has(hex);
export const tintable=kit=>kit===0||kit===1||kit===3;
export const hasColor=(mask,id)=>Number.isInteger(id)&&id>=0&&id<colors.length&&
 (id===0||!!(mask&(1<<(id-1))));
export function chooseColor(data,id){
 if(!hasColor(data.colorMask,id)||data.paint===id)return data;
 return {...data,paint:id};
}
