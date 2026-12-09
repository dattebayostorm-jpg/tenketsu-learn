/* stats.js
   The maths for Tenketsu Learn. Buttons and the page live in app.js.
   "This week" means today and the six days before it.
   A day counts toward the streak when its minutes add up to 15 or more.
   1 minute studied = 1 XP. Every 100 XP starts a new level.
*/

(function (root) {
  "use strict";

  var STREAK_MINUTES = 15;
  var XP_PER_LEVEL = 100;
  var MAX_MINUTES = 1440;
  var MAX_GOAL_HOURS = 60;

  function toISODate(date) {
    var y = date.getFullYear();
    var m = String(date.getMonth() + 1);
    var d = String(date.getDate());
    if (m.length < 2) m = "0" + m;
    if (d.length < 2) d = "0" + d;
    return y + "-" + m + "-" + d;
  }

  function parseISO(iso) {
    var parts = String(iso).split("-");
    return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
  }

  // Calendar days, not 24-hour chunks, so daylight-saving days still count as one.
  function addDays(iso, amount) {
    var date = parseISO(iso);
    date.setDate(date.getDate() + amount);
    return toISODate(date);
  }

  function daysBetween(earlierIso, laterIso) {
    var ms = parseISO(laterIso).getTime() - parseISO(earlierIso).getTime();
    return Math.round(ms / 86400000);
  }

  function isRealDate(iso) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
    var date = parseISO(iso);
    return toISODate(date) === iso;
  }

  function asText(value) {
    if (value === null || value === undefined) return "";
    return String(value).trim();
  }

  // Returns error codes. The page turns those codes into sentences.
  function validateEntryFields(input, today) {
    var errors = {};
    var date = asText(input.date);
    var subject = asText(input.subject);
    var topic = asText(input.topic);
    var minutesRaw = asText(input.minutes);
    var todayIso = toISODate(today);

    if (!date) errors.date = "date-blank";
    else if (!isRealDate(date)) errors.date = "date-real";
    else if (date > todayIso) errors.date = "date-future";

    if (!subject) errors.subject = "subject-blank";
    else if (subject.length > 40) errors.subject = "subject-long";

    if (!topic) errors.topic = "topic-blank";
    else if (topic.length > 80) errors.topic = "topic-long";

    var minutes = null;
    if (!minutesRaw) errors.minutes = "minutes-blank";
    else if (!/^\d+$/.test(minutesRaw)) errors.minutes = "minutes-invalid";
    else {
      minutes = Number(minutesRaw);
      if (minutes <= 0 || minutes > MAX_MINUTES) errors.minutes = "minutes-invalid";
    }

    var confidence = Number(input.confidence);
    if (!Number.isInteger(confidence) || confidence < 1 || confidence > 5) {
      errors.confidence = "confidence-invalid";
    }

    var ok = Object.keys(errors).length === 0;
    return {
      ok: ok,
      errors: errors,
      value: ok
        ? {
            date: date,
            subject: subject,
            topic: topic,
            minutes: minutes,
            confidence: confidence
          }
        : null
    };
  }

  function validateGoal(text) {
    var raw = asText(text);
    if (!raw) return { ok: false, code: "goal-blank" };
    if (!/^\d+(\.\d+)?$/.test(raw)) return { ok: false, code: "goal-invalid" };
    var hours = Number(raw);
    if (!(hours > 0)) return { ok: false, code: "goal-invalid" };
    if (hours > MAX_GOAL_HOURS) return { ok: false, code: "goal-big" };
    var minutes = Math.round(hours * 60);
    return { ok: true, hours: minutes / 60, minutes: minutes };
  }

  function isSavedEntry(entry) {
    if (!entry || typeof entry.id !== "string" || !entry.id) return false;
    if (!isRealDate(entry.date)) return false;
    if (typeof entry.subject !== "string" || !entry.subject.trim()) return false;
    if (typeof entry.topic !== "string" || !entry.topic.trim()) return false;
    if (!Number.isInteger(entry.minutes) || entry.minutes < 1 || entry.minutes > MAX_MINUTES) return false;
    if (!Number.isInteger(entry.confidence) || entry.confidence < 1 || entry.confidence > 5) return false;
    return true;
  }

  function sortNewest(entries) {
    return entries.slice().sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }

  function filterEntries(entries, filter) {
    var query = asText(filter.q).toLowerCase();
    var subject = filter.subject || "all";
    var from = filter.from || "";
    var to = filter.to || "";
    return entries.filter(function (entry) {
      if (subject !== "all" && entry.subject.trim().toLowerCase() !== subject) return false;
      if (from && entry.date < from) return false;
      if (to && entry.date > to) return false;
      if (!query) return true;
      var haystack = (entry.subject + " " + entry.topic).toLowerCase();
      return haystack.indexOf(query) !== -1;
    });
  }

  function groupSubjects(entries) {
    var map = {};
    entries.forEach(function (entry) {
      var key = entry.subject.trim().toLowerCase();
      if (!map[key]) {
        map[key] = {
          subject: entry.subject.trim(),
          minutes: 0,
          confidenceSum: 0,
          count: 0,
          lastDate: "",
          createdAt: -1
        };
      }
      var group = map[key];
      group.minutes += entry.minutes;
      group.confidenceSum += entry.confidence;
      group.count += 1;
      var createdAt = entry.createdAt || 0;
      if (entry.date > group.lastDate || (entry.date === group.lastDate && createdAt >= group.createdAt)) {
        group.lastDate = entry.date;
        group.createdAt = createdAt;
        group.subject = entry.subject.trim();
      }
    });
    return Object.keys(map).map(function (key) {
      return map[key];
    });
  }

  function subjectOptions(entries) {
    return groupSubjects(entries)
      .sort(function (a, b) {
        return a.subject.localeCompare(b.subject);
      })
      .map(function (group) {
        return { value: group.subject.toLowerCase(), label: group.subject };
      });
  }

  function weekWindow(today) {
    var end = toISODate(today);
    return { start: addDays(end, -6), end: end };
  }

  function entriesInWeek(entries, today) {
    var window = weekWindow(today);
    return entries.filter(function (entry) {
      return entry.date >= window.start && entry.date <= window.end;
    });
  }

  function sumMinutes(entries) {
    return entries.reduce(function (total, entry) {
      return total + entry.minutes;
    }, 0);
  }

  function weekMinutes(entries, today) {
    return sumMinutes(entriesInWeek(entries, today));
  }

  function subjectHours(entries) {
    return groupSubjects(entries)
      .map(function (group) {
        return { subject: group.subject, minutes: group.minutes };
      })
      .sort(function (a, b) {
        return b.minutes - a.minutes || a.subject.localeCompare(b.subject);
      });
  }

  // Lowest average confidence. Ties go to the subject with fewer minutes.
  function weakestSubject(entries) {
    var groups = groupSubjects(entries);
    if (!groups.length) return null;
    groups.sort(function (a, b) {
      var averageA = a.confidenceSum / a.count;
      var averageB = b.confidenceSum / b.count;
      if (averageA !== averageB) return averageA - averageB;
      if (a.minutes !== b.minutes) return a.minutes - b.minutes;
      return a.subject.localeCompare(b.subject);
    });
    var weakest = groups[0];
    return {
      subject: weakest.subject,
      average: weakest.confidenceSum / weakest.count,
      minutes: weakest.minutes,
      onlyOne: groups.length === 1
    };
  }

  // One date alert: the subject that has waited the longest, if that is 3 days or more.
  function neglectedSubject(entries, today) {
    var todayIso = toISODate(today);
    var groups = groupSubjects(
      entries.filter(function (entry) {
        return entry.date <= todayIso;
      })
    );
    var chosen = null;
    groups.forEach(function (group) {
      var days = daysBetween(group.lastDate, todayIso);
      var average = group.confidenceSum / group.count;
      if (days < 3) return;
      if (
        !chosen ||
        days > chosen.days ||
        (days === chosen.days && average < chosen.average)
      ) {
        chosen = { subject: group.subject, days: days, average: average };
      }
    });
    return chosen;
  }

  function goalGap(weekMins, goalHours) {
    if (typeof goalHours !== "number" || !(goalHours > 0)) return null;
    var goalMins = Math.round(goalHours * 60);
    var short = goalMins - weekMins;
    if (short <= 0) return null;
    return { shortMinutes: short, goalMinutes: goalMins, weekMinutes: weekMins };
  }

  function progress(weekMins, goalHours) {
    if (typeof goalHours !== "number" || !(goalHours > 0)) return null;
    var goalMins = Math.round(goalHours * 60);
    return {
      weekMinutes: weekMins,
      goalMinutes: goalMins,
      percent: Math.round((weekMins / goalMins) * 100)
    };
  }

  function formatHoursNumber(minutes) {
    var rounded = Math.round((minutes / 60) * 10) / 10;
    if (Math.round(rounded * 10) % 10 === 0) return String(Math.round(rounded));
    return rounded.toFixed(1);
  }

  function minutesOnDate(entries, iso) {
    return sumMinutes(
      entries.filter(function (entry) {
        return entry.date === iso;
      })
    );
  }

  function studyStreak(entries, today) {
    var cursor = toISODate(today);
    // A quiet morning should not wipe out a streak that was alive yesterday.
    if (minutesOnDate(entries, cursor) < STREAK_MINUTES) {
      cursor = addDays(cursor, -1);
      if (minutesOnDate(entries, cursor) < STREAK_MINUTES) return 0;
    }
    var count = 0;
    while (minutesOnDate(entries, cursor) >= STREAK_MINUTES) {
      count += 1;
      cursor = addDays(cursor, -1);
    }
    return count;
  }

  function dayMarks(entries, today) {
    var end = toISODate(today);
    var marks = [];
    var i;
    for (i = 6; i >= 0; i -= 1) {
      var iso = addDays(end, -i);
      var minutes = minutesOnDate(entries, iso);
      marks.push({ iso: iso, minutes: minutes, counted: minutes >= STREAK_MINUTES });
    }
    return marks;
  }

  function totalXP(entries, bonus) {
    return sumMinutes(entries) + (bonus || 0);
  }

  function levelFromXP(xp) {
    return Math.floor(xp / XP_PER_LEVEL) + 1;
  }

  function xpIntoLevel(xp) {
    return xp % XP_PER_LEVEL;
  }

  function dailyTargetMinutes(goalHours) {
    if (typeof goalHours !== "number" || !(goalHours > 0)) return null;
    return Math.max(1, Math.round((goalHours * 60) / 7));
  }

  function badges(entries, goalHours, today, streakOverride) {
    var mins = weekMinutes(entries, today);
    var streak = typeof streakOverride === "number" ? streakOverride : studyStreak(entries, today);
    var goalMins = typeof goalHours === "number" && goalHours > 0 ? Math.round(goalHours * 60) : null;
    return [
      { id: "first", earned: entries.length >= 1 },
      { id: "streak3", earned: streak >= 3 },
      { id: "streak7", earned: streak >= 7 },
      { id: "fivehours", earned: mins >= 300 },
      { id: "confident", earned: entries.some(function (entry) { return entry.confidence === 5; }) },
      { id: "goal", earned: goalMins !== null && mins >= goalMins },
      { id: "ten", earned: entries.length >= 10 },
      { id: "deep", earned: entries.some(function (entry) { return entry.minutes >= 25; }) }
    ];
  }

  var QUEST_REWARDS = { study30: 20, twoSubjects: 15, reviseWeak: 25 };

  // Three quests for one calendar day. They reset because the date changes.
  function questStatus(entries, today) {
    var iso = toISODate(today);
    var todayRows = entries.filter(function (entry) {
      return entry.date === iso;
    });
    var minutes = sumMinutes(todayRows);
    var seen = {};
    todayRows.forEach(function (entry) {
      seen[entry.subject.trim().toLowerCase()] = true;
    });
    var subjectCount = Object.keys(seen).length;
    var weak = weakestSubject(entries);
    var weakKey = weak ? weak.subject.trim().toLowerCase() : "";
    var revised = !!(weakKey && todayRows.some(function (entry) {
      return entry.subject.trim().toLowerCase() === weakKey;
    }));
    return [
      { id: "study30", done: minutes >= 30, current: minutes, target: 30, reward: QUEST_REWARDS.study30, subject: "" },
      { id: "twoSubjects", done: subjectCount >= 2, current: subjectCount, target: 2, reward: QUEST_REWARDS.twoSubjects, subject: "" },
      { id: "reviseWeak", done: revised, current: revised ? 1 : 0, target: 1, reward: QUEST_REWARDS.reviseWeak, subject: weak ? weak.subject : "" }
    ];
  }

  function bonusXP(entries, claims) {
    if (!claims || !claims.days) return 0;
    var total = 0;
    Object.keys(claims.days).forEach(function (iso) {
      var claimed = claims.days[iso] || [];
      var status = questStatus(entries, parseISO(iso));
      status.forEach(function (quest) {
        if (quest.done && claimed.indexOf(quest.id) !== -1) total += quest.reward;
      });
    });
    return total;
  }

  // A freeze bridges one missed day. A quiet today still does not spend one.
  // Every full 7 study days earns one freeze. A broken streak can earn again later.
  function streakWithFreeze(entries, today, state) {
    var bank = state && typeof state.bank === "number" && state.bank > 0 ? Math.floor(state.bank) : 0;
    var prevAwarded = state && typeof state.awarded === "number" && state.awarded > 0 ? Math.floor(state.awarded) : 0;
    var bridged = state && Array.isArray(state.bridged) ? state.bridged.slice() : [];
    var cursor = toISODate(today);
    var streak = 0;
    var guard = 0;

    function studied(iso) {
      return minutesOnDate(entries, iso) >= STREAK_MINUTES;
    }

    if (!studied(cursor) && bridged.indexOf(cursor) === -1) {
      cursor = addDays(cursor, -1);
    }

    while (guard < 400) {
      guard += 1;
      if (studied(cursor)) {
        streak += 1;
        cursor = addDays(cursor, -1);
        continue;
      }
      if (bridged.indexOf(cursor) !== -1) {
        cursor = addDays(cursor, -1);
        continue;
      }
      var prev = addDays(cursor, -1);
      if (bank > 0 && (studied(prev) || bridged.indexOf(prev) !== -1)) {
        bank -= 1;
        bridged.push(cursor);
        cursor = prev;
        continue;
      }
      break;
    }

    var milestones = Math.floor(streak / 7);
    var awarded = 0;
    if (streak > 0) {
      if (milestones > prevAwarded) bank += milestones - prevAwarded;
      awarded = milestones;
    }

    return { streak: streak, bank: bank, awarded: awarded, bridged: bridged };
  }

  function weeklyRecap(entries, today, claims) {
    var window = weekWindow(today);
    var rows = entriesInWeek(entries, today);
    var minutes = sumMinutes(rows);
    var best = null;
    dayMarks(entries, today).forEach(function (mark) {
      if (!best || mark.minutes > best.minutes) best = mark;
    });
    if (!best || best.minutes <= 0) best = null;
    var tops = subjectHours(rows);
    var xp = minutes;
    if (claims && claims.days) {
      Object.keys(claims.days).forEach(function (iso) {
        if (iso < window.start || iso > window.end) return;
        var claimed = claims.days[iso] || [];
        questStatus(entries, parseISO(iso)).forEach(function (quest) {
          if (quest.done && claimed.indexOf(quest.id) !== -1) xp += quest.reward;
        });
      });
    }
    return {
      minutes: minutes,
      bestDay: best ? { iso: best.iso, minutes: best.minutes } : null,
      topSubject: tops.length ? { subject: tops[0].subject, minutes: tops[0].minutes } : null,
      xp: xp
    };
  }

  // Right: wait 1 day, then 3, then 7. Wrong: tomorrow, and the steps start over.
  function scheduleReview(correct, box, todayIso) {
    var step = Number.isInteger(box) && box > 0 ? box : 0;
    if (!correct) return { box: 0, due: addDays(todayIso, 1) };
    var gaps = [1, 3, 7];
    var index = step > 2 ? 2 : step;
    return { box: step + 1, due: addDays(todayIso, gaps[index]) };
  }

  function isCardDue(card, todayIso) {
    if (!card || typeof card.due !== "string" || !card.due) return true;
    return card.due <= todayIso;
  }

  function sampleEntries(today) {
    var specs = [
      [0, "English", "Essay openings", 30, 3],
      [1, "Maths", "Linear equations", 50, 4],
      [1, "History", "Sources and evidence", 25, 2],
      [2, "Maths", "Triangles", 45, 5],
      [3, "English", "Poem stanza", 20, 4],
      [5, "Science", "Photosynthesis", 40, 2],
      [8, "Science", "Plant cells", 35, 3],
      [12, "History", "Timelines", 40, 2]
    ];
    return specs.map(function (row, index) {
      return {
        id: "sample-" + (index + 1),
        date: addDays(toISODate(today), -row[0]),
        subject: row[1],
        topic: row[2],
        minutes: row[3],
        confidence: row[4],
        createdAt: 1000000000000 - index
      };
    });
  }

  /* Keyboard-smash check for typed text (e.g. "jbnjhvdkujh"): Latin text with no vowels in a long word,
     5+ consonants in a row, or one letter repeated 4+ times. Hindi/Telugu text is never flagged. */
  function looksLikeJunk(text) {
    var t = String(text || "").trim().toLowerCase();
    if (!t) return false;
    if (/[^ -]/.test(t)) return false;
    var words = t.match(/[a-z]+/g) || [];
    if (!words.length) return false;
    var bad = 0;
    words.forEach(function (w) {
      if (w.length >= 5 && !/[aeiouy]/.test(w)) bad += 1;
      else if (/[bcdfghjklmnpqrstvwxz]{5,}/.test(w)) bad += 1;
      else if (/(.){3,}/.test(w)) bad += 1;
    });
    return bad > 0 && bad >= Math.ceil(words.length / 2);
  }

  root.TenketsuStats = {
    looksLikeJunk: looksLikeJunk,
    STREAK_MINUTES: STREAK_MINUTES,
    XP_PER_LEVEL: XP_PER_LEVEL,
    toISODate: toISODate,
    addDays: addDays,
    daysBetween: daysBetween,
    validateEntryFields: validateEntryFields,
    validateGoal: validateGoal,
    isSavedEntry: isSavedEntry,
    sortNewest: sortNewest,
    filterEntries: filterEntries,
    subjectOptions: subjectOptions,
    weekWindow: weekWindow,
    entriesInWeek: entriesInWeek,
    sumMinutes: sumMinutes,
    weekMinutes: weekMinutes,
    subjectHours: subjectHours,
    weakestSubject: weakestSubject,
    neglectedSubject: neglectedSubject,
    goalGap: goalGap,
    progress: progress,
    formatHoursNumber: formatHoursNumber,
    minutesOnDate: minutesOnDate,
    studyStreak: studyStreak,
    dayMarks: dayMarks,
    totalXP: totalXP,
    QUEST_REWARDS: QUEST_REWARDS,
    questStatus: questStatus,
    bonusXP: bonusXP,
    streakWithFreeze: streakWithFreeze,
    weeklyRecap: weeklyRecap,
    scheduleReview: scheduleReview,
    isCardDue: isCardDue,
    levelFromXP: levelFromXP,
    xpIntoLevel: xpIntoLevel,
    dailyTargetMinutes: dailyTargetMinutes,
    badges: badges,
    sampleEntries: sampleEntries
  };
})(typeof window !== "undefined" ? window : globalThis);
