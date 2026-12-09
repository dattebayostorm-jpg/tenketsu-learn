# Tenketsu Learn

Tenketsu Learn is a study log. You write down each session: the date, the subject, the topic, how many minutes, and how sure you felt (1 to 5). Tenketsu Learn then shows where those hours went this week, which subject has the lowest confidence, and what to revise next.

It is not a copy of any other study app. The mark is a knot on a pin, the colours are sea-green and rust on paper, and there is no owl.

There is no account and no server. Sessions stay in this browser only. Use made-up practice data. Do not type anyone's real private details.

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
- Goal alert: if this week's hours are under the goal, Tenketsu Learn says how far short you are. Example: "You're 6 hours 30 minutes short of this week's target." Meeting the goal removes the alert.

## Extras

- **Streak.** A day counts when its minutes add up to 15 or more. A quiet morning does not wipe out a streak that was alive yesterday.
- **XP and levels.** 1 minute studied = 1 XP. Every 100 XP is a new level, with a short level-up card.
- **Daily ring.** Today's minutes against the weekly goal divided by 7.
- **Badges.** Eight small goals, such as a 3-day streak, a confidence-5 session, and meeting the weekly goal.
- **Focus timer.** A 25-minute block. When it finishes, Tenketsu Learn logs the session through the same save path as the form. Ending early logs the minutes you actually used.
- **Installable and offline.** A manifest and a service worker. After the first successful visit, the page can open with no network. New sessions still save on the device.
- **English, Hindi, and Telugu.** The buttons are EN, हि, and తె. Subject names you typed are left as you typed them.
- **Study coach.** Three tips are built on this device from your own numbers. They are general study ideas, not medical advice. An optional button can download a small on-device model (Transformers.js, no API key and no server). Tenketsu Learn is complete if you never press it, which matters on a slow phone.

## Try the made-up week

Press **Load a sample week**. The sessions are invented. If you have not set a goal yet, Tenketsu Learn sets one at 10 hours so the dashboard has something to compare.

On whatever day you open it, that sample week means:

- 3 hours 30 minutes in the current 7-day window (210 minutes)
- 6 hours 30 minutes short of a 10-hour goal
- Science last studied 5 days ago, so the date alert names Science
- History has the lowest average confidence (2 out of 5)

**Clear everything** wipes the sessions, the goal, and the timer from this browser. It asks for a second tap.

## Screenshots

Made-up sample data only.

This week on a wide screen. The chart matches the total: Maths 1 hour 35 minutes, English 50 minutes, Science 40 minutes, History 25 minutes.

![Tenketsu Learn dashboard on a wide screen](screenshots/home-desktop.png)

The same week on a phone-width screen. The section buttons sit along the bottom.

![Tenketsu Learn dashboard on a phone-width screen](screenshots/home-phone.png)

An empty form is stopped, with a message for each missing field.

![Form errors on a phone-width screen](screenshots/form-error.png)

Search keeps the one session whose topic matches, and leaves the totals alone.

![History search](screenshots/history.png)

The 25-minute timer. It will not start until the subject, topic, and confidence are filled in.

![Focus timer](screenshots/focus.png)

The same dashboard in Hindi. The subject name History stays as it was typed.

![Tenketsu Learn in Hindi](screenshots/hindi.png)

## How the files fit together

| File | What it does |
| --- | --- |
| `index.html` | The page: form, history, dashboard, timer |
| `css/styles.css` | The layout, phone first |
| `js/stats.js` | The maths only. No buttons. "This week", alerts, streak, XP |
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

- Cursor, with its AI coding assistant (Grok), to write and check the code
- [Chart.js 4.4.6](https://www.chartjs.org/) from the jsDelivr CDN (MIT licence)
- [Transformers.js 3.7.6](https://huggingface.co/docs/transformers.js) and the optional on-device model `Xenova/LaMini-Flan-T5-77M`, only if the coach button is pressed
- The browser's `localStorage` and a service worker (no library)

No API keys. No passwords. No personal details.
