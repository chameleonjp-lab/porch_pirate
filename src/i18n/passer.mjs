import {locale} from './index.mjs';
const labels={
 ja:'通行人の反撃',en:'Passerby strikes back',es:'Contraataque', 'pt-BR':'Revide do pedestre',
 'zh-Hans':'路人反击',fr:'Riposte du passant',de:'Passant wehrt sich',ko:'행인의 반격',
 ru:'Ответ прохожего',it:'Rivincita del passante','zh-Hant':'路人反擊',id:'Pejalan kaki membalas',
 tr:'Yaya karşılık veriyor',vi:'Người đi đường đáp trả',th:'คนเดินถนนเอาคืน'
};
export const passerLabel=()=>labels[locale]??labels.en;

// Four short reprimands and one comment for each payload, in kit order.
const text={
 ja:['ちょっと！','いい加減にして！','もうたくさん！','やめてよ！','シャツが台無し！','前が見えない！','耳がキーンとする！','またなの！？'],
 en:['Hey!','Cut it out!','Enough!','Stop it!','My shirt is ruined!','I can’t see!','My ears are ringing!','Not again!'],
 es:['¡Oye!','¡Ya basta!','¡Suficiente!','¡Para!','¡Mi camisa está arruinada!','¡No veo nada!','¡Me zumban los oídos!','¡Otra vez no!'],
 'pt-BR':['Ei!','Para com isso!','Chega!','Pare!','Minha camisa estragou!','Não enxergo nada!','Meus ouvidos estão zunindo!','De novo não!'],
 'zh-Hans':['喂！','别闹了！','够了！','住手！','我的衣服全毁了！','我看不见了！','耳朵嗡嗡响！','怎么又来！'],
 fr:['Hé !','Arrête un peu !','Ça suffit !','Stop !','Ma chemise est fichue !','Je ne vois rien !','Mes oreilles sifflent !','Pas encore !'],
 de:['Hey!','Hör damit auf!','Es reicht!','Stopp!','Mein Shirt ist ruiniert!','Ich sehe nichts!','Meine Ohren klingeln!','Nicht schon wieder!'],
 ko:['이봐!','그만 좀 해!','참을 만큼 참았어!','멈춰!','옷 다 망쳤잖아!','앞이 안 보여!','귀가 울려!','또야?!'],
 ru:['Эй!','Прекрати!','Хватит!','Стой!','Рубашка испорчена!','Ничего не вижу!','В ушах звенит!','Только не снова!'],
 it:['Ehi!','Piantala!','Ora basta!','Smettila!','La mia maglia è rovinata!','Non ci vedo!','Mi fischiano le orecchie!','Di nuovo no!'],
 'zh-Hant':['喂！','別鬧了！','夠了！','住手！','我的衣服全毀了！','我看不見了！','耳朵嗡嗡響！','怎麼又來！'],
 id:['Hei!','Jangan begitu!','Cukup!','Berhenti!','Bajuku rusak!','Aku tak bisa melihat!','Telingaku berdenging!','Jangan lagi!'],
 tr:['Hey!','Kes şunu!','Yeter!','Dur!','Gömleğim mahvoldu!','Göremiyorum!','Kulaklarım çınlıyor!','Yine mi!'],
 vi:['Này!','Thôi đi!','Đủ rồi!','Dừng lại!','Hỏng cả áo rồi!','Tôi không thấy gì cả!','Tai tôi ù hết rồi!','Lại nữa à!'],
 th:['เฮ้!','เลิกทำแบบนี้นะ!','พอแล้ว!','หยุดนะ!','เสื้อฉันเละหมดแล้ว!','มองไม่เห็นเลย!','หูอื้อไปหมด!','เอาอีกแล้วเหรอ!']
};
const cries={
 ja:['きゃっ！','うわぁっ！','きゃああっ！','ひっ！'],ko:['앗!','으악!','꺄아악!','헉!'],
 'zh-Hans':['呀！','哇！','啊啊啊！','呃！'],'zh-Hant':['呀！','哇！','啊啊啊！','呃！'],
 ru:['Ой!','Ай!','А-а-а!','Ух!'],th:['อ๊ะ!','ว้าย!','กรี๊ด!','อุ๊ย!'],
 es:['¡Ay!','¡Uy!','¡Aaaah!','¡Oh!'],'pt-BR':['Ai!','Eita!','Aaaah!','Ah!'],
 fr:['Ah !','Ouh !','Aaaah !','Oh !'],de:['Ah!','Uah!','Aaaah!','Oh!'],
 it:['Ahi!','Uuh!','Aaaah!','Oh!'],id:['Aduh!','Wah!','Aaaah!','Ih!'],
 tr:['Ay!','Eyvah!','Aaaah!','Ah!'],vi:['Á!','Ối!','Á á á!','Ôi!'],
 en:['Ah!','Whoa!','Aaaah!','Oh!']
};
export const passerWords=(group,index)=>group==='scream'?(cries[locale]??cries.en)[index]:text[locale][index+(group==='line'?4:0)];
