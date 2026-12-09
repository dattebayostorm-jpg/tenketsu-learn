/* Checks the study maths with a made-up week.
   Run from the project folder: node tests/stats.test.js
*/

"use strict";

var fs = require("fs");
var path = require("path");
var vm = require("vm");

var code = fs.readFileSync(path.join(__dirname, "..", "js", "stats.js"), "utf8");
var sandbox = {};
vm.runInNewContext(code, sandbox);
var S = sandbox.TenketsuStats;

var failed = 0;

function check(name, condition) {
  if (!condition) {
    failed += 1;
    console.error("FAIL " + name);
  } else {
    console.log("ok   " + name);
  }
}

if (!S) {
  console.error("TenketsuStats did not load");
  process.exit(1);
}

var today = new Date(2026, 11, 8);
var sample = S.sampleEntries(today);

check("week window is today and the 6 days before", (function () {
  var w = S.weekWindow(today);
  return w.start === "2026-12-02" && w.end === "2026-12-08";
})());

check("sample week is 210 minutes (3.5 hours)", S.weekMinutes(sample, today) === 210);

check("old sessions stay out of this week", S.entriesInWeek(sample, today).length === 6);

check("weakest subject is History with average 2", (function () {
  var weak = S.weakestSubject(sample);
  return weak.subject === "History" && weak.average === 2;
})());

check("date alert is Science after 5 quiet days", (function () {
  var alert = S.neglectedSubject(sample, today);
  return alert && alert.subject === "Science" && alert.days === 5;
})());

check("date alert disappears after Science is logged today", (function () {
  var rows = sample.slice();
  rows.push({
    id: "extra",
    date: "2026-12-08",
    subject: "Science",
    topic: "Quick revise",
    minutes: 20,
    confidence: 3,
    createdAt: 2e12
  });
  return S.neglectedSubject(rows, today) === null;
})());

check("goal alert is 390 minutes short of 10 hours", (function () {
  var gap = S.goalGap(210, 10);
  return gap && gap.shortMinutes === 390;
})());

check("goal alert disappears once the target is met", S.goalGap(600, 10) === null);
check("goal alert stays hidden when no goal is set", S.goalGap(210, null) === null);

check("newest list puts 8 Dec before 7 Dec", (function () {
  var sorted = S.sortNewest(sample);
  return sorted[0].date === "2026-12-08" && sorted[1].date === "2026-12-07";
})());

check("blank minutes are rejected", S.validateEntryFields({
  date: "2026-12-08",
  subject: "Maths",
  topic: "Algebra",
  minutes: "",
  confidence: 3
}, today).errors.minutes === "minutes-blank");

check("negative minutes are rejected", S.validateEntryFields({
  date: "2026-12-08",
  subject: "Maths",
  topic: "Algebra",
  minutes: "-20",
  confidence: 3
}, today).errors.minutes === "minutes-invalid");

check("words in minutes are rejected", S.validateEntryFields({
  date: "2026-12-08",
  subject: "Maths",
  topic: "Algebra",
  minutes: "abc",
  confidence: 3
}, today).errors.minutes === "minutes-invalid");

check("a normal session is accepted", (function () {
  var result = S.validateEntryFields({
    date: "2026-12-08",
    subject: " Maths ",
    topic: "Algebra",
    minutes: "45",
    confidence: "3"
  }, today);
  return result.ok && result.value.subject === "Maths" && result.value.minutes === 45 && result.value.confidence === 3;
})());

check("future dates are rejected", S.validateEntryFields({
  date: "2026-12-09",
  subject: "Maths",
  topic: "Algebra",
  minutes: "45",
  confidence: 3
}, today).errors.date === "date-future");

check("search finds a topic", S.filterEntries(sample, { q: "photo", subject: "all", from: "", to: "" }).length === 1);

check("subject filter is not case sensitive", S.filterEntries(sample, {
  q: "",
  subject: "maths",
  from: "",
  to: ""
}).length === 2);

check("date range keeps the middle days", S.filterEntries(sample, {
  q: "",
  subject: "all",
  from: "2026-12-06",
  to: "2026-12-07"
}).length === 3);

check("streak on the sample week is 4", S.studyStreak(sample, today) === 4);

check("a quiet today still keeps yesterday's streak", (function () {
  var rows = [
    { date: "2026-12-07", subject: "Maths", topic: "A", minutes: 20, confidence: 3, id: "a", createdAt: 1 },
    { date: "2026-12-06", subject: "Maths", topic: "B", minutes: 20, confidence: 3, id: "b", createdAt: 1 }
  ];
  return S.studyStreak(rows, today) === 2;
})());

check("two quiet days end the streak", (function () {
  var rows = [
    { date: "2026-12-06", subject: "Maths", topic: "B", minutes: 20, confidence: 3, id: "b", createdAt: 1 }
  ];
  return S.studyStreak(rows, today) === 0;
})());

check("sample XP is 285 and level is 3", S.totalXP(sample) === 285 && S.levelFromXP(285) === 3 && S.xpIntoLevel(285) === 85);

check("daily target for 10 hours is about 86 minutes", S.dailyTargetMinutes(10) === 86);

