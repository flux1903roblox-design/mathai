# Madregot (מדרגות): internal evidence from the repository and the live service, as of 1 December 2026

Scope and method. Everything below comes from three places only: the repository at `/home/user/mathai` (branch `claude/software-improvement-92s9ze`, last commit `0b573b1`, 30 Nov 2026, 470 commits), the earlier session notes in the scratchpad (`/tmp/claude-0/-home-user-mathai/57543833-d78c-5819-be1d-0302cd9d61ed/scratchpad`, called "scratchpad" below; these files are NOT in git and can be lost), and read-only checks of the live service on 1 Dec 2026: the production D1 database `madregot` (id `8a87312e-0ad6-4ab5-8531-cdd52ece39ed`, EU jurisdiction, created 16 Nov 2026) and plain GET requests to `https://madregot-api.flux1903roblox.workers.dev`. Database queries were SELECT-only and returned aggregate counts only; no e-mail address, name or other personal value was read. No web search was used. "Unknown" means the fact is not in these sources.

Headline facts, so the reader does not have to hunt for them:
- Real users: none. Production has 0 classes, 0 students, 0 accounts, 0 answers, 0 orders, 0 payments.
- Waitlist: 0 sign-ups, and the live sign-up form is closed (the page says "the list will open soon"), so the zero says nothing yet about demand.
- Payments: switched off. AI tutor on the live server: switched off. E-mail sending: not configured.
- Not in the App Store or Google Play. No lawyer review, no teacher review, no pilot, no real-model evaluation of the AI tutor.
- The "8.25 out of 10" is the mean of four AI judges on four lenses (maths, learning, student, classroom). The market and buyers lenses were last scored 4.5 each (round 2) and were not judged again.

## 1. What is built (content, student loop, diagnosis, mission, Exam Rescue, teacher and parent features, AI tutor, languages, platforms)

### Takeaway
A large, heavily tested Hebrew practice web app for grades 7–8 exists and is live at a `workers.dev` address: 105 stairs in 21 topics mapped to the Ministry's hours, code-graded exercises, 311 named mistakes, daily mission, streak, Exam Rescue, a teacher dashboard and parent summaries. It is a browser app / PWA only; store wrappers are prepared but not submitted, Arabic is built in part and switched off, and the AI tutor is off on the live server.

