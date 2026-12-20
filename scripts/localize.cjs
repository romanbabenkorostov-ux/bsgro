const fs = require('node:fs');
const path = require('node:path');
const {parseDocument,DomUtils} = require('htmlparser2');
const render = require('dom-serializer').default;
const ru = /[а-яё]/i;

// Translate text only. Prices also have labels embedded in the chart script.
function localize(node, tr, prefix, pages) {
  function text(s) {
    const key = s.trim().replace(/\s+/g,' ');
    return (ru.test(key) || /^\d+,\d+%?$/.test(key)) ? s.replace(s.trim(), () => tr(key)) : s;
  }
  if (node.type === 'text' && node.parent.name !== 'style') {
    if (node.parent.name === 'script') {
      if (node.data.includes('var MONTHS =')) {
        node.data = node.data.replace(/[^'"\n<>]+/g, part => {
          if (!ru.test(part) || /^\s*(\/[/*]|.*\/\/)/.test(part)) return part;
          return text(part).replace(/['"\\<>&]/g, c => '\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
        });
      }
    } else node.data = text(node.data);
  }
  const a = node.attribs;
  for (const name of ['content','aria-label','title','alt','placeholder']) {
    if (a?.[name]) a[name] = text(a[name]);
  }
  if (node.name === 'a' && a.href && !a.hreflang && pages.has(a.href.split(/[?#]/)[0])) {
    a.href = prefix + a.href;
  }
  node.children?.forEach(n => localize(n,tr,prefix,pages));
}

module.exports = async ({dir}) => {
  const output = dir.output;
  const site = 'https://bsgro.ru';
  const sitemap = path.join(output,'sitemap.xml');
  const xml = fs.readFileSync(sitemap,'utf8');
  const pages = new Set([...xml.matchAll(/<loc>https:\/\/bsgro\.ru(\/[^<]*)<\/loc>/g)].map(m=>m[1]));
  const langs = require('../src/_data/site.json').langs.map(l => l.toLowerCase());
  const prefix = lang => lang === 'ru' ? '' : '/' + lang;
  const errors = new Set();
  const urls = [];
  for (const lang of langs) {
    const base = prefix(lang);
    const dict = base && JSON.parse(fs.readFileSync(path.join(__dirname,'../locales',lang+'.json'),'utf8'));
    for (const url of pages) {
      const file = path.join(output,url,'index.html');
      const doc = parseDocument(fs.readFileSync(file,'utf8'));
      if (base) localize(doc, key => {
        if (!ru.test(key) && !dict[key]) return lang === 'en' ? key.replace(',','.') : key;
        if (!dict[key]?.trim()) errors.add(lang+' '+url+' '+key);
        return dict[key] || key;
      },base,pages);
      const get = name => DomUtils.getElementsByTagName(name,doc);
      get('html')[0].attribs.lang = lang;
      for (const link of get('link')) {
        if (link.attribs.rel === 'canonical') link.attribs.href = site + base + url;
        if (link.attribs.rel === 'manifest') link.attribs.href = base + '/manifest.json';
      }
      for (const a of get('a')) {
        if (a.attribs.hreflang === lang) a.attribs['aria-current'] = 'page';
        else if (a.attribs.hreflang) delete a.attribs['aria-current'];
      }
      const target = path.join(output,base,url,'index.html');
      fs.mkdirSync(path.dirname(target),{recursive:true});
      fs.writeFileSync(target,render(doc,{encodeEntities:'utf8'}));
      if (url === '/mission/argentina-2027/') {
        const file = await require('./schedule.cjs')(doc, site + base + url, lang);
        fs.writeFileSync(path.join(path.dirname(target), 'argentina-2027.docx'), file);
      }
      urls.push('  <url><loc>'+site+base+url+'</loc></url>');
    }
    if (base) {
      const manifest = {...require('../src/manifest.json'),lang,start_url:base+'/',short_name:'BSGRO',
        name:dict['Центр компетенций БСГРО / BSGRO'],description:dict['Сопровождение агроэкспериментов']};
      fs.writeFileSync(path.join(output,base,'manifest.json'),JSON.stringify(manifest,null,2));
    }
  }
  if (errors.size) throw new Error('Missing translations:\n'+[...errors].join('\n'));
  fs.writeFileSync(sitemap,xml.replace(/<url>[\s\S]*<\/url>/,urls.join('\n')));
};
