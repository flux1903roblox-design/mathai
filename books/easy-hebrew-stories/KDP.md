# Easy Hebrew Stories: Amazon KDP listing and upload checklist

**בקצרה:** הספר כמעט מוכן לאמזון: 70 עמודים בגודל 6x9 אינץ', וגם הכריכה מוכנה.

מחיר מומלץ: 9.99 דולר. על כל ספר שנמכר באמזון ארה"ב נקבל בערך 3.69 דולר (כ-12 ש"ח), לפני מס.

אם המחיר נמוך מ-9.99 דולר, אמזון נותנת 50% במקום 60%. ב-8.99 דולר נקבל רק כ-2.20 דולר לספר.

ההורה פותח חשבון KDP, ממלא את שאלון המס, מעלה את שני קובצי ה-PDF ומזמין עותק ניסיון לפני הפרסום.

לפני ההעלאה: דובר עברית בודק את 10 הנקודות בקובץ PROOFREAD.md, ובוחרים שם מחבר.

---

Prepared 15 December 2026. The book as built today: 70 pages, 6 x 9 in, black ink on white paper, 15 stories, 60 questions, 207 entries in the word list.

| File to upload | Path (inside `books/easy-hebrew-stories/`) | Checked |
|---|---|---|
| Interior | `out/easy-hebrew-stories-interior.pdf` | 70 pages, every page 6 x 9 in (432 x 648 pt), no bleed, fonts embedded, `node build.cjs` exits 0 |
| Cover | `out/cover-paperback.pdf` | 1 page, 12.408 x 9.25 in = back + spine (0.158 in for 70 pages on white paper) + front + 0.125 in bleed; white barcode box on the back; no spine text (KDP allows spine text only from 80 pages) |
| Not for upload | `out/cover-front.jpg` | Front cover picture for ads, social posts or a future eBook |

If any story changes, rebuild both files in this order, because the spine width depends on the page count: `node build.cjs`, then `node cover/cover.cjs`. Both must finish without errors.

## 1. Before uploading

1. **Native speaker check.** `PROOFREAD.md` lists 10 points for a native Hebrew speaker to decide. None is an error, but decide them before printing.
2. **Change one Hebrew line (recommended).** The interior title page (`build.cjs`, line 308) says סִפּוּרִים בְּעִבְרִית קַלָּה. That is exactly the Hebrew subtitle of another learner book already on Amazon: Ruti Yudovich, *Stories in Easy Hebrew: סִפּוּרִים בְּעִבְרִית קַלָּה*. That series also has a podcast and audiobooks. The cover already uses a different line, סִפּוּרִים קַלִּים. Use the same line on the title page so that nobody confuses the two books, then rebuild. The page count does not change. Our English title, *Easy Hebrew Stories*, is a plain description and different enough, but do not use "Stories in Easy Hebrew" anywhere. No trademark search was done.
3. **Choose the author name.** A pen name is allowed. Type it the same way everywhere. Right now the name is not printed on the cover or inside the book, so there is nothing for it to mismatch. If it is later added to `book.json` (`"author"`), it appears on the title page and the copyright page, and must then match the KDP field letter for letter.
4. **Have ready:** the parent's legal name, address and tax number (for Israel, the ID number), and a bank account for royalties.

## 2. The market: similar books

Sources are listed in section 9. [S] means found by web search on 15 Dec 2026. [K] means from the assistant's own knowledge and not checked today. Amazon pages could not be opened from the build machine, so most Amazon prices and star ratings could not be read. Only facts that showed up in search results are given.

