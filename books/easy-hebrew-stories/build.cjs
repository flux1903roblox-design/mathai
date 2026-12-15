// Builds the print-ready interior PDF (6 x 9 in) from book.json and stories/*.json.
// Usage: node build.cjs            (add --html to also write out/book.html)
//        node build.cjs --words    (print every vocalised word once, for proofreading)
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const dir = __dirname;
const book = JSON.parse(fs.readFileSync(path.join(dir, 'book.json'), 'utf8'));
const stories = fs
  .readdirSync(path.join(dir, 'stories'))
  .filter((f) => f.endsWith('.json'))
  .sort()
  .flatMap((f) => {
    const d = JSON.parse(fs.readFileSync(path.join(dir, 'stories', f), 'utf8'));
    return Array.isArray(d) ? d : [d];
  });
// Static weights cut from the variable FrankRuhlLibre.ttf (same outlines and spacing).
// Chromium writes variable fonts into the PDF as Type 3 fonts, which print shops dislike;
// static files are embedded as ordinary TrueType subsets.
const fontFile = (name) => fs.readFileSync(path.join(dir, 'fonts', name)).toString('base64');
const fontRegular = fontFile('FrankRuhlLibre-Regular.ttf');
const fontBold = fontFile('FrankRuhlLibre-Bold.ttf');

// ---------- checks on the text ----------
const MARKS = /[֑-ׇ]/;
const strip = (s) => s.normalize('NFC').replace(/[֑-ׇ]/g, '');
const letters = (w) => strip(w).replace(/[^א-ת]/g, '');
const skeleton = (w) => letters(w).replace(/[וי]/g, '');
const problems = [];
stories.forEach((s, i) => {
  const n = i + 1;
  for (const k of ['lv', 'focus', 'titleVoc', 'titlePlain', 'titleEn', 'paragraphs', 'vocab', 'questions']) {
    if (s[k] === undefined) problems.push(`story ${n}: missing ${k}`);
  }
  if (MARKS.test(s.titlePlain)) problems.push(`story ${n}: vowels in the plain title`);
  s.paragraphs.forEach((p, j) => {
    if (MARKS.test(p.plain)) problems.push(`story ${n} par ${j + 1}: vowels in the plain text`);
    const a = p.voc.trim().split(/\s+/);
    const b = p.plain.trim().split(/\s+/);
    if (a.length !== b.length) {
      problems.push(`story ${n} par ${j + 1}: ${a.length} words with vowels, ${b.length} without`);
      return;
    }
    a.forEach((w, x) => {
      if (skeleton(w) !== skeleton(b[x])) problems.push(`story ${n} par ${j + 1}: "${w}" vs "${b[x]}"`);
      if (letters(w).length > 1 && !MARKS.test(w)) problems.push(`story ${n} par ${j + 1}: "${w}" has no vowels`);
    });
  });
  s.vocab.forEach((v) => {
    if (!MARKS.test(v.he)) problems.push(`story ${n} words: "${v.he}" has no vowels`);
    if (!v.tr || !v.en) problems.push(`story ${n} words: "${v.he}" is missing a field`);
  });
  s.questions.forEach((q, j) => {
    if (!q.q || !q.a) problems.push(`story ${n} question ${j + 1}: missing text`);
    if (MARKS.test(q.q + q.a)) problems.push(`story ${n} question ${j + 1}: vowels in the plain text`);
  });
});

if (process.argv.includes('--words')) {
  const first = new Map();
  stories.forEach((s, i) =>
    [s.titleVoc, ...s.paragraphs.map((p) => p.voc), ...s.vocab.map((v) => v.he)].forEach((t) =>
      t.split(/\s+/).forEach((w) => {
        const k = w.replace(/[^֑-ת]/g, '');
        if (k && !first.has(k)) first.set(k, i + 1);
      })
    )
  );
  const list = [...first.keys()].sort((a, b) => strip(a).localeCompare(strip(b), 'he'));
  console.log(list.join(' '));
  console.log(`\n${list.length} word forms`);
  process.exit(0);
}

