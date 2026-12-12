import d0 from './dialogue/ja.mjs';
import d1 from './dialogue/en.mjs';
import d2 from './dialogue/es.mjs';
import d3 from './dialogue/pt-BR.mjs';
import d4 from './dialogue/zh-Hans.mjs';
import d5 from './dialogue/fr.mjs';
import d6 from './dialogue/de.mjs';
import d7 from './dialogue/ko.mjs';
import d8 from './dialogue/ru.mjs';
import d9 from './dialogue/it.mjs';
import d10 from './dialogue/zh-Hant.mjs';
import d11 from './dialogue/id.mjs';
import d12 from './dialogue/tr.mjs';
import d13 from './dialogue/vi.mjs';
import d14 from './dialogue/th.mjs';

// IDs follow the sound take. Split once per selected language, never per frame.
export const decks={
 'ja':d0,
 'en':d1,
 'es':d2,
 'pt-BR':d3,
 'zh-Hans':d4,
 'fr':d5,
 'de':d6,
 'ko':d7,
 'ru':d8,
 'it':d9,
 'zh-Hant':d10,
 'id':d11,
 'tr':d12,
 'vi':d13,
 'th':d14
};
const prepared=new Map();
export function dialogueFor(code){
 if(!prepared.has(code)){
  const groups=Object.entries(decks[code]).map(([group,row])=>[group,row.split('|')]);
  prepared.set(code,Object.fromEntries(groups));
 }
 return prepared.get(code);
}