| Book | Level | Pages | Price seen | What it has |
|---|---|---|---|---|
| Duygu Mengioglu, *20 Hebrew Short Stories for Beginners: An English-Hebrew Dual-Language Book* (2025) [S] | Beginner | 136 | not found | Dual-language stories, Israeli culture. Part of a template the same author uses for many languages. Niqqud unknown. |
| Sebastian D. Cutillo, *Hebrew Short Stories for Beginners (A1)*: Adventure, Food and Cooking, and Travel and Transport editions; plus an A2 volume [S] | A1, A2 | 73 (Food and Cooking), 150 (A2, 30 stories) | not found | Themed series by CEFR level, word lists, comprehension questions |
| Rut Avni, *10 Hebrew-English Short Stories (with audio files, vocabulary lists & verb tables)* (2023) [S] | Beginner to intermediate | 244 | $33.73 at a non-Amazon shop | **Audio and verb tables** (this book has neither) |
| Ruti Yudovich, *Stories in Easy Hebrew* and *Original Stories in Easy Hebrew* [S] | Intermediate to advanced | 237 and about 300 | audiobook $12.99 to $14.94 | A brand with a podcast and audiobooks. Amazon shows it as "(Hebrew Edition)". |
| Sol Haim Zada, *Evening in Tel Aviv 2: Hebrew Bilingual Short Story for Beginners* (Feb 2026) [S] | Beginner | 164 | not found | One longer story in a series |
| Sharon Asher, *A School Day: a short easy-to-read Hebrew story for beginners* [S] | A1 | 36 | $11.95 | Full niqqud, translation and transliteration after each section |
| Aron Levin, *Hebrew Short Stories: Dual Language Hebrew-English, Interlinear & Parallel Text* (2020) [S] | Intermediate | 384 | $53 to $120 at non-Amazon shops | Word-by-word interlinear text |
| Julia Kuznetsova, *Short Stories in Colloquial Hebrew* [S] | Intermediate | not found | not found | Colloquial Hebrew |
| LingoXpress, *20 Short Stories in Hebrew for Beginners* (2024) [S] | Beginner | 28 (eBook) | $1.99 eBook | Very short, eBook only |

**Lingo Mastery:** no Hebrew title from Lingo Mastery turned up in search. [S] Their short-story readers for other languages (about 20 stories, each with a summary, a word list and multiple-choice questions with answers) set the format that many of the books above copy. [K]

**Typical paperback prices** for independent learner readers of this kind are $8.99 to $14.99. [K, not checked today]

**What reviewers praise and what they miss:**
- A Hebrew short-story book was called "not for beginners - no nikud vowels". Another reviewer could not use a book to practise reading because it had no niqqud. [S]
- Learners complain when Hebrew is printed without niqqud where a word can be read two ways. [S]
- Books that give only transliteration and no Hebrew letters get bad reviews ("No Hebrew text, just transliteration"). [S]
- Full niqqud is praised in beginner readers because it builds confidence. [S]
- In reviews of short-story readers for other languages, people praise: stories short enough to finish, a word list right after each story, a parallel translation and an answer key. They complain about: stiff or machine-translated text and typos, childish topics for adults, no audio, questions with no answers, and broken Kindle formatting for non-Latin scripts. [K]

**What makes this book different** (only things the book really does):
1. **Every story twice.** First with full niqqud, then the same story without vowels, in standard Israeli full spelling. That answers both complaints above: beginners need the vowels, and real reading needs practice without them. None of the books above is described as doing this for every story.
2. **Real adult life in Israel.** A doctor at the kupat holim, the Friday market and Friday-night dinner, a bus ride, a new apartment, a first day at work, paperwork at the bank, a new neighbour, a trip to the Dead Sea. No children's topics.
3. **Graded by tense.** Level 1 is the present tense (A1), level 2 the past (A2), level 3 the future and mixed tenses (A2 to B1).
4. **Everything a self-learner needs.** An English translation, a word list with transliteration for each story, 60 questions in Hebrew with all the answers at the back, and an alphabetical Hebrew-English word list (207 entries) that gives the story number for each word.
5. **Short enough to finish.** 70 pages, against 136 to 384 for most of the books above.

**What the book does not have, so the listing must not claim it:** audio, verb tables, grammar explanations, exercises beyond the four questions per story, or lessons on the alphabet. It also has no native-speaker review yet; that is item 1 of section 1.

## 3. The listing (copy and paste into KDP)