// ---------- page numbers (every section is exactly one page) ----------
const STORIES_PER_ANSWER_PAGE = 4;
const WORDS_FIRST_PAGE = 24;
const WORDS_PER_PAGE = 27;
// split = numbers of the stories whose "In English" and "Words" need a page each
const layout = (split) => {
  let page = 5; // 1 title, 2 copyright, 3 contents, 4 how to use
  const levels = [1, 2, 3].map((lv) => {
    const start = page++;
    const list = stories
      .map((s, i) => ({ s, n: i + 1 }))
      .filter((x) => x.s.lv === lv)
      .map((x) => {
        const r = { ...x, page, split: split.has(x.n) };
        page += r.split ? 4 : 3;
        return r;
      });
    return { lv, info: book.levels[lv], page: start, list };
  });
  const answersPage = page;
  page += Math.ceil(stories.length / STORIES_PER_ANSWER_PAGE);
  return { levels, answersPage, wordsPage: page };
};

const seen = new Set();
const words = stories
  .flatMap((s, i) => s.vocab.map((v) => ({ ...v, n: i + 1 })))
  .filter((v) => {
    const k = strip(v.he) + '|' + v.en;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  })
  .sort((a, b) => strip(a.he).localeCompare(strip(b.he), 'he'));

// ---------- html ----------
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Hebrew keeps straight double quotes, as in Israeli print.
const he = (s) => esc(s);
const en = (s) => esc(s).replace(/"([^"]*)"/g, '“$1”').replace(/'/g, '’');
const section = (cls, body, story) =>
  `<section class="${cls}"${story ? ` data-story="${story}"` : ''}><div class="fit">${body}</div></section>`;