check("broken saved rows are rejected", S.isSavedEntry({
  id: "x",
  date: "2026-02-31",
  subject: "Maths",
  topic: "A",
  minutes: 10,
  confidence: 3
}) === false);

check("goal words are rejected", S.validateGoal("ten").code === "goal-invalid");
check("goal of 10 hours becomes 600 minutes", S.validateGoal("10").minutes === 600);

check("sample day finishes the 30 minute quest only", (function () {
  var quests = S.questStatus(sample, today);
  return quests[0].id === "study30" && quests[0].done && !quests[1].done && !quests[2].done && quests[2].subject === "History";
})());

check("two subjects today finishes the second quest", (function () {
  var rows = sample.slice();
  rows.push({ id: "extra-2", date: "2026-12-08", subject: "Maths", topic: "Sums", minutes: 10, confidence: 3, createdAt: 3 });
  var quests = S.questStatus(rows, today);
  return quests[1].done && quests[1].current === 2;
})());

check("revising History today finishes the weak quest", (function () {
  var rows = sample.slice();
  rows.push({ id: "extra-h", date: "2026-12-08", subject: "History", topic: "Dates", minutes: 10, confidence: 3, createdAt: 4 });
  return S.questStatus(rows, today)[2].done;
})());

check("bonus XP counts a finished claimed quest once", (function () {
  var claims = { days: { "2026-12-08": ["study30", "twoSubjects"] } };
  return S.bonusXP(sample, claims) === 20 && S.totalXP(sample, S.bonusXP(sample, claims)) === 305;
})());

check("bonus XP drops if the session that earned it is gone", S.bonusXP([], { days: { "2026-12-08": ["study30"] } }) === 0);

check("freeze state leaves the sample streak at 4", (function () {
  var result = S.streakWithFreeze(sample, today, { bank: 0, awarded: 0, bridged: [] });
  return result.streak === 4 && result.bank === 0;
})());

check("seven study days earn one freeze", (function () {
  var rows = [];
  var i;
  for (i = 0; i < 7; i += 1) {
    rows.push({ id: "d" + i, date: S.addDays("2026-12-08", -i), subject: "Maths", topic: "A", minutes: 20, confidence: 3, createdAt: i });
  }
  var result = S.streakWithFreeze(rows, today, { bank: 0, awarded: 0, bridged: [] });
  var again = S.streakWithFreeze(rows, today, result);
  return result.streak === 7 && result.bank === 1 && result.awarded === 1 && again.bank === 1;
})());

check("one freeze saves a single missed day", (function () {
  var rows = [];
  var i;
  for (i = 0; i < 7; i += 1) {
    rows.push({ id: "g" + i, date: S.addDays("2026-12-06", -i), subject: "Maths", topic: "A", minutes: 20, confidence: 3, createdAt: i });
  }
  var saved = S.streakWithFreeze(rows, today, { bank: 1, awarded: 1, bridged: [] });
  var again = S.streakWithFreeze(rows, today, saved);
  return saved.streak === 7 && saved.bank === 0 && saved.bridged.indexOf("2026-12-07") !== -1 && again.bank === 0 && again.streak === 7;
})());

check("a freeze is not spent when it cannot reconnect the streak", (function () {
  var rows = [{ id: "old", date: "2026-11-20", subject: "Maths", topic: "A", minutes: 20, confidence: 3, createdAt: 1 }];
  var result = S.streakWithFreeze(rows, today, { bank: 1, awarded: 0, bridged: [] });
  return result.streak === 0 && result.bank === 1 && result.bridged.length === 0;
})());

check("weekly recap names the fullest day and the top subject", (function () {
  var recap = S.weeklyRecap(sample, today, null);
  return recap.minutes === 210 && recap.bestDay.iso === "2026-12-07" && recap.bestDay.minutes === 75 && recap.topSubject.subject === "Maths" && recap.xp === 210;
})());

check("weekly recap adds quest XP earned inside the window", (function () {
  var recap = S.weeklyRecap(sample, today, { days: { "2026-12-08": ["study30"] } });
  return recap.xp === 230;
})());

check("a right answer waits 1, then 3, then 7 days", (function () {
  var first = S.scheduleReview(true, 0, "2026-12-08");
  var second = S.scheduleReview(true, first.box, "2026-12-08");
  var third = S.scheduleReview(true, second.box, "2026-12-08");
  var later = S.scheduleReview(true, 5, "2026-12-08");
  return first.due === "2026-12-09" && first.box === 1 && second.due === "2026-12-11" && second.box === 2 && third.due === "2026-12-15" && third.box === 3 && later.due === "2026-12-15";
})());

check("a wrong answer comes back tomorrow", (function () {
  var next = S.scheduleReview(false, 3, "2026-12-08");
  return next.due === "2026-12-09" && next.box === 0;
})());

check("a card is due on its day and not before", S.isCardDue({ due: "2026-12-08" }, "2026-12-08") && !S.isCardDue({ due: "2026-12-09" }, "2026-12-08"));

if (failed) {
  console.error(failed + " check(s) failed");
  process.exit(1);
}

console.log("All checks passed");
