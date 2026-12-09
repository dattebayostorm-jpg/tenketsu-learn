/* coach.js
   Study tips that stay on this device.
   The list of tips is just rules about the student's own numbers.
   The model button is optional. If it fails, the rules still work.
   Tips stay general. This file must not give medical advice.
*/

(function (root) {
  "use strict";

  var generator = null;
  var loading = null;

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

  function readOutput(result) {
    if (!result) return "";
    if (Array.isArray(result) && result[0]) {
      return String(result[0].generated_text || result[0].summary_text || "").trim();
    }
    if (result.generated_text) return String(result.generated_text).trim();
    return "";
  }

  function askModel(prompt) {
    function run(pipe) {
      return pipe(prompt, { max_new_tokens: 80, do_sample: false }).then(readOutput);
    }
    if (generator) return run(generator);
    if (!loading) {
      loading = import("https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6")
        .then(function (lib) {
          lib.env.allowLocalModels = false;
          lib.env.useBrowserCache = true;
          return lib.pipeline("text2text-generation", "Xenova/LaMini-Flan-T5-77M");
        })
        .then(function (pipe) {
          generator = pipe;
          return pipe;
        });
    }
    return loading.then(run);
  }

  function looksUnsafe(text) {
    return /medic|diagnos|doctor|symptom|depress|anxiety|calorie|invest|stock|crypto|dose|pill|disease|suicide/i.test(text);
  }

  root.TenketsuCoach = {
    localTips: localTips,
    askModel: askModel,
    looksUnsafe: looksUnsafe
  };
})(typeof window !== "undefined" ? window : globalThis);
