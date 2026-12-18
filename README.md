# Tenketsu Learn

**Open it, and in three seconds it tells you what to study next. Press Start, and it tracks the rest.**

Tenketsu Learn is a study planner for school and college students. It knows your class, your subjects, your syllabus, your timetable and your exams. Each day it gives you a short plan (which subject, which chapter, how long, and why). It times the session, asks you questions when you finish, and turns your weak spots into revision cards for tomorrow.

Live app: **https://dattebayostorm-jpg.github.io/tenketsu-learn/**

There is no account and no server. Everything stays in your browser. It works offline after the first visit, in English, Hindi and Telugu. Use made-up practice data.

Built for the Ignite AI Buildathon 2026 screening round (StudySprint).

![Today on a laptop: the next session, today's plan, the comfort-zone challenge and the alerts](screenshots/home-desktop.png)

## For judges: where each required feature is

Press **Me → Load sample week** (or "Just trying it out? Load a sample week" on the first screen) to fill the app with a made-up week.

| # | Required feature | Where to find it |
|---|---|---|
| 1 | **Add a session with validation** | **Log** tab. Every field is checked: a blank date, a future date, a blank subject or topic, minutes that are blank, zero, negative, a word or over 1440, and a missing confidence each show their own message under the field. You can also type *"45 min maths triangles, felt 4/5"* and press **Fill**. |
| 2 | **History that survives a refresh** | **History** tab. Sessions are grouped by date, newest first, and saved in `localStorage`. |
| 3 | **Edit and delete** | **History** tab, pencil and bin on each row. Delete shows an **Undo** button. Every total, chart and alert redraws at once. |
| 4 | **Filter by subject, date range and search** | **History** tab, the bar at the top. The summary line shows how many sessions and minutes match. |
| 5 | **Weekly goal and dashboard** | **Today** tab: "This week" card (hours vs the goal, progress bar, last 7 days), **Hours by subject** chart (Chart.js), **Weakest subject** (lowest average confidence). |
| 6 | **Two dynamic alerts** | **Today** tab, under the plan. Date-based: *"No Science for 5 days — time to revise!"* Goal-based: *"You're 4.9 hours short of this week's target."* Each one disappears when it stops being true. |

| | |
|---|---|
| ![Form errors](screenshots/form-error.png) | ![History search](screenshots/history.png) |

## What makes it more than a log

**First-run setup.** On first open it asks your language, name (optional), class (Class 1 to PhD), stream, section, subjects, weekly goal, next exam and usual study time. Everything else is set up from those answers.

**Your year.** The **Year** tab holds your exams (with countdowns), your school timetable (what's taught each weekday) and your syllabus. Every subject has its chapters with a progress bar. Suggested NCERT-style chapter lists for Class 1 to PhD load in one tap, and you edit them to match your school.

**Today's plan.** Two or three blocks a day: subject, chapter, minutes and the reason. The plan is built from upcoming exams, what was taught in class today, low-confidence and neglected subjects, and chapters still left. The hardest subject always goes first. A block ticks itself off when you log enough time on it.

**Out of your comfort zone.** One challenge a day, from your own log. For example: *"52% of your time this week went to subjects you're already good at. Today, start with History — 25 minutes, no switching."* Days you complete it are counted.

**Focus mode, then questions.** Press Start and the timer goes full screen and keeps the screen awake. Time spent in other apps does not count. When the timer ends, the app asks:
1. How confident do you feel? (1–5)
2. Did you finish this chapter? (updates the syllabus)
3. A quick test made from your own cards for that subject. Answer from memory, then mark yourself.
4. What do you remember? Your answer becomes a revision card for tomorrow.

**Blocking distractions.** A website cannot switch off other apps on a phone, so we don't pretend it can. The focus screen has a **Block distracting apps** guide. It shows how to set up the phone's own blocker (Android Focus mode and App pinning, iPhone Focus and Guided Access, laptop Focus), and the app stops the clock if you leave.

**Revision cards.** Spaced repetition: 1 day, then 3, then 7, and a miss comes back tomorrow. You can paste your notes or take a photo of them (read in the browser with Tesseract.js). The key words become fill-in-the-blank cards. Junk like "asdfgh" is refused.

**Study tips from our own model.** The **Coach** tab runs **Tenketsu-Learn-125M** inside the browser. We trained the base model from scratch, then fine-tuned it on 5,000 study tips. It is about 145 MB and runs on WebAssembly, so it needs no GPU and no server, and it works on phones. The prompt is built from your own numbers. It only answers real subjects or chapters, and anything else gets a plain reply. On held-out tests it passed 199 of 300 prompts. It is small and it can be wrong. Model card: https://huggingface.co/udithuzumaki/Tenketsu-Learn-125M

**Also:** a streak with freezes, XP and levels, daily quests, badges, insights from your data, sharing your week with a friend or parent, a daily reminder as a calendar event, a home-screen shortcut "Study now", and installing it as an app.

| | | |
|---|---|---|
| ![Setup](screenshots/setup.png) | ![Today's plan on a phone](screenshots/plan-phone.png) | ![Today on a phone](screenshots/home-phone.png) |

![The Year tab: exams, timetable and syllabus](screenshots/year.png)

| | |
|---|---|
| ![Focus mode](screenshots/focus.png) | ![Coach with tips from Tenketsu-Learn-125M](screenshots/coach.png) |
| ![Me: badges, share and reminder](screenshots/me.png) | ![The same app in Hindi](screenshots/hindi.png) |

## How the files fit together

| File | What it does |
| --- | --- |
| `index.html` | All the screens |
| `css/app.css` | The look: paper, ink, a blue pen for actions, a red pen for what needs work |
| `js/stats.js` | The maths only: "this week", alerts, streaks, quests, card spacing, validation |
| `js/smart.js` | The rule-based brain: quick-log parsing, subject health, today's plan, the challenge, insights, notes → cards |
| `js/storage.js` | Saving and loading in this browser |
| `js/i18n.js` | English, Hindi and Telugu |
| `js/app.js` | Connects the buttons to the maths and redraws the page |
| `js/year.js` | Exams, timetable, syllabus, today's plan, and the questions after a session |
| `js/onboard.js` | First-run setup |
| `js/ai.js` | Study tips from Tenketsu-Learn-125M, in the browser |
| `js/syllabus-data.js` | Suggested chapter names, Class 1 to PhD |
| `sw.js`, `manifest.webmanifest` | Offline use and installing it as an app |
| `tests/` | Checks for the maths, the planner and the six features in a real browser |

## Run it on this computer

```bash
python -m http.server 8765
```

Then open http://127.0.0.1:8765/. Run the checks:

```bash
node tests/stats.test.js
node tests/smart.test.js
pip install playwright && python tests/ui_check.py
```

The last one opens the app in Microsoft Edge and goes through all six features, on a laptop screen and a phone screen.

## Tools used

- **Claude** (Anthropic): design, code and review
- **Cursor**, with Grok: the first version of the app
- **Tenketsu-Learn-125M**: our own model, fine-tuned from our from-scratch Tenketsu-Base-125M. The 5,000 training tips were written by open models (gpt-oss-120b, gpt-oss-20b, gpt-oss-safeguard-20b, Qwen3) through Groq, as described on the model card
- [Transformers.js 3.7.6](https://huggingface.co/docs/transformers.js), to run the model in the browser
- [Chart.js 4.4.6](https://www.chartjs.org/) for the chart
- [Tesseract.js 5.1.1](https://tesseract.projectnaptha.com/) to read photos of notes, only when that button is used
- Google Fonts: Source Serif 4, IBM Plex Sans and IBM Plex Mono
- For testing and the explanation video: [Playwright](https://playwright.dev/) (browser tests and screen recording), FFmpeg, and an AI voice (Microsoft Edge text-to-speech, through edge-tts) for the narration
- The browser's `localStorage`, a service worker, WebAudio and the Web Share API

No API keys. No passwords. No personal details.
