/* onboard.js — first-run setup. Asks the student who they are, once, and sets the whole app up from it:
   language, name, class/level, stream, section, subjects, weekly goal, exam date and a daily study time.
   Everything is saved only in this browser (no account, no server). Can be reopened from the Me tab. */

(function () {
  "use strict";
  var KEY = "tenketsu-profile-v1", COACH_KEY = "tenketsu-coach-profile";
  var $ = function (id) { return document.getElementById(id); };
  var i18n = window.TenketsuI18n, t = function (k, v) { return i18n.t(k, v); };
  var app = function () { return window.TenketsuApp; };

  var LEVELS = [];
  for (var c = 1; c <= 12; c += 1) LEVELS.push("Class " + c);
  ["science", "engineering", "medicine", "commerce", "arts"].forEach(function (s) { LEVELS.push("UG " + s); });
  LEVELS.push("PG", "PhD");
  var STREAMS = ["Science (PCM)", "Science (PCB)", "Commerce", "Arts / Humanities"];

  function regional() { var l = i18n.current(); return l === "te" ? "Telugu" : "Hindi"; }
  function suggestSubjects(level, stream) {
    var n = /^Class (\d+)/.test(level) ? Number(level.slice(6)) : 0;
    if (n && n <= 5) return ["English", "Maths", "EVS", regional()];
    if (n && n <= 10) return ["English", "Maths", "Science", "Social Science", regional(), "Computer"];
    if (n) {
      if (/PCM/.test(stream)) return ["Physics", "Chemistry", "Maths", "English", "Computer Science"];
      if (/PCB/.test(stream)) return ["Physics", "Chemistry", "Biology", "English"];
      if (/Commerce/.test(stream)) return ["Accountancy", "Business Studies", "Economics", "Maths", "English"];
      return ["History", "Political Science", "Geography", "Economics", "English", "Psychology"];
    }
    var ug = {
      "UG science": ["Physics", "Chemistry", "Maths", "Biology", "Statistics"],
      "UG engineering": ["Maths", "Physics", "Programming", "Data Structures", "Electronics", "Mechanics"],
      "UG medicine": ["Anatomy", "Physiology", "Biochemistry", "Pathology", "Pharmacology", "Microbiology"],
      "UG commerce": ["Accounting", "Economics", "Business Law", "Taxation", "Statistics"],
      "UG arts": ["History", "Political Science", "English Literature", "Sociology", "Psychology"]
    };
    return ug[level] || ["Research Methods", "Literature Review", "Statistics", "Academic Writing"];
  }
  function suggestGoal(level) {
    var n = /^Class (\d+)/.test(level) ? Number(level.slice(6)) : 0;
    if (n && n <= 5) return 5;
    if (n && n <= 8) return 8;
    if (n && n <= 10) return 12;
    if (n) return 15;
    return /^UG/.test(level) ? 12 : 15;
  }
  function needsStream(level) { return level === "Class 11" || level === "Class 12"; }

  function read() { try { return JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { return null; } }
  function write(p) { try { localStorage.setItem(KEY, JSON.stringify(p)); return true; } catch (e) { return false; } }

  var step = 0, STEPS = 6, p = null, chosen = [], extra = [];

  function open() {
    var old = read() || {};
    var snap = app().snapshot();
    p = {
      name: old.name || "", level: old.level || "Class 10", stream: old.stream || STREAMS[0], section: old.section || "",
      goalHours: old.goalHours || snap.goalHours || null, exam: old.exam || "", remindAt: old.remindAt || "18:00"
    };
    chosen = (old.subjects || []).slice();
    extra = chosen.filter(function (s) { return suggestSubjects(p.level, p.stream).indexOf(s) === -1; });
    $("su-name").value = p.name;
    $("su-level").innerHTML = LEVELS.map(function (l) { return "<option>" + l + "</option>"; }).join("");
    $("su-level").value = p.level;
    $("su-stream").innerHTML = STREAMS.map(function (s) { return "<option>" + s + "</option>"; }).join("");
    $("su-stream").value = p.stream;
    $("su-section").value = p.section;
    $("su-exam").value = p.exam;
    $("su-time").value = p.remindAt;
    drawLang();
    go(0);
    $("setup").hidden = false;
  }

  function drawLang() {
    document.querySelectorAll("#su-langs [data-lang]").forEach(function (b) { b.classList.toggle("on", b.dataset.lang === i18n.current()); });
  }

  function go(n) {
    step = Math.max(0, Math.min(STEPS - 1, n));
    document.querySelectorAll("#setup .su-step").forEach(function (el, i) { el.hidden = i !== step; });
    $("su-dots").innerHTML = Array.apply(null, Array(STEPS)).map(function (_, i) { return '<i class="' + (i <= step ? "on" : "") + '"></i>'; }).join("");
    $("su-back").hidden = step === 0 || step === STEPS - 1;
    $("su-next").hidden = step === STEPS - 1;
    $("su-next").textContent = step === 0 ? t("suStart") : t("suNext");
    $("su-error").textContent = "";
    $("su-stream-row").hidden = !needsStream($("su-level").value);
    if (step === 2) drawSubjects();
    if (step === 3) drawGoal();
    if (step === 5) drawDone();
    var focusable = document.querySelector("#setup .su-step:not([hidden]) input, #setup .su-step:not([hidden]) select");
    if (focusable && step > 0) focusable.focus();
  }

  function drawSubjects() {
    var list = suggestSubjects($("su-level").value, $("su-stream").value).concat(extra.filter(function (s, i, a) { return a.indexOf(s) === i; }));
    list = list.filter(function (s, i) { return list.indexOf(s) === i; });
    if (!chosen.length) chosen = list.slice(0, 4);
    $("su-subjects").innerHTML = list.map(function (s) {
      return '<button type="button" class="chip' + (chosen.indexOf(s) >= 0 ? " on" : "") + '" data-s="' + s.replace(/"/g, "&quot;") + '">' + s.replace(/</g, "&lt;") + "</button>";
    }).join("");
  }

  function drawGoal() {
    if (!p.goalHours) p.goalHours = suggestGoal($("su-level").value);
    $("su-goal").value = p.goalHours;
    $("su-goal-num").textContent = p.goalHours;
    $("su-goal-hint").textContent = t("suGoalHint", { m: Math.round(p.goalHours * 60 / 7), s: suggestGoal($("su-level").value) });
  }

  function drawDone() {
    var name = $("su-name").value.trim();
    $("su-done-title").textContent = name ? t("suDoneName", { n: name }) : t("suDone");
    var lvl = $("su-level").value + (needsStream($("su-level").value) ? " · " + $("su-stream").value : "") + ($("su-section").value.trim() ? " · " + t("suSectionShort") + " " + $("su-section").value.trim() : "");
    var esc = function (x) { return String(x).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); };
    var rows = [[t("suLblClass"), lvl], [t("suLblSubjects"), chosen.join(", ")], [t("suLblGoal"), t("suGoalLine", { h: p.goalHours })]];
    if ($("su-exam").value) rows.push([t("suLblExam"), new Date($("su-exam").value + "T00:00:00").toLocaleDateString(i18n.dateLocale(), { day: "numeric", month: "short", year: "numeric" })]);
    rows.push([t("suLblTime"), $("su-time").value || "18:00"]);
    $("su-summary").innerHTML = rows.map(function (r) { return "<li><span>" + esc(r[0]) + "</span><b>" + esc(r[1]) + "</b></li>"; }).join("");
    $("su-go").textContent = t("suFirst", { s: chosen[0] || "" });
  }

  function validate() {
    if (step === 1) {
      var nm = $("su-name").value.trim();
      if (nm && (nm.length > 30 || /[<>{}]/.test(nm))) { $("su-error").textContent = t("suNameBad"); return false; }
      var sec = $("su-section").value.trim();
      if (sec.length > 10) { $("su-error").textContent = t("suSectionBad"); return false; }
    }
    if (step === 2 && !chosen.length) { $("su-error").textContent = t("suPickOne"); return false; }
    if (step === 3) {
      var g = Number($("su-goal").value);
      if (!(g >= 1 && g <= 80)) { $("su-error").textContent = t("goal-invalid"); return false; }
      var ex = $("su-exam").value;
      if (ex && new Date(ex + "T00:00:00") < new Date(new Date().toDateString())) { $("su-error").textContent = t("suExamPast"); return false; }
    }
    return true;
  }

  function finish(startNow) {
    var profile = {
      done: true, name: $("su-name").value.trim(), level: $("su-level").value,
      stream: needsStream($("su-level").value) ? $("su-stream").value : "", section: $("su-section").value.trim(),
      subjects: chosen.slice(0, 12), goalHours: p.goalHours, exam: $("su-exam").value, remindAt: $("su-time").value || "18:00"
    };
    write(profile);
    try { localStorage.setItem(COACH_KEY, JSON.stringify({ level: profile.level, exam: profile.exam })); } catch (e) { /* ignore */ }
    $("setup").hidden = true;
    if (window.TenketsuYear) window.TenketsuYear.seedFromProfile(profile);
    app().applyProfile(profile);
    if (startNow) app().startFocus(chosen[0] || "", "", 25);
  }

  /* ---------- events ---------- */
  $("su-next").addEventListener("click", function () {
    if (!validate()) return;
    if (step === 1) {
      var lv = $("su-level").value, st = $("su-stream").value;
      if (lv !== p.level || st !== p.stream) { chosen = []; p.goalHours = null; }
      p.level = lv; p.stream = st;
    }
    if (step === 3) p.goalHours = Number($("su-goal").value);
    go(step + 1);
  });
  $("su-back").addEventListener("click", function () { go(step - 1); });
  $("su-level").addEventListener("change", function () { $("su-stream-row").hidden = !needsStream(this.value); });
  $("su-langs").addEventListener("click", function (e) {
    var b = e.target.closest("[data-lang]");
    if (!b) return;
    app().setLang(b.dataset.lang);
    drawLang();
    go(step);
  });
  $("su-subjects").addEventListener("click", function (e) {
    var b = e.target.closest("[data-s]");
    if (!b) return;
    var s = b.dataset.s, at = chosen.indexOf(s);
    if (at >= 0) chosen.splice(at, 1); else chosen.push(s);
    b.classList.toggle("on", at < 0);
    $("su-error").textContent = "";
  });
  $("su-add-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var v = $("su-add").value.trim().replace(/\s+/g, " ");
    if (!v) return;
    if (v.length > 40 || /[<>{}]/.test(v) || (window.TenketsuStats.looksLikeJunk && window.TenketsuStats.looksLikeJunk(v))) { $("su-error").textContent = t("suSubjectBad"); return; }
    v = v.replace(/\b\w/g, function (ch) { return ch.toUpperCase(); });
    if (extra.indexOf(v) < 0) extra.push(v);
    if (chosen.indexOf(v) < 0) chosen.push(v);
    $("su-add").value = "";
    drawSubjects();
  });
  $("su-goal").addEventListener("input", function () { p.goalHours = Number(this.value); $("su-goal-num").textContent = this.value; $("su-goal-hint").textContent = t("suGoalHint", { m: Math.round(this.value * 60 / 7), s: suggestGoal($("su-level").value) }); });
  $("su-remind").addEventListener("click", function () {
    $("remind-time").value = $("su-time").value || "18:00";
    $("remind-btn").click();
    this.textContent = t("suRemindAdded");
  });
  $("su-go").addEventListener("click", function () { finish(true); });
  $("su-explore").addEventListener("click", function () { finish(false); });
  $("su-sample").addEventListener("click", function () { $("setup").hidden = true; $("load-sample").click(); });
  $("su-skip").addEventListener("click", function () {
    var old = read() || {};
    old.done = true; write(old);
    $("setup").hidden = true;
  });
  $("edit-profile").addEventListener("click", open);

  // First launch: nothing set up yet and nothing logged.
  var prof = read();
  if ((!prof || !prof.done) && !app().snapshot().health.length) open();
  window.TenketsuSetup = { open: open, read: read };
})();
