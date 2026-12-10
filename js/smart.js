/* smart.js — the "brain" that needs no AI model. Plain rules over the student's own numbers,
   so it is instant, works offline and on the slowest phone, and every answer can be explained.
     parseQuick   "45 min maths triangles 4/5"  ->  form fields
     nextBest     which subject to study next, for how long, and why
     subjectHealth  per-subject confidence trend (going up / down / flat)
     insights     short findings like "your 40+ minute sessions go better"
   Uses TenketsuStats (stats.js) for dates. No DOM here, so tests can run it in Node. */

(function (root) {
  "use strict";
  var S = root.TenketsuStats;

  // Short names people type -> a tidy subject name.
  var ALIASES = {
    math: "Maths", maths: "Maths", mathematics: "Maths", ganit: "Maths",
    phy: "Physics", physics: "Physics", chem: "Chemistry", chemistry: "Chemistry",
    bio: "Biology", biology: "Biology", sci: "Science", science: "Science",
    eng: "English", english: "English", hindi: "Hindi", telugu: "Telugu", sanskrit: "Sanskrit",
    hist: "History", history: "History", geo: "Geography", geography: "Geography",
    civics: "Civics", eco: "Economics", economics: "Economics", sst: "Social Studies",
    cs: "Computer Science", computer: "Computer Science", coding: "Computer Science", accounts: "Accounts"
  };
  var FILLER = /\b(i|did|studied|study|studying|revised|revise|for|on|of|about|the|a|an|and|felt|feel|feeling|confidence|conf|today|yesterday|ago|days?|min|mins|minutes?|hours?|hrs?|h|m|was|it|some|did|session|out|my)\b/gi;

  function titleCase(s) {
    return s.replace(/\s+/g, " ").trim().replace(/\b\w/g, function (c) { return c.toUpperCase(); });
  }

  // Reads one line of free text. Returns only the fields it is sure about.
  function parseQuick(text, today, knownSubjects) {
    var raw = String(text || "").slice(0, 200);
    var rest = " " + raw.toLowerCase() + " ";
    var out = {};
    var m;

    m = rest.match(/(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/);
    if (m) { out.minutes = Math.round(Number(m[1]) * 60); rest = rest.replace(m[0], " "); }
    m = rest.match(/(\d+)\s*(?:m|min|mins|minute|minutes)\b/);
    if (m) { out.minutes = (out.minutes || 0) + Number(m[1]); rest = rest.replace(m[0], " "); }

    m = rest.match(/\b([1-5])\s*\/\s*5\b/) || rest.match(/\b(?:conf(?:idence)?|felt)\s*([1-5])\b/);
    if (m) { out.confidence = Number(m[1]); rest = rest.replace(m[0], " "); }

    var iso = S.toISODate(today);
    if (/\byesterday\b/.test(rest)) out.date = S.addDays(iso, -1);
    else if ((m = rest.match(/\b(\d)\s*days?\s*ago\b/))) { out.date = S.addDays(iso, -Number(m[1])); rest = rest.replace(m[0], " "); }
    else if (/\btoday\b/.test(rest)) out.date = iso;

    // Subject: first try subjects the student already uses, then common short names.
    var known = (knownSubjects || []).slice().sort(function (a, b) { return b.length - a.length; });
    for (var i = 0; i < known.length; i += 1) {
      var k = known[i].toLowerCase();
      var at = rest.indexOf(" " + k + " ");
      if (k && at !== -1) { out.subject = known[i]; rest = rest.replace(" " + k + " ", " "); break; }
    }
    if (!out.subject) {
      var words = rest.split(/[^a-z]+/);
      for (var j = 0; j < words.length; j += 1) {
        if (ALIASES[words[j]]) {
          out.subject = ALIASES[words[j]];
          rest = rest.replace(new RegExp("\\b" + words[j] + "\\b"), " ");
          break;
        }
      }
    }

    var topic = rest.replace(/[,.;:!?()\/-]/g, " ").replace(/\d+/g, " ").replace(FILLER, " ");
    topic = titleCase(topic);
    if (topic.length >= 3) out.topic = topic.slice(0, 80);
    return out;
  }

  // Per subject: confidence over time, latest date, and which way it is heading.
  function subjectHealth(entries, today) {
    var iso = S.toISODate(today);
    var map = {};
    entries.slice().sort(function (a, b) {
      return a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt || 0) - (b.createdAt || 0);
    }).forEach(function (e) {
      var key = e.subject.trim().toLowerCase();
      if (!map[key]) map[key] = { subject: e.subject.trim(), conf: [], minutes: 0, last: "" };
      map[key].conf.push(e.confidence);
      map[key].minutes += e.minutes;
      map[key].subject = e.subject.trim();
      if (e.date > map[key].last) map[key].last = e.date;
    });
    return Object.keys(map).map(function (key) {
      var g = map[key];
      var avg = g.conf.reduce(function (a, b) { return a + b; }, 0) / g.conf.length;
      var trend = "flat";
      if (g.conf.length >= 3) {
        var recent = g.conf.slice(-2);
        var before = g.conf.slice(0, -2);
        var diff = mean(recent) - mean(before);
        if (diff >= 0.5) trend = "up";
        else if (diff <= -0.5) trend = "down";
      } else if (g.conf.length === 2) {
        if (g.conf[1] > g.conf[0]) trend = "up";
        else if (g.conf[1] < g.conf[0]) trend = "down";
      }
      return {
        subject: g.subject, minutes: g.minutes, average: avg, trend: trend,
        series: g.conf.slice(-8), lastDate: g.last, daysSince: g.last ? Math.max(0, S.daysBetween(g.last, iso)) : null
      };
    }).sort(function (a, b) { return b.minutes - a.minutes; });
  }

  function mean(list) {
    return list.reduce(function (a, b) { return a + b; }, 0) / (list.length || 1);
  }

  // The one session that helps most right now. Order of reasons:
  //   1) a subject left alone for 3+ days   2) the lowest-confidence subject (below 3.5)
  //   3) the subject with the least time this week (keeps things balanced)
  function nextBest(entries, goalHours, today) {
    if (!entries.length) return null;
    var iso = S.toISODate(today);
    var health = subjectHealth(entries, today);
    var neglected = S.neglectedSubject(entries, today);
    var weak = S.weakestSubject(entries);
    var pick = null;
    var reason = "balance";

    if (neglected) {
      pick = neglected.subject; reason = "neglect";
    } else if (weak && !weak.onlyOne && weak.average < 3.5) {
      pick = weak.subject; reason = "weak";
    } else {
      var week = S.entriesInWeek(entries, today);
      var least = null;
      health.forEach(function (h) {
        var mins = S.sumMinutes(week.filter(function (e) { return e.subject.trim().toLowerCase() === h.subject.toLowerCase(); }));
        if (!least || mins < least.mins) least = { subject: h.subject, mins: mins };
      });
      pick = least ? least.subject : health[0].subject;
    }

    var info = health.filter(function (h) { return h.subject.toLowerCase() === pick.toLowerCase(); })[0];
    // Suggest the weakest recent topic inside that subject, so the plan is specific.
    var topic = "";
    var worst = 6;
    S.sortNewest(entries).slice(0, 40).forEach(function (e) {
      if (e.subject.trim().toLowerCase() === pick.toLowerCase() && e.confidence < worst) {
        worst = e.confidence; topic = e.topic;
      }
    });

    var target = S.dailyTargetMinutes(goalHours) || 30;
    var left = Math.max(0, target - S.minutesOnDate(entries, iso));
    var minutes = left >= 40 ? 45 : left >= 20 ? 25 : 15;

    return {
      subject: pick, reason: reason, minutes: minutes, topic: topic,
      days: info ? info.daysSince : null, average: info ? info.average : null
    };
  }

  // Up to 5 short findings. Each one is a key for i18n plus the numbers to fill in.
  function insights(entries, goalHours, today) {
    var out = [];
    if (entries.length < 2) return out;
    var health = subjectHealth(entries, today);

    var long = entries.filter(function (e) { return e.minutes >= 40; });
    var short = entries.filter(function (e) { return e.minutes < 40; });
    if (long.length >= 2 && short.length >= 2) {
      var a = mean(long.map(function (e) { return e.confidence; }));
      var b = mean(short.map(function (e) { return e.confidence; }));
      if (a - b >= 0.4) out.push({ icon: "⏱", key: "inLong", vars: { a: a.toFixed(1), b: b.toFixed(1) } });
      else if (b - a >= 0.4) out.push({ icon: "⚡", key: "inShort", vars: { a: b.toFixed(1), b: a.toFixed(1) } });
    }

    var total = S.sumMinutes(entries);
    if (health.length >= 2 && total > 0) {
      var share = Math.round((health[0].minutes / total) * 100);
      if (share >= 40) out.push({ icon: "⚖", key: "inShare", vars: { s: health[0].subject, p: share } });
    }

    health.forEach(function (h) {
      if (h.trend === "up" && out.length < 5) out.push({ icon: "📈", key: "inUp", vars: { s: h.subject } });
    });
    health.forEach(function (h) {
      if (h.trend === "down" && out.length < 5) out.push({ icon: "📉", key: "inDown", vars: { s: h.subject } });
    });

    var marks = S.dayMarks(entries, today);
    var active = marks.filter(function (d) { return d.minutes > 0; }).length;
    out.push({ icon: "🗓", key: "inDays", vars: { n: active } });

    if (typeof goalHours === "number" && goalHours > 0) {
      var need = Math.round((goalHours * 60) / 7);
      var have = Math.round(S.weekMinutes(entries, today) / 7);
      out.push({ icon: have >= need ? "🎯" : "🧭", key: have >= need ? "inPaceOk" : "inPace", vars: { have: have, need: need } });
    }
    return out.slice(0, 6);
  }


  /* Notes -> fill-in-the-blank cards (active recall). No AI: pick the key word of each good sentence.
     Priority: a number, then a Capitalised term that is not the first word, then the longest
     non-common word (6+ letters). Returns [{question, answer}]. */
  var COMMON = /^(because|between|through|without|another|however|therefore|together|important|different|example|following|usually|something|everything|including|several|actually|really|should|would|could|which|their|there|these|those|where|while|about|after|before|other|under|being|called|during|within|become|becomes|people|things|always|around|number|another)$/i;
  function makeCloze(text, max) {
    max = max || 8;
    var clean = String(text || "").replace(/\s+/g, " ").trim().slice(0, 6000);
    var sentences = clean.match(/[^.!?।]+[.!?।]+/g) || (clean ? [clean] : []);
    var out = [], used = {};
    sentences.forEach(function (raw) {
      if (out.length >= max) return;
      var sen = raw.trim();
      var words = sen.split(" ");
      if (words.length < 5 || words.length > 40) return;
      var pick = null, m;
      if ((m = sen.match(/\b\d[\d,.]*(?:\s?%|\s?(?:km|kg|cm|mm|m|g|s|years?|°C))?/))) pick = m[0].trim();
      if (!pick) {
        for (var i = 1; i < words.length; i += 1) {
          var w = words[i].replace(/[^A-Za-zऀ-෿'-]/g, "");
          if (/^[A-Z][a-z]{2,}/.test(w) && !used[w.toLowerCase()]) { pick = w; break; }
        }
      }
      if (!pick) {
        words.forEach(function (x) {
          var w = x.replace(/[^A-Za-z'-]/g, "");
          if (w.length >= 6 && !COMMON.test(w) && !used[w.toLowerCase()] && (!pick || w.length > pick.length)) pick = w;
        });
      }
      if (!pick || pick.length < 2) return;
      var at = sen.indexOf(pick);
      if (at === -1) return;
      used[pick.toLowerCase()] = true;
      out.push({ question: (sen.slice(0, at) + "_____" + sen.slice(at + pick.length)).slice(0, 200), answer: pick.replace(/[.,;:]+$/, "") });
    });
    return out;
  }


  /* ---------- the academic year: syllabus lookup, today's plan, comfort-zone challenge ---------- */
  var SUBJ_ALIAS = { maths: "mathematics", math: "mathematics", evs: "environmental studies", computer: "information technology",
    accounting: "accountancy", programming: "computer science", "research methods": "research methodology" };

  // Suggested chapter names for a subject at a level, from syllabus-data.js. [] when we have none.
  function chaptersFor(data, level, subject) {
    if (!data || !subject) return [];
    var key = String(subject).toLowerCase().trim();
    function pick(table) {
      if (!table) return null;
      var names = Object.keys(table), want = [key, SUBJ_ALIAS[key] || ""];
      for (var i = 0; i < names.length; i += 1) if (want.indexOf(names[i].toLowerCase()) >= 0) return table[names[i]].slice();
      for (i = 0; i < names.length; i += 1) {
        var n = names[i].toLowerCase();
        if (n.indexOf(key) === 0 || key.indexOf(n) === 0) return table[names[i]].slice();
      }
      return null;
    }
    var m = /^Class (\d+)/.exec(level || "");
    if (m) {
      var cls = data.school[m[1]];
      if (!cls) return [];
      if (key === "social science" || key === "social studies") {
        var out = [];
        ["History", "Geography", "Democratic Politics", "Social and Political Life", "Economics"].forEach(function (s) {
          (cls[s] || []).forEach(function (c) { out.push(s + ": " + c); });
        });
        return out;
      }
      return pick(cls) || [];
    }
    if (/^UG /.test(level || "")) {
      var r = pick(data.ug[String(level).slice(3).trim()]);
      if (r) return r;
      for (var b in data.ug) { r = pick(data.ug[b]); if (r) return r; }
      return [];
    }
    if (level === "PG") return pick(data.pg) || [];
    if (level === "PhD") return pick(data.phd) || [];
    return [];
  }

  function findCI(obj, key) {
    var ks = Object.keys(obj || {});
    for (var i = 0; i < ks.length; i += 1) if (ks[i].toLowerCase() === key) return obj[ks[i]];
    return null;
  }

  /* Today's plan: which subject, which chapter, how long, and why.
     o = { entries, subjects, syllabus {Subject: [{n, s: 0 todo | 1 doing | 2 done}]}, exams [{name, date, subjects}],
           timetable {0..6: [subjects taught that weekday]}, goalHours, today } */
  function dailyPlan(o) {
    var today = o.today, iso = S.toISODate(today), wd = today.getDay(), entries = o.entries || [];
    var health = subjectHealth(entries, today), hmap = {};
    health.forEach(function (h) { hmap[h.subject.toLowerCase()] = h; });
    var names = {};
    function add(s) { if (s && String(s).trim()) { var k = String(s).trim().toLowerCase(); if (!names[k]) names[k] = String(s).trim(); } }
    (o.subjects || []).forEach(add);
    health.forEach(function (h) { add(h.subject); });
    Object.keys(o.syllabus || {}).forEach(add);
    (o.exams || []).forEach(function (e) { (e.subjects || []).forEach(add); });
    var taught = ((o.timetable || {})[wd] || []).map(function (s) { return String(s).toLowerCase(); });
    var budget = o.goalHours ? Math.round(o.goalHours * 60 / 7 / 5) * 5 : 60;
    budget = Math.max(30, Math.min(240, budget));

    var cands = Object.keys(names).map(function (k) {
      var s = names[k], h = hmap[k], ch = findCI(o.syllabus, k) || [];
      var rem = ch.filter(function (c) { return c.s !== 2; }), doing = ch.filter(function (c) { return c.s === 1; })[0];
      var ex = null;
      (o.exams || []).forEach(function (e) {
        var d = S.daysBetween(iso, e.date);
        if (!(d >= 0)) return;
        var has = !e.subjects || !e.subjects.length || e.subjects.some(function (x) { return String(x).toLowerCase() === k; });
        if (has && (!ex || d < ex.days)) ex = { days: d, name: e.name };
      });
      var inClass = taught.indexOf(k) >= 0;
      var score = (h ? (5 - h.average) * 1.5 : 2) + (h ? Math.min(h.daysSince, 10) * 0.4 : 1.5) +
        (ex && ex.days <= 45 ? (45 - ex.days) / 5 : 0) + (inClass ? 2.5 : 0) + (ch.length ? rem.length / ch.length * 2 : 0);
      var low = null;
      entries.forEach(function (e) {
        if (e.subject.trim().toLowerCase() === k && e.confidence <= 3 && (!low || e.confidence < low.confidence)) low = e;
      });
      var kind, chapter;
      if (inClass) { kind = "class"; chapter = doing ? doing.n : rem[0] ? rem[0].n : low ? low.topic : ""; }
      else if (ex && ex.days <= 14 && low) { kind = "revise"; chapter = low.topic; }
      else if (doing) { kind = "learn"; chapter = doing.n; }
      else if (low) { kind = "fix"; chapter = low.topic; }
      else if (rem[0]) { kind = "learn"; chapter = rem[0].n; }
      else { kind = "revise"; chapter = ch.length ? ch[ch.length - 1].n : ""; }
      var why = ex && ex.days <= 14 ? { key: "pwExam", vars: { s: s, d: ex.days, e: ex.name } }
        : inClass ? { key: "pwClass", vars: { s: s } }
        : h && h.average < 3.5 ? { key: "pwWeak", vars: { s: s, a: h.average.toFixed(1) } }
        : h && h.daysSince >= 4 ? { key: "pwNeglect", vars: { s: s, d: h.daysSince } }
        : ch.length ? { key: "pwSyllabus", vars: { s: s, r: rem.length, t: ch.length } }
        : { key: "pwBalance", vars: { s: s } };
      return { subject: s, chapter: chapter, kind: kind, why: why, score: score, average: h ? h.average : null };
    }).sort(function (a, b) { return b.score - a.score; });

    var n = budget < 45 ? 1 : budget < 75 ? 2 : 3;
    var picked = cands.slice(0, n);
    // Hardest first: the lowest-confidence subject goes to the top while energy is highest.
    var hardest = null;
    picked.forEach(function (p) { if (p.average !== null && (!hardest || p.average < hardest.average)) hardest = p; });
    if (hardest) { picked.splice(picked.indexOf(hardest), 1); picked.unshift(hardest); hardest.hardest = true; }
    var shares = picked.length === 1 ? [1] : picked.length === 2 ? [0.6, 0.4] : [0.45, 0.35, 0.2];
    picked.forEach(function (p, i) { p.minutes = Math.max(15, Math.round(budget * shares[i] / 5) * 5); p.id = iso + "|" + p.subject.toLowerCase(); });
    return { date: iso, budget: budget, blocks: picked };
  }

  /* One challenge a day that pushes the student out of their comfort zone, built from their own log. */
  function stretch(entries, today) {
    var health = subjectHealth(entries, today);
    if (!health.length) return null;
    var weak = health.slice().sort(function (a, b) { return a.average - b.average; })[0];
    var week = S.entriesInWeek(entries, today), total = S.sumMinutes(week);
    if (total >= 60 && weak.average < 3.5) {
      var comfy = 0;
      week.forEach(function (e) {
        var h = health.filter(function (x) { return x.subject.toLowerCase() === e.subject.trim().toLowerCase(); })[0];
        if (h && h.average >= 4) comfy += e.minutes;
      });
      var p = Math.round(comfy / total * 100);
      if (p >= 50) return { key: "chComfort", vars: { p: p, s: weak.subject }, subject: weak.subject, minutes: 25 };
    }
    if (weak.average < 3.5 && weak.daysSince >= 3) return { key: "chAvoid", vars: { s: weak.subject, d: weak.daysSince }, subject: weak.subject, minutes: 25 };
    if (week.length >= 3) {
      var avg = Math.round(total / week.length);
      if (avg < 30) { var m = Math.min(60, Math.round((avg + 15) / 5) * 5); return { key: "chLonger", vars: { a: avg, m: m }, subject: weak.subject, minutes: m }; }
    }
    var last = S.sortNewest(entries).slice(0, 5);
    if (last.length >= 5 && last.every(function (e) { return e.confidence >= 4; })) return { key: "chHarder", vars: { s: last[0].subject }, subject: last[0].subject, minutes: 30 };
    return { key: "chHardFirst", vars: { s: weak.subject }, subject: weak.subject, minutes: 25 };
  }

  root.TenketsuSmart = { parseQuick: parseQuick, subjectHealth: subjectHealth, nextBest: nextBest, insights: insights, makeCloze: makeCloze, chaptersFor: chaptersFor, dailyPlan: dailyPlan, stretch: stretch };
})(typeof window !== "undefined" ? window : globalThis);