**Language:** English. See "Book language" below.

**Book title:** `Easy Hebrew Stories`

**Subtitle:** `Real life in Israel, for adult learners`

KDP checks that the title and subtitle match the cover, so they are exactly the words on the front cover and the title page. Put the selling points in the description and keywords, not in the subtitle.

**Series:** leave empty for now. It can be added when a second volume exists (see section 8).

**Edition number:** leave empty.

**Author:** the name the parent chooses (see section 1). Add no other contributors.

**Description** (paste into the description box; about 200 words; it uses only HTML that KDP accepts):

```html
<b>Start reading real Hebrew stories as soon as you know the letters.</b><br><br>
<i>Easy Hebrew Stories</i> is a graded reader for English-speaking adults. Its fifteen short stories follow everyday life in Israel: a morning coffee, asking the way on the bus, the Friday market, a visit to the doctor, a first day at work, paperwork at the bank and a hot day at the Dead Sea.<br><br>
<b>Every story twice.</b> First you read it with full vowels (niqqud), which help you sound out each word. Then you read the same story without vowels, the way Israelis write every day. Story by story, reading without the dots gets easier.<br><br>
<b>With every story:</b>
<ul>
<li>the story with vowels</li>
<li>the same story without vowels</li>
<li>an English translation</li>
<li>a word list with transliteration</li>
<li>four questions in Hebrew</li>
</ul>
<b>Three levels:</b>
<ul>
<li>Level 1 (A1): present tense</li>
<li>Level 2 (A2): past tense</li>
<li>Level 3 (A2 to B1): future and mixed tenses</li>
</ul>
At the back you will find the answers to all 60 questions and a Hebrew-English word list of more than 200 words, in alphabetical order, with the number of the story where each word appears.<br><br>
For self-study, for ulpan students, and for anyone getting ready to live in, work in or visit Israel. You need to know the Hebrew alphabet; this book does not teach it.
```

The last sentence is there on purpose: it stops people who cannot read the letters yet from buying the book and leaving a bad review.

**Keywords** (7 boxes, at most 50 characters each, no brand names):
1. `hebrew graded reader for adult beginners`
2. `learn modern hebrew with short stories`
3. `hebrew with nikud and without niqqud vowels`
4. `israeli hebrew reading practice a1 a2 b1`
5. `hebrew english bilingual parallel text`
6. `ulpan aliyah olim hebrew study book`
7. `ivrit easy reading comprehension questions`

**Categories** (KDP allows 3). The names are from knowledge. KDP's category picker is the authority, so if a name differs there, choose the closest match.
1. Reference > Foreign Language Study & Reference > Instruction > Hebrew. This is where buyers look for Hebrew learning books.
2. Literature & Fiction > Short Stories & Anthologies > Short Stories. The book really is 15 original short stories, and few learner books compete here.
3. Travel > Middle East > Israel. The stories are about daily life in Israel, for people who are moving there or visiting. This is the least certain of the three. If it feels like a stretch in the picker, use Reference > Words, Language & Grammar > Reading Skills instead.

**Primary marketplace:** Amazon.com.

**Reading age:** if the list offers 18+, set the minimum to 18+ and leave the maximum empty. Otherwise leave both empty; that field is meant for children's and teen books, and an empty field reads as adult.

**Sexually explicit images or title:** No.

**Low-content book:** No (leave unchecked). **Large print:** No.

### Book language: why English

- KDP's rule for books in more than one language, as quoted in search results, is to choose the language that makes up most of the content. KDP may reject a file if less than half of it is in the chosen language.
- This book is close to half and half. A count of the interior PDF on 15 Dec 2026 found 54% Latin letters (English and transliteration) and 46% Hebrew letters. Counted in words, Hebrew is ahead, because every story is printed twice.
- Everything that tells the reader what to do is in English: the instructions, the headings, the translations and the meanings in the word lists. The buyer is an English speaker, and the book opens and reads left to right like an English book (front cover on the right of the spine).
- If Hebrew were chosen, KDP would ask for a reading direction and check that the files match it. Amazon.com also shows Hebrew-language books with "(Hebrew Edition)" after the title, as it does for the Yudovich book. That tells an English-speaking buyer the wrong thing.
- **Choose English.** If KDP's review rejects the book because of the language, the fallback is: language Hebrew, reading direction **left to right**, with the same files.

