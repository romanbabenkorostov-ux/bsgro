const {DomUtils} = require('htmlparser2');
const {Document, ExternalHyperlink, Footer, Packer, PageNumber, Paragraph, TextRun} = require('docx');

module.exports = function schedule(doc, source, lang) {
  const tags = (node, tag) => DomUtils.getElementsByTagName(tag, node);
  const text = node => DomUtils.textContent(node).trim().replace(/\s+/g, ' ');
  const section = DomUtils.getElementById('schedule', doc.children);
  const title = text(tags(section, 'p')[0]);
  const link = (url, label) => new ExternalHyperlink({
    link: url, children: [new TextRun({text: label, color: '18654B', underline: {}})]
  });
  const children = [];
  function line(runs, heading = false, before = 0) {
    children.push(new Paragraph({
      children: runs, keepNext: heading, keepLines: true, spacing: {before, after: 75}
    }));
  }
  line([new TextRun({text: title, bold: true, size: 32, color: '123353'})], true);
  line([new TextRun({text: text(tags(doc, 'title')[0]), color: '18654B'})], true);
  for (const day of tags(section, 'tbody')) {
    const header = tags(day, 'th')[0];
    const route = tags(header, 'a')[0];
    const [main, departure] = tags(header, 'div');
    const date = text(main).replace(text(route), '').trim();
    line([new TextRun({text: date + '   ', size: 25, bold: true, color: '123353'}),
      link(route.attribs.href, text(route))], true, 180);
    if (departure) line([new TextRun(text(departure))], true);
    for (const row of tags(day, 'tr').slice(1)) {
      const [number, place, programme] = tags(row, 'td');
      const map = tags(place, 'a')[0];
      const name = text(place).replace(text(map), '').trim();
      line([new TextRun({text: text(number) + '. ', bold: true}),
        link(map.attribs.href, name)], true, 80);
      for (const item of tags(programme, 'li')) {
        const a = tags(item, 'a')[0];
        line([a ? link(a.attribs.href, text(a)) : new TextRun(text(item))]);
      }
    }
  }
  const label = {ru: 'Источник', en: 'Source', es: 'Fuente'}[lang];
  const footer = new Footer({children: [new Paragraph({children: [
    new TextRun(label + ' · '), link(source, source),
    new TextRun({children: ['     ·     ', PageNumber.CURRENT]})
  ]})]});
  return Packer.toBuffer(new Document({
    title, creator: 'BSGRO', styles: {default: {document: {run: {font: 'Arial', size: 21}}}},
    sections: [{properties: {page: {size: {width: 11906, height: 16838},
      margin: {top: 960, bottom: 1100, left: 1134, right: 960, footer: 560}}},
      footers: {default: footer}, children}]
  }));
};
