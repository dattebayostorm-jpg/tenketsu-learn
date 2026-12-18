/* year.js — the student's whole academic year: exams, class timetable, syllabus progress,
   today's plan (which subject, which chapter, how long, why), the comfort-zone challenge,
   and the questions + quick test after every focus session. All saved only in this browser. */

(function () {
  "use strict";
  var K = { syl: "tenketsu-syllabus-v1", exams: "tenketsu-exams-v1", tt: "tenketsu-timetable-v1", plan: "tenketsu-plan-v1", stretch: "tenketsu-stretch-v1" };
  var $ = function (id) { return document.getElementById(id); };
  var i18n = window.TenketsuI18n, S = window.TenketsuStats, smart = window.TenketsuSmart, app = function () { return window.TenketsuApp; };
  var t = function (k, v) { return i18n.t(k, v); };
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function read(k, d) { try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? d : v; } catch (e) { return d; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function profile() { return (window.TenketsuSetup && window.TenketsuSetup.read()) || {}; }
  function todayIso() { return S.toISODate(new Date()); }
  function sameSubj(a, b) { return String(a).trim().toLowerCase() === String(b).trim().toLowerCase(); }

  var syllabus = read(K.syl, {});      // { Subject: [{ n: chapter, s: 0 todo | 1 doing | 2 done }] }
  var exams = read(K.exams, []);       // [{ id, name, date, subjects: [] }]
  var timetable = read(K.tt, {});      // { 1: ["Maths", ...], ... 6: [...] }  (weekday numbers, Sunday 0)
  if (!syllabus || typeof syllabus !== "object" || Array.isArray(syllabus)) syllabus = {};
  if (!Array.isArray(exams)) exams = [];
  if (!timetable || typeof timetable !== "object") timetable = {};

  function subjects() {
    var list = (profile().subjects || []).slice();
    app().snapshot().health.forEach(function (h) { if (!list.some(function (s) { return sameSubj(s, h.subject); })) list.push(h.subject); });
    Object.keys(syllabus).forEach(function (s) { if (!list.some(function (x) { return sameSubj(x, s); })) list.push(s); });
    return list;
  }
  function sylFor(subject) {
    var key = Object.keys(syllabus).filter(function (k) { return sameSubj(k, subject); })[0];
    if (!key) { key = subject; syllabus[key] = []; }
    return syllabus[key];
  }
  function suggest(subject) { return smart.chaptersFor(window.TenketsuSyllabusData, profile().level || "Class 10", subject); }

  /* ======================= YEAR VIEW ======================= */
  function renderYear() {
    var p = profile(), next = upcoming()[0];
    $("year-sub").textContent = [p.level, p.stream, p.section ? t("suSectionShort") + " " + p.section : ""].filter(Boolean).join(" · ") +
      (next ? "  —  " + t("yearNext", { e: next.name, d: next.days }) : "");
    renderExams(); renderTimetable(); renderSyllabus();
  }

  function upcoming() {
    var iso = todayIso();
    return exams.map(function (e) { return { id: e.id, name: e.name, date: e.date, subjects: e.subjects || [], days: S.daysBetween(iso, e.date) }; })
      .filter(function (e) { return e.days >= 0; }).sort(function (a, b) { return a.days - b.days; });
  }
  function renderExams() {
    var list = upcoming();
    $("exam-list").innerHTML = list.length ? list.map(function (e) {
      var when = e.days === 0 ? t("examToday") : e.days === 1 ? t("examTomorrow") : t("examIn", { d: e.days });
      return '<li><div><b>' + esc(e.name) + '</b><span class="small muted">' +
        new Date(e.date + "T00:00:00").toLocaleDateString(i18n.dateLocale(), { day: "numeric", month: "short" }) + " · " +
        esc(e.subjects.length ? e.subjects.join(", ") : t("examAll")) + '</span></div><span class="exam-when' + (e.days <= 7 ? " soon" : "") + '">' + when +
        '</span><button class="icon-btn del" data-exam="' + esc(e.id) + '" aria-label="' + t("examDel") + '">×</button></li>';
    }).join("") : '<li class="muted small">' + t("examNone") + "</li>";
    $("exam-subjects").innerHTML = subjects().map(function (s) { return '<button type="button" class="chip" data-s="' + esc(s) + '">' + esc(s) + "</button>"; }).join("");
  }
  $("exam-subjects").addEventListener("click", function (e) { var b = e.target.closest("[data-s]"); if (b) b.classList.toggle("on"); });
  $("exam-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var name = $("exam-name").value.trim(), date = $("exam-date").value;
    if (!name || name.length > 40 || S.looksLikeJunk(name)) { $("exam-error").textContent = t("examNeedName"); return; }
    if (!date || S.daysBetween(todayIso(), date) < 0) { $("exam-error").textContent = t("examNeedDate"); return; }
    var subs = []; $("exam-subjects").querySelectorAll(".chip.on").forEach(function (b) { subs.push(b.dataset.s); });
    exams.push({ id: "x" + Date.now().toString(36), name: name, date: date, subjects: subs });
    write(K.exams, exams); resetPlan();
    $("exam-error").textContent = ""; this.reset(); this.closest("details").open = false;
    app().toast(t("examSaved")); app().render();
  });
  $("exam-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-exam]");
    if (!b) return;
    exams = exams.filter(function (x) { return x.id !== b.dataset.exam; });
    write(K.exams, exams); resetPlan(); app().render();
  });

  function renderTimetable() {
    var subs = subjects();
    if (!subs.length) { $("timetable").innerHTML = '<p class="small muted">' + t("ttNoSubjects") + "</p>"; return; }
    var base = new Date(2026, 0, 5); // a Monday
    var rows = "";
    for (var d = 1; d <= 6; d += 1) {
      var name = new Date(base.getTime() + (d - 1) * 86400000).toLocaleDateString(i18n.dateLocale(), { weekday: "short" });
      var on = (timetable[d] || []).map(function (s) { return s.toLowerCase(); });
      rows += '<div class="tt-row' + (new Date().getDay() === d ? " today" : "") + '"><span class="tt-day">' + esc(name) + '</span><div class="chipset">' +
        subs.map(function (s) { return '<button type="button" class="chip' + (on.indexOf(s.toLowerCase()) >= 0 ? " on" : "") + '" data-d="' + d + '" data-s="' + esc(s) + '">' + esc(s) + "</button>"; }).join("") +
        "</div></div>";
    }
    $("timetable").innerHTML = rows;
  }
  $("timetable").addEventListener("click", function (e) {
    var b = e.target.closest("[data-d]");
    if (!b) return;
    var d = b.dataset.d, list = timetable[d] || [], s = b.dataset.s;
    var at = list.map(function (x) { return x.toLowerCase(); }).indexOf(s.toLowerCase());
    if (at >= 0) list.splice(at, 1); else list.push(s);
    timetable[d] = list; write(K.tt, timetable); resetPlan();
    b.classList.toggle("on", at < 0);
  });

  var openSubj = null;
  function renderSyllabus() {
    var subs = subjects(), all = 0, done = 0;
    $("syllabus").innerHTML = subs.map(function (s) {
      var ch = sylFor(s), d = ch.filter(function (c) { return c.s === 2; }).length;
      all += ch.length; done += d;
      var pct = ch.length ? Math.round(d / ch.length * 100) : 0;
      var isOpen = openSubj && sameSubj(openSubj, s);
      return '<div class="syl' + (isOpen ? " open" : "") + '" data-subj="' + esc(s) + '">' +
        '<button type="button" class="syl-head" data-toggle="1"><b>' + esc(s) + '</b><span class="syl-bar"><i style="width:' + pct + '%"></i></span><span class="small muted">' +
        (ch.length ? t("sylDone", { d: d, t: ch.length }) : t("sylEmpty")) + "</span></button>" +
        (isOpen ? '<div class="syl-body">' +
          (ch.length ? '<ol class="chapters">' + ch.map(function (c, i) {
            return '<li><button type="button" class="ch s' + c.s + '" data-i="' + i + '"><i></i><span>' + esc(c.n) + "</span></button></li>";
          }).join("") + "</ol>" : "") +
          (!ch.length && suggest(s).length ? '<button type="button" class="btn small" data-load="1">' + t("sylLoad") + "</button>" : "") +
          '<form class="inline syl-add"><input maxlength="80" placeholder="' + esc(t("sylAddPh")) + '"><button class="btn small" type="submit">' + t("sylAdd") + "</button></form>" +
          "</div>" : "") + "</div>";
    }).join("") || '<p class="small muted">' + t("ttNoSubjects") + "</p>";
    $("syl-total").textContent = all ? t("sylOverall", { p: Math.round(done / all * 100) }) : "";
  }
  $("syllabus").addEventListener("click", function (e) {
    var box = e.target.closest(".syl");
    if (!box) return;
    var s = box.dataset.subj;
    if (e.target.closest("[data-toggle]")) { openSubj = openSubj && sameSubj(openSubj, s) ? null : s; renderSyllabus(); return; }
    if (e.target.closest("[data-load]")) {
      var ch = sylFor(s);
      suggest(s).forEach(function (n) { ch.push({ n: n, s: 0 }); });
      write(K.syl, syllabus); resetPlan(); renderSyllabus(); return;
    }
    var b = e.target.closest(".ch");
    if (b) {
      var c = sylFor(s)[Number(b.dataset.i)];
      c.s = (c.s + 1) % 3;
      write(K.syl, syllabus); resetPlan();
      b.className = "ch s" + c.s;
      renderSyllabusHead();
    }
  });
  function renderSyllabusHead() { var o = openSubj; renderSyllabus(); openSubj = o; }
  $("syllabus").addEventListener("submit", function (e) {
    e.preventDefault();
    var box = e.target.closest(".syl"), input = e.target.querySelector("input"), v = input.value.trim();
    if (!v || S.looksLikeJunk(v)) return;
    sylFor(box.dataset.subj).push({ n: v.slice(0, 80), s: 0 });
    write(K.syl, syllabus); resetPlan(); renderSyllabus();
    var again = document.querySelector('.syl[data-subj="' + box.dataset.subj.replace(/"/g, '\\"') + '"] .syl-add input');
    if (again) again.focus();
  });

  /* ======================= TODAY: plan + challenge ======================= */
  function resetPlan() { write(K.plan, null); }
  function planToday() {
    var saved = read(K.plan, null), iso = todayIso();
    if (saved && saved.date === iso && saved.blocks && (saved.sig === entriesSig() || planStarted(saved))) return saved;
    var snap = app().snapshot();
    var plan = smart.dailyPlan({ entries: app().entries(), subjects: profile().subjects || [], syllabus: syllabus, exams: exams,
      timetable: timetable, goalHours: snap.goalHours, today: new Date() });
    plan.sig = entriesSig();
    plan.had = {};
    plan.blocks.forEach(function (b) { plan.had[b.subject] = minutesToday(b.subject); });
    if (plan.blocks.length) write(K.plan, plan);
    return plan;
  }
  // The plan follows the log: new sessions rebuild it, until the student has started working on it.
  function entriesSig() {
    return app().entries().map(function (e) { return [e.date, e.subject, e.topic, e.minutes, e.confidence].join("|"); }).join("\n");
  }
  function planStarted(plan) {
    return plan.blocks.some(function (b) { return minutesToday(b.subject) > ((plan.had || {})[b.subject] || 0); });
  }
  function minutesToday(subject) {
    var iso = todayIso(), m = 0;
    app().entries().forEach(function (e) { if (e.date === iso && sameSubj(e.subject, subject)) m += e.minutes; });
    return m;
  }
  var KIND = { learn: "kLearn", fix: "kFix", revise: "kRevise", "class": "kClass" };
  function renderPlan() {
    var plan = planToday(), due = app().dueCount();
    if (!plan.blocks.length) { $("plan-list").innerHTML = '<li class="muted small">' + t("planEmpty") + "</li>"; $("plan-meta").textContent = ""; return null; }
    var allDone = true, firstOpen = null;
    $("plan-list").innerHTML = plan.blocks.map(function (b, i) {
      var done = minutesToday(b.subject) >= b.minutes * 0.6;
      if (!done) { allDone = false; if (!firstOpen) firstOpen = b; }
      return '<li class="plan-item' + (done ? " done" : "") + '"><span class="plan-n">' + (done ? "✓" : i + 1) + '</span><div class="plan-main">' +
        '<p class="plan-top"><b>' + esc(b.subject) + "</b>" + (b.chapter ? " — " + esc(b.chapter) : "") + "</p>" +
        '<p class="small muted">' + (b.hardest ? '<span class="kind hard">' + t("kHardest") + "</span> " : "") + '<span class="kind">' + t(KIND[b.kind]) + "</span> " +
        esc(t(b.why.key, b.why.vars)) + "</p></div>" +
        '<span class="plan-min">' + b.minutes + "′</span>" +
        (done ? "" : '<button class="btn small' + (b === firstOpen ? " primary" : "") + '" data-plan="' + i + '">' + t("planStart") + "</button>") + "</li>";
    }).join("") + (due ? '<li class="plan-cards"><a href="#coach">' + t("planCards", { n: due }) + "</a></li>" : "");
    $("plan-meta").textContent = t("planBudget", { m: plan.budget });
    $("plan-done").hidden = !allDone;
    return firstOpen;
  }
  $("plan-list").addEventListener("click", function (e) {
    var b = e.target.closest("[data-plan]");
    if (!b) return;
    var blk = planToday().blocks[Number(b.dataset.plan)];
    app().startFocus(blk.subject, blk.chapter, blk.minutes > 45 ? 45 : blk.minutes);
  });
  $("plan-replan").addEventListener("click", function () { resetPlan(); renderToday(); app().toast(t("planRebuilt")); });

  function renderStretch() {
    var ch = smart.stretch(app().entries(), new Date()), st = read(K.stretch, { date: "", count: 0 });
    if (!ch) { $("stretch-card").hidden = true; return; }
    $("stretch-card").hidden = false;
    var doneToday = st.date === todayIso();
    $("stretch-text").textContent = t(ch.key, ch.vars);
    $("stretch-go").hidden = doneToday;
    $("stretch-go").dataset.s = ch.subject; $("stretch-go").dataset.m = ch.minutes;
    $("stretch-state").textContent = doneToday ? t("stretchDone") : st.count ? t("stretchDays", { n: st.count }) : "";
    $("stretch-card").classList.toggle("done", doneToday);
    $("stretch-card").dataset.subject = ch.subject; $("stretch-card").dataset.minutes = ch.minutes;
  }
  $("stretch-go").addEventListener("click", function () { app().startFocus(this.dataset.s, "", Number(this.dataset.m) || 25); });

  // A logged session that matches today's challenge counts as a stretch day.
  function checkStretch(logged) {
    var card = $("stretch-card"), st = read(K.stretch, { date: "", count: 0 });
    if (st.date === todayIso() || !card.dataset.subject) return false;
    if (sameSubj(logged.subject, card.dataset.subject) && logged.minutes >= Number(card.dataset.minutes) * 0.8) {
      write(K.stretch, { date: todayIso(), count: (st.count || 0) + 1 });
      return true;
    }
    return false;
  }

  function renderToday() {
    var first = renderPlan();
    // "Next up" follows the plan when there is one.
    if (first) {
      $("next-subject").textContent = first.subject;
      $("next-why").textContent = t(first.why.key, first.why.vars) + (first.chapter ? "  " + t("topicTry", { t: first.chapter }) : "");
      $("next-start-text").textContent = t("startFocus", { n: Math.min(45, first.minutes) });
      var card = $("next-card").dataset;
      card.subject = first.subject; card.topic = first.chapter || ""; card.minutes = Math.min(45, first.minutes);
    }
    renderStretch();
  }

  /* ======================= AFTER A SESSION ======================= */
  // Questions after "session complete": did you finish the chapter, then a quick test from your own cards.
  function afterSession(logged, next) {
    var stretched = checkStretch(logged);
    var ch = sylFor(logged.subject), topic = String(logged.topic || "").trim();
    var hit = ch.filter(function (c) { return sameSubj(c.n, topic) || c.n.toLowerCase().indexOf(topic.toLowerCase()) >= 0 && topic.length >= 4; })[0];
    $("after-chapter").hidden = false;
    $("ac-q").textContent = t("acChapterQ", { t: hit ? hit.n : topic });
    $("ac-buttons").onclick = function (e) {
      var b = e.target.closest("[data-ac]");
      if (!b) return;
      var s = Number(b.dataset.ac);
      if (hit) hit.s = Math.max(hit.s, s); else if (topic) ch.push({ n: topic, s: s });
      write(K.syl, syllabus);
      $("after-chapter").hidden = true;
      runTest(logged, function () { next(stretched); });
    };
  }

  function runTest(logged, next) {
    var all = app().cards(), iso = todayIso();
    var mine = all.filter(function (c) {
      if (c.createdAt && S.toISODate(new Date(c.createdAt)) === iso) return false;
      return c.subject ? sameSubj(c.subject, logged.subject)
        : (c.question + " " + c.answer).toLowerCase().indexOf(logged.subject.toLowerCase()) >= 0 ||
          (logged.topic && (c.question + " " + c.answer).toLowerCase().indexOf(String(logged.topic).toLowerCase()) >= 0);
    }).sort(function (a, b) { return (S.isCardDue(b, iso) ? 1 : 0) - (S.isCardDue(a, iso) ? 1 : 0); }).slice(0, 5);
    if (!mine.length) { next(); return; }
    var i = 0, score = 0;
    $("after-test").hidden = false;
    function show() {
      if (i >= mine.length) {
        $("test-body").innerHTML = '<p class="test-score">' + t("testScore", { s: score, n: mine.length }) + '</p><p class="small muted">' + t("testScoreHint") + "</p>" +
          '<button class="btn primary" type="button" id="test-next">' + t("testNext") + "</button>";
        $("test-next").onclick = function () { $("after-test").hidden = true; next(); };
        return;
      }
      var c = mine[i];
      $("test-count").textContent = t("testOf", { i: i + 1, n: mine.length });
      $("test-body").innerHTML = '<p class="test-q">' + esc(c.question) + '</p><textarea id="test-a" rows="2" placeholder="' + esc(t("testPh")) + '"></textarea>' +
        '<button class="btn" type="button" id="test-show">' + t("testShow") + "</button>";
      $("test-a").focus();
      $("test-show").onclick = function () {
        $("test-show").remove();
        var ans = document.createElement("div");
        ans.className = "test-ans";
        ans.innerHTML = "<p>" + esc(c.answer) + '</p><div class="inline center"><button class="btn danger" data-g="0">' + t("testMissed") + '</button><button class="btn primary" data-g="1">' + t("testGot") + "</button></div>";
        $("test-body").appendChild(ans);
        ans.onclick = function (e) {
          var g = e.target.closest("[data-g]");
          if (!g) return;
          var ok = g.dataset.g === "1";
          if (ok) score += 1;
          app().gradeCard(c.id, ok);
          i += 1; show();
        };
      };
    }
    show();
  }

  /* Seed the year from the first-run setup: suggested chapters and the exam date. */
  function seedFromProfile(p) {
    (p.subjects || []).forEach(function (s) {
      var ch = sylFor(s);
      if (!ch.length) suggest(s).forEach(function (n) { ch.push({ n: n, s: 0 }); });
    });
    write(K.syl, syllabus);
    if (p.exam && !exams.some(function (e) { return e.date === p.exam; })) {
      exams.push({ id: "x" + Date.now().toString(36), name: t("examDefault"), date: p.exam, subjects: [] });
      write(K.exams, exams);
    }
    resetPlan();
  }

  // Every subject the student has, with its chapters (their own list, else the suggested one). Used by the coach.
  function knownChapters() {
    return subjects().map(function (sub) {
      var own = sylFor(sub).map(function (c) { return c.n; });
      return { subject: sub, chapters: own.length ? own : suggest(sub) };
    });
  }

  window.TenketsuYear = { afterSession: afterSession, seedFromProfile: seedFromProfile, reset: resetPlan, knownChapters: knownChapters };
  app().onRender(function () { renderToday(); renderYear(); });
  renderToday(); renderYear();
})();