### Cited Findings
- Product definition: "daily adaptive practice for the middle-school curriculum, with an AI tutor beside every question"; users are grade 7–8 students in Israeli schools, class teachers, and solo students. Stack: React + Vite front end, Cloudflare Worker + D1 database, Claude through the Anthropic API. — `madregot/PRODUCT.md`
- Content scope: 21 topics, 105 stairs. By the repo's own generated mapping this is 148 of 150 Ministry teaching hours for grade 7 (99%) and 147 of 147 for grade 8 (100%). The mapping is produced by the project's own code, not by an outside reviewer. — `madregot/PROGRAMME.md`, `madregot/store/counts.json`
- The one unit still partial: 7.10 angles (18 of 20 hours); the stair `angles:8` (measuring with a protractor) was reported missing "two rounds running". — `madregot/PROGRAMME.md`; scratchpad `council4/verdict.md` (fix 6, ruling 8)
- Topics, grade 7: signed numbers, coordinate plane, angles, transformations, algebraic expressions, areas and perimeters, box and prism, data and frequency, equations. Grade 8: ratio and scale, percent, intro to functions, linear function, Pythagoras, circle/cylinder/cone, statistics, congruence, isosceles and similarity, equations and systems, probability, Pythagoras in space. Plus an optional "floor" unit (fractions and decimals) below grade 7. — `madregot/README.md` (section "מה יש באפליקציה")
- Exercises are produced by code generators with exact answers, so there is no fixed exercise count. A lesson is 8 exercises; a stair has five stages (three teaching stages, practice, mastery check); the mastery check is 5 questions without hints, at least 4 right; checks are built so guessing passes under 2% of the time. — `madregot/README.md`, `madregot/PRODUCT.md`
- Size of the item pool as tested: 154,681 generated items were solved independently by an automated checker with 0 wrong answer keys; 4,868 items (3.1%) were not independently solved. — scratchpad `council4/verdict.md`
- Student loop: onboarding questions and an adaptive placement test (up to 18 questions), a Duolingo-style path, first mistake gives a hint and a retry, second mistake shows the answer and the method and the item returns at the end of the lesson. — `madregot/README.md`
- Error diagnosis: the code names 311 mistakes, each with an explanation, a cause and a repair practice; a repaired misconception is verified with two probe questions and one control. — `madregot/docs/POSITIONING.md` (generated block), `madregot/PRODUCT.md`
- Daily mission and streak: one ranked "what next" plan feeds the home map, "today's mission" and Exam Rescue; one lesson a day keeps the streak, Saturdays and holidays do not break it, streak freezes are earned; no hearts, no leaderboard between children. — `madregot/README.md`
- Exam Rescue (מציל המבחנים): the student gives the exam date and pastes the teacher's message; the app parses it on the device, with no server and no AI, and builds a day-by-day or one-evening plan; "no promise of a grade". — `madregot/README.md`
- Challenge track for strong students: three code-graded tasks per topic, working without AI or network. — `madregot/README.md`
- Teacher features: class code, dashboard (who practised, recurring mistakes, weak topics, exam table, help requests), assignments, class practice exam, class report with CSV export, demo class, and a pilot kit of five documents (teacher guide, parent letter, principal approval form, two-week pilot plan, product sheet). — `madregot/README.md`, `madregot/docs/schools/README.md`
- Parent features: a free weekly summary the child shares by WhatsApp or link; in the paid family plan a daily synced summary and an optional Sunday e-mail. — `madregot/PRODUCT.md`
- AI tutor (Claude): explains a mistake, chats about the current exercise, writes new exercises, checks photographed work and exams. Code decides right or wrong; the AI only explains. — `madregot/README.md`, `madregot/PRODUCT.md`
- AI tutor restrictions: in a school class it is off for students until Ministry approval (`MOE_AI_APPROVAL = "none"`); a solo child needs a one-time parent approval (`AI_PARENT_OK = "required"`). — `madregot/SUBSCRIPTION.md` (sections "כיתות של בית ספר", "אישור של הורה")
- AI tutor on the live server today: `/api/health` returned `"ai":false`, `"tutorEval":false`. A commit of 29 Nov 2026 "gate[s] the AI tutor on its evaluation", and no evaluation run exists (`madregot/qa-evidence/tutor-eval` is absent). — live GET `/api/health`, 1 Dec 2026; `git log`; directory listing
- Languages: Hebrew only. Arabic is "built and tested, and it is switched off" behind the build flag `VITE_ARABIC`; the second review found only one grade-7 topic taught in Arabic and no native-speaker review. No grade 9. — `madregot/docs/ARABIC.md`, `madregot/docs/POSITIONING.md`
- Platforms: web app and PWA (offline after one visit, install to home screen). Live address is a Cloudflare `workers.dev` subdomain, not a custom domain. A serverless copy is documented on GitHub Pages. — `madregot/README.md`, `madregot/worker/production.json`
- Stores: wrapper code exists (Android Trusted Web Activity in `store/android`, iPhone Capacitor project in `store/ios`), plus Hebrew listing text and screenshots. The repo states "the code of both apps is ready, the accounts and the submission are the owner's". The live waitlist page says the app is coming "soon" to iPhone and Android and carries no store link. — `madregot/store/README.md`, `madregot/docs/POSITIONING.md`; live GET `/waitlist/`
- Live pages respond: `/`, `/w/`, `/waitlist/`, `/pilot/`, `/mivchan/` all returned HTTP 200 on 1 Dec 2026. — live GET requests
- Test volume: Worker tests 1,071 passed; web unit tests 6,134 passed (20 Nov 2026). — scratchpad `madregot-audit-report.md`
- Open defect that matters for schools: in a class exam the answers and solutions are sent to the student's device and the device reports the grade (P2, "reproduced, open"). — scratchpad `madregot-audit-report.md` (finding S1)

### Inferences
- The build is far ahead of the business: the product surface (student, teacher, parent, billing, privacy, store wrappers) is that of a launched company, while every outward-facing switch is off.
- Coverage figures are self-assessed. They show breadth of content, not that a teacher agrees the content matches what classes do.
- The visual design was replaced three times in nine days (v5 "notebook" and v6 "Duolingo-style" on 22 Nov, v7 "Bevel" on 30 Nov, per `git log`). The last AI review (round 4) judged a commit from before v7, so the current look has had no review at all.

