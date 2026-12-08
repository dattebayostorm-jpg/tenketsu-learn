/* storage.js
   Remembers sessions in this browser only.
   localStorage is a small shelf on the phone or laptop.
   Closing the page does not clear it. There is no account and no server.
*/

(function (root) {
  "use strict";

  var KEYS = {
    entries: "vela-entries-v1",
    goal: "vela-goal-v1",
    lang: "vela-lang-v1",
    timer: "vela-timer-v1"
  };

  function readJSON(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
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

  root.VelaStore = {
    KEYS: KEYS,
    readJSON: readJSON,
    writeJSON: writeJSON
  };
})(typeof window !== "undefined" ? window : globalThis);
