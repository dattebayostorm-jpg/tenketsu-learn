/* coach.js
   Study tips that stay on this device.
   The list of tips is just rules about the student's own numbers.
   The AI coach itself (our own Tenketsu-Learn-125M) lives in ai.js.
   Tips stay general. This file must not give medical advice.
*/

(function (root) {
  "use strict";

  function localTips(snapshot) {
    var keys = [];
    if (!snapshot.hasEntries) {
      keys.push("tipStart");
    } else {
      if (snapshot.neglected) keys.push("tipNeglect");
      if (snapshot.weakest) keys.push("tipWeak");
      if (snapshot.gap) keys.push("tipGap");
      if (snapshot.streak > 0 && snapshot.todayMinutes < snapshot.streakMinutes) keys.push("tipStreak");
      keys.push("tipLog");
      keys.push("tipTimer");
    }
    var seen = {};
    var chosen = [];
    keys.forEach(function (key) {
      if (seen[key] || chosen.length >= 3) return;
      seen[key] = true;
      chosen.push(key);
    });
    return chosen;
  }

  function looksUnsafe(text) {
    return /medic|diagnos|doctor|symptom|depress|anxiety|calorie|invest|stock|crypto|dose|pill|disease|suicide/i.test(text);
  }

  root.TenketsuCoach = {
    localTips: localTips,
    looksUnsafe: looksUnsafe
  };
})(typeof window !== "undefined" ? window : globalThis);
