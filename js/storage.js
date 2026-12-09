/* storage.js
   Remembers sessions in this browser only.
   localStorage is a small shelf on the phone or laptop.
   Closing the page does not clear it. There is no account and no server.
   Older "vela-" keys are read once so a rename does not wipe a practice week.
*/

(function (root) {
  "use strict";

  var KEYS = {
    entries: "tenketsu-entries-v1",
    goal: "tenketsu-goal-v1",
    lang: "tenketsu-lang-v1",
    timer: "tenketsu-timer-v1",
    cards: "tenketsu-cards-v1",
    quests: "tenketsu-quests-v1",
    freeze: "tenketsu-freeze-v1",
    mute: "tenketsu-mute-v1"
  };

  var LEGACY = {
    "tenketsu-entries-v1": "vela-entries-v1",
    "tenketsu-goal-v1": "vela-goal-v1",
    "tenketsu-lang-v1": "vela-lang-v1",
    "tenketsu-timer-v1": "vela-timer-v1"
  };

  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw && LEGACY[key]) raw = localStorage.getItem(LEGACY[key]);
      if (!raw) return fallback;
      return JSON.parse(raw);
    } catch (err) {
      // Damaged data should not freeze the page. Start from the fallback.
      return fallback;
    }
  }

  function writeJSON(key, value) {
    localStorage.setItem(key, JSON.stringify(value));
  }

  function remove(key) {
    localStorage.removeItem(key);
    if (LEGACY[key]) localStorage.removeItem(LEGACY[key]);
  }

  root.TenketsuStore = {
    KEYS: KEYS,
    readJSON: readJSON,
    writeJSON: writeJSON,
    remove: remove
  };
})(typeof window !== "undefined" ? window : globalThis);
