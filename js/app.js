/* app.js
   Connects the buttons to the maths in stats.js.
   Flow: read the form, reject bad input, save the session in this browser, redraw the list.
   Newest sessions stay at the top, including after a refresh.
*/

(function () {
  "use strict";

  var stats = window.VelaStats;
  var store = window.VelaStore;
  var entries = loadEntries();
  var goalHours = loadGoal();
  var chart = null;
  var timer = loadTimer();
  var confidence = null;
  var editingId = null;
  var pendingDeleteId = null;
  var deleteTimer = null;
  var filter = { subject: "all", from: "", to: "", q: "" };

  function loadGoal() {
    var saved = store.readJSON(store.KEYS.goal, null);
    return typeof saved === "number" && saved > 0 ? saved : null;
  }

  function loadEntries() {
    var saved = store.readJSON(store.KEYS.entries, []);
    if (!Array.isArray(saved)) return [];
    return saved.filter(stats.isSavedEntry);
  }

  function persist() {
    try {
      store.writeJSON(store.KEYS.entries, entries);
    } catch (err) {
      $("form-status").textContent = "Could not save. This browser's storage may be full.";
    }
  }

  var messages = {
    "date-blank": "Please choose a date.",
    "date-real": "Please choose a real date.",
    "date-future": "Please choose today or a past date.",
    "subject-blank": "Please enter a subject.",
    "subject-long": "Please use a shorter subject (40 letters or fewer).",
    "topic-blank": "Please enter a topic.",
    "topic-long": "Please use a shorter topic (80 letters or fewer).",
    "minutes-blank": "Please enter how many minutes you studied.",
    "minutes-invalid": "Please enter a valid number.",
    "confidence-invalid": "Please choose a confidence from 1 to 5."
  };

  function $(id) {
    return document.getElementById(id);
  }

  function escapeHtml(value) {
    return String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function formatWhen(iso) {
    var parts = iso.split("-");
    var date = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return date.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
  }

  function showErrors(errors) {
    var order = ["date", "subject", "topic", "minutes", "confidence"];
    var lines = [];
    order.forEach(function (key) {
      var node = $("error-" + key);
      if (errors[key]) {
        node.textContent = messages[errors[key]];
        lines.push(messages[errors[key]]);
      } else {
        node.textContent = "";
      }
    });
    var banner = $("form-errors");
    if (lines.length) {
      banner.hidden = false;
      banner.textContent = lines.join(" ");
    } else {
      banner.hidden = true;
      banner.textContent = "";
    }
  }

  function paintConfidence() {
    var buttons = document.querySelectorAll("[data-confidence]");
    Array.prototype.forEach.call(buttons, function (button) {
      button.setAttribute("aria-checked", String(Number(button.getAttribute("data-confidence")) === confidence));
    });
  }

  function renderAll() {
    // Edit, delete, and a new session all come through here, so totals move at once.
    renderSubjectOptions();
    renderHistory();
    renderDashboard();
    renderAlerts();
    renderExtras();
  }

  function showLevelUp(level) {
    $("level-up-num").textContent = "Level " + level;
    $("level-up").hidden = false;
  }

  function levelNow() {
    return stats.levelFromXP(stats.totalXP(entries));
  }

  function renderExtras() {
    var now = new Date();
    var streak = stats.studyStreak(entries, now);
    var todayIso = stats.toISODate(now);
    var todayMins = stats.minutesOnDate(entries, todayIso);
    $("streak-count").textContent = streak === 1 ? "1 day streak" : streak + " day streak";
    var hint = "A day counts when you study at least " + stats.STREAK_MINUTES + " minutes.";
    if (streak > 0 && todayMins < stats.STREAK_MINUTES) {
      hint += " Log " + stats.STREAK_MINUTES + " minutes today to keep it going.";
    }
    $("streak-hint").textContent = hint;
    $("streak-dots").innerHTML = stats.dayMarks(entries, now).map(function (mark) {
      return '<span class="dot' + (mark.counted ? " is-on" : "") + '" title="' + mark.iso + '"></span>';
    }).join("");

    var xp = stats.totalXP(entries);
    var level = stats.levelFromXP(xp);
    var into = stats.xpIntoLevel(xp);
    $("level-label").textContent = "Level " + level;
    $("xp-label").textContent = into + " / " + stats.XP_PER_LEVEL + " XP toward level " + (level + 1) + ".";
    $("xp-fill").style.width = into + "%";

    var target = stats.dailyTargetMinutes(goalHours);
    var ring = $("daily-ring");
    var circumference = 326.73;
    if (!target) {
      ring.style.strokeDashoffset = String(circumference);
      ring.setAttribute("stroke", "#b84e2a");
      $("daily-pct").textContent = todayMins + "m";
      $("daily-caption").textContent = "Set a weekly goal. Today's ring splits that goal across 7 days.";
    } else {
      var ratio = Math.min(1, todayMins / target);
      ring.style.strokeDashoffset = String(circumference * (1 - ratio));
      ring.setAttribute("stroke", todayMins >= target ? "#1f6b45" : "#b84e2a");
      $("daily-pct").textContent = Math.round((todayMins / target) * 100) + "%";
      $("daily-caption").textContent = todayMins + " of " + target + " minutes today. The daily target is your weekly goal divided by 7.";
    }

    var badgeCopy = {
      first: ["First log", "Log one session."],
      streak3: ["Three-day run", "Study 15 minutes or more, 3 days in a row."],
      streak7: ["Full week", "Keep that streak for 7 days."],
      fivehours: ["Five-hour week", "Reach 5 hours inside this 7-day window."],
      confident: ["Felt solid", "Log any session at confidence 5."],
      goal: ["Goal met", "Reach your weekly hour goal."],
      ten: ["Ten sessions", "Log 10 sessions."],
      deep: ["Settled in", "Log a session of 25 minutes or more."]
    };
    $("badge-grid").innerHTML = stats.badges(entries, goalHours, now).map(function (badge) {
      var copy = badgeCopy[badge.id];
      return '<article class="badge' + (badge.earned ? " is-earned" : "") + '"><h3>' + escapeHtml(copy[0]) + "</h3><p>" + escapeHtml(copy[1]) + "</p></article>";
    }).join("");
  }

  function renderAlerts() {
    // Two alerts, and only while they are still true.
    // If several subjects are quiet, show the one that has waited longest.
    var now = new Date();
    var neglected = stats.neglectedSubject(entries, now);
    var gap = stats.goalGap(stats.weekMinutes(entries, now), goalHours);
    var blocks = [];
    if (neglected) {
      var dayWord = neglected.days === 1 ? "day" : "days";
      blocks.push(
        '<p class="alert alert-date">No ' + escapeHtml(neglected.subject) + " for " + neglected.days + " " + dayWord + " — time to revise!</p>"
      );
    }
    if (gap) {
      blocks.push(
        '<p class="alert alert-goal">You\'re ' + escapeHtml(durationPhrase(gap.shortMinutes)) + " short of this week's target.</p>"
      );
    }
    if (!blocks.length) {
      blocks.push('<p class="alert alert-ok">No alerts right now.</p>');
    }
    $("alerts").innerHTML = blocks.join("");
  }

  function durationPhrase(total) {
    var hours = Math.floor(total / 60);
    var minutes = total % 60;
    var bits = [];
    if (hours > 0) bits.push(hours + (hours === 1 ? " hour" : " hours"));
    if (minutes > 0) bits.push(minutes + (minutes === 1 ? " minute" : " minutes"));
    if (!bits.length) bits.push("0 minutes");
    return bits.join(" ");
  }

  function renderDashboard() {
    var now = new Date();
    var mins = stats.weekMinutes(entries, now);
    var weekRows = stats.entriesInWeek(entries, now);
    $("week-hours").textContent = durationPhrase(mins);
    $("week-sub").textContent = weekRows.length
      ? mins + " minutes across " + weekRows.length + (weekRows.length === 1 ? " session." : " sessions.")
      : "No sessions in this 7-day window yet.";

    var bar = $("goal-bar");
    var prog = stats.progress(mins, goalHours);
    if (!prog) {
      $("goal-fill").style.width = "0%";
      bar.setAttribute("aria-valuenow", "0");
      bar.classList.remove("is-over");
      $("goal-caption").textContent = "Set a weekly goal in hours.";
    } else {
      var width = Math.min(100, Math.max(0, prog.percent));
      $("goal-fill").style.width = width + "%";
      bar.setAttribute("aria-valuenow", String(width));
      var reached = prog.weekMinutes >= prog.goalMinutes;
      bar.classList.toggle("is-over", reached);
      $("goal-caption").textContent = durationPhrase(prog.weekMinutes) + " of " + durationPhrase(prog.goalMinutes) + (reached ? " — goal reached." : "");
    }

    var subjectRows = stats.subjectHours(weekRows);
    renderChart(subjectRows);
    $("subject-summary").textContent = subjectRows.map(function (row) {
      return row.subject + " " + durationPhrase(row.minutes);
    }).join(" · ");

    var weak = stats.weakestSubject(entries);
    if (!weak) {
      $("weak-name").textContent = "—";
      $("weak-meta").textContent = "Log a session to see which subject needs the most care. This uses the lowest average confidence from every saved session.";
    } else {
      var average = Math.round(weak.average * 10) / 10;
      var averageText = Math.round(average * 10) % 10 === 0 ? String(Math.round(average)) : average.toFixed(1);
      $("weak-name").textContent = weak.subject;
      $("weak-meta").textContent = "Lowest average confidence: " + averageText + " out of 5, from every saved session."
        + (weak.onlyOne ? " Only one subject so far — log another to compare." : "");
    }
  }

  function renderChart(rows) {
    var empty = $("chart-empty");
    var box = $("chart-box");
    if (!rows.length || typeof Chart === "undefined") {
      if (chart) {
        chart.destroy();
        chart = null;
      }
      box.hidden = true;
      empty.hidden = false;
      empty.textContent = rows.length
        ? "The chart library did not load. The subject totals are listed below."
        : "Log a session this week to see the chart.";
      return;
    }
    empty.hidden = true;
    box.hidden = false;
    if (chart) chart.destroy();
    chart = new Chart($("subject-chart"), {
      type: "bar",
      data: {
        labels: rows.map(function (row) { return row.subject; }),
        datasets: [{
          label: "Hours",
          data: rows.map(function (row) { return row.minutes / 60; }),
          backgroundColor: ["#1f4f4a", "#b84e2a", "#c4922a", "#3d6b8c", "#6b4c7a", "#3f6b4e"],
          borderRadius: 8,
          maxBarThickness: 48
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: function (item) {
                return " " + durationPhrase(rows[item.dataIndex].minutes);
              }
            }
          }
        },
        scales: {
          y: { beginAtZero: true, title: { display: true, text: "Hours" } },
          x: { grid: { display: false } }
        }
      }
    });
  }

  function renderSubjectOptions() {
    var select = $("filter-subject");
    var options = stats.subjectOptions(entries);
    var html = '<option value="all">All subjects</option>';
    options.forEach(function (option) {
      html += '<option value="' + escapeHtml(option.value) + '">' + escapeHtml(option.label) + "</option>";
    });
    select.innerHTML = html;
    var stillThere = filter.subject === "all" || options.some(function (option) {
      return option.value === filter.subject;
    });
    if (!stillThere) filter.subject = "all";
    select.value = filter.subject;
  }

  function matchingEntries() {
    return stats.sortNewest(stats.filterEntries(entries, filter));
  }

  function renderHistory() {
    var list = $("history-list");
    var rangeBackwards = filter.from && filter.to && filter.from > filter.to;
    $("filter-error").textContent = rangeBackwards ? "The start date is after the end date." : "";
    var sorted = rangeBackwards ? [] : matchingEntries();
    if (!entries.length) {
      $("history-count").textContent = "No sessions yet. Add one and it will show up here.";
    } else if (rangeBackwards) {
      $("history-count").textContent = "No sessions match these filters.";
    } else if (sorted.length === entries.length) {
      $("history-count").textContent = sorted.length + (sorted.length === 1 ? " session, newest first." : " sessions, newest first.");
    } else {
      $("history-count").textContent = sorted.length + " of " + entries.length + " sessions match.";
    }
    if (!sorted.length) {
      list.innerHTML = "";
      return;
    }
    list.innerHTML = sorted.map(function (entry) {
      var deleteLabel = pendingDeleteId === entry.id ? "Tap again to delete" : "Delete";
      return (
        '<article class="entry">' +
          '<div class="entry-top"><h3>' + escapeHtml(entry.subject) + " · " + escapeHtml(entry.topic) + "</h3></div>" +
          '<p class="meta">' + escapeHtml(formatWhen(entry.date)) + " · " + entry.minutes + " min · confidence " + entry.confidence + "</p>" +
          '<div class="entry-actions">' +
            '<button type="button" class="btn btn-small btn-ghost" data-action="edit" data-id="' + escapeHtml(entry.id) + '">Edit</button>' +
            '<button type="button" class="btn btn-small btn-danger" data-action="delete" data-id="' + escapeHtml(entry.id) + '">' + deleteLabel + "</button>" +
          "</div>" +
        "</article>"
      );
    }).join("");
  }

  function showView(name) {
    Array.prototype.forEach.call(document.querySelectorAll(".view"), function (view) {
      view.classList.toggle("active", view.id === "view-" + name);
    });
    Array.prototype.forEach.call(document.querySelectorAll(".tabbar button"), function (tab) {
      tab.classList.toggle("active", tab.getAttribute("data-view") === name);
    });
  }

  function setEditMode(on) {
    $("form-title").textContent = on ? "Edit this session" : "Add a study session";
    $("save-button").textContent = on ? "Save changes" : "Add session";
    $("cancel-edit").hidden = !on;
  }

  function startEdit(id) {
    var entry = null;
    entries.forEach(function (item) {
      if (item.id === id) entry = item;
    });
    if (!entry) return;
    editingId = id;
    $("date").value = entry.date;
    $("subject").value = entry.subject;
    $("topic").value = entry.topic;
    $("minutes").value = String(entry.minutes);
    confidence = entry.confidence;
    paintConfidence();
    showErrors({});
    $("form-status").textContent = "";
    setEditMode(true);
    showView("log");
    $("subject").focus();
  }

  function cancelEdit() {
    editingId = null;
    resetForm();
    setEditMode(false);
  }

  function readForm() {
    return {
      date: $("date").value,
      subject: $("subject").value,
      topic: $("topic").value,
      minutes: $("minutes").value,
      confidence: confidence
    };
  }

  function resetForm() {
    $("entry-form").reset();
    $("date").value = stats.toISODate(new Date());
    confidence = null;
    paintConfidence();
    showErrors({});
  }

  $("entry-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var result = stats.validateEntryFields(readForm(), new Date());
    showErrors(result.errors);
    if (!result.ok) {
      $("form-status").textContent = "";
      return;
    }
    var levelBefore = levelNow();
    if (editingId) {
      entries = entries.map(function (entry) {
        if (entry.id !== editingId) return entry;
        return {
          id: entry.id,
          date: result.value.date,
          subject: result.value.subject,
          topic: result.value.topic,
          minutes: result.value.minutes,
          confidence: result.value.confidence,
          createdAt: entry.createdAt
        };
      });
      cancelEdit();
      persist();
      $("form-status").textContent = "Saved. Totals update straight away.";
    } else {
      entries.push({
        id: "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7),
        date: result.value.date,
        subject: result.value.subject,
        topic: result.value.topic,
        minutes: result.value.minutes,
        confidence: result.value.confidence,
        createdAt: Date.now()
      });
      resetForm();
      persist();
      $("form-status").textContent = "Added. It is at the top of History, and it stays after a refresh.";
    }
    if (levelNow() > levelBefore) showLevelUp(levelNow());
    renderAll();
  });

  $("cancel-edit").addEventListener("click", cancelEdit);

  $("history-list").addEventListener("click", function (event) {
    var button = event.target.closest("[data-action]");
    if (!button) return;
    var id = button.getAttribute("data-id");
    if (button.getAttribute("data-action") === "edit") {
      startEdit(id);
      return;
    }
    if (pendingDeleteId === id) {
      var levelBeforeDelete = levelNow();
      entries = entries.filter(function (entry) { return entry.id !== id; });
      pendingDeleteId = null;
      clearTimeout(deleteTimer);
      if (editingId === id) cancelEdit();
      persist();
      if (levelNow() > levelBeforeDelete) showLevelUp(levelNow());
      renderAll();
      return;
    }
    pendingDeleteId = id;
    clearTimeout(deleteTimer);
    deleteTimer = setTimeout(function () {
      pendingDeleteId = null;
      renderHistory();
    }, 4000);
    renderHistory();
  });

  $("goal-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var result = stats.validateGoal($("goal-hours").value);
    var goalMessages = {
      "goal-blank": "Please enter how many hours you want to study this week.",
      "goal-invalid": "Please enter a valid number.",
      "goal-big": "Please choose a goal of 60 hours or less."
    };
    if (!result.ok) {
      $("goal-error").textContent = goalMessages[result.code];
      return;
    }
    goalHours = result.hours;
    $("goal-error").textContent = "";
    try {
      store.writeJSON(store.KEYS.goal, goalHours);
    } catch (err) {
      $("goal-error").textContent = "Could not save the goal.";
      return;
    }
    $("goal-hours").value = String(goalHours);
    renderAll();
  });

  $("filter-subject").addEventListener("change", function () {
    filter.subject = $("filter-subject").value;
    renderHistory();
  });

  $("filter-search").addEventListener("input", function () {
    filter.q = $("filter-search").value;
    renderHistory();
  });

  $("filter-from").addEventListener("change", function () {
    filter.from = $("filter-from").value;
    renderHistory();
  });

  $("filter-to").addEventListener("change", function () {
    filter.to = $("filter-to").value;
    renderHistory();
  });

  $("clear-filters").addEventListener("click", function () {
    filter = { subject: "all", from: "", to: "", q: "" };
    $("filter-search").value = "";
    $("filter-from").value = "";
    $("filter-to").value = "";
    renderSubjectOptions();
    renderHistory();
  });

  document.querySelector(".confidence").addEventListener("click", function (event) {
    var button = event.target.closest("[data-confidence]");
    if (!button) return;
    confidence = Number(button.getAttribute("data-confidence"));
    paintConfidence();
  });

  document.querySelector(".tabbar").addEventListener("click", function (event) {
    var button = event.target.closest("[data-view]");
    if (!button) return;
    showView(button.getAttribute("data-view"));
  });

  $("level-up-close").addEventListener("click", function () {
    $("level-up").hidden = true;
  });

  $("load-sample").addEventListener("click", function () {
    var levelBefore = levelNow();
    var known = {};
    entries.forEach(function (entry) { known[entry.id] = true; });
    var added = 0;
    stats.sampleEntries(new Date()).forEach(function (entry) {
      if (known[entry.id]) return;
      entries.push(entry);
      added += 1;
    });
    if (goalHours === null) {
      goalHours = 10;
      try { store.writeJSON(store.KEYS.goal, goalHours); } catch (err) { /* the sessions still save */ }
      $("goal-hours").value = "10";
    }
    persist();
    if (levelNow() > levelBefore) showLevelUp(levelNow());
    renderAll();
    $("sample-status").textContent = added
      ? "Sample week added. These sessions are made up."
      : "The sample week is already in the list.";
  });

  var clearArmed = false;
  var clearTimer = null;
  $("clear-data").addEventListener("click", function () {
    if (!clearArmed) {
      clearArmed = true;
      $("clear-data").textContent = "Tap again to clear";
      clearTimeout(clearTimer);
      clearTimer = setTimeout(function () {
        clearArmed = false;
        $("clear-data").textContent = "Clear everything";
      }, 4000);
      return;
    }
    clearArmed = false;
    clearTimeout(clearTimer);
    entries = [];
    goalHours = null;
    filter = { subject: "all", from: "", to: "", q: "" };
    pendingDeleteId = null;
    if (editingId) cancelEdit();
    timer = defaultTimer();
    try {
      localStorage.removeItem(store.KEYS.entries);
      localStorage.removeItem(store.KEYS.goal);
      localStorage.removeItem(store.KEYS.timer);
    } catch (err) { /* already empty */ }
    $("goal-hours").value = "";
    $("goal-error").textContent = "";
    $("filter-search").value = "";
    $("filter-from").value = "";
    $("filter-to").value = "";
    $("clear-data").textContent = "Clear everything";
    $("sample-status").textContent = "Cleared. Nothing is saved in this browser now.";
    saveTimer();
    renderTimer();
    renderAll();
  });

  // The focus timer uses the same save path as the form, so totals update when it logs.
  function defaultTimer() {
    return {
      status: "idle",
      lengthSec: 25 * 60,
      remainingSec: 25 * 60,
      endsAt: null,
      subject: "",
      topic: "",
      confidence: null,
      logged: false
    };
  }

  function loadTimer() {
    var saved = store.readJSON(store.KEYS.timer, null);
    if (!saved || ["idle", "running", "paused"].indexOf(saved.status) === -1) return defaultTimer();
    return {
      status: saved.status,
      lengthSec: saved.lengthSec || 25 * 60,
      remainingSec: typeof saved.remainingSec === "number" ? saved.remainingSec : 25 * 60,
      endsAt: typeof saved.endsAt === "number" ? saved.endsAt : null,
      subject: typeof saved.subject === "string" ? saved.subject : "",
      topic: typeof saved.topic === "string" ? saved.topic : "",
      confidence: saved.confidence >= 1 && saved.confidence <= 5 ? saved.confidence : null,
      logged: !!saved.logged
    };
  }

  function saveTimer() {
    try {
      store.writeJSON(store.KEYS.timer, timer);
    } catch (err) {
      $("timer-status").textContent = "Could not save the timer.";
    }
  }

  function formatClock(totalSeconds) {
    var minutes = Math.floor(totalSeconds / 60);
    var seconds = totalSeconds % 60;
    var mm = minutes < 10 ? "0" + minutes : String(minutes);
    var ss = seconds < 10 ? "0" + seconds : String(seconds);
    return mm + ":" + ss;
  }

  function currentRemaining() {
    if (timer.status === "running" && timer.endsAt) {
      return Math.max(0, Math.round((timer.endsAt - Date.now()) / 1000));
    }
    return timer.remainingSec;
  }

  function renderTimer() {
    var left = currentRemaining();
    $("timer-digits").textContent = formatClock(left);
    var toggle = $("timer-toggle");
    if (timer.status === "running") toggle.textContent = "Pause";
    else if (timer.status === "paused") toggle.textContent = "Resume";
    else toggle.textContent = "Start";
    var locked = timer.status !== "idle";
    $("timer-subject").disabled = locked;
    $("timer-topic").disabled = locked;
    Array.prototype.forEach.call(document.querySelectorAll("[data-timer-confidence]"), function (button) {
      button.disabled = locked;
      button.setAttribute("aria-checked", String(Number(button.getAttribute("data-timer-confidence")) === timer.confidence));
    });
    if (!$("timer-subject").value) $("timer-subject").value = timer.subject;
    if (!$("timer-topic").value) $("timer-topic").value = timer.topic;
  }

  function finishTimer(minutes) {
    var subject = timer.subject;
    var levelBefore = levelNow();
    timer.status = "idle";
    timer.remainingSec = 25 * 60;
    timer.lengthSec = 25 * 60;
    timer.endsAt = null;
    timer.logged = true;
    saveTimer();
    entries.push({
      id: "id-" + Date.now().toString(36) + "-" + Math.random().toString(36).slice(2, 7),
      date: stats.toISODate(new Date()),
      subject: subject,
      topic: timer.topic,
      minutes: minutes,
      confidence: timer.confidence,
      createdAt: Date.now()
    });
    persist();
    if (levelNow() > levelBefore) showLevelUp(levelNow());
    renderAll();
    renderTimer();
    $("timer-status").textContent = "Logged " + minutes + " minutes of " + subject + ".";
  }

  function startTimer() {
    var result = stats.validateEntryFields({
      date: stats.toISODate(new Date()),
      subject: $("timer-subject").value,
      topic: $("timer-topic").value,
      minutes: "25",
      confidence: timer.confidence
    }, new Date());
    if (!result.ok) {
      var bits = [];
      if (result.errors.subject) bits.push(messages[result.errors.subject]);
      if (result.errors.topic) bits.push(messages[result.errors.topic]);
      if (result.errors.confidence) bits.push(messages[result.errors.confidence]);
      $("timer-error").textContent = bits.join(" ");
      return;
    }
    $("timer-error").textContent = "";
    timer.subject = result.value.subject;
    timer.topic = result.value.topic;
    timer.confidence = result.value.confidence;
    timer.logged = false;
    timer.status = "running";
    timer.lengthSec = 25 * 60;
    timer.remainingSec = 25 * 60;
    timer.endsAt = Date.now() + timer.remainingSec * 1000;
    saveTimer();
    $("timer-status").textContent = "Started. Stay with one topic until it logs itself.";
    renderTimer();
  }

  $("timer-confidence").addEventListener("click", function (event) {
    var button = event.target.closest("[data-timer-confidence]");
    if (!button || timer.status !== "idle") return;
    timer.confidence = Number(button.getAttribute("data-timer-confidence"));
    renderTimer();
  });

  $("timer-toggle").addEventListener("click", function () {
    if (timer.status === "idle") {
      startTimer();
      return;
    }
    if (timer.status === "running") {
      timer.remainingSec = currentRemaining();
      timer.status = "paused";
      timer.endsAt = null;
      saveTimer();
      renderTimer();
      return;
    }
    timer.status = "running";
    timer.endsAt = Date.now() + timer.remainingSec * 1000;
    saveTimer();
    renderTimer();
  });

  $("timer-end").addEventListener("click", function () {
    if (timer.status === "idle") {
      $("timer-status").textContent = "Start the timer before logging it.";
      return;
    }
    var spent = timer.lengthSec - currentRemaining();
    if (spent < 1) {
      $("timer-status").textContent = "Let it run for a few seconds before logging.";
      return;
    }
    var minutes = Math.max(1, Math.ceil(spent / 60));
    var planned = Math.round(timer.lengthSec / 60);
    if (minutes > planned) minutes = planned;
    finishTimer(minutes);
  });

  $("timer-reset").addEventListener("click", function () {
    var subject = timer.subject;
    var topic = timer.topic;
    var confidenceValue = timer.confidence;
    timer = defaultTimer();
    timer.subject = subject;
    timer.topic = topic;
    timer.confidence = confidenceValue;
    saveTimer();
    $("timer-status").textContent = "Reset. Nothing was logged.";
    $("timer-error").textContent = "";
    renderTimer();
  });

  if (timer.status === "running" && currentRemaining() <= 0) {
    finishTimer(Math.round(timer.lengthSec / 60));
  }
  renderTimer();
  setInterval(function () {
    if (timer.status !== "running") return;
    var left = currentRemaining();
    if (left <= 0) {
      finishTimer(Math.round(timer.lengthSec / 60));
      return;
    }
    timer.remainingSec = left;
    $("timer-digits").textContent = formatClock(left);
  }, 250);

  if (typeof Chart !== "undefined") {
    Chart.defaults.font.family = '"Segoe UI", "Nirmala UI", sans-serif';
    Chart.defaults.color = "#5e564c";
  }
  var installEvent = null;
  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    installEvent = event;
    $("install").hidden = false;
  });
  $("install").addEventListener("click", function () {
    if (!installEvent) return;
    installEvent.prompt();
    installEvent = null;
    $("install").hidden = true;
  });

  function renderOnline() {
    $("offline").hidden = navigator.onLine;
  }
  window.addEventListener("online", renderOnline);
  window.addEventListener("offline", renderOnline);
  renderOnline();

  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("./sw.js").catch(function () {
      // A failed worker must not stop the study log.
    });
  }

  if (goalHours) $("goal-hours").value = String(goalHours);
  $("date").max = stats.toISODate(new Date());
  $("date").value = stats.toISODate(new Date());
  renderAll();
})();