const chunks = (arr, size, firstSize = size) => {
  const out = [arr.slice(0, firstSize)];
  for (let i = firstSize; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
};
const levelLabel = (l) => `${l.info.name} (${l.info.cefr})`;

const storyHtml = ({ s, n, split }, l) => {
  const english = `<h3>In English</h3>
  <div class="en">${s.paragraphs.map((p) => `<p>${en(p.en)}</p>`).join('')}</div>`;
  const wordTable = `<h3>Words</h3>
  <table class="vocab" dir="rtl">${s.vocab
    .map((v) => `<tr><td class="he" lang="he">${he(v.he)}</td><td class="tr" dir="ltr">${esc(v.tr)}</td><td class="gl" dir="ltr">${en(v.en)}</td></tr>`)
    .join('')}</table>`;
  return (
    section(
      `story lv${s.lv}`,
      `<header class="story-head">
    <p class="meta">Story ${n} &nbsp;|&nbsp; ${esc(levelLabel(l))} &nbsp;|&nbsp; ${esc(s.focus)}</p>
    <h2 class="he" dir="rtl" lang="he">${he(s.titleVoc)}</h2>
    <p class="title-en">${en(s.titleEn)}</p>
  </header>
  <div class="he voc" dir="rtl" lang="he">${s.paragraphs.map((p) => `<p>${he(p.voc)}</p>`).join('')}</div>`,
      n
    ) +
    (split
      ? section('story-b part', english, n) + section('story-b part', wordTable, n)
      : section('story-b', english + wordTable, n)) +
    section(
      `story-c lv${s.lv}`,
      `<p class="meta">Read it again, without vowels</p>
  <h2 class="he plain-title" dir="rtl" lang="he">${he(s.titlePlain)}</h2>
  <div class="he plain" dir="rtl" lang="he">${s.paragraphs.map((p) => `<p>${he(p.plain)}</p>`).join('')}</div>
  <h3>Questions</h3>
  <ol class="he questions" dir="rtl" lang="he">${s.questions.map((q) => `<li>${he(q.q)}</li>`).join('')}</ol>`,
      n
    )
  );
};

const levelHtml = (l) =>
  section(
    'level',
    `<p class="level-name">${esc(l.info.name)}</p>
  <p class="level-focus">${esc(l.info.cefr)}, ${esc(l.info.focus.toLowerCase())}</p>
  <p class="level-blurb">${en(l.info.blurb)}</p>
  <ul class="level-list">${l.list
    .map((x) => `<li><span>${en(x.s.titleEn)}</span><span class="he" dir="rtl" lang="he">${he(x.s.titlePlain)}</span></li>`)
    .join('')}</ul>`
  ) + l.list.map((x) => storyHtml(x, l)).join('');

const tocHtml = ({ levels, answersPage, wordsPage }) =>
  section(
    'toc',
    `<h2>Contents</h2>
  <table class="toc-table">
  <tr><td colspan="2">How to use this book</td><td class="pg">4</td></tr>
  ${levels
    .map(
      (l) =>
        `<tr class="lvl"><td colspan="2">${esc(levelLabel(l))}: ${esc(l.info.focus.toLowerCase())}</td><td class="pg">${l.page}</td></tr>` +
        l.list
          .map((x) => `<tr><td class="st">${x.n}. ${en(x.s.titleEn)}</td><td class="he" dir="rtl" lang="he">${he(x.s.titlePlain)}</td><td class="pg">${x.page}</td></tr>`)
          .join('')
    )
    .join('')}
  <tr class="lvl"><td colspan="2">Answers</td><td class="pg">${answersPage}</td></tr>
  <tr><td colspan="2">Word list</td><td class="pg">${wordsPage}</td></tr>
  </table>`
  );

const answersHtml = chunks(
  stories.map((s, i) => ({ s, n: i + 1 })),
  STORIES_PER_ANSWER_PAGE
)
  .map((group, gi) =>
    section(
      'answers',
      `${gi === 0 ? '<h2>Answers</h2>' : ''}${group
        .map(
          (x) => `<div class="ans"><p class="ans-title"><span>Story ${x.n}</span><span class="he" dir="rtl" lang="he">${he(x.s.titlePlain)}</span></p>
      <ol class="he" dir="rtl" lang="he">${x.s.questions.map((q) => `<li>${he(q.a)}</li>`).join('')}</ol></div>`
        )
        .join('')}`
    )
  )
  .join('');

const wordsHtml = chunks(words, WORDS_PER_PAGE, WORDS_FIRST_PAGE)
  .map((group, gi) =>
    section(
      'words',
      `${gi === 0 ? '<h2>Word list</h2><p class="words-note">All the words from the stories, in Hebrew alphabetical order. The number shows the story.</p>' : ''}
  <table class="vocab wl" dir="rtl">${group
    .map((v) => `<tr><td class="he" lang="he">${he(v.he)}</td><td class="tr" dir="ltr">${esc(v.tr)}</td><td class="gl" dir="ltr">${en(v.en)}</td><td class="no" dir="ltr">${v.n}</td></tr>`)
    .join('')}</table>`
    )
  )
  .join('');

const css = `
@font-face { font-family: "Frank Ruhl Libre"; src: url(data:font/ttf;base64,${fontRegular}) format("truetype"); font-weight: 400; }
@font-face { font-family: "Frank Ruhl Libre"; src: url(data:font/ttf;base64,${fontBold}) format("truetype"); font-weight: 700; }
@page {
  size: 6in 9in; margin: 0.8in 0.7in 0.85in 0.7in;
  @bottom-center { content: counter(page); font-family: "Frank Ruhl Libre", serif; font-size: 9pt; color: #555; }
}
@page bare { @bottom-center { content: none; } }
* { box-sizing: border-box; }
html { font-family: "Frank Ruhl Libre", serif; color: #111; }
body { margin: 0; font-size: 10.5pt; line-height: 1.5; }
section { break-after: page; }
section:last-of-type { break-after: auto; }
section.cover, section.rights, section.blank { page: bare; }
.he { font-family: "Frank Ruhl Libre", serif; text-align: right; }
.meta { font-size: 8.5pt; letter-spacing: 0.02em; color: #555; margin: 0 0 8pt; }
h2 { font-size: 17pt; font-weight: 700; margin: 0 0 12pt; }
h2.he { font-size: 24pt; line-height: 1.4; margin: 0; }
.title-en { font-size: 12pt; font-style: italic; color: #444; margin: 0 0 12pt; text-align: right; }
.story-head { border-bottom: 0.6pt solid #111; margin-bottom: 12pt; }
.voc p { font-size: 15pt; line-height: 1.85; margin: 0 0 4pt; }
.plain p { font-size: 13.5pt; line-height: 1.65; margin: 0 0 4pt; }
h2.plain-title { font-size: 19pt; margin-bottom: 10pt; }
h3 { font-size: 10pt; font-weight: 700; margin: 14pt 0 6pt; padding-bottom: 3pt; border-bottom: 0.6pt solid #111; }
.story-b h3:first-child { margin-top: 0; }
.en p { font-size: 10pt; margin: 0 0 3pt; }
table.vocab { width: 100%; border-collapse: collapse; font-size: 9.5pt; }
table.vocab td { padding: 1.5pt 0; border-bottom: 0.3pt solid #bbb; vertical-align: baseline; }
table.vocab td.he { font-size: 12pt; width: 32%; line-height: 1.35; text-align: right; }
table.vocab td.tr { font-style: italic; color: #444; width: 26%; text-align: left; padding-left: 8pt; }
table.vocab td.gl { text-align: left; }
ol.questions { font-size: 13.5pt; line-height: 1.8; margin: 0; padding-right: 18pt; padding-left: 0; }

/* Level 3 stories are longer, so they are set a little smaller. */
.lv3 .voc p { font-size: 13.5pt; line-height: 1.8; }
.lv3 .plain p { font-size: 12.5pt; line-height: 1.6; }
.lv3 ol.questions { font-size: 12.5pt; line-height: 1.7; }
/* A long story gets one page for the English and one for the words. */
.story-b.part .en p { font-size: 11pt; line-height: 1.55; margin-bottom: 5pt; }
.story-b.part table.vocab { font-size: 10.5pt; }
.story-b.part table.vocab td { padding: 3pt 0; }
.story-b.part table.vocab td.he { font-size: 13.5pt; }

.cover .fit { display: flex; flex-direction: column; justify-content: center; height: 7.1in; text-align: center; }
.cover .he-big { font-size: 40pt; font-weight: 700; line-height: 1.4; direction: rtl; }
.cover h1 { font-size: 26pt; font-weight: 700; margin: 10pt 0 6pt; }
.cover .sub { font-size: 13pt; margin: 0 0 22pt; }
.cover .tag { font-size: 11pt; font-style: italic; margin: 0; }
.cover .by { font-size: 12pt; margin-top: 48pt; }
.rights .fit { display: flex; flex-direction: column; justify-content: flex-end; height: 7.1in; font-size: 9pt; color: #333; }
.rights p { margin: 0 0 6pt; }
.howto ol { padding-left: 16pt; margin: 0; }
.howto li { margin-bottom: 8pt; }
.howto .small { font-size: 9.5pt; color: #444; margin-top: 18pt; }
.toc-table { width: 100%; border-collapse: collapse; font-size: 10.5pt; }
.toc-table td { padding: 2pt 0; vertical-align: baseline; }
.toc-table tr.lvl td { font-weight: 700; padding-top: 9pt; }
.toc-table td.st { padding-left: 12pt; }
.toc-table td.he { font-size: 12pt; padding-right: 14pt; }
.toc-table td.pg { text-align: right; width: 28pt; }
.level .fit { padding-top: 1.6in; }
.level-name { font-size: 34pt; font-weight: 700; margin: 0; line-height: 1.2; }
.level-focus { font-size: 13pt; font-style: italic; margin: 4pt 0 22pt; }
.level-blurb { font-size: 11pt; margin: 0 0 26pt; max-width: 3.9in; }
.level-list { list-style: none; padding: 0; margin: 0; border-top: 0.6pt solid #111; }
.level-list li { display: flex; justify-content: space-between; align-items: baseline; padding: 5pt 0; border-bottom: 0.3pt solid #bbb; }
.level-list .he { font-size: 13pt; }
.ans { margin-bottom: 14pt; }
.ans-title { display: flex; justify-content: space-between; align-items: baseline; font-weight: 700; font-size: 10pt; margin: 0 0 2pt; padding-bottom: 2pt; border-bottom: 0.6pt solid #111; }
.ans-title .he { font-size: 12.5pt; }
.ans ol { font-size: 12.5pt; line-height: 1.6; margin: 0; padding-right: 18pt; padding-left: 0; }
.words-note { font-size: 9.5pt; color: #444; margin: -6pt 0 10pt; }
table.wl td.he { font-size: 11.5pt; width: 28%; line-height: 1.3; }
table.wl td.tr { width: 24%; }
table.wl td.no { width: 22pt; text-align: left; color: #555; }
`;

const WORD_PAGES = chunks(words, WORDS_PER_PAGE, WORDS_FIRST_PAGE).length;
const buildHtml = (split) => {
  const L = layout(split);
  // KDP prints on both sides of each sheet and pads an odd page count with a blank page.
  // Adding that blank page here keeps the PDF's page count equal to the printed one,
  // which is the count the cover's spine width is calculated from.
  const lastPage = L.wordsPage + WORD_PAGES - 1;
  const endBlank = lastPage % 2 ? section('blank', '&nbsp;') : '';
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><style>${css}</style></head>
<body>
${section(
  'cover',
  `<div class="he-big" lang="he">סִפּוּרִים קַלִּים</div>
  <h1>${esc(book.title)}</h1>
  <p class="sub">${esc(book.subtitle)}</p>
  <p class="tag">${esc(book.tagline)}</p>
  ${book.author ? `<p class="by">${esc(book.author)}</p>` : ''}`
)}
${section(
  'rights',
  `<p>${esc(book.title)}: ${esc(book.subtitle)}</p>
  <p>First edition, ${book.year}</p>
  <p>Copyright &copy; ${book.year}${book.author ? ' ' + esc(book.author) : ''}. All rights reserved. No part of this book may be reproduced without written permission, except for short quotations in a review.</p>
  <p>The Hebrew text is set in Frank Ruhl Libre.</p>`
)}
${tocHtml(L)}
${section(
  'howto',
  `<h2>How to use this book</h2>
  <ol>${book.howTo.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
  <p class="small">Hebrew with vowels is spelled a little differently from everyday Hebrew. For example, the word for ${en('"morning"')} is בֹּקֶר with vowels and בוקר without. Both spellings are correct. That is why each story appears twice.</p>
  <p class="small">In the word lists, (he), (she) and (they) show who is doing the action, and (m.) and (f.) mark masculine and feminine forms. In the transliteration, kh sounds like the ch in ${en('"Bach"')}.</p>`
)}
${L.levels.map(levelHtml).join('\n')}
${answersHtml}
${wordsHtml}
${endBlank}
</body></html>`;
};

// Shrinks a section a little when it is slightly too long for its page, and reports the ones that still are.
const MIN_ZOOM = 0.9;
const fitSections = async (pg, html) => {
  await pg.setContent(html, { waitUntil: 'load' });
  await pg.emulateMedia({ media: 'print' });
  await pg.evaluate(() => document.fonts.ready);
  return pg.evaluate((minZoom) => {
    const LIMIT = 698;
    return [...document.querySelectorAll('section')].map((s, i) => {
      const inner = s.querySelector('.fit');
      const natural = Math.round(s.getBoundingClientRect().height);
      let z = 1;
      while (s.getBoundingClientRect().height > LIMIT && z > minZoom) {
        z = Math.round((z - 0.02) * 100) / 100;
        inner.style.zoom = z;
      }
      return { i: i + 1, cls: s.className, story: Number(s.dataset.story || 0), z, natural, ok: s.getBoundingClientRect().height <= LIMIT };
    });
  }, MIN_ZOOM);
};

(async () => {
  const outDir = path.join(dir, 'out');
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  // Viewport = the printable area of one page, so section heights can be checked before printing.
  const pg = await browser.newPage({ viewport: { width: 442, height: 706 } });

  let split = new Set();
  let html = buildHtml(split);
  let fit = await fitSections(pg, html);
  const tooLong = fit.filter((f) => !f.ok && f.cls === 'story-b').map((f) => f.story);
  if (tooLong.length) {
    split = new Set(tooLong);
    html = buildHtml(split);
    fit = await fitSections(pg, html);
  }
  if (process.argv.includes('--html')) fs.writeFileSync(path.join(outDir, 'book.html'), html);

  const out = path.join(outDir, 'easy-hebrew-stories-interior.pdf');
  await pg.pdf({ path: out, preferCSSPageSize: true, printBackground: true });
  await browser.close();

  const pdf = fs.readFileSync(out).toString('latin1');
  const pages = (pdf.match(/\/Type\s*\/Page[^s]/g) || []).length;
  const shrunk = fit.filter((f) => f.z < 1);
  const overflow = fit.filter((f) => !f.ok);
  console.log(`stories: ${stories.length}, words in list: ${words.length}, sections: ${fit.length}, pdf pages: ${pages}`);
  if (split.size) console.log('English and words on separate pages: stories', [...split].join(', '));
  if (shrunk.length) console.log('shrunk to fit:', shrunk.map((f) => `p${f.i} ${f.cls} x${f.z}`).join(', '));
  if (overflow.length) console.log('STILL TOO LONG:', overflow.map((f) => `p${f.i} ${f.cls} ${f.natural}px`).join(', '));
  if (pages !== fit.length) console.log('PAGE COUNT MISMATCH: contents page numbers are wrong');
  // KDP paperback checks: 6 x 9 in pages, every font embedded, no Type 3 fonts.
  // (The @page margins above, 0.7 in at the sides and 0.8/0.85 in top and bottom, are well
  // over KDP's minimum of 0.375 in inside and 0.25 in outside for 24 to 150 pages.)
  const kdp = [];
  const boxes = pdf.match(/\/MediaBox\s*\[[^\]]*\]/g) || [];
  if (boxes.length !== pages || boxes.some((b) => b.replace(/\s+/g, ' ') !== '/MediaBox [0 0 432 648]')) kdp.push('a page is not 6 x 9 in');
  if (/\/Subtype\s*\/Type3/.test(pdf)) kdp.push('Type 3 font in the PDF');
  const fontDicts = (pdf.match(/\/Type\s*\/FontDescriptor/g) || []).length;
  const fontFiles = (pdf.match(/\/FontFile[23]?\s/g) || []).length;
  if (fontFiles < fontDicts) kdp.push(`${fontDicts - fontFiles} font(s) not embedded`);
  if (pages < 24 || pages > 828) kdp.push(`${pages} pages is outside KDP's 24 to 828`);
  console.log(kdp.length ? 'KDP CHECKS:\n' + kdp.join('\n') : `KDP checks: ok (6 x 9 in, ${fontFiles} fonts embedded, ${pages} pages)`);
  console.log(problems.length ? 'TEXT CHECKS:\n' + problems.join('\n') : 'text checks: ok');
  console.log('wrote', out);
  if (overflow.length || pages !== fit.length || problems.length || kdp.length) process.exitCode = 1;
})();
