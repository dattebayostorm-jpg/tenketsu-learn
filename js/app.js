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
  var confidence = null;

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

  function renderHistory() {
    var list = $("history-list");
    var sorted = stats.sortNewest(entries);
    $("history-count").textContent = sorted.length
      ? sorted.length + (sorted.length === 1 ? " session, newest first." : " sessions, newest first.")
      : "No sessions yet. Add one and it will show up here.";
    if (!sorted.length) {
      list.innerHTML = "";
      return;
    }
    list.innerHTML = sorted.map(function (entry) {
      return (
        '<article class="entry">' +
          '<div class="entry-top"><h3>' + escapeHtml(entry.subject) + " · " + escapeHtml(entry.topic) + "</h3></div>" +
          '<p class="meta">' + escapeHtml(formatWhen(entry.date)) + " · " + entry.minutes + " min · confidence " + entry.confidence + "</p>" +
        "</article>"
      );
    }).join("");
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
    Array.prototype.forEach.call(document.querySelectorAll(".view"), function (view) {
      view.classList.toggle("active", view.id === "view-" + button.getAttribute("data-view"));
    });
    Array.prototype.forEach.call(document.querySelectorAll(".tabbar button"), function (tab) {
      tab.classList.toggle("active", tab === button);
    });
  });

  $("date").max = stats.toISODate(new Date());
  $("date").value = stats.toISODate(new Date());
  renderHistory();
})();
