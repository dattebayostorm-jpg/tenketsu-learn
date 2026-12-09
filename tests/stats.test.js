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

if (failed) {
  console.error(failed + " check(s) failed");
  process.exit(1);
}

console.log("All checks passed");