## 4. Price and royalty

**Printing cost** (Amazon.com, paperback, black ink, white paper, regular trim up to 6.12 x 9 in, which includes 6 x 9):

> printing cost = fixed cost per book + (pages x cost per page)
> - 24 to 110 pages: fixed $2.30, no per-page charge. For this book: $2.30 + 70 x $0.00 = **$2.30**
> - 110 to 828 pages, for comparison: $1.00 + pages x $0.012

Source: KDP's printing-cost help page as quoted in a web search on 15 Dec 2026 (the page itself could not be opened from here). The same figures match the assistant's own knowledge, which gives the range as 24 to 108 pages. 70 pages is inside the fixed-cost range either way. KDP shows the real printing cost on the pricing page; if it is not $2.30, redo the sums below.

**Royalty** = royalty rate x list price - printing cost.

**Important change since June 10, 2025:** on Amazon.com a paperback earns 60% only at a list price of **$9.99 or more**. Below that it earns 50% (KDP royalty help page, as quoted in search results). So the 60% figure for $8.99 is shown because it was asked for, but KDP will not pay it.

Exchange rate used: **$1 = ₪3.35.** The Bank of Israel representative rate was ₪3.38 on 25 Nov 2026, and press reports gave ₪3.29 to ₪3.32 later in November. Check boi.org.il on the day.

| List price (Amazon.com) | 60% of price | minus printing | Royalty at 60% | in ₪ | Rate KDP really pays | Real royalty | in ₪ |
|---|---|---|---|---|---|---|---|
| $8.99 | $5.39 | $2.30 | $3.09 | ₪10.36 | 50% | **$2.20** | ₪7.35 |
| **$9.99** | $5.99 | $2.30 | **$3.69** | **₪12.37** | 60% | **$3.69** | ₪12.37 |
| $11.99 | $7.19 | $2.30 | $4.89 | ₪16.39 | 60% | **$4.89** | ₪16.39 |

**Recommendation: $9.99.**
- It is the lowest price that earns 60% on Amazon.com. Compared with $8.99, the buyer pays $1.00 more and the publisher gets $1.49 more per copy, which is 68% more.
- $11.99 earns $1.20 more per copy, but this book has 70 pages and most competitors have 136 to 244. A price under $10 helps a new book with no reviews get its first sales. The price can be raised later; a change takes effect within about 72 hours.

**Other money facts:**
- **US tax withheld:** if the parent is not a US person and claims the US-Israel tax treaty in the KDP tax interview, KDP normally keeps 10% of royalties from Amazon.com instead of 30% (from knowledge; the tax interview shows the real rate). At $9.99 that leaves about $3.32 (₪11.14) per copy. Royalties are also income in Israel; ask an accountant how to report them.
- **Expanded Distribution** (other bookshops and libraries) pays 40%: about $1.70 per copy at $9.99. It is optional; leave it off at launch and turn it on later if wanted.
- **Other Amazon stores** (UK, Germany and others) have their own price levels for 60%. KDP shows the rate on each row of the pricing table. Raise any store that shows 50% to the lowest price that shows 60%.
- **What to expect:** at $9.99 on Amazon.com, 5 copies a month bring about $18 (₪62) before tax, 20 copies about $74 (₪248) and 50 copies about $185 (₪619). A new self-published learner book with no promotion often sells only a few copies a month. Reviews, a second volume and telling ulpan teachers and learner groups about it are what make the numbers grow. [K]
- **Author copies** cost the printing price ($2.30) plus shipping and tax. They can be sold in person, for example to an ulpan class.

## 5. Upload checklist for the parent

