/* Checks the rule-based brain (smart.js) with a made-up week.
   Run from the project folder: node tests/smart.test.js */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var box = { window: {} }; box.window = box;
["stats.js", "smart.js", "syllabus-data.js"].forEach(function (f) { vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8"), box); });
var S = box.TenketsuStats, M = box.TenketsuSmart, failed = 0;
function check(name, ok) { if (!ok) { failed++; console.error("FAIL " + name); } else console.log("ok   " + name); }
var today = new Date(2026, 11, 10);

var p = M.parseQuick("45 min maths triangles, felt 4/5", today, []);
check("quick: minutes", p.minutes === 45);
check("quick: subject alias", p.subject === "Maths");
check("quick: confidence", p.confidence === 4);
check("quick: topic", p.topic === "Triangles");
var p2 = M.parseQuick("1.5 hours physics optics yesterday conf 2", today, ["Physics"]);
check("quick: hours to minutes", p2.minutes === 90);
check("quick: yesterday", p2.date === "2026-12-09");
check("quick: known subject", p2.subject === "Physics");
check("quick: confidence word", p2.confidence === 2);
check("quick: nonsense gives nothing useful", !M.parseQuick("hello", today, []).minutes);

var e = S.sampleEntries(today);
var next = M.nextBest(e, 10, today);
check("next: picks something", !!next && !!next.subject);
check("next: neglected Science first (5 days)", next.subject === "Science" && next.reason === "neglect");
check("next: suggests a weak topic", next.topic === "Photosynthesis");
check("next: empty log gives null", M.nextBest([], 10, today) === null);

var h = M.subjectHealth(e, today);
var maths = h.filter(function (x) { return x.subject === "Maths"; })[0];
check("health: maths falling (5 then 4)", maths.trend === "down");
check("health: sorted by minutes", h[0].minutes >= h[h.length - 1].minutes);

var ins = M.insights(e, 10, today);
check("insights: some found", ins.length >= 2);
check("insights: days line present", ins.some(function (x) { return x.key === "inDays"; }));
check("insights: none for empty", M.insights([], 10, today).length === 0);

var notes = "Photosynthesis happens in the chloroplast. Light travels at 300000 km per second in a vacuum. " +
  "The mitochondria releases energy from glucose during respiration. ok. Newton gave three laws of motion that explain movement.";
var cz = M.makeCloze(notes);
check("cloze: makes cards from sentences", cz.length === 4);
check("cloze: number is the blank", cz[1].answer === "300000 km" && cz[1].question.indexOf("_____") !== -1);
check("cloze: key term picked", cz[0].answer === "Photosynthesis" && cz[2].answer === "mitochondria");
check("cloze: empty text gives none", M.makeCloze("").length === 0);
check("cloze: answer removed from question", cz.every(function (c) { return c.question.indexOf(c.answer) === -1; }));

var SY = box.TenketsuSyllabusData;
check("chapters: Class 10 Maths via alias", M.chaptersFor(SY, "Class 10", "Maths")[0] === "Real Numbers");
check("chapters: Class 10 Social Science merged", M.chaptersFor(SY, "Class 10", "Social Science").some(function (c) { return c.indexOf("History: ") === 0; }));
check("chapters: UG engineering subject", M.chaptersFor(SY, "UG engineering", "Computer Science").indexOf("Data Structures") >= 0);
check("chapters: PhD research methods alias", M.chaptersFor(SY, "PhD", "Research Methods").length > 0);
check("chapters: unknown gives none", M.chaptersFor(SY, "Class 10", "Telugu").length === 0);

var plan = M.dailyPlan({ entries: e, subjects: [], syllabus: {}, exams: [], timetable: {}, goalHours: 10, today: today });
check("plan: three blocks for a 10 h goal", plan.blocks.length === 3 && plan.budget === 85);
check("plan: hardest subject first", plan.blocks[0].hardest === true && plan.blocks[0].average === Math.min.apply(null, plan.blocks.map(function (b) { return b.average === null ? 9 : b.average; })));
check("plan: minutes add up near the budget", Math.abs(plan.blocks.reduce(function (a, b) { return a + b.minutes; }, 0) - 85) <= 10);
var exPlan = M.dailyPlan({ entries: e, subjects: ["Biology"], syllabus: {}, exams: [{ name: "Unit test", date: "2026-12-14", subjects: ["Biology"] }], timetable: {}, goalHours: 10, today: today });
var bio = exPlan.blocks.filter(function (b) { return b.subject === "Biology"; })[0];
check("plan: exam in 4 days pulls the subject in", !!bio && bio.why.key === "pwExam" && bio.why.vars.d === 4);
var clPlan = M.dailyPlan({ entries: e, subjects: [], syllabus: { English: [{ n: "Poems", s: 2 }, { n: "Letter writing", s: 1 }] }, exams: [], timetable: { 4: ["English"] }, goalHours: 10, today: today });
var en = clPlan.blocks.filter(function (b) { return b.subject === "English"; })[0];
check("plan: taught in class today -> revise that chapter", !!en && en.kind === "class" && en.chapter === "Letter writing");
check("plan: empty log still plans from subjects", M.dailyPlan({ entries: [], subjects: ["Maths"], syllabus: {}, exams: [], timetable: {}, goalHours: 5, today: today }).blocks.length === 1);

var ch = M.stretch(e, today);
check("stretch: gives a challenge with a subject", !!ch && !!ch.subject && !!ch.key);
check("stretch: none for empty log", M.stretch([], today) === null);

if (failed) { console.error(failed + " failed"); process.exit(1); }
console.log("All smart checks passed");
