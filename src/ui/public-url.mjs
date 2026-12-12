export const sites=['https://chameleonjp-lab.github.io','https://chameleonjp.com'];
export const project='/porch_pirate/';

// A cached page can retain the previous canonical during a domain change.
// Never send a preview host, a query string or a fragment to a share target.
export function gameURL(doc){
 const origin=doc.location?.origin;
 if(sites.includes(origin))return origin+project;
 const canonical=doc.querySelector('link[rel=canonical]')?.href;
 return sites.map(site=>site+project).find(url=>url===canonical)??sites[0]+project;
}