The parent is the account holder and publisher of record. KDP accounts are for adults, so the parent's legal name goes in the account and the tax form. The author name on the book can be different.

1. **Create the KDP account.** Go to kdp.amazon.com and sign in with an Amazon account (or create one). Use an email address and password that only the parent controls.
2. **Account details.** Fill in the author/publisher information (legal name and address).
3. **Getting paid.** Add a bank account. KDP lists the payment methods it offers for an Israeli bank account. Choose direct deposit (EFT) if it is offered; otherwise choose wire transfer, which can have bank fees and a minimum amount. Royalties are paid about 60 days after the end of the month in which the books sold.
4. **Tax interview, as the publisher.** Answer as an individual, in the parent's own name.
   - Not a US citizen or US resident: the form is **W-8BEN**. Enter the country of residence (Israel), the Israeli ID number as the foreign tax number, and claim the treaty benefit, which should show 10% for book royalties.
   - US citizen or green-card holder (including dual citizens): the form is **W-9**, with a US Social Security number. KDP then withholds nothing, but the income goes on the US tax return.
   - Sign electronically, and finish the interview before publishing. Without a treaty claim, KDP withholds 30%.
5. **Create the book.** Bookshelf > Create > **Paperback**.
6. **Page 1, Paperback Details.** Copy everything from section 3: language English, title, subtitle, author name, description, the copyright option "I own the copyright and I hold the necessary publishing rights" (the book is original and not public domain), primary audience and reading age, primary marketplace Amazon.com, 3 categories, 7 keywords, low-content No. Leave the publication date empty. Click "Save and Continue".
7. **Page 2, Paperback Content.**
   - **ISBN:** "Get a free KDP ISBN". The imprint then reads "Independently published". This ISBN can only be used for this book on KDP, which is fine.
   - **Print options:** black and white interior, **white paper**; trim size **6 x 9 in** (15.24 x 22.86 cm); bleed **No bleed**; cover finish glossy or matte (both are fine; glossy makes the orange look brighter). If KDP asks for a reading direction, choose **left to right**.
   - **Manuscript:** upload `out/easy-hebrew-stories-interior.pdf`.
   - **Book cover:** choose "Upload a cover you already have (print-ready PDF only)" and upload `out/cover-paperback.pdf`. Leave the box "My cover includes a barcode" **unchecked**; KDP prints the barcode in the white box on the back.
   - **AI-generated content: answer Yes,** and answer honestly. The text, the English translations and the cover were made with AI tools and reviewed by a person.
     - **Texts:** AI-generated, **entire work**. Choose "with extensive editing" only if a person really rewrote parts, for example after the native speaker's check. If the person read and approved it without real changes, choose "with minimal or no editing".
     - **Images:** the only image is the cover. Its typography and shapes were designed and drawn with AI tools, so answer AI-generated, entire work, with the editing level that is true.
     - **Translations:** the English translations of the stories were written with AI tools: **some sections**.
     - If KDP asks which tool was used, name it (for example "Claude (Anthropic)"). By KDP's rules, content that AI produced counts as AI-generated even after a person edits it. The answers are not shown to buyers.
   - **Launch Previewer.** Look at every page. There should be no errors about margins, fonts or page size. Approve it.
   - **Summary:** the printing cost for Amazon.com should be **$2.30**. Click "Save and Continue".
8. **Page 3, Rights & Pricing.**
   - **Territories:** all territories (worldwide rights).
   - **Primary marketplace:** Amazon.com. **List price: $9.99.** Check that it shows 60% and a royalty of $3.69.
   - Check every other marketplace row and raise any that shows 50% (see section 4).
   - **Expanded Distribution:** off for now.
   - **Do not click "Publish" yet.**