### Gaps
- Whether the GitHub Pages copy is reachable today: not verified (the session's network proxy refused that host).
- Which commit the live server runs: unknown from the sources checked.
- Whether the floor unit's four stairs are inside the 105: not stated clearly.

## 2. Business model and prices

### Takeaway
The model is "practice free for ever, pay for the AI tutor": a family plan at ₪29.90 a month or ₪249 a year, and a class licence at ₪49 per student per year. None of it can be bought today: the paywall is off, the payment provider is set to "manual", legal texts are drafts, and schools cannot be sold the AI licence before Ministry approval.

### Cited Findings
- Free always: lessons, map, missions and the built-in explanations. Only the AI tutor is limited. — `madregot/SUBSCRIPTION.md` (section "בקצרה")
- Family plan price: ₪29.90 per month including VAT (`PRICE_FAMILY_MONTH_AGOROT = "2990"`), ₪249 per year (`PRICE_FAMILY_YEAR_AGOROT = "24900"`). — `madregot/worker/wrangler.toml` lines 86–87; `madregot/SUBSCRIPTION.md` ("מה כבר הוחלט")
- What the family plan gives per day: 30 chat/explain questions, 6 photographed-page checks, 5 sets of new exercises, 2 exam checks (10 a month), up to 3 devices on one shared quota, plus the parents' report. Free tier when the paywall is on: 2 short questions a day on the cheaper model. — `madregot/SUBSCRIPTION.md` (table "מה כל אחד מקבל")
- Billing terms as built: the yearly plan is one payment that does not renew by itself; the monthly plan is a standing order; full refund in the first 14 days, pro-rata refund after that on the yearly plan; cancel in two clicks. — `madregot/SUBSCRIPTION.md` (sections "תשלום", "רשימת בדיקה משפטית")
- Exam pass (family plan for 30 days, one charge): built, but the price is empty on purpose, so it is not sold or shown anywhere. A placeholder of ₪39 was once printed on the landing page "as if decided" and was removed. — `madregot/SUBSCRIPTION.md` (section "חבילת מבחן"); `madregot/worker/wrangler.toml` line 94
- Class licence: ₪49 per student per year including VAT (`PRICE_CLASS_SEAT_YEAR_AGOROT = "4900"`), 10 to 45 seats, one payment, no auto-renewal; a two-week class trial only by the owner's approval. — `madregot/SUBSCRIPTION.md` (section "רישיון כיתה"); `madregot/docs/schools/GEFEN_READINESS.md`
- School classes cannot buy it now: while `MOE_AI_APPROVAL = "none"`, a school class cannot buy a licence, ask for a trial or enter a licence code; only a quote request stays open. Private tutoring groups can. — `madregot/SUBSCRIPTION.md` (section "כיתות של בית ספר")
- The school offer that exists today is a free two-week pilot in one class. — live GET `/pilot/` (headline "פיילוט של שבועיים בכיתה אחת. חינם."); `madregot/docs/POSITIONING.md`
- Payment provider: Grow (משולם) is the Israeli provider "already written and tested" (card, Bit, Apple Pay, Google Pay); the tests use a simulated provider. The setting is `BILLING_PROVIDER = "manual"`: "there is no payment on the site". — `madregot/SUBSCRIPTION.md` (sections "תשלום", "Grow"); `madregot/worker/wrangler.toml` line 103
- With Grow, only the yearly plan, the exam pass and the class licence are sold online on day one; the monthly plan needs Grow to enable a direct-debit API first. — `madregot/SUBSCRIPTION.md` (section "Grow")
- Paywall switch: `AI_PAYWALL = "off"` (default and current). The owner's guide opens with "nothing here has been switched on in the real server". — `madregot/worker/wrangler.toml` line 16; `madregot/SUBSCRIPTION.md` line 5
- Live confirmation: `/api/health` returned `"paywall":false`, `"checkout":false`, `"billing":"manual"`, `"grow":false`, `"email":false`, `"resend":false`. Production tables `orders`, `payments`, `subscriptions`, `billing_events`, `licence_codes`, `licence_requests` each hold 0 rows. — live GET `/api/health` and D1 counts, 1 Dec 2026
- Legal gate: until `LEGAL_APPROVED` equals `TERMS_VERSION`, every legal page shows "draft for legal review" and online payment answers `503 legal_not_ready`. — `madregot/docs/legal/LAWYER_PACKET.md`
- Store apps may not sell: "the sale is only on the website, with no purchase links in the store apps". — `madregot/SUBSCRIPTION.md` (legal checklist, last item)
- "Madregot Plus": a branch `lane-plus` (last commit 17 Nov 2026) renames the family plan "מדרגות פלוס" and sells it on the child's own screen ("buying as in Duolingo", the owner's decision). That branch is NOT merged into the branch that is deployed. — `git branch`, `git merge-base`; `lane-plus:madregot/SUBSCRIPTION.md`
- Still undecided by the owner: per-student or flat class price, the payment provider (Grow, Cardcom, PayPlus or Paddle), the exam-pass price, whether ₪249 a year holds against heavy users, the exchange rate assumed. — `madregot/SUBSCRIPTION.md` (section "שאלות פתוחות")

### Inferences
- Revenue today is zero and cannot be other than zero: no route to pay exists on the live service.
- The only thing that is paid for is the AI tutor, and that is the one component with no real-model test and the one schools are barred from using. The free core (practice and diagnosis) carries the whole value proposition for schools, with no price attached to it.
- No price has been tested on a single parent or school; the figures are settings in a file.

### Gaps
- Willingness to pay: no evidence of any kind in the repository or the database.
- Whether a Grow account or a registered business exists: unknown (the Gefen table lists "registered business" as an owner task).

