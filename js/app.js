/* app.js — runs every screen of Tenketsu Learn.
   The maths lives in stats.js (tested), the rule-based brain in smart.js, words in i18n.js.
   This file: read the data, draw the screens, react to taps. Everything is saved in localStorage.
   Screens: Today (dashboard + alerts), Log (form + focus timer), History (filter/edit/delete),
            Coach (insights, review cards, optional AI), Me (badges, data). */

(function () {
  "use strict";

  var S = window.TenketsuStats, store = window.TenketsuStore, i18n = window.TenketsuI18n, smart = window.TenketsuSmart;
  var t = i18n.t;
  var $ = function (id) { return document.getElementById(id); };
  var COLORS = ["#1f3fb8", "#b8361e", "#2c6e46", "#9a6b00", "#6b3fa0", "#0f6e75", "#8a4b2a", "#55524a"];

  /* ---------------- saved state ---------------- */
  function read(key, fallback) { return store.readJSON(key, fallback); }
  var entries = (function () { var v = read(store.KEYS.entries, []); return Array.isArray(v) ? v.filter(S.isSavedEntry) : []; })();
  var goalHours = (function () { var v = read(store.KEYS.goal, null); return typeof v === "number" && v > 0 ? v : null; })();
  var cards = (function () {
    var v = read(store.KEYS.cards, []);
    return Array.isArray(v) ? v.filter(function (c) { return c && typeof c.id === "string" && c.question && c.answer; }) : [];
  })();
  var questState = (function () { var v = read(store.KEYS.quests, null); return v && v.days && typeof v.days === "object" ? v : { days: {} }; })();
  var freezeState = (function () {
    var v = read(store.KEYS.freeze, null) || {};
    return { bank: v.bank > 0 ? Math.floor(v.bank) : 0, awarded: v.awarded > 0 ? Math.floor(v.awarded) : 0, bridged: Array.isArray(v.bridged) ? v.bridged : [] };
  })();
  var muted = read(store.KEYS.mute, false) === true;
  // Set by the first-run setup (onboard.js): name, class, section, subjects, goal, exam, study time.
  var profile = (function () { var v = read("tenketsu-profile-v1", null); return v && typeof v === "object" ? v : {}; })();
  i18n.setLang(read(store.KEYS.lang, "en"));

  var filter = { q: "", subject: "all", from: "", to: "" };
  var chart = null;
  var lastLevel = null;          // to notice a level-up
  var lastBadges = null;         // to notice a new badge
  var userActed = false;         // celebrate only after the student does something, not on page load

  function save(key, value) {
    try { store.writeJSON(key, value); return true; } catch (e) { toast(t("storageFull")); return false; }
  }
  function today() { return new Date(); }
  function todayIso() { return S.toISODate(today()); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
  }
  function hours(min) { return S.formatHoursNumber(min); }
  function subjectColor(name) {
    var names = S.subjectOptions(entries).map(function (o) { return o.value; });
    var i = names.indexOf(String(name).trim().toLowerCase());
    return COLORS[(i < 0 ? 0 : i) % COLORS.length];
  }
  function fmtDate(iso, opts) {
    var p = iso.split("-");
    return new Date(+p[0], +p[1] - 1, +p[2]).toLocaleDateString(i18n.dateLocale(), opts || { weekday: "short", day: "numeric", month: "short" });
  }

  /* ---------------- little effects ---------------- */
  var toastTimer = null;
  function toast(msg, undo) {
    var el = $("toast");
    el.innerHTML = "<span>" + esc(msg) + "</span>";
    if (undo) {
      var b = document.createElement("button");
      b.textContent = t("undo");
      b.onclick = function () { undo(); el.classList.remove("show"); };
      el.appendChild(b);
    }
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove("show"); }, undo ? 6000 : 2600);
  }

  function beep(kind) {
    if (muted) return;
    try {
      var ctx = beep.ctx || (beep.ctx = new (window.AudioContext || window.webkitAudioContext)());
      var notes = kind === "big" ? [523, 659, 784, 1047] : [660, 880];
      notes.forEach(function (f, i) {
        var o = ctx.createOscillator(), g = ctx.createGain();
        o.type = "triangle"; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, ctx.currentTime + i * 0.09);
        g.gain.exponentialRampToValueAtTime(0.12, ctx.currentTime + i * 0.09 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + i * 0.09 + 0.25);
        o.connect(g).connect(ctx.destination);
        o.start(ctx.currentTime + i * 0.09); o.stop(ctx.currentTime + i * 0.09 + 0.3);
      });
    } catch (e) { /* no sound, no problem */ }
  }

  function confetti() {
    if (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    var c = $("fx"), ctx = c.getContext("2d");
    c.width = innerWidth; c.height = innerHeight;
    var bits = [];
    for (var i = 0; i < 60; i += 1) {
      bits.push({ x: innerWidth / 2, y: innerHeight * 0.35, vx: (Math.random() - 0.5) * 16, vy: Math.random() * -14 - 4,
        s: 4 + Math.random() * 6, r: Math.random() * 6, c: COLORS[i % 4], life: 0 });
    }
    (function frame() {
      ctx.clearRect(0, 0, c.width, c.height);
      var alive = false;
      bits.forEach(function (b) {
        b.life += 1; b.vy += 0.45; b.vx *= 0.99; b.x += b.vx; b.y += b.vy; b.r += 0.2;
        if (b.y < c.height + 20 && b.life < 160) alive = true;
        ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.fillStyle = b.c;
        ctx.fillRect(-b.s / 2, -b.s / 4, b.s, b.s / 2); ctx.restore();
      });
      if (alive) requestAnimationFrame(frame); else ctx.clearRect(0, 0, c.width, c.height);
    })();
  }

  function flyXP(amount, fromEl) {
    var r = (fromEl || $("level-num")).getBoundingClientRect();
    var el = document.createElement("div");
    el.className = "xp-fly"; el.textContent = "+" + amount + " XP";
    el.style.left = r.left + "px"; el.style.top = r.top + "px";
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 1300);
  }

  /* ---------------- navigation ---------------- */
  function show(view) {
    if (!$("view-" + view)) view = "home";
    document.querySelectorAll(".view").forEach(function (v) { v.classList.toggle("active", v.id === "view-" + view); });
    document.querySelectorAll(".tab").forEach(function (b) {
      var on = b.dataset.view === view;
      b.classList.toggle("active", on);
      if (on) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current");
    });
    if (location.hash !== "#" + view) history.replaceState(null, "", "#" + view);
    window.scrollTo({ top: 0 });
    if (view === "home" && chart) chart.resize();
  }
  document.querySelectorAll(".tab").forEach(function (b) { b.addEventListener("click", function () { show(b.dataset.view); }); });

  /* ---------------- derived numbers ---------------- */
  function syncFreeze() {
    var next = S.streakWithFreeze(entries, today(), freezeState);
    var changed = next.bank !== freezeState.bank || next.awarded !== freezeState.awarded || next.bridged.join() !== freezeState.bridged.join();
    freezeState = { bank: next.bank, awarded: next.awarded, bridged: next.bridged };
    if (changed) save(store.KEYS.freeze, freezeState);
    return next.streak;
  }

  // Claim XP for quests finished today (once each).
  function syncQuests() {
    var iso = todayIso();
    var status = S.questStatus(entries, today());
    var claimed = (questState.days[iso] || []).slice();
    var fresh = status.filter(function (q) { return q.done && claimed.indexOf(q.id) === -1; });
    if (fresh.length) {
      questState.days[iso] = claimed.concat(fresh.map(function (q) { return q.id; }));
      save(store.KEYS.quests, questState);
      if (userActed) {
        fresh.forEach(function (q, i) { setTimeout(function () { toast(t("questDone", { xp: q.reward })); flyXP(q.reward); }, 900 + i * 1200); });
        beep("big");
      }
    }
    return { status: status, fresh: fresh.map(function (q) { return q.id; }) };
  }

  function xpNow() { return S.totalXP(entries, S.bonusXP(entries, questState)); }

  /* ---------------- TODAY ---------------- */
  function renderHome(streak, quests) {
    var now = today(), iso = todayIso(), hr = now.getHours();
    $("today-date").textContent = now.toLocaleDateString(i18n.dateLocale(), { weekday: "long", day: "numeric", month: "long" });
    $("greet").textContent = t(hr < 5 ? "gNight" : hr < 12 ? "gMorning" : hr < 17 ? "gAfternoon" : hr < 22 ? "gEvening" : "gNight") +
      (profile.name ? ", " + profile.name : "");

    $("streak-num").textContent = streak;
    $("streak-pill").classList.toggle("lit", streak > 0);
    var xp = xpNow(), level = S.levelFromXP(xp);
    $("level-num").textContent = level;
    $("xp-text").textContent = S.xpIntoLevel(xp) + " / " + S.XP_PER_LEVEL;
    $("xp-bar").style.width = (S.xpIntoLevel(xp) / S.XP_PER_LEVEL) * 100 + "%";
    if (lastLevel !== null && level > lastLevel && userActed) levelUp(level);
    lastLevel = level;

    // Today ring
    var todayMin = S.minutesOnDate(entries, iso);
    var target = S.dailyTargetMinutes(goalHours) || 30;
    var C = 2 * Math.PI * 50, ring = $("today-ring");
    ring.style.strokeDasharray = C;
    ring.style.strokeDashoffset = C * (1 - Math.min(1, todayMin / target));
    $("today-min").textContent = todayMin;
    $("today-target").textContent = goalHours ? t("todayTarget", { n: target }) : t("todayNoGoal");

    // Smart plan
    var next = smart.nextBest(entries, goalHours, now);
    if (!next) {
      $("next-subject").textContent = t("nextEmpty");
      $("next-why").textContent = t("nextEmptyWhy");
      $("next-start-text").textContent = t("startFocus", { n: 25 });
    } else {
      $("next-subject").textContent = next.subject;
      var why = next.reason === "neglect" ? t("whyNeglect", { s: next.subject, d: next.days })
        : next.reason === "weak" ? t("whyWeak", { s: next.subject, a: next.average.toFixed(1) })
        : t("whyBalance", { s: next.subject });
      $("next-why").textContent = why + (next.topic ? "  " + t("topicTry", { t: next.topic }) : "");
      $("next-start-text").textContent = t("startFocus", { n: next.minutes });
    }
    $("next-card").dataset.subject = next ? next.subject : "";
    $("next-card").dataset.topic = next ? next.topic : "";
    $("next-card").dataset.minutes = next ? next.minutes : 25;

    renderAlerts();
    renderWeek();
    renderChart();
    renderWeak();
    renderQuests(quests);
    renderSubjects();
  }

  // F6 — two alerts that follow the data and vanish when no longer true.
  function renderAlerts() {
    var box = $("alerts"), html = "";
    var neglected = S.neglectedSubject(entries, today());
    if (neglected) {
      html += '<div class="alert date"><svg viewBox="0 0 24 24"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 2M9 2h6"/></svg><p>' +
        t("alertNeglect", { s: esc(neglected.subject), d: neglected.days }) + "</p></div>";
    }
    var week = S.weekMinutes(entries, today());
    var gap = S.goalGap(week, goalHours);
    if (gap) {
      html += '<div class="alert goal"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/></svg><p>' +
        t("alertGoal", { h: hours(gap.shortMinutes) }) + "</p></div>";
    } else if (goalHours && entries.length) {
      html += '<div class="alert win"><svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg><p>' + t("alertDone", { h: hours(week) }) + "</p></div>";
    }
    box.innerHTML = html;
  }

  // F5 — weekly goal and progress
  function renderWeek() {
    var now = today(), win = S.weekWindow(now), week = S.weekMinutes(entries, now);
    $("week-range").textContent = fmtDate(win.start, { day: "numeric", month: "short" }) + " – " + fmtDate(win.end, { day: "numeric", month: "short" });
    $("week-hours").textContent = hours(week);
    var p = S.progress(week, goalHours);
    $("week-of").textContent = goalHours ? t("weekOf", { g: hours(Math.round(goalHours * 60)) }) : t("weekNoGoal");
    $("goal-bar").style.width = p ? Math.min(100, p.percent) + "%" : "0%";
    $("goal-line").textContent = p ? t("goalLine", { p: p.percent }) : t("goalSet");
    if (document.activeElement !== $("goal-input")) $("goal-input").value = goalHours ? hours(Math.round(goalHours * 60)) : "";

    var marks = S.dayMarks(entries, now);
    var top = Math.max(S.dailyTargetMinutes(goalHours) || 30, Math.max.apply(null, marks.map(function (m) { return m.minutes; })));
    $("days").innerHTML = marks.map(function (m) {
      var h = m.minutes ? Math.max(8, (m.minutes / top) * 100) : 4;
      return '<div class="day' + (m.counted ? " on" : "") + (m.iso === win.end ? " today" : "") + '" title="' + m.minutes + ' min">' +
        '<i style="height:' + h + '%"></i><span>' + fmtDate(m.iso, { weekday: "narrow" }) + "</span></div>";
    }).join("");
  }

  function renderChart() {
    var rows = S.subjectHours(entries);
    $("subject-legend").innerHTML = rows.length
      ? rows.map(function (r) { return '<li><i style="background:' + subjectColor(r.subject) + '"></i>' + esc(r.subject) + ' <span class="muted">' + hours(r.minutes) + " h</span></li>"; }).join("")
      : '<li class="muted">' + t("chartEmpty") + "</li>";
    if (!window.Chart) return;
    var data = {
      labels: rows.map(function (r) { return r.subject; }),
      datasets: [{ data: rows.map(function (r) { return Number(hours(r.minutes)); }),
        backgroundColor: rows.map(function (r) { return subjectColor(r.subject); }), borderRadius: 2, borderSkipped: false, barThickness: 14 }]
    };
    if (chart) { chart.data = data; chart.update(); return; }
    Chart.defaults.color = "#6e685c";
    Chart.defaults.font.family = "'IBM Plex Sans', system-ui, sans-serif";
    chart = new Chart($("subject-chart"), {
      type: "bar", data: data,
      options: {
        indexAxis: "y", responsive: true, maintainAspectRatio: false, layout: { padding: { left: 4, right: 8 } },
        plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (c) { return " " + c.raw + " h"; } } } },
        scales: { x: { grid: { color: "#e2dccf" }, ticks: { callback: function (v) { return v + "h"; } } }, y: { grid: { display: false }, ticks: { padding: 6, font: { size: 12 } } } }
      }
    });
  }

  function renderWeak() {
    var weak = S.weakestSubject(entries);
    $("weak-subject").textContent = weak ? weak.subject : "—";
    $("weak-dots").innerHTML = weak ? [1, 2, 3, 4, 5].map(function (n) { return '<i class="' + (n <= Math.round(weak.average) ? "on" : "") + '"></i>'; }).join("") : "";
    $("weak-line").textContent = !weak ? t("weakNone") : weak.onlyOne ? t("weakOnly")
      : t("weakLine", { a: weak.average.toFixed(1), m: i18n.duration(weak.minutes) });
  }

  function renderQuests(q) {
    $("quests").innerHTML = q.status.map(function (quest) {
      var name = quest.id === "reviseWeak" ? (quest.subject ? t("q_reviseWeak", { s: esc(quest.subject) }) : t("q_reviseWeakNone")) : t("q_" + quest.id);
      var pct = Math.min(100, (quest.current / quest.target) * 100);
      return '<li class="quest' + (quest.done ? " done" : "") + (q.fresh.indexOf(quest.id) !== -1 ? " pop" : "") + '">' +
        '<span class="tick">' + (quest.done ? '<svg viewBox="0 0 24 24"><path d="M5 13l4 4L19 7"/></svg>' : "") + "</span>" +
        '<div><div class="q-name">' + name + '</div><div class="bar"><i style="width:' + pct + '%"></i></div></div>' +
        '<span class="rw">+' + quest.reward + "</span></li>";
    }).join("");
  }

  function spark(series, color) {
    if (series.length < 2) return '<svg class="spark" viewBox="0 0 100 34"><line x1="0" y1="17" x2="100" y2="17" stroke="' + color + '" stroke-dasharray="3 4" opacity=".5"/></svg>';
    var pts = series.map(function (v, i) { return (i / (series.length - 1)) * 96 + 2 + "," + (32 - ((v - 1) / 4) * 28); });
    return '<svg class="spark" viewBox="0 0 100 34" preserveAspectRatio="none"><polyline points="' + pts.join(" ") + '" stroke="' + color + '" fill="none"/>' +
      '<circle cx="' + pts[pts.length - 1].split(",")[0] + '" cy="' + pts[pts.length - 1].split(",")[1] + '" r="3" fill="' + color + '" stroke="none"/></svg>';
  }

  function renderSubjects() {
    var list = smart.subjectHealth(entries, today());
    $("subjects").innerHTML = list.length ? list.map(function (h) {
      var color = subjectColor(h.subject);
      var last = h.daysSince === 0 ? t("lastToday") : h.daysSince === 1 ? t("lastOne") : t("lastDays", { d: h.daysSince });
      return '<div class="subj"><div class="subj-top"><b>' + esc(h.subject) + '</b><span class="trend ' + h.trend + '">' +
        t(h.trend === "up" ? "tUp" : h.trend === "down" ? "tDown" : "tFlat") + "</span></div>" + spark(h.series, color) +
        "<p>" + h.average.toFixed(1) + "/5 · " + i18n.duration(h.minutes) + " · " + last + "</p></div>";
    }).join("") : '<p class="muted small">' + t("subjEmpty") + "</p>";
  }

  function levelUp(level) {
    $("levelup-num").textContent = level;
    $("levelup").hidden = false;
    confetti(); beep("big");
    $("levelup-ok").focus();
  }
  $("levelup-ok").addEventListener("click", function () { $("levelup").hidden = true; });

  /* goal form */
  $("goal-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var r = S.validateGoal($("goal-input").value);
    $("goal-input").setAttribute("aria-invalid", String(!r.ok));
    $("goal-error").textContent = r.ok ? "" : t(r.code);
    if (!r.ok) return;
    goalHours = r.hours;
    save(store.KEYS.goal, goalHours);
    $("goal-input").blur();
    userActed = true;
    toast(t("goalSaved"));
    render();
  });

  $("next-start").addEventListener("click", function () {
    var d = $("next-card").dataset;
    openFocus(d.subject || "", d.topic || "", Number(d.minutes) || 25);
  });
  $("next-log").addEventListener("click", function () {
    var d = $("next-card").dataset;
    resetForm();
    $("f-subject").value = d.subject || "";
    $("f-topic").value = d.topic || "";
    show("log");
    $(d.subject ? "f-minutes" : "f-subject").focus();
  });

  /* ---------------- LOG (F1) ---------------- */
  var FIELDS = ["date", "subject", "topic", "minutes", "confidence"];

  function setConfidence(n) {
    document.querySelectorAll('#conf input').forEach(function (r) { r.checked = Number(r.value) === Number(n); });
  }
  function getConfidence() {
    var c = document.querySelector('#conf input:checked');
    return c ? c.value : "";
  }
  function clearErrors() {
    FIELDS.forEach(function (f) {
      $("e-" + f).textContent = "";
      var input = $("f-" + f);
      if (input) input.removeAttribute("aria-invalid");
    });
  }
  function resetForm() {
    $("entry-form").reset();
    $("edit-id").value = "";
    $("f-date").value = todayIso();
    $("f-date").max = todayIso();
    $("save-btn").textContent = t("saveSession");
    $("cancel-edit").hidden = true;
    $("form-status").textContent = "";
    $("quick-input").value = "";
    $("quick-msg").textContent = t("quickHint");
    document.querySelector(".quick").classList.remove("filled");
    clearErrors();
  }

  function addEntry(value) {
    var entry = {
      id: "s-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      date: value.date, subject: value.subject, topic: value.topic, minutes: value.minutes, confidence: value.confidence,
      createdAt: Date.now()
    };
    entries.push(entry);
    if (!save(store.KEYS.entries, entries)) { entries.pop(); return null; }
    return entry;
  }

  $("entry-form").addEventListener("submit", function (e) {
    e.preventDefault();
    clearErrors();
    var r = S.validateEntryFields({
      date: $("f-date").value, subject: $("f-subject").value, topic: $("f-topic").value,
      minutes: $("f-minutes").value, confidence: getConfidence()
    }, today());
    if (!r.ok) {
      var first = null;
      FIELDS.forEach(function (f) {
        if (!r.errors[f]) return;
        $("e-" + f).textContent = t(r.errors[f]);
        var input = $("f-" + f);
        if (input) input.setAttribute("aria-invalid", "true");
        if (!first) first = input || document.querySelector("#conf input");
      });
      if (first) first.focus();
      $("form-status").textContent = "";
      return;
    }
    userActed = true;
    var editId = $("edit-id").value;
    if (editId) {
      var idx = entries.findIndex(function (x) { return x.id === editId; });
      if (idx !== -1) {
        var before = entries[idx];
        entries[idx] = Object.assign({}, before, r.value);
        if (!save(store.KEYS.entries, entries)) { entries[idx] = before; return; }
      }
      resetForm();
      toast(t("updated"));
      render();
      show("history");
      return;
    }
    var added = addEntry(r.value);
    if (!added) return;
    resetForm();
    $("form-status").className = "small ok";
    $("form-status").textContent = t("saved", { xp: added.minutes });
    flyXP(added.minutes, $("save-btn"));
    beep();
    render();
  });

  $("cancel-edit").addEventListener("click", function () { resetForm(); show("history"); });

  document.querySelectorAll("#minute-chips .chip").forEach(function (c) {
    c.addEventListener("click", function () { $("f-minutes").value = c.dataset.min; $("e-minutes").textContent = ""; $("f-minutes").removeAttribute("aria-invalid"); });
  });

  function renderSubjectHelpers() {
    var opts = S.subjectOptions(entries);
    (profile.subjects || []).forEach(function (sub) {
      if (!opts.some(function (o) { return o.value === sub.toLowerCase(); })) opts.push({ value: sub.toLowerCase(), label: sub });
    });
    $("subject-list").innerHTML = opts.map(function (o) { return '<option value="' + esc(o.label) + '">'; }).join("");
    $("subject-chips").innerHTML = opts.slice(0, 8).map(function (o) {
      return '<button type="button" class="chip" data-subject="' + esc(o.label) + '">' + esc(o.label) + "</button>";
    }).join("");
    var sel = $("filter-subject"), cur = filter.subject;
    sel.innerHTML = '<option value="all">' + t("allSubjects") + "</option>" + opts.map(function (o) {
      return '<option value="' + esc(o.value) + '">' + esc(o.label) + "</option>";
    }).join("");
    sel.value = opts.some(function (o) { return o.value === cur; }) ? cur : "all";
    var ns = $("notes-subject"), nCur = ns.value;
    ns.innerHTML = opts.map(function (o) { return '<option>' + esc(o.label) + "</option>"; }).join("");
    if (nCur) ns.value = nCur;
    filter.subject = sel.value;
  }
  $("subject-chips").addEventListener("click", function (e) {
    var b = e.target.closest("[data-subject]");
    if (!b) return;
    $("f-subject").value = b.dataset.subject; $("e-subject").textContent = ""; $("f-subject").removeAttribute("aria-invalid");
    $("f-topic").focus();
  });

  // Quick add: "45 min maths triangles 4/5"
  function quickFill() {
    var text = $("quick-input").value.trim();
    if (!text) return;
    var got = smart.parseQuick(text, today(), S.subjectOptions(entries).map(function (o) { return o.label; }));
    var filled = [];
    if (got.subject) { $("f-subject").value = got.subject; filled.push(t("fSubject")); }
    if (got.topic) { $("f-topic").value = got.topic; filled.push(t("fTopic")); }
    if (got.minutes) { $("f-minutes").value = got.minutes; filled.push(t("fMinutes")); }
    if (got.confidence) { setConfidence(got.confidence); filled.push("1–5"); }
    if (got.date) { $("f-date").value = got.date; filled.push(t("fDate")); }
    var card = document.querySelector(".quick");
    if (!filled.length) { $("quick-msg").textContent = t("quickNone"); card.classList.remove("filled"); return; }
    clearErrors();
    card.classList.add("filled");
    $("quick-msg").textContent = t("quickFilled", { f: filled.join(", ") });
  }
  $("quick-fill").addEventListener("click", quickFill);
  $("quick-input").addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); quickFill(); } });

  /* ---------------- HISTORY (F2 F3 F4) ---------------- */
  function renderHistory() {
    $("history-count").textContent = t("countN", { n: entries.length });
    var list = S.sortNewest(S.filterEntries(entries, filter));
    var box = $("history");
    var filtered = filter.q || filter.subject !== "all" || filter.from || filter.to;
    $("filter-summary").textContent = entries.length ? t("filterSummary", { n: list.length, t: entries.length, h: i18n.duration(S.sumMinutes(list)) }) : "";
    if (!list.length) {
      box.innerHTML = '<div class="empty"><svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h10"/></svg><p>' + t(filtered ? "emptyFilter" : "emptyHistory") + "</p></div>";
      return;
    }
    var html = "", lastDate = "";
    list.forEach(function (e) {
      if (e.date !== lastDate) {
        var dayTotal = S.sumMinutes(list.filter(function (x) { return x.date === e.date; }));
        html += '<div class="day-group"><span>' + fmtDate(e.date) + "</span><span>" + i18n.duration(dayTotal) + "</span></div>";
        lastDate = e.date;
      }
      html += '<article class="entry" data-id="' + esc(e.id) + '"><span class="stripe" style="background:' + subjectColor(e.subject) + '"></span>' +
        "<div><h4>" + esc(e.subject) + "</h4><p>" + esc(e.topic) + "</p></div>" +
        '<div class="meta"><span class="mins">' + e.minutes + '<small class="muted"> min</small></span><span class="c" title="confidence">' + e.confidence + "/5</span>" +
        '<span class="acts"><button class="icon-btn" data-act="edit" aria-label="' + t("edit") + " " + esc(e.subject) + '"><svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg></button>' +
        '<button class="icon-btn del" data-act="del" aria-label="' + t("del") + " " + esc(e.subject) + '"><svg viewBox="0 0 24 24"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></span></div></article>';
    });
    box.innerHTML = html;
  }

  $("history").addEventListener("click", function (ev) {
    var btn = ev.target.closest("[data-act]");
    if (!btn) return;
    var id = btn.closest(".entry").dataset.id;
    var idx = entries.findIndex(function (x) { return x.id === id; });
    if (idx === -1) return;
    var entry = entries[idx];
    if (btn.dataset.act === "edit") {
      resetForm();
      $("edit-id").value = entry.id;
      $("f-date").value = entry.date; $("f-subject").value = entry.subject; $("f-topic").value = entry.topic;
      $("f-minutes").value = entry.minutes; setConfidence(entry.confidence);
      $("save-btn").textContent = t("saveChanges");
      $("cancel-edit").hidden = false;
      $("form-status").className = "small"; $("form-status").textContent = t("editing");
      show("log");
      $("f-topic").focus();
    } else {
      entries.splice(idx, 1);
      save(store.KEYS.entries, entries);
      render();
      toast(t("deleted"), function () {
        entries.splice(Math.min(idx, entries.length), 0, entry);
        save(store.KEYS.entries, entries);
        render();
      });
    }
  });

  $("q").addEventListener("input", function () { filter.q = this.value; renderHistory(); });
  $("filter-subject").addEventListener("change", function () { filter.subject = this.value; renderHistory(); });
  $("filter-from").addEventListener("change", function () { filter.from = this.value; renderHistory(); });
  $("filter-to").addEventListener("change", function () { filter.to = this.value; renderHistory(); });
  $("clear-filters").addEventListener("click", function () {
    filter = { q: "", subject: "all", from: "", to: "" };
    $("q").value = ""; $("filter-subject").value = "all"; $("filter-from").value = ""; $("filter-to").value = "";
    renderHistory();
  });

  /* ---------------- FOCUS TIMER ---------------- */
  var focus = { length: 25, left: 25 * 60, endAt: 0, running: false, tick: null, startedAt: 0, spent: 0 };

  function openFocus(subject, topic, minutes) {
    if (focus.running) { $("focus").hidden = false; return; }
    $("focus-subject").value = subject || $("f-subject").value || "";
    $("focus-topic").value = topic || $("f-topic").value || "";
    setLength(minutes || 25);
    $("focus-done").hidden = true;
    $("focus-recall").hidden = true;
    $("focus").classList.remove("recalling");
    $("focus-error").textContent = "";
    $("focus").hidden = false;
    $(subject ? "focus-go" : "focus-subject").focus();
  }
  function setLength(min) {
    focus.length = min; focus.left = min * 60; focus.spent = 0;
    document.querySelectorAll("#focus-lengths .chip").forEach(function (c) { c.classList.toggle("on", Number(c.dataset.len) === min); });
    drawFocus();
  }
  function drawFocus() {
    var m = Math.floor(focus.left / 60), s = focus.left % 60;
    $("focus-time").textContent = (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
    var C = 2 * Math.PI * 108, ring = $("focus-ring");
    ring.style.strokeDasharray = C;
    ring.style.strokeDashoffset = C * (focus.left / (focus.length * 60));
    $("focus-go").textContent = focus.running ? t("pause") : focus.left < focus.length * 60 ? t("resume") : t("start");
    $("focus").classList.toggle("running", focus.running);
    document.title = focus.running ? $("focus-time").textContent + " · Tenketsu" : "Tenketsu Learn — your study week, made smart";
  }
  function focusTick() {
    focus.left = Math.max(0, Math.round((focus.endAt - Date.now()) / 1000));
    drawFocus();
    if (focus.left <= 0) { stopFocus(); askFocusConfidence(); beep("big"); }
  }
  function stopFocus() {
    if (focus.running) focus.spent += Date.now() - focus.startedAt;
    focus.running = false; clearInterval(focus.tick); drawFocus();
  }
  $("focus-go").addEventListener("click", function () {
    if (focus.running) { stopFocus(); return; }
    if (!$("focus-subject").value.trim() || !$("focus-topic").value.trim()) { $("focus-error").textContent = t("focusNeedSubject"); return; }
    $("focus-error").textContent = "";
    focus.running = true; focus.startedAt = Date.now(); focus.endAt = Date.now() + focus.left * 1000;
    focus.tick = setInterval(focusTick, 250);
    drawFocus();
    lockScreen(true);
  });

  /* Focus lock: full screen, screen kept awake, and leaving the app stops the clock.
     A website can't switch off other apps, so the block guide shows the phone's own blocker. */
  var wake = null;
  function lockScreen(on) {
    try {
      if (on) {
        if (document.documentElement.requestFullscreen && !document.fullscreenElement) document.documentElement.requestFullscreen().catch(function () {});
        if (navigator.wakeLock) navigator.wakeLock.request("screen").then(function (w) { wake = w; }).catch(function () {});
      } else {
        if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(function () {});
        if (wake) { wake.release().catch(function () {}); wake = null; }
      }
    } catch (e) { /* older browsers: the timer still works */ }
  }
  document.addEventListener("visibilitychange", function () {
    if (!focus.running) return;
    if (document.hidden) { focus.leftAt = Date.now(); focus.leaves = (focus.leaves || 0) + 1; return; }
    if (!focus.leftAt) return;
    var away = Date.now() - focus.leftAt;
    focus.leftAt = 0;
    focus.endAt += away; focus.startedAt += away;          // time spent in other apps does not count
    $("focus-warn").textContent = t("focusLeft", { n: focus.leaves, s: Math.round(away / 1000) });
    $("focus-warn").hidden = false;
    beep();
    if (navigator.wakeLock && !wake) navigator.wakeLock.request("screen").then(function (w) { wake = w; }).catch(function () {});
  });
  $("block-open").addEventListener("click", function () {
    var g = $("block-guide");
    g.hidden = !g.hidden;
    if (g.hidden) return;
    var ua = navigator.userAgent, os = /iPhone|iPad|iPod/.test(ua) ? "iphone" : /Android/.test(ua) ? "android" : "laptop";
    document.querySelectorAll("#block-tabs .chip").forEach(function (c) { c.classList.toggle("on", c.dataset.os === os); });
    $("block-steps").textContent = t("block_" + os);
  });
  $("block-tabs").addEventListener("click", function (e) {
    var b = e.target.closest("[data-os]");
    if (!b) return;
    document.querySelectorAll("#block-tabs .chip").forEach(function (c) { c.classList.toggle("on", c === b); });
    $("block-steps").textContent = t("block_" + b.dataset.os);
  });
  $("focus-stop").addEventListener("click", function () {
    stopFocus();
    if (focus.spent < 60000) { $("focus-error").textContent = t("focusTooShort"); return; }
    askFocusConfidence();
  });
  function askFocusConfidence() {
    lockScreen(false);
    $("block-guide").hidden = true;
    $("focus").classList.add("recalling");
    $("focus-done").hidden = false; $("focus-conf").querySelector("button").focus();
  }
  $("focus-conf").addEventListener("click", function (e) {
    var b = e.target.closest("button[data-c]");
    if (!b) return;
    var minutes = Math.max(1, Math.min(focus.length, Math.round(focus.spent / 60000)));
    var r = S.validateEntryFields({ date: todayIso(), subject: $("focus-subject").value, topic: $("focus-topic").value, minutes: String(minutes), confidence: b.dataset.c }, today());
    if (!r.ok) { $("focus-error").textContent = t(r.errors[Object.keys(r.errors)[0]]); return; }
    userActed = true;
    if (!addEntry(r.value)) return;
    focus.logged = { minutes: minutes, subject: r.value.subject, topic: r.value.topic, leaves: focus.leaves || 0 };
    $("focus-done").hidden = true;
    // Questions after the session (year.js): did you finish the chapter, then a quick test. Then recall.
    if (window.TenketsuYear) window.TenketsuYear.afterSession(focus.logged, function (stretched) { focus.logged.stretched = stretched; showRecall(); });
    else showRecall();
  });
  // Active recall: before closing, the student writes what they remember. It becomes tomorrow's review card.
  function showRecall() {
    var lg = focus.logged;
    $("focus-recall").hidden = false;
    $("recall-hint").textContent = t("recallHint", { topic: lg.topic });
    $("recall-text").value = "";
    $("recall-error").textContent = "";
    $("recall-text").focus();
  }
  function finishFocus() {
    var done = focus.logged;
    focus.logged = null;
    $("focus").hidden = true;
    $("focus").classList.remove("recalling");
    $("focus-recall").hidden = true;
    $("focus-warn").hidden = true;
    focus.leaves = 0; focus.leftAt = 0;
    lockScreen(false);
    setLength(focus.length);
    if (!done) return;
    confetti();
    toast(t("focusLogged", { n: done.minutes, s: done.subject }) + " " + (done.leaves ? t("focusLeaves", { n: done.leaves }) : t("focusClean")) +
      (done.stretched ? " " + t("stretchWin") : ""));
    flyXP(done.minutes);
    render();
    show("home");
  }
  $("recall-save").addEventListener("click", function () {
    var text = $("recall-text").value.trim(), done = focus.logged;
    if (!done) { finishFocus(); return; }
    if (text.length < 8 || S.looksLikeJunk(text)) { $("recall-error").textContent = t("recallShort"); return; }
    makeCards([{ question: t("recallQ", { topic: done.topic, subject: done.subject }), answer: text, subject: done.subject }], 1);
    finishFocus();
    setTimeout(function () { toast(t("recallSaved")); }, 2600);
  });
  $("recall-skip").addEventListener("click", finishFocus);
  document.querySelectorAll("#focus-lengths .chip").forEach(function (c) {
    c.addEventListener("click", function () { if (!focus.running) setLength(Number(c.dataset.len)); });
  });
  $("focus-close").addEventListener("click", function () { if (focus.logged) finishFocus(); else $("focus").hidden = true; });
  $("open-focus").addEventListener("click", function () { openFocus("", "", 25); });
  document.addEventListener("keydown", function (e) {
    if (e.key !== "Escape") return;
    if (!$("levelup").hidden) $("levelup").hidden = true;
    else if (!$("focus").hidden) $("focus").hidden = true;
  });

  /* ---------------- COACH side: insights + review cards ---------------- */
  function renderInsights() {
    var list = smart.insights(entries, goalHours, today());
    $("insights").innerHTML = list.length ? list.map(function (x) {
      var vars = {};
      Object.keys(x.vars).forEach(function (k) { vars[k] = esc(x.vars[k]); });
      return '<li><span class="ic">' + x.icon + "</span><span>" + t(x.key, vars) + "</span></li>";
    }).join("") : '<li class="muted">' + t("inEmpty") + "</li>";
  }

  function dueCards() { var iso = todayIso(); return cards.filter(function (c) { return S.isCardDue(c, iso); }); }

  function renderReview() {
    var due = dueCards();
    $("due-count").textContent = t("dueN", { n: due.length });
    var body = $("review-body");
    if (!due.length) { body.innerHTML = '<p class="muted small">' + t("reviewEmpty") + "</p>"; return; }
    var c = due[0];
    body.innerHTML = '<div class="flash" tabindex="0" role="button" aria-label="' + t("flipHint") + '"><div class="flash-in">' +
      '<div class="flash-face">' + esc(c.question) + "<small>" + t("flipHint") + "</small></div>" +
      '<div class="flash-face back">' + esc(c.answer) + "</div></div></div>" +
      '<div class="inline"><button class="btn small danger" data-grade="0">' + t("missed") + '</button><button class="btn small primary" data-grade="1">' + t("gotIt") + "</button></div>";
    body.dataset.id = c.id;
  }
  $("review-body").addEventListener("click", function (e) {
    var f = e.target.closest(".flash");
    if (f) { f.classList.toggle("flip"); return; }
    var g = e.target.closest("[data-grade]");
    if (!g) return;
    var id = $("review-body").dataset.id;
    var card = cards.filter(function (c) { return c.id === id; })[0];
    if (!card) return;
    var next = S.scheduleReview(g.dataset.grade === "1", card.box, todayIso());
    card.box = next.box; card.due = next.due;
    save(store.KEYS.cards, cards);
    var days = S.daysBetween(todayIso(), next.due);
    toast(days === 1 ? t("nextReview1") : t("nextReview", { d: days }));
    renderReview();
  });
  $("review-body").addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && e.target.classList.contains("flash")) { e.preventDefault(); e.target.classList.toggle("flip"); }
  });

  function makeCards(list, dueInDays) {
    var iso = dueInDays ? S.addDays(todayIso(), dueInDays) : todayIso();
    var made = (list || []).filter(function (c) {
      return c && c.question && c.answer && !S.looksLikeJunk(String(c.question)) && !S.looksLikeJunk(String(c.answer));
    }).map(function (c, i) {
      return { id: "card-" + Date.now().toString(36) + "-" + i + Math.random().toString(36).slice(2, 5),
        question: String(c.question).trim().slice(0, 200), answer: String(c.answer).trim().slice(0, 300), box: 0, due: iso, createdAt: Date.now() + i, subject: c.subject ? String(c.subject).slice(0, 40) : undefined };
    });
    if (!made.length) return 0;
    cards = cards.concat(made);
    if (!save(store.KEYS.cards, cards)) { cards = cards.slice(0, cards.length - made.length); return 0; }
    renderReview();
    return made.length;
  }

  $("card-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var q = $("card-q").value.trim(), a = $("card-a").value.trim();
    if (!q || !a) { $("card-error").textContent = t("cardNeed"); return; }
    if (S.looksLikeJunk(q) || S.looksLikeJunk(a)) { $("card-error").textContent = t("quizJunk"); return; }
    $("card-error").textContent = "";
    if (makeCards([{ question: q, answer: a }])) { $("card-form").reset(); toast(t("cardAdded")); }
  });

  /* ---------------- NOTES -> FILL-IN-THE-BLANK CARDS ---------------- */
  var cloze = [];
  function showCloze() {
    cloze = smart.makeCloze($("notes-text").value, 10);
    $("notes-preview").innerHTML = cloze.map(function (c, i) {
      return '<li><input type="checkbox" checked data-i="' + i + '" aria-label="Keep"><span>' + esc(c.question) + " → <b>" + esc(c.answer) + "</b></span></li>";
    }).join("");
    $("notes-status").textContent = cloze.length ? "" : t("notesNone");
    syncClozeBtn();
  }
  function syncClozeBtn() {
    var n = $("notes-preview").querySelectorAll("input:checked").length;
    $("notes-add").hidden = !cloze.length;
    $("notes-add").disabled = !n;
    $("notes-add").textContent = t("notesAdd", { n: n });
  }
  $("notes-make").addEventListener("click", showCloze);
  $("notes-preview").addEventListener("change", syncClozeBtn);
  $("notes-add").addEventListener("click", function () {
    var keep = [], subj = $("notes-subject").value;
    $("notes-preview").querySelectorAll("input:checked").forEach(function (x) { var c = cloze[Number(x.dataset.i)]; c.subject = subj; keep.push(c); });
    var n = makeCards(keep);
    if (!n) return;
    userActed = true;
    toast(t("cardsMade", { n: n }));
    $("notes-text").value = ""; $("notes-preview").innerHTML = ""; cloze = []; syncClozeBtn();
  });
  // Photo of notes: Tesseract.js reads the text in the browser (the photo never leaves the device).
  var ocr = null;
  function loadOcr() {
    if (ocr) return ocr;
    ocr = new Promise(function (resolve, reject) {
      var sc = document.createElement("script");
      sc.src = "https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js";
      sc.onload = function () { resolve(window.Tesseract); };
      sc.onerror = function () { ocr = null; reject(new Error("load")); };
      document.head.appendChild(sc);
    });
    return ocr;
  }
  $("notes-photo").addEventListener("change", function () {
    var file = this.files && this.files[0];
    if (!file) return;
    $("notes-status").textContent = t("notesReading", { p: 0 });
    loadOcr().then(function (T) {
      return T.recognize(file, "eng", { logger: function (m) {
        if (m.status === "recognizing text") $("notes-status").textContent = t("notesReading", { p: Math.round(m.progress * 100) });
      } });
    }).then(function (res) {
      var text = (res && res.data && res.data.text || "").replace(/-\n/g, "").replace(/\n+/g, " ").trim();
      if (text.length < 20) throw new Error("empty");
      $("notes-text").value = text;
      $("notes-status").textContent = "";
      showCloze();
    }).catch(function () { $("notes-status").textContent = t("notesOcrFail"); });
    this.value = "";
  });

  /* ---------------- SHARE + REMINDER ---------------- */
  var lastStreak = 0;
  function shareText() {
    var now = today(), week = S.weekMinutes(entries, now), weak = S.weakestSubject(entries);
    var parts = [t("sharePrefix"), "⏱ " + i18n.duration(week) + (goalHours ? " / " + goalHours + " h" : "")];
    if (lastStreak > 0) parts.push("🔥 " + t("shareStreak", { n: lastStreak }));
    if (weak) parts.push("🎯 " + t("shareWorking", { s: weak.subject }));
    return parts.join("\n") + "\n" + t("shareBeat");
  }
  $("share-btn").addEventListener("click", function () {
    var text = shareText(), url = location.origin + location.pathname;
    if (navigator.share) { navigator.share({ title: "Tenketsu Learn", text: text, url: url }).catch(function () {}); return; }
    var full = text + "\n" + url;
    (navigator.clipboard ? navigator.clipboard.writeText(full) : Promise.reject()).then(function () { toast(t("shareCopied")); })
      .catch(function () { window.prompt(t("shareCopied"), full); });
  });
  $("remind-btn").addEventListener("click", function () {
    var tm = ($("remind-time").value || "18:00").split(":"), d = new Date();
    var pad = function (n) { return (n < 10 ? "0" : "") + n; };
    var start = d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()) + "T" + pad(Number(tm[0])) + pad(Number(tm[1])) + "00";
    var endMin = Number(tm[0]) * 60 + Number(tm[1]) + 25;
    var end = start.slice(0, 9) + pad(Math.floor(endMin / 60) % 24) + pad(endMin % 60) + "00";
    var ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Tenketsu Learn//EN", "BEGIN:VEVENT",
      "UID:tenketsu-study-" + Date.now() + "@tenketsu-learn", "DTSTAMP:" + new Date().toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z",
      "DTSTART:" + start, "DTEND:" + end, "RRULE:FREQ=DAILY", "SUMMARY:" + t("remindEvent"),
      "DESCRIPTION:" + location.origin + location.pathname + "?start=1",
      "BEGIN:VALARM", "ACTION:DISPLAY", "DESCRIPTION:" + t("remindEvent"), "TRIGGER:PT0M", "END:VALARM", "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    a.download = "tenketsu-study-reminder.ics";
    document.body.appendChild(a); a.click(); a.remove();
    toast(t("remindDone"));
  });

  /* ---------------- ME ---------------- */
  var BADGE_ICONS = { first: "1", streak3: "3d", streak7: "7d", fivehours: "5h", confident: "5/5", goal: "✓", ten: "10", deep: "25′" };

  function renderMe(streak) {
    $("me-profile").textContent = [profile.name, profile.level, profile.stream, profile.section ? t("suSectionShort") + " " + profile.section : ""]
      .filter(Boolean).join(" · ");
    lastStreak = streak;
    $("share-preview").textContent = entries.length ? shareText() : t("shareEmpty");
    $("share-btn").disabled = !entries.length;
    $("s-total").textContent = hours(S.sumMinutes(entries));
    $("s-sessions").textContent = entries.length;
    $("s-freeze").textContent = freezeState.bank;
    var list = S.badges(entries, goalHours, today(), streak);
    $("badges").innerHTML = list.map(function (b) {
      return '<div class="badge' + (b.earned ? " got" : "") + '"><span class="em">' + BADGE_ICONS[b.id] + "</span><b>" + t("b_" + b.id) + "</b><small>" + t("b_" + b.id + "_d") + "</small></div>";
    }).join("");
    var earned = list.filter(function (b) { return b.earned; }).map(function (b) { return b.id; });
    if (lastBadges && userActed) {
      earned.filter(function (id) { return lastBadges.indexOf(id) === -1; }).forEach(function (id, i) {
        setTimeout(function () { toast(t("badgeNew", { b: t("b_" + id) })); confetti(); }, 2200 + i * 1500);
      });
    }
    lastBadges = earned;
    $("mute").textContent = muted ? t("muteOff") : t("muteOn");
  }

  $("load-sample").addEventListener("click", function () {
    if (entries.length && !confirm(t("sampleConfirm"))) return;
    entries = S.sampleEntries(today());
    if (!goalHours) { goalHours = 10; save(store.KEYS.goal, goalHours); }
    save(store.KEYS.entries, entries);
    lastLevel = null; lastBadges = null;
    if (window.TenketsuYear) window.TenketsuYear.reset();
    render();
    toast(t("sampleLoaded"));
    show("home");
  });
  $("reset").addEventListener("click", function () {
    if (!confirm(t("resetConfirm"))) return;
    [store.KEYS.entries, store.KEYS.goal, store.KEYS.cards, store.KEYS.quests, store.KEYS.freeze, store.KEYS.timer].forEach(store.remove);
    entries = []; goalHours = null; cards = []; questState = { days: {} }; freezeState = { bank: 0, awarded: 0, bridged: [] };
    lastLevel = null; lastBadges = null;
    if (window.TenketsuYear) window.TenketsuYear.reset();
    render();
    toast(t("resetDone"));
  });
  $("export").addEventListener("click", function () {
    var blob = new Blob([JSON.stringify({ app: "Tenketsu Learn", exported: new Date().toISOString(), goalHours: goalHours, entries: entries, cards: cards }, null, 2)], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "tenketsu-learn-backup-" + todayIso() + ".json";
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });
  $("mute").addEventListener("click", function () { muted = !muted; save(store.KEYS.mute, muted); renderMe(); });

  /* ---------------- language ---------------- */
  function applyLang() {
    document.documentElement.lang = i18n.current();
    document.querySelectorAll("[data-i18n]").forEach(function (el) { el.textContent = t(el.dataset.i18n); });
    document.querySelectorAll("[data-i18n-ph]").forEach(function (el) { el.placeholder = t(el.dataset.i18nPh); });
    $("lang").value = i18n.current();
    if (!$("edit-id").value) $("save-btn").textContent = t("saveSession");
  }
  function changeLang(code) {
    i18n.setLang(code);
    save(store.KEYS.lang, i18n.current());
    applyLang();
    render();
    if (window.TenketsuAI) window.TenketsuAI.relabel();
  }
  $("lang").addEventListener("change", function () { changeLang(this.value); });

  /* ---------------- draw everything ---------------- */
  function render() {
    var streak = syncFreeze();
    var quests = syncQuests();
    renderSubjectHelpers();
    renderHome(streak, quests);
    renderHistory();
    renderInsights();
    renderReview();
    renderMe(streak);
    renderHooks.forEach(function (fn) { try { fn(); } catch (e) { /* a broken add-on never breaks the app */ } });
  }
  var renderHooks = [];

  // Bridge for ai.js: read-only numbers and a way to add cards.
  function applyProfile(p) {
    profile = p || {};
    if (profile.goalHours) { goalHours = profile.goalHours; save(store.KEYS.goal, goalHours); }
    if (profile.remindAt) $("remind-time").value = profile.remindAt;
    userActed = true;
    render();
    show("home");
    toast(t("suSaved"));
  }
  if (profile.remindAt) $("remind-time").value = profile.remindAt;

  window.TenketsuApp = {
    applyProfile: applyProfile, setLang: changeLang,
    entries: function () { return entries.slice(); },
    cards: function () { return cards.slice(); },
    dueCount: function () { return dueCards().length; },
    gradeCard: function (id, ok) {
      var card = cards.filter(function (c) { return c.id === id; })[0];
      if (!card) return;
      var nx = S.scheduleReview(ok, card.box, todayIso());
      card.box = nx.box; card.due = nx.due;
      save(store.KEYS.cards, cards);
    },
    onRender: function (fn) { renderHooks.push(fn); },
    render: function () { render(); },
    startFocus: function (subject, topic, minutes) { openFocus(subject, topic, minutes); },
    snapshot: function () {
      var now = today(), weak = S.weakestSubject(entries), quiet = S.neglectedSubject(entries, now), next = smart.nextBest(entries, goalHours, now);
      var subjects = {};
      S.subjectHours(S.entriesInWeek(entries, now)).forEach(function (r) { subjects[r.subject] = r.minutes; });
      return {
        lang: i18n.current(), goalHours: goalHours, weekMinutes: S.weekMinutes(entries, now), subjects: subjects,
        weakest: weak ? weak.subject : null, quiet: quiet ? quiet.subject : null, next: next,
        health: smart.subjectHealth(entries, now).map(function (h) { return { subject: h.subject, average: Number(h.average.toFixed(1)), trend: h.trend, daysSince: h.daysSince }; }),
        topics: S.sortNewest(entries).slice(0, 12).map(function (e) { return { subject: e.subject, topic: e.topic, confidence: e.confidence }; })
      };
    },
    addCards: makeCards, toast: toast, confetti: confetti, t: t
  };

  // Redraw at midnight so "today", quests and alerts roll over without a refresh.
  var dayNow = todayIso();
  setInterval(function () { if (todayIso() !== dayNow) { dayNow = todayIso(); resetForm(); render(); } }, 60000);
  window.addEventListener("resize", function () { if (chart) chart.resize(); });

  applyLang();
  resetForm();
  render();
  show((location.hash || "#home").slice(1));
  // Home-screen shortcut "Study now" (?start=1): straight into focus on the subject the plan picked.
  if (/[?&]start=1/.test(location.search)) {
    history.replaceState(null, "", location.pathname + (location.hash || ""));
    $("next-start").click();
  }
  window.addEventListener("hashchange", function () { show(location.hash.slice(1)); });
  // Chart.js loads with "defer" and may arrive just after us.
  if (!window.Chart) window.addEventListener("load", renderChart);

  if ("serviceWorker" in navigator && location.protocol !== "file:") {
    window.addEventListener("load", function () { navigator.serviceWorker.register("sw.js").catch(function () {}); });
  }
})();
