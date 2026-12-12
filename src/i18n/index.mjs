// The lab uses this order and these language tags in links to games.
import {GHOST_RANK} from '../game/patrol.mjs';
import {dialogueFor} from './dialogue.mjs';
import ja from './ja.mjs';
import en from './en.mjs';
import es from './es.mjs';
import pt from './pt-BR.mjs';
import hans from './zh-Hans.mjs';
import fr from './fr.mjs';
import de from './de.mjs';
import ko from './ko.mjs';
import ru from './ru.mjs';
import it from './it.mjs';
import hant from './zh-Hant.mjs';
import id from './id.mjs';
import tr from './tr.mjs';
import vi from './vi.mjs';
import th from './th.mjs';

export const languages=[
 ['ja','日本語',ja],['en','English',en],['es','Español',es],['pt-BR','Português (Brasil)',pt],
 ['zh-Hans','简体中文',hans],['fr','Français',fr],['de','Deutsch',de],['ko','한국어',ko],
 ['ru','Русский',ru],['it','Italiano',it],['zh-Hant','繁體中文',hant],['id','Bahasa Indonesia',id],
 ['tr','Türkçe',tr],['vi','Tiếng Việt',vi],['th','ไทย',th]
];
const key='porch-paint-trap:language';
export function canonical(value){
 const tag=String(value||'').toLowerCase().replaceAll('_','-');
 const base=tag.split('-')[0];
 if(base==='zh')return /-(tw|hk|mo|hant)\b/.test(tag)?'zh-Hant':'zh-Hans';
 if(base==='pt')return 'pt-BR';
 return languages.find(([code])=>code===base)?.[0];
}
export function initialLanguage(win){
 const link=canonical(new URLSearchParams(win.location.search).get('lang'));
 if(link)return link;
 try{return canonical(win.localStorage.getItem(key))||canonical(win.localStorage.getItem('chameleonjp_lab_language'))||'ja'}
 catch{return 'ja'}
}
export let locale='ja',L=ja,words=dialogueFor('ja');
let numbers=new Intl.NumberFormat('ja');
export const gameTitle=()=>locale==='ja'?'置き配トラップ〜Porch Pirate Trap〜':'Porch Pirate Trap';
export const n=value=>numbers.format(value);
export const fmt=(pattern,values)=>pattern.replace(/\{(\w+)\}/g,(_,id)=>values[id]);
export const dayLabel=day=>fmt(L.day,{n:day});
export const periodLabel=name=>L.periods[ja.periods.indexOf(name)]??name;
export const achievement=rank=>fmt(L.title,{title:rank===GHOST_RANK?L.ghostTitle:L.devilTitle});

// Existing score records use the original labels, including the pit combo.
// Translate at the presentation boundary without changing saved results.
export function resultLabel(name){
 if(name===ja.devilTitle)return L.devilTitle;
 const delivery=ja.decoys.indexOf(name);
 if(delivery>=0)return L.decoys[delivery];
 return name.split(' ＋ ').map(part=>{
  const kit=ja.kits.indexOf(part);
  return kit>=0?L.kits[kit]:L.events[ja.events.indexOf(part)]??part;
 }).join(' ＋ ');
}
export function setLanguage(code,win){
 const chosen=languages.find(row=>row[0]===code);
 if(!chosen)return false;
 locale=chosen[0];L=chosen[2];words=dialogueFor(locale);numbers=new Intl.NumberFormat(locale);
 if(win){
  try{win.localStorage.setItem(key,locale)}catch{}
  try{
   const url=new URL(win.location.href);
   url.searchParams.set('lang',locale);
   win.history.replaceState(win.history.state,'',url);
  }catch{}
 }
 return true;
}
export function localize(doc){
 doc.documentElement.lang=locale;
 doc.title=gameTitle();
 for(const node of doc.querySelectorAll('[data-label]'))node.textContent=L[node.dataset.label];
 for(const node of doc.querySelectorAll('[data-aria]'))node.setAttribute('aria-label',L[node.dataset.aria]);
 const lab=doc.getElementById('otherGames');
 if(lab){
  const url=new URL('https://chameleonjp.com/chameleonjp_lab/');
  url.searchParams.set('lang',locale);
  lab.href=url.href;
 }
 const title=doc.getElementById('start-title');
 title.setAttribute('aria-label',doc.title);
 title.querySelector('img').alt=doc.title;
}

// Keep grouped digits, prices, lengths and levels together even in narrow
// columns. Preserve normal spaces in copied posts and in the saved data.
export function keepUnits(text){
 return text.replace(/([+−-]) (?=\d)/g,'$1 ')
  .replace(/(\d) (?=\d{3}(?!\d)|pt\b|m\b|s\b|%|粒|連発)/gu,'$1 ')
  .replace(/(?<!\p{L})(?:Day|Día|Dia|Jour|Tag|Giorno|Hari|Ngày|день|Lv|Niv|St|Nv|liv|ур|Sv)\.? (?=\d)/giu,s=>s.trimEnd()+' ')
  .replace(/第 (\d+) 天/gu,'第 $1 天');
}
