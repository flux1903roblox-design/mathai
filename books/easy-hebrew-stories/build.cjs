// Builds the print-ready interior PDF (6 x 9 in) from stories.json.
// Usage: node build.cjs
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const dir = __dirname;
const book = JSON.parse(fs.readFileSync(path.join(dir, 'stories.json'), 'utf8'));
const font = fs.readFileSync(path.join(dir, 'fonts', 'FrankRuhlLibre.ttf')).toString('base64');

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Hebrew keeps straight double quotes, as in Israeli print.
const heQuote = (s) => esc(s);
const enQuote = (s) => esc(s).replace(/"([^"]*)"/g, '“$1”').replace(/'/g, '’');

const storyHtml = (s, i) => `
<section class="story">
  <header class="story-head">
    <p class="meta">Story ${i + 1} &nbsp;|&nbsp; ${esc(s.level)} &nbsp;|&nbsp; ${esc(s.focus)}</p>
    <h2 class="he" dir="rtl" lang="he">${esc(s.titleVoc)}</h2>
    <p class="title-en">${enQuote(s.titleEn)}</p>
  </header>
  <div class="he voc" dir="rtl" lang="he">
    ${s.paragraphs.map((p) => `<p>${heQuote(p.voc)}</p>`).join('\n    ')}
  </div>
</section>

<section class="story-b">
  <h3>In English</h3>
  <div class="en">
    ${s.paragraphs.map((p) => `<p>${enQuote(p.en)}</p>`).join('\n    ')}
  </div>
  <h3>Words</h3>
  <table class="vocab" dir="rtl">
    ${s.vocab.map((v) => `<tr><td class="he" dir="rtl" lang="he">${esc(v.he)}</td><td class="tr" dir="ltr">${esc(v.tr)}</td><td class="gl" dir="ltr">${enQuote(v.en)}</td></tr>`).join('\n    ')}
  </table>
</section>

<section class="story-c">
  <p class="meta">Read it again, without vowels</p>
  <h2 class="he plain-title" dir="rtl" lang="he">${esc(s.titlePlain)}</h2>
  <div class="he plain" dir="rtl" lang="he">
    ${s.paragraphs.map((p) => `<p>${heQuote(p.plain)}</p>`).join('\n    ')}
  </div>
  <h3>Questions</h3>
  <ol class="he questions" dir="rtl" lang="he">
    ${s.questions.map((q) => `<li>${esc(q.plain)}</li>`).join('\n    ')}
  </ol>
</section>`;

const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<style>
@font-face { font-family: "Frank Ruhl Libre"; src: url(data:font/ttf;base64,${font}) format("truetype"); font-weight: 300 900; }
@page { size: 6in 9in; margin: 0.8in 0.7in 0.85in 0.7in; }
* { box-sizing: border-box; }
html { font-family: "Frank Ruhl Libre", serif; color: #111; }
body { margin: 0; font-size: 10.5pt; line-height: 1.5; }
section { break-after: page; }
section:last-of-type { break-after: auto; }
.he { font-family: "Frank Ruhl Libre", serif; text-align: right; }
.meta { font-size: 8.5pt; letter-spacing: 0.02em; color: #555; margin: 0 0 8pt; }
h2.he { font-size: 24pt; font-weight: 700; line-height: 1.4; margin: 0; }
.title-en { font-size: 12pt; font-style: italic; color: #444; margin: 0 0 12pt; text-align: right; }
.story-head { border-bottom: 0.6pt solid #111; margin-bottom: 12pt; }
.voc p { font-size: 15pt; line-height: 1.85; margin: 0 0 4pt; }
.plain p { font-size: 13.5pt; line-height: 1.65; margin: 0 0 4pt; }
h2.plain-title { font-size: 19pt; margin-bottom: 10pt; }
h3 { font-size: 10pt; font-weight: 700; margin: 14pt 0 6pt; padding-bottom: 3pt; border-bottom: 0.6pt solid #111; }
.story-b h3:first-child { margin-top: 0; }
.en p { font-size: 10pt; margin: 0 0 3pt; }
table.vocab { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
table.vocab tr { break-inside: avoid; }
table.vocab td { padding: 1.5pt 0; border-bottom: 0.3pt solid #bbb; vertical-align: baseline; }
table.vocab td.he { font-size: 12pt; width: 32%; line-height: 1.35; text-align: right; }
table.vocab td.tr { font-style: italic; color: #444; width: 26%; text-align: left; padding-left: 8pt; }
table.vocab td.gl { text-align: left; }
ol.questions { font-size: 13.5pt; line-height: 1.8; margin: 0; padding-right: 18pt; padding-left: 0; }

.cover { display: flex; flex-direction: column; justify-content: center; height: 7.3in; text-align: center; }
.cover .he-big { font-size: 40pt; font-weight: 700; line-height: 1.4; direction: rtl; }
.cover h1 { font-size: 26pt; font-weight: 700; margin: 10pt 0 6pt; }
.cover .sub { font-size: 13pt; margin: 0 0 22pt; }
.cover .tag { font-size: 11pt; font-style: italic; margin: 0; }
.cover .note { font-size: 9pt; color: #555; margin-top: 60pt; }
.howto h2 { font-size: 16pt; margin: 0 0 12pt; }
.howto ol { padding-left: 16pt; margin: 0; }
.howto li { margin-bottom: 8pt; }
.howto .small { font-size: 9.5pt; color: #444; margin-top: 18pt; }
</style></head>
<body>
<section class="cover">
  <div class="he-big" lang="he">סִפּוּרִים בְּעִבְרִית קַלָּה</div>
  <h1>${esc(book.title)}</h1>
  <p class="sub">${esc(book.subtitle)}</p>
  <p class="tag">${esc(book.tagline)}</p>
  <p class="note">${esc(book.sampleNote)}</p>
</section>
<section class="howto">
  <h2>How to use this book</h2>
  <ol>${book.howTo.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
  <p class="small">Hebrew with vowels is spelled a little differently from everyday Hebrew. For example, the word for "morning" is בֹּקֶר with vowels and בוקר without. Both spellings are correct. That is why each story appears twice.</p>
</section>
${book.stories.map(storyHtml).join('\n')}
</body></html>`;

(async () => {
  const outDir = path.join(dir, 'out');
  fs.mkdirSync(outDir, { recursive: true });
  fs.writeFileSync(path.join(outDir, 'sample.html'), html);
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(html, { waitUntil: 'load' });
  await page.evaluate(() => document.fonts.ready);
  await page.pdf({
    path: path.join(outDir, 'easy-hebrew-stories-sample.pdf'),
    preferCSSPageSize: true,
    printBackground: true,
    displayHeaderFooter: true,
    headerTemplate: '<span></span>',
    footerTemplate: '<div style="width:100%;text-align:center;font-size:8pt;font-family:serif;color:#555;"><span class="pageNumber"></span></div>',
  });
  await browser.close();
  console.log('wrote', path.join(outDir, 'easy-hebrew-stories-sample.pdf'));
})();
