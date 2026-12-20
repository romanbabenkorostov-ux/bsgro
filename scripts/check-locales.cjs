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
  if (slug === '/mission/argentina-2027/') {
    const download = all('a').find(a => a.attribs.href?.endsWith('.docx'));
    assert.equal(download.attribs.href,'argentina-2027.docx');
    assert.equal(fs.readFileSync('_site'+path+download.attribs.href).toString('ascii',0,2),'PK');
    assert.deepEqual(all('button').map(b => b.attribs['data-map-export']).filter(Boolean),['arFlights','arMap']);
    new vm.Script(fs.readFileSync('_site/js/map-export.js','utf8'));
    const trip = require('../src/_data/argentinaTrip.json');
    const visits = all('tr').filter(row => row.attribs['data-point'] !== undefined);
    const points = visits.map(row => Number(row.attribs['data-point']));
    assert.deepEqual(points,trip.days.flatMap(day => day.visits.map(v => v.place)));
    assert.equal(new Set(points).size,trip.places.length);
    assert.deepEqual(trip.places[0].coords,trip.airports.EZE);
    for (const row of visits) {
      const link = DomUtils.getElementsByTagName('a',row)[0];
      const url = new URL(link.attribs.href);
      assert.equal(url.hostname,'www.google.com');
      assert(url.searchParams.get('query'));
      const place = trip.places[row.attribs['data-point']];
      if (place.useCoordinates) assert.equal(url.searchParams.get('query'),place.coords.join(','));
    }
    const routes = all('a').filter(a => a.attribs.href?.startsWith('https://www.google.com/maps/dir/'))
      .map(a => new URL(a.attribs.href).searchParams);
    assert.equal(routes.length,10);
    for (const [i, route] of routes.entries()) {
      assert(route.get('origin') && route.get('destination'));
      if (i) assert.equal(route.get('origin'),routes[i-1].get('destination'));
    }
    assert.match(routes[1].get('destination'),/Puerto Norte Design Hotel/);
    assert.equal(routes[2].get('waypoints'),'-33.0316389,-60.8897222');
    assert.match(routes[3].get('waypoints'),/Industrial Las Parejas/);
    assert.match(routes[3].get('destination'),/INTA.*Marcos Juárez/);
    assert.equal(routes[4].get('waypoints').split('|').length,2);
    assert.equal(routes[6].get('origin'),routes[6].get('destination'));
  }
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
