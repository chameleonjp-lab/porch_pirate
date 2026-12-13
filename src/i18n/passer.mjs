import {locale} from './index.mjs';
const labels={
 ja:'通行人の反撃',en:'Passerby strikes back',es:'Contraataque', 'pt-BR':'Revide do pedestre',
 'zh-Hans':'路人反击',fr:'Riposte du passant',de:'Passant wehrt sich',ko:'행인의 반격',
 ru:'Ответ прохожего',it:'Rivincita del passante','zh-Hant':'路人反擊',id:'Pejalan kaki membalas',
 tr:'Yaya karşılık veriyor',vi:'Người đi đường đáp trả',th:'คนเดินถนนเอาคืน'
};
export const passerLabel=()=>labels[locale]??labels.en;
