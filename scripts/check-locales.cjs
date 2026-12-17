// Run after npm run build
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {parseDocument,DomUtils} = require('htmlparser2');
const site = 'https://bsgro.ru';
const paths = [...fs.readFileSync('_site/sitemap.xml','utf8').matchAll(/<loc>https:\/\/bsgro\.ru(.*?)<\/loc>/g)].map(m=>m[1]);
const langs = ['ru','en','es'];
assert(paths.length && new Set(paths).size === paths.length);
for (const path of paths) {
  const doc = parseDocument(fs.readFileSync('_site'+path+'index.html','utf8'));
  const all = name => DomUtils.getElementsByTagName(name,doc);
  const lang = all('html')[0].attribs.lang;
  const slug = path.replace(/^\/(es|en)\//,'/');
  const url = l => (l==='ru'?'':'/'+l) + slug;
  assert.equal(path,url(lang));
  const links = all('link').map(n=>n.attribs);
  assert.equal(links.find(a=>a.rel==='canonical').href,site+path);
  for(const l of langs) {
    assert(paths.includes(url(l)));
    assert.equal(links.find(a=>a.hreflang===l).href,site+url(l));
    const a=all('a').find(n=>n.attribs.hreflang===l).attribs;
    assert.equal(a.href.split('?')[0],url(l));
    assert.equal(a['aria-current']==='page',l===lang);
  }
  for(const a of all('a')) {
    const href=a.attribs.href;
    if(!href?.startsWith('/') || a.attribs.hreflang || href.startsWith('/assets/')) continue;
    const dest=href.split(/[?#]/)[0];
    assert(paths.includes(dest),path+' -> '+dest);
    assert.equal(dest.match(/^\/(es|en)\//)?.[1]||'ru',lang);
  }
  for(const node of all('script')) {
    const js=DomUtils.textContent(node);
    new vm.Script(js);
    if(js.includes('var DATA =')) JSON.parse(js.match(/var DATA = (.*);/)[1]);
    if(!js.includes('location.replace'))continue;
    for(const [browser,stored,expected] of [['es-AR',null,'/es/'],['en-GB',null,'/en/'],['ru-RU',null,'/'],['de',null,'/en/'],['es','ru','/'],['ru','es','/es/']]){
      let result=path;
      vm.runInNewContext(js,{location:{pathname:path,origin:site,search:'',replace:x=>result=x},navigator:{languages:[browser]},localStorage:{getItem:()=>stored},document:{referrer:''},URLSearchParams});
      assert.equal(result,path==='/'?expected:path);
    }
  }
  if(lang!=='ru'){
    for(const el of [...all('script'),...all('style')])DomUtils.removeElement(el);
    const text=DomUtils.textContent(doc);
    assert(!/[а-яё]/i.test(text),path+': '+text.match(/.{0,15}[а-яё].{0,15}/i)?.[0]);
  }
}
console.log(paths.length+' pages checked');
const [weekly,monthly,farm] = require('../src/_data/sorghumPrices.json').series.map(s=>s.observations);
for(const row of monthly) {
  const values=weekly.filter(o=>o.date.startsWith(row.period));
  assert.deepEqual(row.inputDates,values.map(x=>x.date));
  assert.equal(row.measurementCount,values.length);
  assert(Math.abs(row.value-values.reduce((a,b)=>a+b.value,0)/values.length)<0.00051);
}
for(const row of farm) assert(Math.abs(row.value-row.originalValue*1000/45.359237)<0.00051);
