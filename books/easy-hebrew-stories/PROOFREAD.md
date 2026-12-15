# Proofreading log: Easy Hebrew Stories

Date: 2026-12-15. Scope: all 15 stories in `stories/*.json`, every field: titles, vowelled text (`voc`), plain text (`plain`), English (`en`), word lists (`he`, `tr`, `en`), questions and answers. Also the two Hebrew lines in `build.cjs` (the cover line סִפּוּרִים בְּעִבְרִית קַלָּה and the בֹּקֶר / בוקר example).

Coverage: 152 paragraphs, 1,485 vowelled words, 207 word-list entries, 60 questions and answers.

## Result in one line

No errors were found in the Hebrew text, the niqqud or the plain spelling. Two transliterations in the word lists did not follow the book's own convention and were corrected. Ten points are listed below for a native speaker to decide. None of them is an error; each is a choice of style or standard.

## Fixes made

| # | Story | Field | Before | After | Reason |
|---|---|---|---|---|---|
| 1 | 2, "On the Bus" | word list, `tr` of מַגִּיעַ | `magia` | `magi'a` | The book marks a sounded ע between vowels with an apostrophe. The same ending in the same list is `linso'a` (לִנְסֹעַ), and elsewhere `moda'a`, `mirpa'a`, `ta'im`. |
| 2 | 15, "A Letter to Grandma" | word list, `tr` of כְּשֶׁהִגַּעְתִּי | `kshe-higati` | `kshe-higa'ti` | Same convention for ע before a consonant: `tit'am` (תִּטְעַם), `nas'u` (נָסְעוּ), `kim'at` (כִּמְעַט), `mis'ada` (מִסְעָדָה). |

Files changed: `stories/02-05.json` (one line), `stories/11-15.json` (one line). No Hebrew letter or vowel was changed.

## What was checked, and how

Every story was read in full: vowelled text against plain text, Hebrew against English, word list against story, questions against story. Scripted checks were added on top of that reading, so nothing depended on the eye alone (scripts in the scratchpad, not in the book folder):

