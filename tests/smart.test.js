/* Checks the rule-based brain (smart.js) with a made-up week.
   Run from the project folder: node tests/smart.test.js */
"use strict";
var fs = require("fs"), path = require("path"), vm = require("vm");
var box = {};
["stats.js", "smart.js"].forEach(function (f) { vm.runInNewContext(fs.readFileSync(path.join(__dirname, "..", "js", f), "utf8"), box); });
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

if (failed) { console.error(failed + " failed"); process.exit(1); }
console.log("All smart checks passed");