9. **Order a proof copy before publishing.** Use the "Request printed proofs" link on the Content page or the Bookshelf. You pay the printing cost plus shipping; up to 5 copies per order. Proofs have a "Not for Resale" band on the cover. Choose an Amazon store that ships to Israel (Amazon.com usually does), or send it to an address abroad. Allow 2 to 4 weeks.
10. **Check the proof** with the list in section 6. If something is wrong, fix the source files, rebuild (`node build.cjs`, then `node cover/cover.cjs`), upload the new PDFs and order a new proof.
11. **Publish.** Return to Rights & Pricing and click "Publish Your Paperback Book". KDP's review takes up to 72 hours. The book then appears on Amazon; "Look Inside" can take a few days longer.
12. **After publishing.** Find the book on Amazon.com and check the title, price, description and categories. Order one copy as a buyer would to see what customers get. Optionally, create an author page at Amazon Author Central under the chosen author name.

## 6. What to check on the proof copy

**Cover**
- The colours look right: the orange should not look brown, and the yellow should not look pale.
- The text is sharp, and nothing important is cut off at the edges.
- The spine has no text (correct for 70 pages). The edge of the spine may wrap slightly onto the front or back; a small shift is normal for KDP.
- The barcode is printed inside the white box on the back and covers no text.
- The front shows the same title and subtitle as the KDP listing.

**Hebrew**
- The vowel dots are clear and complete, including the small ones: dagesh, the dot on shin and sin, hiriq and the vowels under final letters. Check the smallest Hebrew too, in the word lists and on the answer pages.
- No vowel marks touch the line above or below.
- The "without vowels" pages have no stray vowel marks.
- On left-hand pages the Hebrew lines start next to the spine. Check that the start of each line is easy to read when the book lies open.

**Pages**
- All 70 pages are there, in order. Page 70 is blank on purpose.
- The page numbers match the contents page. Open three stories and check that each starts on the page the contents gives.
- Thirteen pages were printed slightly smaller to fit (90 to 98% size). Check that they are still easy to read, especially pages 13, 19, 32 and 35 (English and word-list pages) and pages 46 and 54 (level 3 stories with vowels).
- In three stories, the answers at the back match the questions.
- In the word list, check a few entries: alphabetical order and the right story number.
- The copyright page shows the year 2026 and the name decided in section 1, or no name.
- The text is black, not grey, and the paper is white.
- The size feels right for an adult beginner: hold the book at normal reading distance and read a story aloud.

## 7. Kindle eBook: paperback only for now

KDP's own help pages disagree. In search results, one KDP page says eBooks are supported in Arabic, Hebrew and Persian, and another says that publishing eBooks in Hebrew and Yiddish "isn't currently available". Kindle for Web does not show right-to-left languages, and X-Ray, Word Wise and page numbers do not work for them. On top of that, this book's value is its page layout: the vowelled story on one page, the plain story on another, and word tables. A reflowable eBook would break that, and niqqud display differs between Kindle devices and fonts.

**Decision: publish the paperback only for now.** Later, if wanted: make a separate EPUB build, test it in Kindle Previewer on several devices, and check the Kindle language list in the KDP dashboard before planning an eBook.

## 8. Next books (same build, new content)

Each one reuses `build.cjs`, `cover/cover.cjs` and the same JSON format and text checks. Only `book.json`, `stories/*.json` and the cover's colour and text change.

1. **Easy Hebrew Stories 2** (15 new stories, A2 to B1). Readers who finish book 1 look for the next step, and Amazon shows books in a series together. With book 2, set the KDP series name to "Easy Hebrew Stories" for both books. It can teach what book 1 does not: verb groups (binyanim), word pairs (smikhut) and longer dialogues. The lowest-risk second book.
2. **Hebrew for Travellers: Easy Stories for Your Trip to Israel.** One trip in stories: airport, taxi, hotel, restaurant, Shabbat, the beach, Jerusalem's Old City, the pharmacy. After each story, a box of 10 phrases to say, with transliteration. It reaches a different and larger group of buyers, tourists and people on short programmes, who search for "Hebrew phrasebook" and "Israel travel" rather than "graded reader".
3. **Easy Hebrew Stories for Teens** (ages 13 to 17). School, friends, a youth movement, a phone that dies, a summer trip, a class project, with a larger font. Jewish day schools and supplementary Hebrew schools abroad need readers that are not childish but are not about banks and rent either. KDP's reading-age field would be set to 13 to 17.