1. **Shin and sin dots.** All 337 word tokens containing ש have exactly one dot. The 22 sin words are all correct: עֶשְׂרִים, עֶשְׂרֵה, עֲשָׂרָה, שָׂם / שָׂמָה ("put"), שַׂקִּית, שַׂקִּיּוֹת, שָׂרָה, חִפֵּשׂ, מְחַפֶּשֶׂת, חִפְּשָׂה, שׂוֹחֶה, מִשְׂרָד, נַעֲשֶׂה, עוֹשֶׂה, יִשְׂרָאֵל, בְּשִׂמְחָה. Note that לְחַפֵּשׂ ("to look for") is written with sin, unlike חֹפֶשׁ ("holiday").
2. **No bare letters.** Every consonant carries a vowel or shva, or is a silent letter: quiescent alef as in כָּאן, זֹאת, רִאשׁוֹן, מוֹצֵאת, or a final letter. No vav or yod is left unmarked inside a word. Final kaf always has shva or qamats.
3. **Mappiq** is present on every feminine suffix: שֶׁלָּהּ, אוֹתָהּ, בָּהּ, לָהּ, בַּעֲלָהּ, לְעַצְמָהּ.
4. **Dagesh.** Word-initial ב, ג, ד, כ, פ, ת all have dagesh, except פָלָאפֶל / הַפָלָאפֶל, where the plain פ is deliberate: /f/ in a loanword. Dagesh after the definite article and after מִ, שֶׁ is correct. The flagged cases are all standard: עַגְבָנִיָּה (soft ב), הַבַּיְתָה, and the ת of נֶהֶנְתָה (like הָיְתָה, עָשְׂתָה).
5. **Conjunction vav.** וּ before ב, מ, פ and before shva in every case (וּבְתוֹךְ, וּמִרְפֶּסֶת, וּשְׁנֵי...). וַ before hataf patah (וַאֲנִי). וָחֵצִי and וָרֶבַע in clock times are the traditional, standard forms.
6. **Same word, two vocalisations.** Every case is a genuine homograph or a construct form: אַתְּ / אֶת, רוֹצָה / רוֹצֶה, שְׁמוֹנָה / שְׁמוֹנֶה, שֶׁלָּךְ / שֶׁלְּךָ, חֹדֶשׁ / חָדָשׁ, חֹם / חַם, שֵׁנָה / שָׁנָה, יֵרֵד / יָרַד, עֶשְׂרֵה / עֲשָׂרָה, and שְׁלִיחַ / שָׁלִיחַ (see below).
7. **Plain text = same words in full spelling.** Each plain word was compared with a rule-based conversion of its vowelled twin. All 114 differences were reviewed by hand, and every plain form is the standard full spelling: ליד, הבית, עם, עכשיו, הנה, ממול, מתחת, הגיע, היה, הייתה, פירות, שינה, טלוויזיה, דווקא, מצוין, מצוינת, אוזניות, עליי, אליי, אלייך, ירושלים, מים, טריים, דניאל. The text follows the Academy's 2017 rules throughout, for example אישה, אימא, הכול, מאוד, חודשים. The one exception is צהריים (item 1 below).
8. **Punctuation** is identical in the vowelled and plain versions of every paragraph. Quotation marks are balanced. Each paragraph has the same number of sentences in Hebrew and English.
9. **English against Hebrew.** All 152 paragraphs and 15 titles were read side by side. The translations are faithful; free renderings such as "the man behind the counter" for הַמּוֹכֵר, or "I left the food" for שָׁכַחְתִּי אֶת הָאֹכֶל, keep the meaning.
10. **Word lists.** Every entry occurs in its story, as written or in dictionary form (מְלָפְפוֹן for מְלָפְפוֹנִים, קֻפַּת חוֹלִים for קֻפַּת הַחוֹלִים). Niqqud, glosses and the "(he)", "(she)", "(m.)", "(f.)" labels match the form in the story.
11. **Questions and answers.** All 60 are answered by the story text. Words that appear only in questions or answers (לאן, איזה, עוזרת, איחרה, כשהגיעה, נשארים, ושותים...) are in standard full spelling.
12. **Numbers and gender.** עֶשְׂרִים וּשְׁמוֹנָה שְׁקָלִים; מִסְפָּר חָמֵשׁ and מִסְפָּר שְׁמוֹנֶה (bus numbers use the counting form); בֶּן שֵׁשׁ עֶשְׂרֵה; בַּת שְׁלוֹשִׁים; עֲשָׂרָה אֲנָשִׁים; אַרְבַּע שַׂקִּיּוֹת; שְׁלוֹשָׁה חֳדָשִׁים; שִׁבְעִים וּשְׁתַּיִם; אַרְבָּעִים וְאַחַת; אַחַת עֶשְׂרֵה; שָׁלוֹשׁ מִלִּים. All correct.
13. **Israeli everyday details.** These are all right: Sunday is a working day; the Friday market and "שַׁבַּת שָׁלוֹם"; Friday dinner with challah, chicken soup and skhug; kupat holim and making a תּוֹר; the Dead Sea about two hours from Tel Aviv at 40 degrees; a 50-shekel note; a café bill of 28 shekels; tomatoes at 8 shekels a kilo; "דִּירַת שְׁנֵי חֲדָרִים" counted the Israeli way; a friends' group chat; taking a number at the bank, then teudat zehut and a letter from the employer; ulpan.

### Checked and deliberately not changed

- **שְׁלִיחַ פִּיצָה (story 12, paragraph 8).** The task brief cited "שָׁלִיחַ not שְׁלִיחַ" as an example. Here the word is in construct state (smikhut), "a pizza's courier". The construct of שָׁלִיחַ is שְׁלִיחַ, just as פָּקִיד becomes פְּקִיד בַּנְק (compare שְׁלִיחַ צִבּוּר). So שְׁלִיחַ פִּיצָה is correct. The word list correctly gives the absolute form שָׁלִיחַ. Changing the text to שָׁלִיחַ פִּיצָה would introduce an error.
- **חוּמוּס (stories 11 and 15).** This is the usual dictionary vocalisation of the loanword.
- **הַפָלָאפֶל, פָלָאפֶל (story 8).** There is no dagesh in the פ, so learners read /f/, as Israelis say it.

