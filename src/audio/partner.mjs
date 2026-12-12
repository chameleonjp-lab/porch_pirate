import {TYPES} from '../game/cast.mjs';
import {locale} from '../i18n/index.mjs';
import {shuffledTakes} from './reactions.mjs';

// Separate the companion's short reaction from the recorded main line.
// Never restart the same exchange when resuming or seeking a scene.
const draws=new Map();
const answers=[
 [['うわっ、服についた！','My shirt!'],['こっちに向けるな！','Point it away!'],['顔まで染まったぞ！','It’s all over you!']],
 [['何も見えない！','I can’t see!'],['粉だらけじゃん！','It’s everywhere!'],['息ができない！','I need air!']],
 [['耳が痛い！','My ears!'],['まだ鳴ってる！','It won’t stop!'],['びっくりした！','That scared me!']],
 [['また出た！','Again?!'],['二回もかよ！','Twice?!'],['まだ終わってない！','It’s not over!']],
 [['お前も落ちたのか！','You fell too?!'],['足場がないぞ！','No way up!'],['こっちを引っ張るな！','Don’t pull me!']],
 [['こっちにも来た！','They’re coming!'],['ムリ、ムリ！','Nope, nope!'],['もう帰る！','I’m out!']],
 [['悪い、先に逃げる！','Sorry, I’m out!'],['あとは任せた！','You’re on your own!'],['俺は知らないぞ！','I’m not with him!']],
 [['手、上げとけって！','Hands up!'],['動くなってさ！','Stay still!'],['もう降参しよう！','Let’s give up!']],
 [['おい、聞こえるか！','Can you hear me?'],['しっかりしろ！','Stay with me!'],['大丈夫か、おい！','Hey, are you okay?']],
 [['後ろ！ 後ろ見ろ！','Behind you!'],['誰だよ、その人！','Who is that?!'],['こっちに来るな！','Stay away!']]
];
const more=[
 [
  [
   "塗るなら車にしろよ！",
   "Paint the car!"
  ],
  [
   "その手で触るな！",
   "Hands off!"
  ],
  [
   "新しい靴なのに！",
   "New shoes!"
  ],
  [
   "こっちまで飛んだぞ！",
   "It got me too!"
  ],
  [
   "誰が拭くんだよ！",
   "Who cleans this?"
  ],
  [
   "派手すぎるだろ！",
   "Too bright!"
  ],
  [
   "目を開けられない！",
   "My eyes!"
  ]
 ],
 [
  [
   "口に入った！",
   "In my mouth!"
  ],
  [
   "くしゃみが止まらん！",
   "I keep sneezing!"
  ],
  [
   "前が真っ白だ！",
   "I see nothing!"
  ],
  [
   "その箱を離せ！",
   "Let go of it!"
  ],
  [
   "靴まで粉まみれだ！",
   "Even my shoes!"
  ],
  [
   "息を止めろ！",
   "Hold your breath!"
  ],
  [
   "どっちが道だ？",
   "Which way?"
  ]
 ],
 [
  [
   "何発入ってんだ！",
   "How many?!"
  ],
  [
   "耳鳴りがする！",
   "My ears are ringing!"
  ],
  [
   "ほら、まただ！",
   "There it goes!"
  ],
  [
   "近所に響くぞ！",
   "They heard us!"
  ],
  [
   "祭りかよ！",
   "Fireworks?!"
  ],
  [
   "こっちへ向けるな！",
   "Not at me!"
  ],
  [
   "もう勘弁して！",
   "Make it stop!"
  ]
 ],
 [
  [
   "次も来るのか？",
   "A third one?!"
  ],
  [
   "油断した！",
   "Caught me!"
  ],
  [
   "今のは聞いてない！",
   "No fair!"
  ],
  [
   "反対側もやられた！",
   "Both sides!"
  ],
  [
   "わざと当てただろ！",
   "You aimed at me!"
  ],
  [
   "二度目は痛いぞ！",
   "That one hurt!"
  ],
  [
   "今度は俺の番か！",
   "Now my turn?!"
  ]
 ],
 [
  [
   "足が届かない！",
   "No bottom!"
  ],
  [
   "どけ、狭い！",
   "Move over!"
  ],
  [
   "肩を貸してくれ！",
   "Give me a lift!"
  ],
  [
   "先に上げて！",
   "Me first!"
  ],
  [
   "土が入った！",
   "Dirt in my shoes!"
  ],
  [
   "掘ったの誰だよ！",
   "Who dug this?!"
  ],
  [
   "踏むなって！",
   "Get off my foot!"
  ]
 ],
 [
  [
   "もう置いてくぞ！",
   "I am leaving!"
  ],
  [
   "そいつ飛ぶぞ！",
   "They fly!"
  ],
  [
   "背中にいる！",
   "On your back!"
  ],
  [
   "それ持ってくるな！",
   "Keep it away!"
  ],
  [
   "何匹いるんだよ！",
   "How many are there?!"
  ],
  [
   "振り払えって！",
   "Shake it off!"
  ],
  [
   "こっちに投げるな！",
   "Do not throw it here!"
  ]
 ],
 [
  [
   "起きたら連絡くれ！",
   "Call when you wake up!"
  ],
  [
   "悪い、用事を思い出した！",
   "I gotta go!"
  ],
  [
   "俺まで殴られる！",
   "I am next!"
  ],
  [
   "二発目はごめんだ！",
   "No second round!"
  ],
  [
   "後で迎えに来る！",
   "I will come back!"
  ],
  [
   "一人で帰れるよな？",
   "You can walk, right?"
  ],
  [
   "助けは呼んどく！",
   "I will get help!"
  ]
 ],
 [
  [
   "おい、白バイだぞ！",
   "Motor patrol!"
  ],
  [
   "俺まで捕まるのか！",
   "Me too?!"
  ],
  [
   "何も持ってないぞ！",
   "My hands are empty!"
  ],
  [
   "その箱を調べてよ！",
   "Check that box!"
  ],
  [
   "俺は見てただけだ！",
   "I only watched!"
  ],
  [
   "白バイまで呼んだのか！",
   "Who called the cops?!"
  ],
  [
   "今さら逃げられない！",
   "We are stuck!"
  ]
 ],
 [
  [
   "返事しろってば！",
   "Answer me!"
  ],
  [
   "こっち見えるか？",
   "Can you see me?"
  ],
  [
   "おい、目を開けろ！",
   "Open your eyes!"
  ],
  [
   "まだ起きられないか？",
   "Can you get up?"
  ],
  [
   "手、動かせるか？",
   "Can you move?"
  ],
  [
   "急に倒れるなよ！",
   "You scared me!"
  ],
  [
   "頼む、起きてくれ！",
   "Wake up, please!"
  ]
 ],
 [
  [
   "そいつも仲間かよ！",
   "A friend of yours?!"
  ],
  [
   "肩に誰かいる！",
   "On your shoulder!"
  ],
  [
   "三人目なんて聞いてない！",
   "Who is number three?!"
  ],
  [
   "髪が伸びてるぞ！",
   "That hair keeps growing!"
  ],
  [
   "そいつ連れてくるな！",
   "Leave her behind!"
  ],
  [
   "何か浮いてる！",
   "It is floating!"
  ],
  [
   "目を合わせるな！",
   "Do not look at her!"
  ]
 ]
];
answers.forEach((row,k)=>row.push(...more[k]));
const windows=[[.13,.97],[.13,.97],[.12,1.02],[.83,1.63],[.38,1.22],[.38,1.32],[.97,2.01],[1.94,3.21],[2.03,4.15],[.57,1.82]];
export const replyWindow=plan=>plan?.answer==null?null:windows[plan.kit];
export function withCompanion(a,plan){
 if(TYPES[a.id]?.car){
  const pool=[a.id,plan.kit,plan.pit,a.inCar,plan.ghostRoute].join('.');
  if(!draws.has(pool))draws.set(pool,shuffledTakes(Math.random,10));
  plan.answer=draws.get(pool)();
 }
 return plan;
}
export function companionReply(plan,age){
 if(plan?.answer==null)return '';
 const t=age-(plan.burstAt??0),k=plan.kit;
 if(t<0&&plan.prior)return companionReply(plan.prior,age);
 const window=windows[k];if(!window||t<window[0]||t>window[1])return '';
 if(k<=4&&plan.burstAt==null&&age>=plan.delay)return '';
 const variants=answers[k],language=locale==='ja'?0:1;
 for(let j=0;j<variants.length;j++){
  const text=variants[(plan.answer+j)%variants.length][language];
  if(text!==plan.text&&text!==plan.cry)return text;
 }
 return '';
}
