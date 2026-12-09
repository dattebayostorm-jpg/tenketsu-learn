# Tenketsu Learn

Tenketsu Learn is a study log with a small motivation loop. You write down each session: the date, the subject, the topic, how many minutes, and how sure you felt (1 to 5). It then shows where those hours went this week, which subject has the lowest confidence, and what to revise next. Daily quests, a streak, and cards you write for yourself give you a reason to come back tomorrow.

It is not a copy of any other study app. The mark is a knot on a pin, the colours are sea-green and rust on paper, and the mascot is a round study pal with a thread knot. There is no owl.

There is no account and no server. Sessions, cards, and quests stay in this browser only. Use made-up practice data. Do not type anyone's real private details.

Built for the Ignite AI Buildathon 2026 screening round (StudySprint).

## The six required features

**Add a session.** The form asks for a date, subject, topic, minutes, and confidence from 1 to 5. Blank fields, words, zero, and negative minutes are stopped. A minus or a word in the minutes box says "Please enter a valid number." Future dates are stopped too. The date starts as today so the common case is quick.

**History.** Sessions are listed newest first. They are saved with `localStorage`, so they are still there after a refresh.

**Edit and delete.** Any session can be fixed or removed. The list, the week total, the chart, the alerts, the streak, and the level all redraw from the same saved list, so they update straight away. Delete asks for a second tap so a slip does not wipe a row.

**Filter.** The history can be narrowed by subject, by a from/to date range, and by a search box that looks through the subject and the topic. Filters only change the list. Totals always use every saved session.

**Weekly goal and dashboard.** You set a goal in hours. "This week" means today and the six days before it. The dashboard shows:

- hours studied in that window (also written as exact minutes, so nothing is rounded away)
- a bar chart of hours per subject for that same window (Chart.js)
- the weakest subject, meaning the lowest average confidence across every saved session
- a progress bar toward the weekly goal

**Two smart alerts.** They change with the data and disappear when they are no longer true.

- Date alert: if a subject you have logged has not been studied for 3 days or more, Tenketsu Learn names the one that has waited longest. Example: "No Science for 5 days — time to revise!" Logging that subject today removes the alert.
- Goal alert: if this week's hours are under the goal, it says how far short you are. Example: "You're 6 hours 30 minutes short of this week's target." Meeting the goal removes the alert.

## The study loop

A strip at the top stays on every screen: streak flame and count, total XP, level, and a small ring for today's share of the weekly goal. A mute button sits beside it. Sounds are short WebAudio beeps, with no sound files.

- **Daily quests.** Three quests reset each day: study 30 minutes (+20 XP), log 2 different subjects (+15 XP), and revise your weakest subject (+25 XP). A finished quest gets a check animation. Bonus XP is kept only while the quest is still true, so deleting the session removes the bonus.
- **Streak freeze.** A day counts at 15 minutes or more. Every 7-day streak earns one freeze. One freeze saves the streak if a single day is missed. A quiet morning still does not wipe out a streak that was alive yesterday, and it does not spend a freeze.
- **Achievements.** Badges are marked locked or unlocked. A weekly recap lists minutes, the best day, the top subject, and XP for today plus the six days before it.
- **Review.** After you log a session, you can write up to three question-and-answer cards for yourself. Skip is always there. Review now shows cards that are due. A right answer waits 1 day, then 3, then 7. A miss comes back tomorrow.
- **Study pal.** A small character drawn in SVG. Sleepy when today has no study, happy when a quest is done, cheering on the level-up card.

The same seven sections exist on a phone and a laptop: Home, Log, History, Review, Quests, Achievements, and Focus. On a phone they sit in a bottom bar. On a laptop they sit in a left sidebar.

## Other extras

- **XP and levels.** 1 minute studied = 1 XP, plus quest bonuses. Every 100 XP is a new level, with a short level-up card.
- **Focus timer.** A 25-minute block. When it finishes, the session is logged through the same save path as the form. Ending early logs the minutes you actually used.
- **Installable and offline.** A manifest and a service worker. After the first successful visit, the page can open with no network. New sessions still save on the device.
- **English, Hindi, and Telugu.** The buttons are EN, हि, and తె. Subject names you typed are left as you typed them.
- **Study coach.** Three tips are built on this device from your own numbers. They are general study ideas, not medical advice. An optional button can download a small on-device model (Transformers.js, no API key and no server). Tenketsu Learn is complete if you never press it, which matters on a slow phone.

