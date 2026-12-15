// Builds the KDP paperback cover (back + spine + front in one PDF) from cover/cover.html.
// Usage: node cover/cover.cjs              (page count read from out/easy-hebrew-stories-interior.pdf)
//        node cover/cover.cjs --pages 70   (use a given page count)
//        node cover/cover.cjs --guides /path/to/guides.png   (also write a preview with trim, spine, safe area and barcode lines)
// Writes out/cover-paperback.pdf, out/cover-front.jpg (front only, 1600 x 2400 px) and out/cover-preview.png.
// Exits 1 if a check fails.
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const root = path.join(__dirname, '..');
const outDir = path.join(root, 'out');
const argValue = (name) => {
  const i = process.argv.indexOf(name);
  return i > 0 ? process.argv[i + 1] : undefined;
};

// ---------- size (KDP paperback, white paper, 6 x 9 in trim) ----------
const PAPER_IN_PER_PAGE = 0.002252; // white paper
const BLEED = 0.125;
const TRIM_W = 6;
const TRIM_H = 9;
const SAFE = 0.25; // text stays this far inside the trim
const SPINE_TEXT_MIN_PAGES = 80; // KDP: spine text only on books of more than 79 pages

const interiorPdf = path.join(outDir, 'easy-hebrew-stories-interior.pdf');
const pages = argValue('--pages')
  ? Number(argValue('--pages'))
  : (fs.readFileSync(interiorPdf).toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
if (!Number.isInteger(pages) || pages < 24 || pages > 828) {
  console.error(`page count ${pages} is not a valid KDP paperback page count`);
  process.exit(1);
}
const spine = pages * PAPER_IN_PER_PAGE;
const W = 2 * BLEED + 2 * TRIM_W + spine;
const H = TRIM_H + 2 * BLEED;
const inch = (n) => `${Number(n.toFixed(5))}in`;

// ---------- the text on the cover must match the book ----------
const book = JSON.parse(fs.readFileSync(path.join(root, 'book.json'), 'utf8'));
const stories = fs
  .readdirSync(path.join(root, 'stories'))
  .filter((f) => f.endsWith('.json'))
  .sort()
  .flatMap((f) => {
    const d = JSON.parse(fs.readFileSync(path.join(root, 'stories', f), 'utf8'));
    return Array.isArray(d) ? d : [d];
  });
// Hebrew words on the cover that are not in the stories, checked by hand:
// קַלִּים (kalim, "easy", masculine plural): qof with patah, lamed with dagesh and hiriq, yod, final mem.
const HAND_CHECKED = ['קַלִּים'];
const bookVoc = new Set(
  stories.flatMap((s) => [s.titleVoc, ...s.paragraphs.map((p) => p.voc), ...s.vocab.map((v) => v.he)]).flatMap((t) => t.normalize('NFC').split(/[\s"?!.,:;]+/))
);
const allVoc = stories.flatMap((s) => s.paragraphs.map((p) => p.voc)).join('\n');
const allPlain = stories.flatMap((s) => s.paragraphs.map((p) => p.plain)).join('\n');
const allEn = stories.flatMap((s) => s.paragraphs.map((p) => p.en)).join('\n');

// ---------- html: real sizes, fonts inlined so nothing loads from disk at print time ----------
const fontData = (file) => `url("data:font/ttf;base64,${fs.readFileSync(path.join(root, 'fonts', file)).toString('base64')}")`;
const html = fs
  .readFileSync(path.join(__dirname, 'cover.html'), 'utf8')
  .replace(/url\("\.\.\/fonts\/([^"]+)"\)/g, (_, file) => fontData(file))
  .replace(/--spine: [^;]+;/, `--spine: ${inch(spine)};`)
  // Chromium rounds the PDF page size (to about 1/200 in), so the page is printed a little wider
  // than the cover and the PDF's MediaBox is then set to the exact size (see exactMediaBox).
  .replace(/@page \{ size: [^;]+;/, `@page { size: ${inch(W + 0.05)} ${inch(H)};`);

// Sets the single page's MediaBox to w x h points and repairs the cross-reference table.
// Only the right edge moves (PDF coordinates start at the bottom left), so nothing on the cover shifts.
const exactMediaBox = (file, w, h) => {
  let s = fs.readFileSync(file).toString('latin1');
  const found = s.match(/\/MediaBox\s*\[[^\]]*\]/g) || [];
  if (found.length !== 1) throw new Error(`expected one MediaBox, found ${found.length}`);
  const at = s.indexOf(found[0]);
  const box = `/MediaBox [0 0 ${w.toFixed(4)} ${h.toFixed(4)}]`;
  const delta = box.length - found[0].length;
  s = s.slice(0, at) + box + s.slice(at + found[0].length);
  const xref = s.lastIndexOf('\nxref\n') + 1;
  const trailer = s.indexOf('trailer', xref);
  if (xref < 1 || trailer < 0 || xref < at) throw new Error('unexpected PDF layout');
  const table = s
    .slice(xref, trailer)
    .replace(/^(\d{10}) (\d{5}) n/gm, (m, off, gen) => (Number(off) > at ? `${String(Number(off) + delta).padStart(10, '0')} ${gen} n` : m));
  s = s.slice(0, xref) + table + s.slice(trailer);
  s = s.replace(/startxref\s+\d+/, `startxref\n${xref}`);
  fs.writeFileSync(file, Buffer.from(s, 'latin1'));
};

const problems = [];

(async () => {
  fs.mkdirSync(outDir, { recursive: true });
  const browser = await chromium.launch();
  const open = async (opts, bodyClass) => {
    const pg = await browser.newPage(opts);
    await pg.setContent(html, { waitUntil: 'load' });
    if (bodyClass) await pg.evaluate((c) => document.body.classList.add(c), bodyClass);
    await pg.evaluate(async () => {
      await Promise.all([...document.fonts].map((f) => f.load()));
      await document.fonts.ready;
    });
    return pg;
  };

  // ---------- checks in the laid-out page ----------
  const pg = await open({ viewport: { width: Math.ceil(W * 96), height: Math.ceil(H * 96) } });
  const report = await pg.evaluate(
    ({ SAFE }) => {
      const px = 96;
      const r = (el) => el.getBoundingClientRect();
      const textRects = (el) => {
        const out = [];
        const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        while (walk.nextNode()) {
          const n = walk.currentNode;
          if (!n.textContent.trim()) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          for (const b of range.getClientRects()) if (b.width && b.height) out.push({ text: n.textContent.trim().slice(0, 30), b });
        }
        return out;
      };
      const res = { fonts: [...document.fonts].map((f) => `${f.family} ${f.weight} ${f.status}`), outside: [], onBarcode: [], spineText: '' };
      for (const sel of ['.back', '.front']) {
        const p = r(document.querySelector(sel));
        for (const { text, b } of textRects(document.querySelector(sel))) {
          const gap = Math.min(b.left - p.left, p.right - b.right, b.top - p.top, p.bottom - b.bottom) / px;
          if (gap < SAFE) res.outside.push(`${sel} "${text}" is ${gap.toFixed(3)} in from the trim`);
        }
      }
      const bc = r(document.querySelector('.barcode'));
      const back = r(document.querySelector('.back'));
      res.barcode = {
        w: bc.width / px,
        h: bc.height / px,
        fromSpine: (back.right - bc.right) / px,
        fromBottom: (back.bottom - bc.bottom) / px,
        bg: getComputedStyle(document.querySelector('.barcode')).backgroundColor,
      };
      const overlaps = (a, b) => a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
      for (const { text, b } of textRects(document.body)) if (overlaps(b, bc)) res.onBarcode.push(text);
      // anything else that paints: drawings and boxes with a background
      for (const el of document.querySelectorAll('.back *')) {
        if (el.classList.contains('barcode')) continue;
        const paints = el.tagName.toLowerCase() === 'svg' || getComputedStyle(el).backgroundColor !== 'rgba(0, 0, 0, 0)';
        if (paints && overlaps(r(el), bc)) res.onBarcode.push(`<${el.tagName.toLowerCase()} class="${el.getAttribute('class')}">`);
      }
      res.spineText = document.querySelector('.spine').textContent.trim();
      res.spineW = r(document.querySelector('.spine')).width / px;
      res.hebrew = [...document.querySelectorAll('[lang="he"]')].map((e) => ({ cls: e.className, text: e.innerText.replace(/\s+/g, ' ').trim() }));
      res.en = document.querySelector('.sample .en').textContent.trim();
      res.title = [...document.querySelectorAll('.title span')].map((s) => s.textContent.trim()).join(' ');
      res.subtitle = document.querySelector('.subtitle').textContent.trim();
      res.facts = document.querySelector('.facts').textContent.replace(/\s+/g, ' ').trim();
      res.tagline = document.querySelector('.tagline').textContent.trim();
      res.levels = [...document.querySelectorAll('.levels li')].map((li) => li.textContent.replace(/\s+/g, ' ').trim());
      return res;
    },
    { SAFE }
  );

  if (report.fonts.some((f) => !f.endsWith('loaded'))) problems.push('font not loaded: ' + report.fonts.filter((f) => !f.endsWith('loaded')).join(', '));
  problems.push(...report.outside);
  if (report.onBarcode.length) problems.push('something on the barcode box: ' + report.onBarcode.join(', '));
  const bc = report.barcode;
  if (Math.abs(bc.w - 2) > 0.001 || Math.abs(bc.h - 1.2) > 0.001) problems.push(`barcode box is ${bc.w} x ${bc.h} in, not 2 x 1.2`);
  if (bc.bg !== 'rgb(255, 255, 255)') problems.push('barcode box is not white');
  if (Math.abs(report.spineW - spine) > 0.001) problems.push(`spine is ${report.spineW} in, expected ${spine}`);
  if (pages < SPINE_TEXT_MIN_PAGES && report.spineText) problems.push(`spine has text but the book has only ${pages} pages`);
  if (report.title !== book.title) problems.push(`title "${report.title}" differs from book.json`);
  if (report.subtitle !== book.subtitle) problems.push(`subtitle "${report.subtitle}" differs from book.json`);
  if (report.facts !== `${stories.length} stories · 3 levels · A1 to B1`) problems.push(`facts line "${report.facts}" does not match the book`);
  const lv = Object.entries(book.levels).map(([, l]) => `${l.name} · ${l.cefr}${l.focus}`);
  if (JSON.stringify(report.levels) !== JSON.stringify(lv)) problems.push(`level list ${JSON.stringify(report.levels)} differs from book.json ${JSON.stringify(lv)}`);
  for (const { cls, text } of report.hebrew) {
    if (/\bplain\b/.test(cls)) {
      if (!allPlain.includes(text)) problems.push(`"${text}" is not in the stories (without vowels)`);
    } else if (/\bvoc\b/.test(cls)) {
      if (!allVoc.includes(text)) problems.push(`"${text}" is not in the stories (with vowels)`);
    } else {
      for (const w of text.normalize('NFC').split(/\s+/)) {
        if (!bookVoc.has(w) && !HAND_CHECKED.map((h) => h.normalize('NFC')).includes(w)) problems.push(`Hebrew word "${w}" is neither in the book nor hand-checked`);
      }
    }
  }
  if (!allEn.includes(report.en)) problems.push(`English sample "${report.en}" is not in the stories`);

  // ---------- print ----------
  const pdfPath = path.join(outDir, 'cover-paperback.pdf');
  await pg.pdf({ path: pdfPath, margin: { top: 0, right: 0, bottom: 0, left: 0 }, printBackground: true, preferCSSPageSize: true });
  exactMediaBox(pdfPath, W * 72, H * 72);

  const previewPath = path.join(outDir, 'cover-preview.png');
  const shotScale = 150 / 96; // 150 px per inch
  const pv = await open({ viewport: { width: Math.ceil(W * 96), height: Math.ceil(H * 96) }, deviceScaleFactor: shotScale });
  await pv.locator('.wrap').screenshot({ path: previewPath });

  const guides = argValue('--guides');
  if (guides) {
    await pv.evaluate(({ BLEED, SAFE }) => {
      const wrap = document.querySelector('.wrap');
      const add = (css) => {
        const d = document.createElement('div');
        d.style.cssText = 'position:absolute;pointer-events:none;' + css;
        wrap.appendChild(d);
      };
      for (const sel of ['.back', '.front']) {
        const p = document.querySelector(sel);
        const x = p.offsetLeft, y = p.offsetTop, w = p.offsetWidth, h = p.offsetHeight;
        add(`left:${x}px;top:${y}px;width:${w}px;height:${h}px;outline:1px solid #00e5ff;`);
        add(`left:${x + SAFE * 96}px;top:${y + SAFE * 96}px;width:${w - 2 * SAFE * 96}px;height:${h - 2 * SAFE * 96}px;outline:1px dashed #00ff66;`);
      }
      const s = document.querySelector('.spine');
      add(`left:${s.offsetLeft}px;top:0;width:${s.offsetWidth}px;height:100%;background:rgba(255,0,255,.35);`);
      const b = document.querySelector('.barcode').getBoundingClientRect();
      add(`left:${b.left}px;top:${b.top}px;width:${b.width}px;height:${b.height}px;outline:2px solid #ff00ff;`);
    }, { BLEED, SAFE });
    await pv.locator('.wrap').screenshot({ path: guides });
  }

  // Front only, trim size, for the listing: 6 x 9 in at 1600 x 2400 px.
  const jpgPath = path.join(outDir, 'cover-front.jpg');
  const fr = await open({ viewport: { width: TRIM_W * 96, height: TRIM_H * 96 }, deviceScaleFactor: 1600 / (TRIM_W * 96) }, 'front-only');
  await fr.screenshot({ path: jpgPath, type: 'jpeg', quality: 92, clip: { x: 0, y: 0, width: TRIM_W * 96, height: TRIM_H * 96 } });
  await browser.close();

  // ---------- checks on the PDF ----------
  const pdf = fs.readFileSync(pdfPath).toString('latin1');
  const boxes = pdf.match(/\/MediaBox\s*\[([^\]]*)\]/g) || [];
  if (boxes.length !== 1) problems.push(`cover PDF has ${boxes.length} pages, expected 1`);
  else {
    const [x0, y0, x1, y1] = boxes[0].replace(/[^\d. ]/g, ' ').trim().split(/\s+/).map(Number);
    const wIn = (x1 - x0) / 72, hIn = (y1 - y0) / 72;
    if (Math.abs(wIn - W) > 0.0005 || Math.abs(hIn - H) > 0.0005) problems.push(`cover PDF is ${wIn.toFixed(4)} x ${hIn.toFixed(4)} in, expected ${W.toFixed(4)} x ${H.toFixed(4)}`);
    console.log(`pdf page: ${(x1 - x0).toFixed(2)} x ${(y1 - y0).toFixed(2)} pt = ${wIn.toFixed(4)} x ${hIn.toFixed(4)} in`);
  }
  if (/\/Subtype\s*\/Type3/.test(pdf)) problems.push('Type 3 font in the cover PDF');
  const fontDicts = (pdf.match(/\/Type\s*\/FontDescriptor/g) || []).length;
  const fontFiles = (pdf.match(/\/FontFile[23]?\s/g) || []).length;
  if (fontFiles < fontDicts) problems.push(`${fontDicts - fontFiles} font(s) not embedded in the cover PDF`);

  console.log(`pages: ${pages}, spine: ${spine.toFixed(5)} in, cover: ${W.toFixed(5)} x ${H} in (bleed ${BLEED} in), spine text: ${pages < SPINE_TEXT_MIN_PAGES ? 'not allowed, none' : 'allowed'}`);
  console.log(`barcode box: ${bc.w} x ${bc.h} in, ${bc.fromSpine} in from the spine, ${bc.fromBottom} in from the bottom trim`);
  console.log(`fonts embedded: ${fontFiles}`);
  console.log(problems.length ? 'COVER CHECKS:\n' + problems.join('\n') : 'cover checks: ok');
  console.log('wrote', pdfPath, '\nwrote', jpgPath, '\nwrote', previewPath, guides ? '\nwrote ' + guides : '');
  if (problems.length) process.exitCode = 1;
})();