## 9. Sources and limits of this research

- Firecrawl had no credits on 15 Dec 2026, so no paid Firecrawl calls were made. The build machine's network does not reach kdp.amazon.com or amazon.com, so those pages could not be opened directly. Facts marked [S] come from web search results that quote these pages. Facts marked [K] come from the assistant's own knowledge. Before publishing, confirm in the KDP dashboard: the printing cost ($2.30), the 60% rate at $9.99, the category names and the Kindle language list.
- KDP help: [paperback royalty](https://kdp.amazon.com/en_US/help/topic/G201834330), [printing cost](https://kdp.amazon.com/en_US/help/topic/G201834340), [Hebrew and right-to-left books](https://kdp.amazon.com/en_US/help/topic/GML3FXP998V8WS4U), [supported languages](https://kdp.amazon.com/en_US/help/topic/G200673300), [language selection](https://kdp.amazon.com/en_US/help/topic/G202124410), [content guidelines and AI](https://kdp.amazon.com/en_US/help/topic/G200672390), [metadata guidelines](https://kdp.amazon.com/en_US/help/topic/G201097560)
- AI disclosure: [Publishers Weekly](https://www.publishersweekly.com/pw/by-topic/digital/content-and-e-books/article/93122-amazon-issues-new-ai-guidelines-for-its-kdp-platform.html), [publishing.co.uk guide](https://www.publishing.co.uk/guides/kdp-ai-content-disclosure/)
- Competing books: [Mengioglu](https://www.amazon.com/Hebrew-Short-Stories-Beginners-English-Hebrew/dp/B0FM8QVYNV), [Cutillo A1 Adventure](https://www.amazon.com/Hebrew-Short-Stories-Beginners-Skill/dp/B0G6KK29B3), [Cutillo A1 Food and Cooking](https://www.amazon.com/Hebrew-Short-Stories-Beginners-Skill/dp/B0FN4NK5ZK), [Cutillo A2](https://www.amazon.com/Hebrew-Short-Stories-Beginners-Skill/dp/B0DR62YFZ5), [Avni](https://www.amazon.com/10-Hebrew-English-Short-Stories-vocabulary/dp/B0CFCZF4PF) and [its price at another shop](https://ebocreations.com/products/10-hebrew-english-short-stories-with-audio-files-vocabulary-lists-verb-tables-paperback), [Yudovich on Amazon](https://www.amazon.com/dp/1733481249) and [on Goodreads](https://www.goodreads.com/book/show/201635836), [Haim Zada](https://www.amazon.com/Evening-Tel-Aviv-Bilingual-Beginners/dp/B0GN27SLLH), [Asher](https://www.booksamillion.com/p/Sharon-Asher/9781951462178), [Levin](https://www.amazon.com/Hebrew-Short-Stories-Hebrew-English-Interlinear/dp/1952161002) and [its price at another shop](https://readings.com.au/product/9781952161001/hebrew-short-stories--aron-levin--2020--9781952161001), [Kuznetsova](https://blackwells.co.uk/bookshop/product/Short-stories-in-colloquial-Hebrew-engaging-reader-for-the-intermediate-learners-by-Kuznetsova-Julia/9780368332012), [LingoXpress](https://books.apple.com/us/book/id6502792816)
- Reviews: [a Hebrew short-story book on a site that mirrors Amazon](https://www.desertcart.com.cy/products/224023128), [Goodreads: Colloquial Hebrew](https://www.goodreads.com/book/show/22467139-colloquial-hebrew-ebook-and-mp3-pack), [Goodreads: a Hebrew course book](https://www.goodreads.com/book/show/19261333)
- Exchange rate: [Bank of Israel](https://www.boi.org.il/en/economic-roles/financial-markets/exchange-rates/), [JFeed, late November 2026](https://www.jfeed.com/business-and-economy/shekel-weakens-against-dollar-euro)