## 3. Running costs

### Takeaway
Fixed running costs are small and capped: the core practice costs nothing per use, and AI spending has hard daily ceilings (production is set to about $2 a day). The repo has no measured cost per student; its only figures are an unmeasured estimate of about $2.9 a month of AI per typical paying family, which leaves a thin margin on the yearly plan.

### Cited Findings
- Hosting: one Cloudflare Worker serves the app and the API, with one D1 database. The docs describe free-plan limits it is built around: 64 settings per Worker, a 500 MB database (an owner alert at 400 MB), 10 ms of CPU per scheduled run; larger limits need "Workers Paid". No monthly price for hosting is stated. — `madregot/README.md` (line 110, settings table); `madregot/worker/wrangler.toml` lines 171–207
- Current database size: 667,648 bytes (about 0.67 MB). — D1 query metadata, 1 Dec 2026
- AI models and token prices as the repo states them: the paid tutor runs on `claude-sonnet-5-5` at $2 input / $10 output per million tokens; the free taste and "economy" mode run on `claude-haiku-5-5` at $0.10 / $0.50. — `madregot/SUBSCRIPTION.md` ("מה כבר הוחלט"); scratchpad `council2/market/cost_model.txt`
- Estimated cost per AI call (estimate, "not measured: no API key"): explain $0.012–0.03; chat turn $0.008–0.02; photo check $0.03–0.08; exam check $0.07–0.18 (max about $0.40); new exercises $0.02–0.04; cheap-model answer at most $0.002. — scratchpad `council2/market/cost_model.txt`
- Estimated cost per paying family: typical about $2.9 a month, light about $1, heavy capped at $4 and then moved to the cheap model, ending at $4.5–6. — scratchpad `council2/market/cost_model.txt`; `madregot/SUBSCRIPTION.md` (table in "חבילת מבחן")
- Revenue net of 18% VAT: monthly plan ₪25.34 ($8.17 at ₪3.1 per dollar, $6.85 at ₪3.7); yearly plan ₪17.58 a month ($5.67 / $4.75). — same sources
- Gross margin after AI only (before payment fees of about 2–3%, hosting, support, acquisition): typical family 64% / 58% monthly and 49% / 39% yearly; heavy family 45% / 34% monthly and 21% / 5% yearly; extreme family 27% / 12% monthly and −6% / −26% yearly. — scratchpad `council2/market/cost_model.txt`
- Class seat: ₪41.53 net a year = $1.12 a month against an AI cap of $0.8 per seat a month, so 29% margin when a class is at the cap. — same sources
- Spending caps with the paywall off (today's mode): all AI cost stops at `OPEN_DAILY_BUDGET_USD` per day, plus a separate allowance for requests in flight. Template values $25 + $20 (worst day $45). Production values: $2 a day, $1 in flight, $1 per class, $1 per teacher account. When the cap is reached the tutor "rests" for everyone until midnight. — `madregot/SUBSCRIPTION.md` (section "המתג"); `madregot/worker/production.json`
- Caps with the paywall on: free taste stops at $5 a day and 3,000 questions a day in total; class trials at $10 a day; a family at $4 a month and a class at $0.8 per seat a month before "economy" mode; owner alert at $20 a day. — `madregot/SUBSCRIPTION.md` ("תקרות שמגינות על העלות"); `madregot/worker/wrangler.toml` lines 74–78
- The last line of defence is the spending limit in Anthropic's console, which the owner must set by hand. — `madregot/SUBSCRIPTION.md`
- Actual AI spend so far: the production table `ai_spend` has 0 rows. — D1 count, 1 Dec 2026
- Other paid or owner-funded items named: Resend for e-mail (free plan 100 a day is mentioned); the real-model tutor evaluation "about $23"; a paid teacher review "about 2–3 hours per topic"; a lawyer; Ministry catalogue testing paid by the supplier in 20% / 40% / 40% stages, plus an external penetration tester. Amounts for the last three are not stated. — `madregot/README.md`; scratchpad `council4/verdict.md`; `madregot/MADREGOT2.md`; `madregot/docs/schools/GEFEN_READINESS.md`

### Inferences
- The repo contains no projection for 1,000 or 10,000 active students. The following is arithmetic on the repo's own figures, not a repo statement:
  - Practice without AI has no per-use cost in the design (answers are graded on the device or by code), so 1,000 or 10,000 free students add hosting load only. The hosting bill for that load is not given in the repo.
  - With the paywall off, AI cost is bounded by the cap, not by the number of students: at production settings about $3 a day at worst (roughly $90 a month); at template settings $45 a day at worst (roughly $1,350 a month). At $2 a day and $0.01–0.03 per explanation, the whole user base gets on the order of 70–200 explanations a day before the tutor rests. A free AI tutor for 1,000+ students is therefore not fundable at these settings.
  - With the paywall on, the free taste is capped at $5 a day (about $150 a month) whatever the user count.
  - Paying families at the typical estimate: 1,000 families would cost about $2,900 a month in AI against roughly $5,700 (all yearly, ₪3.1) to $8,200 (all monthly) of net revenue; 10,000 families about ten times that. These rest on an estimate the repo itself labels unmeasured.
- The yearly plan, the only family plan that can be sold online on day one, is the weakest on margin, and a heavy user wipes most of it out.

### Gaps
- Measured AI cost per student or per message: none exists. The command that would measure it (`npm run owner -- usage`) needs real usage first.
- Cloudflare's price for the paid plan, store developer fees, lawyer and accountant fees, customer-acquisition cost: not in the repository.

## 4. Validation so far

### Takeaway
No real student, class, teacher or parent has used Madregot, and the project's own documents say so repeatedly. All quality evidence is automated tests and four rounds of AI judges, whose score rose from 4.5 to 8.25 on a narrowing set of lenses; the judges themselves say the missing points can only come from real classes, a real teacher and a real-model test of the tutor.

### Cited Findings
- "No users, testimonials, metrics or school partners yet. Nothing of the kind may be invented." — `madregot/PRODUCT.md` ("Evidence on Hand")
- "Users: none yet. The pilot is the first step." Pilot numbers: "no data yet: there was no pilot". Cost per family: "no data yet: the tutor has not run against a real key". — `madregot/docs/POSITIONING.md` (generated proofs table, "מה עוד חסר")
- "Not checked against real students… Not yet read by a teacher." — `madregot/MADREGOT2.md` ("Known limitations")
- Result files that would exist after real testing are absent: `madregot/docs/schools/PILOT_RESULTS.md`, `madregot/docs/student-test-results.md`, `madregot/qa-evidence/tutor-eval`. — directory listings, 1 Dec 2026
- Production database: 0 rows in `classes`, `class_owners`, `students`, `attempts`, `levels`, `exams`, `assignments`, `help_requests`, `accounts`, `account_sessions`, `family_devices`, `push_subs`. — D1 counts, 1 Dec 2026
- AI-judge "council" scores over four rounds: round 1 overall 4.5 (seven lenses: maths 7, learning 5, student 5.5, buyers 3, engineering 4, trust 4.5, market 3.5); round 2 overall 5.7 (maths 7.5, learning 6.0, student 6.5, buyers 4.5, engineering 6.0, trust 6.0, market 4.5, classroom 4.5); round 3 overall 7.6 and round 4 overall 8.25, both on four lenses only (round 4: maths 9.0, learning 8.0, student 8.0, classroom 8.0). — scratchpad `council1.json`, `council2/verdict.md`, `council4/verdict.md`
- Round 2's verdict in its own words: "much better than in round 1, but it still can't be sold"; the market judge noted that "the Ministry is buying AI maths tutoring from Kaltura". — scratchpad `council2/verdict.md`
- Round 4's remaining majors: proofs are asked only once; the tutor was "live and free with no real-model eval and no gate"; "there is no data from real students"; teaching figures static or missing; "a teen still has no one to play with" (no social layer). — scratchpad `council4/verdict.md`
- What the judges say no code can supply for a 10: pre/post learning gains from real classes; per-item error rates from real students; a practising Israeli maths teacher's sign-off; proof the live AI tutor teaches well on a real model; real 13-year-olds' reactions (retention, pacing, rewards); store presence; real devices. — scratchpad `council4/verdict.md` ("What no code can supply for a 10")
- The chair's caution on the scores: ceilings "track the scores more than a fixed target. Do not promise them." — scratchpad `council4/verdict.md` (ruling 3)
- The project's own audit report of 20 Nov 2026 (written in the same AI-assisted work, after six findings from an outside QA review), readiness table: personal use "ready"; small student pilot "ready after publishing the fixes and testing on real iPhone and Android"; school pilot "not yet" (class-exam answers on the device, real devices, lawyer); public release "not yet" (all of that plus measuring the tutor on a real model and a screen-reader test). — scratchpad `madregot-audit-report.md` (section 7)
- Not testable in the build environment: real iPhone and Android devices, the tutor against a real model, a human screen-reader pass, real payments. — scratchpad `madregot-audit-report.md` (section 5)
- Open owner actions listed in the documents:
  - Lawyer review of privacy, terms, accessibility and safety pages with about 15 questions; payments stay closed until then. — `madregot/docs/legal/LAWYER_PACKET.md`; `madregot/SUBSCRIPTION.md` (legal checklist)
  - Business registration, signed data-processing agreements with Cloudflare, Anthropic, Resend and the payment company, two-factor authentication. — `madregot/docs/schools/GEFEN_READINESS.md`; `madregot/docs/legal/LAWYER_PACKET.md` §3
  - Content review by a grade 7–8 maths teacher ("No teacher has read them yet"). — `madregot/MADREGOT2.md` (GEOM-8); scratchpad `council4/verdict.md`
  - Review of the distress-phrase list by a school counsellor ("no counsellor has gone over them yet"; the detector missed 51 of 86 new phrases in round 2 before they were added). — `madregot/SUBSCRIPTION.md` (legal checklist)
  - Real-model tutor evaluation (about $23) and an Anthropic spending limit. — scratchpad `council4/verdict.md`; `madregot/SUBSCRIPTION.md`
  - The five-student test with parental consent. — `madregot/docs/student-test.md`
  - A consented pilot: 3–5 classes in at least two schools, with principal and parent approval. — `madregot/docs/schools/GEFEN_READINESS.md` §2
  - Store accounts and submission for iPhone and Android. — `madregot/docs/POSITIONING.md`; scratchpad `council4/verdict.md`
  - Ministry catalogue approval (pedagogical, technological, security with penetration and load tests) and then the Gefen digital-content tender. "The first Gefen order is possible at the earliest for the 2027/28 school year (September 2027), and only if catalogue approval is in hand when the tender opens." — `madregot/docs/schools/GEFEN_READINESS.md`
  - Payment provider account, business details, exam-pass price, then `AI_PAYWALL = "on"`. — `madregot/SUBSCRIPTION.md` ("כל הצעדים של הבעלים")
  - Decide whether to approach Kaltura and Libri as a content and diagnosis partner. — `madregot/docs/POSITIONING.md`

### Inferences
- The rise from 4.5 to 8.25 is not like-for-like. Rounds 3 and 4 dropped the buyers, engineering, trust and market lenses. The two lenses closest to "can this succeed commercially" were last scored 4.5 each, with ceilings of 6.0, in mid-November.
- The judges are AI models reviewing code and screens. Their scores measure internal correctness and design quality. They are not evidence of learning, retention or demand, and the verdicts say this themselves.
- Fixes made after round 4 (29 Nov commits on proofs in review, rule-card drawings, pinned figures, median and mode, the tutor gate) and the 30 Nov restyle have not been judged by anyone.
- Every open owner action is a real-world step outside the code. The list has grown across documents while none is recorded as done.

### Gaps
- Whether the owner has informally shown the app to any child, parent or teacher: not recorded anywhere.
- Whether any lawyer, teacher, school or payment provider has been contacted: not recorded.

## 5. Demand signals (waitlist and live usage)

### Takeaway
There is no demand signal yet, positive or negative. The waitlist table is empty, but the live sign-up form is closed, and the page has been viewed three times in total. The few rows of activity in production match development and test sessions.

### Cited Findings
- Waitlist table (`waitlist`): 0 rows in total. By role (parent / teacher): no rows. By source or UTM campaign: no rows. By week: no rows. — D1 queries, 1 Dec 2026
- The waitlist table was created in production on 18 Nov 2026 (migration `0012_waitlist.sql`). It stores e-mail, role (parent or teacher only), grade, phone platform, campaign label and dates; no name and no network address. — D1 `d1_migrations`; `madregot/worker/schema.sql` lines 742–754
- The live `/waitlist/` and `/w/` pages contain no form, no input and no button; the visible text reads "הרשימה תיפתח בקרוב" ("the list will open soon… meanwhile you can practise in the browser"). — live GET `/waitlist/`, 1 Dec 2026
- This is the documented behaviour when the contact e-mail or business name is missing: the server refuses every sign-up (`503 waitlist_not_ready`) and the build shows "not open yet" in place of the form. The live footer shows a business name and no contact e-mail. — `madregot/worker/src/waitlist.js` lines 12–14; `madregot/web/landing/waitlist.html` lines 44–125, 168; `madregot/README.md` (waitlist section, step 1)
- Page-view counter (`metrics_daily`): one row ever, `landing_view_waitlist` = 3 on 30 Nov 2026, from two networks. No view rows at all for `/mivchan/` or `/pilot/`, and no install, reminder or store-open events. — D1 queries, 1 Dec 2026
- Classes created in the last 30 days: 0. Students: 0. Answers recorded: 0. Teacher or parent accounts: 0. Reminder subscriptions: 0. — D1 counts, 1 Dec 2026
- Encrypted progress backups (`vaults`): 3, created on 17, 24 and 30 Nov 2026, total 4,968 bytes. These hold no identity, so whose they are cannot be read. — D1 query, 1 Dec 2026
- Rate-limit counters (`ai_usage`, 24 rows on 17, 24 and 30 Nov): only backup, device-link and page-view counters. There is no counter for any AI question, class creation, class join or e-mail code. — D1 query grouped by key type, 1 Dec 2026
- Owner notices (`notices`): 14 daily owner summaries queued (17–30 Nov), 0 sent. — D1 query, 1 Dec 2026

### Inferences
- The three backups and the device-link counters are most likely the owner's or testers' devices: their dates match the first deploy (16–17 Nov), the round-4 review "on the live version" (about 24–25 Nov) and the restyle and video work (30 Nov). Treat them as test data. This is an inference; the database cannot confirm it.
- Zero sign-ups cannot be read as zero interest, because nobody could sign up. Equally, there is no evidence of interest.
- The daily owner summary has never been delivered because e-mail sending is not configured (`"resend":false`), so the owner is not getting the server's own reports. The same gap means e-mail login codes for teachers and parents, and the waitlist launch e-mail, cannot be sent from the live server today.
- Activity in a child's browser that never touches the server (solo practice saved on the device) leaves no trace in the database, so solo use of the public site cannot be ruled out, only not shown. The absence of any install or landing counters makes meaningful traffic unlikely.

### Gaps
- Visits to the app's main page: the server keeps no general page-view log, by design.
- Why the form is closed after an earlier task recorded the contact e-mail as set: not determined.

## 6. Distribution assets and what has been published

### Takeaway
The assets exist: four landing pages are live, eleven short videos are rendered and Hebrew captions with tracked links are written. Nothing in the repository or the database shows that any of it has been published, and the page the videos point to cannot take a sign-up.

### Cited Findings
- Landing pages built from the code and live: `/mivchan/` for parents ("מבחן במתמטיקה ביום חמישי?"), `/pilot/` for schools ("a two-week pilot in one class. Free."), `/waitlist/` and its short form `/w/` ("מבחן במתמטיקה מחר?"). Every product claim on them is checked against the code at build time. — `madregot/README.md` (sections "דפי הנחיתה", "רשימת ההמתנה"); live GET requests
- The live landing pages show no price and no store link. — live GET `/mivchan/`, `/pilot/`, `/waitlist/`
- Intended channel: "the page that is advertised on Instagram"; ads link to `/w/?utm_source=instagram&utm_campaign=<name>`; the docs also suggest sharing the parents' page in parent groups before exam weeks and the pilot page "with three to five teachers". — `madregot/README.md`
- Short videos: 11 finished vertical videos (36–83 MB each, rendered 29–30 Nov 2026) named before, bridge, catch, day, exam, town, town2, town3, town4, waitlist, win. They are cartoon shorts narrated by the mascot, made for Instagram. — scratchpad `shorts/final/`; scratchpad `shorts/VIDEO_OWNER.md`
- Captions: two caption files, the second with ten posts, each with hashtags and a tracked link. They state "the app has not come out yet" and "no class has learned with it yet", and avoid prices, dates and grade promises. One post advertises the AI-judge score: "8.25 out of 10… in the first round: 4.5". — scratchpad `shorts/POSTS-he.txt`, `shorts/POSTS2-he.txt`
- The videos and captions are in the session scratchpad, not in the git repository. — `git ls-files`; scratchpad listing
- Store listing: Hebrew App Store and Google Play texts and five screenshots per store are prepared; the privacy answers for the stores are marked "DRAFT". — `madregot/store/README.md`
- Evidence of publication: none. No waitlist row carries a campaign label (there are no rows), and the only recorded page views are 3 on 30 Nov. — D1 queries, 1 Dec 2026

### Inferences
- If a video were posted today, its call to action ("the waitlist is at the link in the bio") would lead to a page with no form. The launch e-mail the list is meant to feed also cannot be sent yet.
- The campaign names in the caption links (town, before, catch, win…) would show up in the waitlist `source` column once sign-ups are possible, so the first real demand reading is cheap to get.
- The videos risk being lost: they sit only in temporary session storage.

### Gaps
- Whether an Instagram account exists, has followers, or has posted anything: unknown from the repository and the database.
- Reach, cost or results of any promotion: none recorded.

## 7. Positioning the project has chosen, and the competitors it names

### Takeaway
Madregot positions itself as Hebrew practice and diagnosis for grades 7–8 in which code, not AI, checks every answer and names the mistake, entering free through teachers and reaching parents through exam anxiety. Its own positioning document concedes that Hebrew alone is no moat, that the State is buying AI maths tutoring for the same grades, and that a paid school order is impossible before September 2027.

### Cited Findings
- Chosen position: "practice and diagnosis in Hebrew for grades 7 and 8 where code, not AI, checks every answer", every stair ordered by the Ministry's programme, a wrong answer gets a name and a repair, "exam on Thursday?" becomes a revision plan, no ads and no tracking; "the smart tutor is one part of this, not the whole product". — `madregot/docs/POSITIONING.md` ("המקום שלנו")
- Chosen entry point (default "until the owner changes it"): free use in grades 7–8 through teachers (the two-week pilot), then to parents through the teacher and the "exam on Thursday?" page; also "the market judge's recommendation". — `madregot/docs/POSITIONING.md`
- Competitors the document names, with what it records (collected 10–11 Nov 2026, not re-checked):
  - Kaltura, chosen by the Ministry on 3 Nov 2026 for a one-year pilot in Project 720: maths and science for grades 7–8, AI avatar teachers, teacher dashboards, Hebrew and Arabic; 20 schools and about 2,000 students by its press release.
  - Libri ("מעיין"): approved digital textbooks with learning agents; free through the school, ₪30 a month privately; chosen to lead Project 720.
  - Vimi: adaptive Hebrew practice from grade 4 up; a $12 million seed round; not found in the Israeli App Store.
  - Ministry Moodle materials: free, the official programme.
  - Gemini under a Ministry licence: free to students in grades 7–12.
  - ChatGPT Study Mode: free; Go about ₪25 a month.
  - Photomath: free base, Plus $9.99 a month.
  - Go Math: grades 2–9, ₪49.99 a month, ₪179.99 a year, family ₪299.99 a year; a schools track; Gefen approval "in process".
  - Matific: up to grade 7, ₪34.90 a month.
  - Mathins: grades 10–12 only, ₪42.90 or ₪74.90 a month.
  - KedMathic: ₪29.90 a month, existence not verified.
  - Khanmigo: $4 a month, US only, no Hebrew. — `madregot/docs/POSITIONING.md` (table "מי עוד בשטח")
- What the document says Project 720 closes off: "a school that is in 720 does not need an AI teacher from us"; the tutor is off in school classes until approval; the first Gefen order is September 2027 at the earliest. Its answer: do not compete on the avatar teacher, complement 720, and reach parents without the school. — `madregot/docs/POSITIONING.md` ("פרויקט 720 ו־Kaltura")
- What it claims cannot be copied in a week: the mistake model (311 named mistakes), the stair map by the Ministry's programme, pilot results, relationships with teachers and classes, the privacy record. Two of these five, pilot results and teacher relationships, do not exist yet by the same document. — `madregot/docs/POSITIONING.md` ("מה אי אפשר להעתיק בשבוע", "מה עוד חסר")
- "Hebrew alone is not on the list: there are competitors in Hebrew (Kaltura, Libri, Go Math, the Ministry's materials). That was the sceptic judge's point." — `madregot/docs/POSITIONING.md`
- Admitted gaps against competitors: no Arabic (Kaltura has it), no grade 9 (Go Math has it), no store presence, no Ministry catalogue listing, no users. — `madregot/docs/POSITIONING.md` ("מה עוד חסר")
- The earlier research report (November 2026) that shaped the product: no middle-school maths app leads on both learning evidence and phone experience; proven tools show small real effects of about +0.06 to +0.18 standard deviations; the advice was to take Duolingo's loop but not its pressure, and to win at "the moment the student gets it wrong" rather than on game mechanics "where Duolingo will always win". — `reports/אפליקציות מתמטיקה בסגנון דואלינגו.md` (opening, "מסקנות")
- The same report on Israel: the Ministry's middle-school page listed only GeoGebra, Graph and Desmos as apps; Matific stops at primary; Go Math is small. It names Ministry catalogue approval and child-safe privacy as a possible competitive advantage, and says a school app should measure delayed learning with classes assigned at random and expect 0.05–0.15 standard deviations a year. — `reports/אפליקציות מתמטיקה בסגנון דואלינגו.md`
- It also records that Duolingo Math added 60 units for grades 6–9 in December 2025, with "almost complete overlap" with the Israeli grade-8 programme, though not in Hebrew. — `reports/אפליקציות מתמטיקה בסגנון דואלינגו.md`

### Inferences
- The positioning is coherent and honest about its limits, but its two strongest claimed moats are things the project has not yet earned (pilot data, teacher relationships). What it has today is the mistake model and curriculum mapping, both built without a teacher's review.
- The business model and the positioning pull in different directions: the position sells code-graded practice and diagnosis (free), while the price list sells the AI tutor, which is the part the positioning plays down and schools cannot use.
- The school route has a long, owner-dependent path (pilot, catalogue approval, tender) with first paid orders no earlier than September 2027; the parent route is the only one that could produce revenue sooner, and it depends on a lawyer, a payment provider and a tested tutor.

### Gaps
- Competitor facts are as recorded on 10–11 November 2026 and were not re-checked here; the document itself says to re-open each source before quoting it.
- No comparison of Madregot with any competitor by real users exists.
