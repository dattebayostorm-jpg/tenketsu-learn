/* app.js
   Connects the buttons to the maths in stats.js.
   Flow: read the form, reject bad input, save the session in this browser, redraw the list.
   Newest sessions stay at the top, including after a refresh.
*/

(function () {
  "use strict";

  var stats = window.TenketsuStats;
  var store = window.TenketsuStore;
  var i18n = window.TenketsuI18n;
  var savedLang = store.readJSON(store.KEYS.lang, "en");
  if (savedLang === "hi" || savedLang === "te") i18n.setLang(savedLang);
  var entries = loadEntries();
  var goalHours = loadGoal();
  var chart = null;
  var timer = loadTimer();
  var confidence = null;
  var editingId = null;
  var pendingDeleteId = null;
  var deleteTimer = null;
  var filter = { subject: "all", from: "", to: "", q: "" };
  var cards = loadCards();
  var questState = loadQuestState();
  var freezeState = loadFreezeState();
  var liveFreeze = { streak: 0, bank: freezeState.bank, awarded: freezeState.awarded, bridged: freezeState.bridged.slice() };
  var muted = loadMuted();
  var canBeep = false;
  var audioCtx = null;
  var popIds = [];
  var questPopTimer = null;
  var armSounds = false;
  var pendingQuestSound = false;
  var quizWaiting = false;
  var reviewId = null;
  var reviewOpen = false;

  function loadCards() {
    var saved = store.readJSON(store.KEYS.cards, []);
    if (!Array.isArray(saved)) return [];
    return saved.filter(function (card) {
      return card && typeof card.id === "string" && card.question && card.answer && typeof card.due === "string";
    });
  }

  function loadQuestState() {
    var saved = store.readJSON(store.KEYS.quests, null);
    if (!saved || typeof saved !== "object" || !saved.days || typeof saved.days !== "object") return { days: {} };
    return saved;
  }

  function loadFreezeState() {
    var saved = store.readJSON(store.KEYS.freeze, null);
    if (!saved || typeof saved !== "object") return { bank: 0, awarded: 0, bridged: [] };
    return {
      bank: typeof saved.bank === "number" && saved.bank > 0 ? Math.floor(saved.bank) : 0,
      awarded: typeof saved.awarded === "number" && saved.awarded > 0 ? Math.floor(saved.awarded) : 0,
      bridged: Array.isArray(saved.bridged) ? saved.bridged.filter(function (iso) { return typeof iso === "string"; }) : []
    };
  }

  function loadMuted() {
    return store.readJSON(store.KEYS.mute, false) === true;
  }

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
      $("form-status").textContent = i18n.t("storageFull");
    }
  }

  function message(code) {
    return i18n.t(code);
  }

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
    return date.toLocaleDateString(i18n.dateLocale(), { day: "numeric", month: "short", year: "numeric" });
  }

  function showErrors(errors) {
    var order = ["date", "subject", "topic", "minutes", "confidence"];
    var lines = [];
    order.forEach(function (key) {
      var node = $("error-" + key);
      if (errors[key]) {
        node.textContent = message(errors[key]);
        lines.push(message(errors[key]));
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
    syncFreeze();
    var quests = syncQuests();
    renderSubjectOptions();
    renderHistory();
    renderDashboard();
    renderAlerts();
    renderExtras();
    renderQuests(quests);
    renderRecap();
    renderReview();
    renderCoach();
    renderMascot();
  }

  function syncFreeze() {
    var next = stats.streakWithFreeze(entries, new Date(), freezeState);
    var same = next.bank === freezeState.bank && next.awarded === freezeState.awarded && next.bridged.join("|") === freezeState.bridged.join("|");
    freezeState = { bank: next.bank, awarded: next.awarded, bridged: next.bridged };
    liveFreeze = next;
    if (!same) {
      try { store.writeJSON(store.KEYS.freeze, freezeState); } catch (err) { /* the page still shows the streak */ }
    }
  }

  function syncQuests() {
    var iso = stats.toISODate(new Date());
    var status = stats.questStatus(entries, new Date());
    if (!questState.days) questState.days = {};
    var claimed = questState.days[iso] ? questState.days[iso].slice() : [];
    var added = [];
    status.forEach(function (quest) {
      if (quest.done && claimed.indexOf(quest.id) === -1) added.push(quest.id);
    });
    if (added.length) {
      questState.days[iso] = claimed.concat(added);
      popIds = added.slice();
      if (armSounds) pendingQuestSound = true;
      try { store.writeJSON(store.KEYS.quests, questState); } catch (err) {
        $("form-status").textContent = i18n.t("storageFull");
      }
      clearTimeout(questPopTimer);
      questPopTimer = setTimeout(function () {
        popIds = [];
        renderQuests(stats.questStatus(entries, new Date()));
      }, 700);
    }
    return status;
  }

  function bonusNow() {
    return stats.bonusXP(entries, questState);
  }

  function renderCoach() {
    var now = new Date();
    var neglected = stats.neglectedSubject(entries, now);
    var weak = stats.weakestSubject(entries);
    var gap = stats.goalGap(stats.weekMinutes(entries, now), goalHours);
    var keys = window.TenketsuCoach.localTips({
      hasEntries: entries.length > 0,
      neglected: !!neglected,
      weakest: !!weak,
      gap: !!gap,
      streak: liveFreeze.streak,
      todayMinutes: stats.minutesOnDate(entries, stats.toISODate(now)),
      streakMinutes: stats.STREAK_MINUTES
    });
    $("coach-list").innerHTML = keys.map(function (key) {
      var vars = { min: stats.STREAK_MINUTES };
      if (key === "tipNeglect" && neglected) vars.subject = neglected.subject;
      if (key === "tipWeak" && weak) {
        var average = Math.round(weak.average * 10) / 10;
        vars.subject = weak.subject;
        vars.avg = Math.round(average * 10) % 10 === 0 ? String(Math.round(average)) : average.toFixed(1);
      }
      if (key === "tipGap" && gap) vars.amount = durationPhrase(gap.shortMinutes);
      return "<li>" + escapeHtml(i18n.t(key, vars)) + "</li>";
    }).join("");
  }

  function showLevelUp(level) {
    pendingQuestSound = false;
    $("level-up-num").textContent = i18n.t("levelName", { n: level });
    $("level-up").hidden = false;
    beep("level");
    renderMascot();
    $("level-up-close").focus();
  }

  function closeLevelUp() {
    $("level-up").hidden = true;
    renderMascot();
    if (quizWaiting) {
      quizWaiting = false;
      openQuiz();
    }
  }

  function levelNow() {
    return stats.levelFromXP(stats.totalXP(entries, bonusNow()));
  }

  function playQuestSound() {
    if (!pendingQuestSound) return;
    pendingQuestSound = false;
    beep("quest");
  }

  function beep(kind) {
    if (muted || !canBeep) return;
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return;
    try {
      if (!audioCtx) audioCtx = new Ctx();
      if (audioCtx.state === "suspended") audioCtx.resume();
      var ctx = audioCtx;
      function tone(freq, at, dur) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.value = freq;
        osc.connect(gain);
        gain.connect(ctx.destination);
        var start = ctx.currentTime + at;
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.06, start + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);
        osc.start(start);
        osc.stop(start + dur + 0.02);
      }
      if (kind === "level") {
        tone(523, 0, 0.12);
        tone(659, 0.11, 0.14);
        tone(784, 0.22, 0.2);
      } else {
        tone(660, 0, 0.09);
        tone(880, 0.08, 0.12);
      }
    } catch (err) {
      // A blocked sound must not stop the log from saving.
    }
  }

  function renderMute() {
    var button = $("mute");
    button.setAttribute("aria-pressed", muted ? "true" : "false");
    button.setAttribute("aria-label", muted ? i18n.t("muteOff") : i18n.t("muteOn"));
  }

  function renderMascot() {
    var mood = "calm";
    var label = i18n.t("mascotCalm");
    if (!$("level-up").hidden) {
      mood = "cheer";
      label = i18n.t("mascotCheer");
    } else if (stats.questStatus(entries, new Date()).some(function (quest) { return quest.done; })) {
      mood = "happy";
      label = i18n.t("mascotHappy");
    } else if (stats.minutesOnDate(entries, stats.toISODate(new Date())) === 0) {
      mood = "sleepy";
      label = i18n.t("mascotSleepy");
    }
    $("mascot").setAttribute("data-mood", mood);
    $("mascot").setAttribute("aria-label", label);
    $("mascot-level").setAttribute("aria-label", i18n.t("mascotCheer"));
  }

  function renderExtras() {
    var now = new Date();
    var streak = liveFreeze.streak;
    var todayIso = stats.toISODate(now);
    var todayMins = stats.minutesOnDate(entries, todayIso);
    $("streak-count").textContent = streak === 1 ? i18n.t("streakOne") : i18n.t("streakMany", { n: streak });
    var hint = i18n.t("streakRule", { min: stats.STREAK_MINUTES });
    if (streak > 0 && todayMins < stats.STREAK_MINUTES) {
      hint += i18n.t("streakKeep", { min: stats.STREAK_MINUTES });
    }
    $("streak-hint").textContent = hint;
    $("streak-dots").innerHTML = stats.dayMarks(entries, now).map(function (mark) {
      var frozen = !mark.counted && liveFreeze.bridged.indexOf(mark.iso) !== -1;
      var dotClass = mark.counted ? " is-on" : frozen ? " is-freeze" : "";
      return '<span class="dot' + dotClass + '" title="' + mark.iso + '"></span>';
    }).join("");

    var xp = stats.totalXP(entries, bonusNow());
    var level = stats.levelFromXP(xp);
    var into = stats.xpIntoLevel(xp);
    $("level-label").textContent = i18n.t("levelName", { n: level });
    $("xp-label").textContent = i18n.t("xpLine", { into: into, per: stats.XP_PER_LEVEL, next: level + 1 });
    $("xp-fill").style.width = into + "%";
    $("hud-streak-num").textContent = String(streak);
    $("hud-streak").setAttribute("aria-label", streak === 1 ? i18n.t("hudStreakOne") : i18n.t("hudStreak", { n: streak }));
    $("hud-xp").textContent = i18n.t("hudXP", { n: xp });
    $("hud-level").textContent = i18n.t("hudLevel", { n: level });

    var target = stats.dailyTargetMinutes(goalHours);
    var ring = $("daily-ring");
    var circumference = 326.73;
    if (!target) {
      ring.style.strokeDashoffset = String(circumference);
      ring.setAttribute("stroke", "#b84e2a");
      $("daily-pct").textContent = todayMins + "m";
      $("daily-caption").textContent = i18n.t("dailyNeedGoal");
    } else {
      var ratio = Math.min(1, todayMins / target);
      ring.style.strokeDashoffset = String(circumference * (1 - ratio));
      ring.setAttribute("stroke", todayMins >= target ? "#1f6b45" : "#b84e2a");
      $("daily-pct").textContent = Math.round((todayMins / target) * 100) + "%";
      $("daily-caption").textContent = i18n.t("dailyLine", { done: todayMins, target: target });
    }
    paintHudRing(todayMins, target);

    var bank = liveFreeze.bank;
    var freezeText = bank === 1 ? i18n.t("freezeOne") : bank ? i18n.t("freezeLine", { n: bank }) : i18n.t("freezeZero");
    $("freeze-home").textContent = freezeText;
    $("freeze-line").textContent = freezeText;
    renderMute();

    $("badge-grid").innerHTML = stats.badges(entries, goalHours, now, streak).map(function (badge) {
      var stateWord = badge.earned ? i18n.t("badgeUnlocked") : i18n.t("badgeLocked");
      return '<article class="badge' + (badge.earned ? " is-earned" : "") + '"><p class="kicker">' + escapeHtml(stateWord) + "</p><h3>" + escapeHtml(i18n.t("badge_" + badge.id + "_name")) + "</h3><p>" + escapeHtml(i18n.t("badge_" + badge.id + "_how")) + "</p></article>";
    }).join("");
  }

  function paintHudRing(todayMins, target) {
    var hudRing = $("hud-ring");
    var hudCirc = 87.96;
    var wrap = $("hud-ring-wrap");
    wrap.setAttribute("role", "img");
    if (!target) {
      hudRing.style.strokeDashoffset = String(hudCirc);
      hudRing.setAttribute("stroke", "#b84e2a");
      wrap.setAttribute("aria-label", i18n.t("dailyNeedGoal"));
      return;
    }
    var ratio = Math.min(1, todayMins / target);
    hudRing.style.strokeDashoffset = String(hudCirc * (1 - ratio));
    hudRing.setAttribute("stroke", todayMins >= target ? "#1f6b45" : "#b84e2a");
    wrap.setAttribute("aria-label", i18n.t("dailyLine", { done: todayMins, target: target }));
  }

  function questCopy(quest) {
    if (quest.id === "study30") {
      return { name: i18n.t("questStudy"), how: i18n.t("questStudyHow", { current: Math.min(quest.current, quest.target) }) };
    }
    if (quest.id === "twoSubjects") {
      return { name: i18n.t("questTwo"), how: i18n.t("questTwoHow", { current: Math.min(quest.current, quest.target) }) };
    }
    if (!quest.subject) return { name: i18n.t("questWeak"), how: i18n.t("questWeakNeed") };
    return { name: i18n.t("questWeak"), how: i18n.t("questWeakHow", { subject: quest.subject }) };
  }

  function renderQuests(status) {
    var rows = status || stats.questStatus(entries, new Date());
    $("quest-list").innerHTML = rows.map(function (quest) {
      var copy = questCopy(quest);
      var just = popIds.indexOf(quest.id) !== -1;
      return '<li class="quest' + (quest.done ? " is-done" : "") + (just ? " is-just-done" : "") + '">' +
        '<span class="check" aria-hidden="true">' + (quest.done ? "✓" : "") + "</span>" +
        "<div><h3>" + escapeHtml(copy.name) + "</h3><p>" + escapeHtml(copy.how) + "</p></div>" +
        '<span class="quest-reward">' + escapeHtml(quest.done ? i18n.t("questDone") : i18n.t("questReward", { n: quest.reward })) + "</span></li>";
    }).join("");
  }

  function renderRecap() {
    var recap = stats.weeklyRecap(entries, new Date(), questState);
    if (!recap.minutes) {
      $("recap").innerHTML = '<p class="lede">' + escapeHtml(i18n.t("recapEmpty")) + "</p>";
      return;
    }
    var lines = [i18n.t("recapMinutes", { amount: durationPhrase(recap.minutes) })];
    if (recap.bestDay) lines.push(i18n.t("recapBest", { when: formatWhen(recap.bestDay.iso), amount: durationPhrase(recap.bestDay.minutes) }));
    if (recap.topSubject) lines.push(i18n.t("recapTop", { subject: recap.topSubject.subject, amount: durationPhrase(recap.topSubject.minutes) }));
    lines.push(i18n.t("recapXP", { n: recap.xp }));
    $("recap").innerHTML = '<ul class="recap-list">' + lines.map(function (line) {
      return "<li>" + escapeHtml(line) + "</li>";
    }).join("") + "</ul>";
  }

  function dueCards() {
    var iso = stats.toISODate(new Date());
    return cards.filter(function (card) {
      return stats.isCardDue(card, iso);
    }).sort(function (a, b) {
      if (a.due !== b.due) return a.due < b.due ? -1 : 1;
      return (a.createdAt || 0) - (b.createdAt || 0);
    });
  }

  function renderReview() {
    var due = dueCards();
    var iso = stats.toISODate(new Date());
    var upcoming = cards.slice().sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; })[0];
    if (!due.length) {
      $("review-count").textContent = i18n.t("reviewNone");
      $("review-empty").hidden = false;
      $("review-empty").textContent = upcoming && upcoming.due > iso ? i18n.t("reviewNext", { when: formatWhen(upcoming.due) }) : i18n.t("reviewNone");
      $("review-card").hidden = true;
      $("home-review-meta").textContent = $("review-empty").textContent;
      reviewId = null;
    } else {
      $("review-count").textContent = due.length === 1 ? i18n.t("reviewLeftOne") : i18n.t("reviewLeft", { n: due.length });
      $("home-review-meta").textContent = $("review-count").textContent;
      $("review-empty").hidden = true;
      $("review-card").hidden = false;
      if (!reviewId || !due.some(function (card) { return card.id === reviewId; })) {
        reviewId = due[0].id;
        reviewOpen = false;
      }
      var card = due.filter(function (item) { return item.id === reviewId; })[0];
      $("review-question").textContent = card.question;
      $("review-answer").textContent = card.answer;
      $("review-answer").hidden = !reviewOpen;
      $("review-answer-label").hidden = !reviewOpen;
      $("review-show").hidden = reviewOpen;
      $("review-right").hidden = !reviewOpen;
      $("review-wrong").hidden = !reviewOpen;
    }
    if (!cards.length) {
      $("review-all").innerHTML = '<p class="lede">' + escapeHtml(i18n.t("reviewAllEmpty")) + "</p>";
      return;
    }
    var sorted = cards.slice().sort(function (a, b) { return a.due < b.due ? -1 : a.due > b.due ? 1 : 0; });
    $("review-all").innerHTML = sorted.map(function (card) {
      return '<article class="review-row"><h3>' + escapeHtml(card.question) + '</h3><p class="meta">' + escapeHtml(i18n.t("cardMeta", { when: formatWhen(card.due) })) + "</p></article>";
    }).join("");
  }

  function answerCard(correct) {
    var iso = stats.toISODate(new Date());
    cards = cards.map(function (card) {
      if (card.id !== reviewId) return card;
      var next = stats.scheduleReview(correct, card.box || 0, iso);
      return { id: card.id, question: card.question, answer: card.answer, box: next.box, due: next.due, createdAt: card.createdAt };
    });
    reviewId = null;
    reviewOpen = false;
    try {
      store.writeJSON(store.KEYS.cards, cards);
    } catch (err) {
      $("review-count").textContent = i18n.t("storageFull");
    }
    renderReview();
  }

  function openQuiz() {
    var i;
    for (i = 1; i <= 3; i += 1) {
      $("quiz-q-" + i).value = "";
      $("quiz-a-" + i).value = "";
    }
    $("quiz-error").textContent = "";
    $("quiz-offer").hidden = false;
    $("quiz-q-1").focus();
  }

  function closeQuiz() {
    $("quiz-offer").hidden = true;
    quizWaiting = false;
  }

  function offerQuiz() {
    if (!$("level-up").hidden) {
      quizWaiting = true;
      return;
    }
    openQuiz();
  }


  /* Bridge for the AI Coach (coach-ai.js): read-only numbers, and a way to add flashcards. */
  window.TenketsuApp = {
    snapshot: function () {
      var now = new Date();
      var weak = stats.weakestSubject(entries), quiet = stats.neglectedSubject(entries, now);
      var subjects = {};
      entries.forEach(function (e) { subjects[e.subject] = (subjects[e.subject] || 0) + (Number(e.minutes) || 0); });
      return {
        goalHours: goalHours, weekMinutes: stats.weekMinutes(entries, now), subjects: subjects,
        weakest: weak ? weak.subject : null, quiet: quiet ? quiet.subject : null,
        topics: entries.slice(0, 12).map(function (e) { return { subject: e.subject, topic: e.topic, confidence: e.confidence }; }),
        lang: i18n.current ? i18n.current() : "en"
      };
    },
    addCards: function (list) {
      var iso = stats.toISODate(new Date());
      var made = (list || []).filter(function (c) { return c && c.question && c.answer && !stats.looksLikeJunk(c.question); }).map(function (c, i) {
        return { id: "card-" + Date.now().toString(36) + "-ai" + i, question: String(c.question).slice(0, 200), answer: String(c.answer).slice(0, 300), box: 0, due: iso, createdAt: Date.now() + i };
      });
      if (!made.length) return 0;
      cards = cards.concat(made);
      try { store.writeJSON(store.KEYS.cards, cards); } catch (err) { cards = cards.slice(0, cards.length - made.length); return 0; }
      renderAll();
      return made.length;
    }
  };

  function saveCardsFromQuiz() {
    var iso = stats.toISODate(new Date());
    var made = [];
    var i;
    for (i = 1; i <= 3; i += 1) {
      var question = $("quiz-q-" + i).value.trim();
      var answer = $("quiz-a-" + i).value.trim();
      if (!question && !answer) continue;
      if (!question || !answer) return { ok: false, code: "quizNeed" };
      if (stats.looksLikeJunk(question) || stats.looksLikeJunk(answer)) return { ok: false, code: "quizJunk" };
      made.push({
        id: "card-" + Date.now().toString(36) + "-" + i + "-" + Math.random().toString(36).slice(2, 6),
        question: question,
        answer: answer,
        box: 0,
        due: iso,
        createdAt: Date.now() + i
      });
    }
    if (!made.length) return { ok: false, code: "quizEmpty" };
    cards = cards.concat(made);
    try {
      store.writeJSON(store.KEYS.cards, cards);
    } catch (err) {
      cards = cards.slice(0, cards.length - made.length);
      return { ok: false, code: "storageFull" };
    }
    return { ok: true };
  }

  function noteProgress(levelBefore) {
    armSounds = true;
    renderAll();
    armSounds = false;
    if (levelNow() > levelBefore) showLevelUp(levelNow());
    else playQuestSound();
  }

  function renderAlerts() {
    // Two alerts, and only while they are still true.
    // If several subjects are quiet, show the one that has waited longest.
    var now = new Date();
    var neglected = stats.neglectedSubject(entries, now);
    var gap = stats.goalGap(stats.weekMinutes(entries, now), goalHours);
    var blocks = [];
    if (neglected) {
      var sentence = neglected.days === 1
        ? i18n.t("alertDateOne", { subject: neglected.subject })
        : i18n.t("alertDate", { subject: neglected.subject, days: neglected.days });
      blocks.push('<p class="alert alert-date">' + escapeHtml(sentence) + "</p>");
    }
    if (gap) {
      blocks.push(
        '<p class="alert alert-goal">' + escapeHtml(i18n.t("alertGoal", { amount: durationPhrase(gap.shortMinutes) })) + "</p>"
      );
    }
    if (!blocks.length) {
      blocks.push('<p class="alert alert-ok">' + escapeHtml(i18n.t("noAlerts")) + "</p>");
    }
    $("alerts").innerHTML = blocks.join("");
  }

  function durationPhrase(total) {
    return i18n.duration(total);
  }

  function renderDashboard() {
    var now = new Date();
    var mins = stats.weekMinutes(entries, now);
    var weekRows = stats.entriesInWeek(entries, now);
    $("week-hours").textContent = durationPhrase(mins);
    $("week-sub").textContent = weekRows.length
      ? (weekRows.length === 1
        ? i18n.t("weekSubOne", { mins: mins })
        : i18n.t("weekSubMany", { mins: mins, count: weekRows.length }))
      : i18n.t("weekNone");

    var bar = $("goal-bar");
    var prog = stats.progress(mins, goalHours);
    if (!prog) {
      $("goal-fill").style.width = "0%";
      bar.setAttribute("aria-valuenow", "0");
      bar.classList.remove("is-over");
      $("goal-caption").textContent = i18n.t("goalEmpty");
    } else {
      var width = Math.min(100, Math.max(0, prog.percent));
      $("goal-fill").style.width = width + "%";
      bar.setAttribute("aria-valuenow", String(width));
      var reached = prog.weekMinutes >= prog.goalMinutes;
      bar.classList.toggle("is-over", reached);
      var phrase = { done: durationPhrase(prog.weekMinutes), goal: durationPhrase(prog.goalMinutes) };
      $("goal-caption").textContent = reached ? i18n.t("goalReached", phrase) : i18n.t("goalProgress", phrase);
    }

    var subjectRows = stats.subjectHours(weekRows);
    renderChart(subjectRows);
    $("subject-summary").textContent = subjectRows.map(function (row) {
      return row.subject + " " + durationPhrase(row.minutes);
    }).join(" · ");

    var weak = stats.weakestSubject(entries);
    if (!weak) {
      $("weak-name").textContent = "—";
      $("weak-meta").textContent = i18n.t("weakEmpty");
    } else {
      var average = Math.round(weak.average * 10) / 10;
      var averageText = Math.round(average * 10) % 10 === 0 ? String(Math.round(average)) : average.toFixed(1);
      $("weak-name").textContent = weak.subject;
      $("weak-meta").textContent = i18n.t("weakMeta", { avg: averageText }) + (weak.onlyOne ? i18n.t("weakOnly") : "");
    }
  }

  function renderChart(rows) {
    var empty = $("chart-empty");
    var box = $("chart-box");
    if (!$("view-home").classList.contains("active")) return;
    if (!rows.length || typeof Chart === "undefined") {
      if (chart) {
        chart.destroy();
        chart = null;
      }
      box.hidden = true;
      empty.hidden = false;
      empty.textContent = rows.length ? i18n.t("chartMissing") : i18n.t("chartEmpty");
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
          y: { beginAtZero: true, title: { display: true, text: i18n.t("hoursAxis") } },
          x: { grid: { display: false } }
        }
      }
    });
  }

  function renderSubjectOptions() {
    var select = $("filter-subject");
    var options = stats.subjectOptions(entries);
    var html = '<option value="all">' + escapeHtml(i18n.t("filterAll")) + "</option>";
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
    $("filter-error").textContent = rangeBackwards ? i18n.t("rangeError") : "";
    var sorted = rangeBackwards ? [] : matchingEntries();
    if (!entries.length) {
      $("history-count").textContent = i18n.t("historyEmpty");
    } else if (sorted.length === entries.length && !rangeBackwards) {
      $("history-count").textContent = sorted.length === 1 ? i18n.t("historyNewestOne") : i18n.t("historyNewestMany", { n: sorted.length });
    } else {
      $("history-count").textContent = i18n.t("historyMatch", { shown: sorted.length, total: entries.length });
    }
    if (!sorted.length) {
      list.innerHTML = "";
      return;
    }
    list.innerHTML = sorted.map(function (entry) {
      var deleteLabel = pendingDeleteId === entry.id ? i18n.t("deleteConfirm") : i18n.t("delete");
      return (
        '<article class="entry">' +
          '<div class="entry-top"><h3>' + escapeHtml(entry.subject) + " · " + escapeHtml(entry.topic) + "</h3></div>" +
          '<p class="meta">' + escapeHtml(i18n.t("sessionMeta", {
            when: formatWhen(entry.date),
            minutes: entry.minutes,
            confidence: entry.confidence
          })) + "</p>" +
          '<div class="entry-actions">' +
            '<button type="button" class="btn btn-small btn-ghost" data-action="edit" data-id="' + escapeHtml(entry.id) + '">' + escapeHtml(i18n.t("edit")) + "</button>" +
            '<button type="button" class="btn btn-small btn-danger" data-action="delete" data-id="' + escapeHtml(entry.id) + '">' + escapeHtml(deleteLabel) + "</button>" +
          "</div>" +
        "</article>"
      );
    }).join("");
  }

  function showView(name) {
    Array.prototype.forEach.call(document.querySelectorAll(".view"), function (view) {
      view.classList.toggle("active", view.id === "view-" + name);
    });
    Array.prototype.forEach.call(document.querySelectorAll(".nav button"), function (tab) {
      var on = tab.getAttribute("data-view") === name;
      tab.classList.toggle("active", on);
      if (on) tab.setAttribute("aria-current", "page");
      else tab.removeAttribute("aria-current");
    });
    if (name === "home") renderDashboard();
  }

  function setEditMode(on) {
    $("form-title").textContent = on ? i18n.t("editTitle") : i18n.t("logTitle");
    $("save-button").textContent = on ? i18n.t("saveChanges") : i18n.t("addSession");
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
    canBeep = true;
    var result = stats.validateEntryFields(readForm(), new Date());
    showErrors(result.errors);
    if (!result.ok) {
      $("form-status").textContent = "";
      return;
    }
    var levelBefore = levelNow();
    var isNew = !editingId;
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
      $("form-status").textContent = i18n.t("savedStatus");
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
      $("form-status").textContent = i18n.t("addedStatus");
    }
    noteProgress(levelBefore);
    if (isNew) offerQuiz();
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
      noteProgress(levelBeforeDelete);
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
    if (!result.ok) {
      $("goal-error").textContent = i18n.t(result.code);
      return;
    }
    goalHours = result.hours;
    $("goal-error").textContent = "";
    try {
      store.writeJSON(store.KEYS.goal, goalHours);
    } catch (err) {
      $("goal-error").textContent = i18n.t("goalSaveFail");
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

  document.querySelector(".nav").addEventListener("click", function (event) {
    var button = event.target.closest("[data-view]");
    if (!button) return;
    showView(button.getAttribute("data-view"));
  });

  $("level-up").addEventListener("click", function (event) {
    if (event.target === $("level-up") || event.target.id === "level-up-close") closeLevelUp();
  });

  $("mute").addEventListener("click", function () {
    muted = !muted;
    try { store.writeJSON(store.KEYS.mute, muted); } catch (err) { /* the toggle still works this visit */ }
    renderMute();
  });

  $("home-review-now").addEventListener("click", function () {
    showView("review");
    if (!$("review-show").hidden) $("review-show").focus();
  });

  $("review-show").addEventListener("click", function () {
    reviewOpen = true;
    renderReview();
    $("review-right").focus();
  });

  $("review-right").addEventListener("click", function () { answerCard(true); });
  $("review-wrong").addEventListener("click", function () { answerCard(false); });

  $("quiz-form").addEventListener("submit", function (event) {
    event.preventDefault();
    var saved = saveCardsFromQuiz();
    if (!saved.ok) {
      $("quiz-error").textContent = i18n.t(saved.code);
      return;
    }
    closeQuiz();
    showView("review");
    renderReview();
    $("review-count").textContent = i18n.t("quizSaved") + " " + $("review-count").textContent;
  });

  $("quiz-skip").addEventListener("click", closeQuiz);

  document.addEventListener("pointerdown", function () { canBeep = true; });
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    if (!$("quiz-offer").hidden) {
      closeQuiz();
      return;
    }
    if (!$("level-up").hidden) closeLevelUp();
  });

  var coachBusy = false;
  $("coach-ask").addEventListener("click", function () {
    if (coachBusy) return;
    coachBusy = true;
    $("coach-ask").disabled = true;
    $("coach-model").textContent = i18n.t("coachLoading");
    var now = new Date();
    var neglected = stats.neglectedSubject(entries, now);
    var weak = stats.weakestSubject(entries);
    var gap = stats.goalGap(stats.weekMinutes(entries, now), goalHours);
    var facts = [];
    if (weak) facts.push("Lowest confidence subject: " + weak.subject + ".");
    if (neglected) facts.push(neglected.subject + " has not been studied for " + neglected.days + " days.");
    if (gap) facts.push("Still short of the weekly goal by " + durationPhrase(gap.shortMinutes) + ".");
    if (!facts.length) facts.push("The student is just getting started.");
    var prompt = "Give one short practical study tip in one or two sentences. Do not give medical, health, or financial advice. " + facts.join(" ");
    window.TenketsuCoach.askModel(prompt).then(function (text) {
      if (!text || window.TenketsuCoach.looksUnsafe(text)) {
        $("coach-model").textContent = i18n.t("coachFail");
        return;
      }
      $("coach-model").textContent = text.slice(0, 500);
    }, function () {
      $("coach-model").textContent = i18n.t("coachFail");
    }).then(function () {
      coachBusy = false;
      $("coach-ask").disabled = false;
    });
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
    noteProgress(levelBefore);
    $("sample-status").textContent = added ? i18n.t("practiceAdded") : i18n.t("practiceExists");
  });

  var clearArmed = false;
  var clearTimer = null;
  $("clear-data").addEventListener("click", function () {
    if (!clearArmed) {
      clearArmed = true;
      $("clear-data").textContent = i18n.t("practiceConfirm");
      clearTimeout(clearTimer);
      clearTimer = setTimeout(function () {
        clearArmed = false;
        $("clear-data").textContent = i18n.t("practiceClear");
      }, 4000);
      return;
    }
    clearArmed = false;
    clearTimeout(clearTimer);
    entries = [];
    cards = [];
    questState = { days: {} };
    freezeState = { bank: 0, awarded: 0, bridged: [] };
    liveFreeze = { streak: 0, bank: 0, awarded: 0, bridged: [] };
    reviewId = null;
    reviewOpen = false;
    popIds = [];
    goalHours = null;
    filter = { subject: "all", from: "", to: "", q: "" };
    pendingDeleteId = null;
    if (editingId) cancelEdit();
    timer = defaultTimer();
    try {
      store.remove(store.KEYS.entries);
      store.remove(store.KEYS.goal);
      store.remove(store.KEYS.timer);
      store.remove(store.KEYS.cards);
      store.remove(store.KEYS.quests);
      store.remove(store.KEYS.freeze);
    } catch (err) { /* already empty */ }
    $("goal-hours").value = "";
    $("goal-error").textContent = "";
    $("filter-search").value = "";
    $("filter-from").value = "";
    $("filter-to").value = "";
    $("clear-data").textContent = i18n.t("practiceClear");
    $("sample-status").textContent = i18n.t("practiceCleared");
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
      $("timer-status").textContent = i18n.t("timerSaveFail");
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
    if (timer.status === "running") toggle.textContent = i18n.t("timerPause");
    else if (timer.status === "paused") toggle.textContent = i18n.t("timerResume");
    else toggle.textContent = i18n.t("timerStart");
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
    noteProgress(levelBefore);
    renderTimer();
    $("timer-status").textContent = i18n.t("timerLogged", { minutes: minutes, subject: subject });
    if (canBeep) offerQuiz();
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
      if (result.errors.subject) bits.push(message(result.errors.subject));
      if (result.errors.topic) bits.push(message(result.errors.topic));
      if (result.errors.confidence) bits.push(message(result.errors.confidence));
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
    $("timer-status").textContent = i18n.t("timerStarted");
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
      $("timer-status").textContent = i18n.t("timerNeedStart");
      return;
    }
    var spent = timer.lengthSec - currentRemaining();
    if (spent < 1) {
      $("timer-status").textContent = i18n.t("timerTooSoon");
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
    $("timer-status").textContent = i18n.t("timerResetNote");
    $("timer-error").textContent = "";
    renderTimer();
  });

  function applyStaticCopy() {
    var code = i18n.current();
    document.documentElement.lang = code;
    Array.prototype.forEach.call(document.querySelectorAll("[data-i18n]"), function (node) {
      node.textContent = i18n.t(node.getAttribute("data-i18n"));
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-i18n-placeholder]"), function (node) {
      node.setAttribute("placeholder", i18n.t(node.getAttribute("data-i18n-placeholder")));
    });
    Array.prototype.forEach.call(document.querySelectorAll("[data-lang]"), function (button) {
      button.setAttribute("aria-pressed", String(button.getAttribute("data-lang") === code));
    });
  }

  document.querySelector(".langs").addEventListener("click", function (event) {
    var button = event.target.closest("[data-lang]");
    if (!button) return;
    i18n.setLang(button.getAttribute("data-lang"));
    try { store.writeJSON(store.KEYS.lang, i18n.current()); } catch (err) { /* keep the choice for this visit */ }
    clearArmed = false;
    $("form-status").textContent = "";
    $("sample-status").textContent = "";
    $("timer-status").textContent = "";
    $("timer-error").textContent = "";
    applyStaticCopy();
    setEditMode(!!editingId);
    renderAll();
    renderTimer();
  });

  applyStaticCopy();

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