## For a native speaker to check

None of these is a clear error, so none was changed. The first two are about which standard the book follows. The rest are about style and naturalness.

1. **צהריים or צוהריים (plain text of story 9, paragraph 8 "בצהריים", and story 11, paragraph 2 "ארוחת צהריים").** The Academy's 2017 full-spelling rules give צוהריים, along with אונייה, תוכנית and יוזמה. The book otherwise follows those rules strictly (אימא, הייתה, עליי), so צהריים is the one inconsistency. However, everyday Israeli print and signs mostly still write צהריים, and the book promises "the way Israelis write it". Choose one and apply it in both places. The vowelled form בַּצָּהֳרַיִם / צָהֳרַיִם stays as it is either way.
2. **מַזְגָן or מַזְגָּן (story 6, paragraph 6, and the word list).** By the general rule, ג after a silent shva takes dagesh (מַזְגָּן). Dictionaries differ (one gives singular מַזְגָן but plural מַזְגָּנִים). The pronunciation is the same either way.
3. **"רֶבַע שָׁעָה מְאֻחָר" (story 9, paragraph 4).** This is understandable and heard in speech, but "רֶבַע שָׁעָה בְּאִחוּר" or "בְּאִחוּר שֶׁל רֶבַע שָׁעָה" may sound more natural. If it changes, also update the plain text and the word-list entry מְאֻחָר (me'ukhar, "late"). The story already teaches אִחוּר.
4. **"וְשָׁמְעָה אֶת הַלֵּב" (story 7, paragraph 6).** "וְהִקְשִׁיבָה לַלֵּב" or "וּבָדְקָה אֶת הַלֵּב" may be the more natural way to say "listened to his heart".
5. **"וְזֶה אָח שֶׁלִּי" (story 4, paragraph 4).** This is natural spoken Hebrew in dialogue. The normative form is "וְזֶה אָחִי" or "וְזֶה הָאָח שֶׁלִּי". Keep it if the goal is real speech.
6. **Title of story 9, "יוֹם רִאשׁוֹן בָּעֲבוֹדָה".** This can also be read as "Sunday at work". The intended reading, "first day", is common in titles (compare "יוֹם רִאשׁוֹן בַּגַּן"), and the first sentence says הַיּוֹם הָרִאשׁוֹן. Confirm it reads well. The alternative would be "הַיּוֹם הָרִאשׁוֹן בָּעֲבוֹדָה".
7. **Word list of story 12.** The list gives שָׁלִיחַ while the story has שְׁלִיחַ פִּיצָה. Both are correct, but a learner may wonder why the vowels differ. One option is to change the entry to "שְׁלִיחַ פִּיצָה / shli'akh pitsa / pizza delivery person", so it matches what they read.
8. **Story 2, paragraph 5.** The older woman says "גַּם אֲנִי יוֹרֶדֶת כָּאן" right after Noa has boarded. This reads fine if the bus is still at the stop, or has reached the next one. Confirm it does not confuse.
9. **Story 6.** The rent is 4,000 shekels a month for a two-room flat near the Jerusalem shuk, offered as "not expensive". This is plausible but at the low end for 2026. Adjust only if it would strike Israeli readers as unrealistic. The number appears once, in paragraph 2.
10. **Transliteration style.** The system is consistent now, but an expert may prefer different choices for a few entries: `en be'ad ma` (some write `ein`), `le-yad` (often `leyad`) and `bet kafe` (often `beit kafe`). These are style choices, not errors.

## Build

`node build.cjs` exits 0. Output: text checks ok; KDP checks ok (6 x 9 in, 2 fonts embedded, 70 pages).

- The 69 content pages are unchanged from before the proofread. The same five stories (11 to 15) use split English and word pages, and the same 13 sections are shrunk by the same amounts (no new shrinking, nothing below the minimum).
- During this pass, another step of the workflow changed `build.cjs`. It added a trailing blank page so the PDF's page count is even, matching what KDP prints. That is why the PDF now has 70 pages; it is not caused by the proofreading edits. `build.cjs` was not edited in this pass.
- The two corrected transliterations show in the rebuilt PDF on the story 2 and story 15 word pages and in the word list at the back.