## Try the made-up week

Press **Load a sample week**. The sessions are invented. If you have not set a goal yet, the page sets one at 10 hours so the dashboard has something to compare.

On whatever day you open it, that sample week means:

- 3 hours 30 minutes in the current 7-day window (210 minutes)
- 6 hours 30 minutes short of a 10-hour goal
- Science last studied 5 days ago, so the date alert names Science
- History has the lowest average confidence (2 out of 5)
- Today's sample session is 30 minutes, so the "Study 30 min" quest is already done and adds 20 bonus XP. The all-time total becomes 305 XP (285 minutes + 20), which is level 4. The weekly recap XP is 230 (210 minutes this week + 20).

**Clear everything** wipes the sessions, the goal, the timer, the cards, and the quest record from this browser. It asks for a second tap. Language and the mute choice stay.

## Screenshots

Made-up sample data only.

This week on a laptop. The sidebar has every section. The chart matches the total: Maths 1 hour 35 minutes, English 50 minutes, Science 40 minutes, History 25 minutes.

![Tenketsu Learn dashboard on a laptop](screenshots/home-desktop.png)

The same week on a phone. The section buttons sit along the bottom, on two rows so every name fits.

![Tenketsu Learn dashboard on a phone](screenshots/home-phone.png)

An empty form is stopped, with a message for each missing field.

![Form errors on a phone-width screen](screenshots/form-error.png)

Search keeps the one session whose topic matches, and leaves the totals alone.

![History search](screenshots/history.png)

The 25-minute timer. It will not start until the subject, topic, and confidence are filled in.

![Focus timer](screenshots/focus.png)

Today's three quests. The 30-minute one is already done on the sample day.

![Daily quests](screenshots/quests.png)

The weekly recap and the badges, some unlocked and some still locked.

![Achievements and weekly recap](screenshots/achievements.png)

The same dashboard in Hindi. The subject name History stays as it was typed.

![Tenketsu Learn in Hindi](screenshots/hindi.png)

## How the files fit together

| File | What it does |
| --- | --- |
| `index.html` | The page: form, history, dashboard, review, quests, achievements, timer |
| `css/styles.css` | The layout. Phone first, sidebar from 1080px |
| `js/stats.js` | The maths only. No buttons. "This week", alerts, streak, quests, review spacing |
| `js/storage.js` | Save and load in this browser |
| `js/i18n.js` | English, Hindi, and Telugu phrases |
| `js/app.js` | Connects the buttons to the maths and redraws the page |
| `js/coach.js` | The rule-based tips, and the optional model |
| `sw.js` | Stores the page so it can open offline later |
| `manifest.webmanifest` | Lets the browser offer "Install" |
| `tests/stats.test.js` | Checks the maths with a made-up week |

A short comment at the top of each JavaScript file says the same thing in plain words.

One function, `renderAll` in `app.js`, redraws the list and the dashboard together. Add, edit, delete, the goal, and the timer all finish by calling it, which is why the totals move at once.

## Run it on this computer

Use a small local server. Opening the HTML file directly can block the chart and the install step.

```bash
python -m http.server 8765
```

Then open [http://127.0.0.1:8765/](http://127.0.0.1:8765/).

Check the maths:

```bash
node tests/stats.test.js
```

The first visit needs a network so Chart.js can load. After that, the service worker can open the page offline. The optional coach model is a separate download and is not required.

## Tools used

- Claude (Anthropic): planning, code review and explanations
- Cursor, with Grok, to turn the log into Tenketsu Learn and check it in the browser
- [Chart.js 4.4.6](https://www.chartjs.org/) from the jsDelivr CDN (MIT licence)
- [Transformers.js 3.7.6](https://huggingface.co/docs/transformers.js) and the optional on-device model `Xenova/LaMini-Flan-T5-77M`, only if the coach button is pressed
- The browser's `localStorage`, a service worker, and WebAudio for the short beeps (no extra libraries, no sound files)

No API keys. No passwords. No personal details.
