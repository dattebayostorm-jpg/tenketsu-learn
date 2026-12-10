/* ai.js — the AI coach. Everything runs INSIDE the browser, so nothing the student types ever leaves the device.

   Main brain: Tenketsu-Learn-125M — our own model. Tenketsu-Base-125M was trained from scratch by us, then
   fine-tuned on 5,000 study tips (Class 1 to PhD). int8 ONNX, about 145 MB, runs on plain WebAssembly through
   Transformers.js, so it works on any phone or laptop — no GPU needed. It writes short, specific study tips
   from the student's own numbers, in exactly the prompt format it was trained on.

   Optional big brain: Qwen2.5-0.5B-Instruct through WebLLM (needs WebGPU) for quizzes and "explain simply".
   "Plan my week" never needs a model: it is built from the student's own numbers.
   The app works fully without this file. */

(function () {
  "use strict";
  var TK_ID = "udithuzumaki/Tenketsu-Learn-125M";
  var TJS = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6";
  var BIG = "Qwen2.5-0.5B-Instruct-q4f16_1-MLC";          // ~400 MB, only if the student asks for it
  var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var PROFILE_KEY = "tenketsu-coach-profile";

  var lib = null, tok = null, model = null, loading = false, busy = false;
  var big = null, bigLoading = false;
  var $ = function (id) { return document.getElementById(id); };
  var app = function () { return window.TenketsuApp; };
  var t = function (k, v) { return window.TenketsuI18n.t(k, v); };

  function unsafe(s) { return window.TenketsuCoach ? window.TenketsuCoach.looksUnsafe(s) : false; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function md(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>"); }
  function langName() { var l = app() ? app().snapshot().lang : "en"; return l === "hi" ? "Hindi" : l === "te" ? "Telugu" : "English"; }

  /* ---------- the student's level and exam date (stay on this device) ---------- */
  var LEVELS = [];
  for (var c = 1; c <= 12; c += 1) LEVELS.push("Class " + c);
  ["science", "engineering", "medicine", "commerce", "arts"].forEach(function (s) { LEVELS.push("UG " + s); });
  LEVELS.push("PG", "PhD");

  function profile() {
    try { return JSON.parse(localStorage.getItem(PROFILE_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveProfile() {
    try { localStorage.setItem(PROFILE_KEY, JSON.stringify({ level: $("ai-level").value, exam: $("ai-exam").value })); } catch (e) { /* private mode */ }
  }
  function fillProfile() {
    var p = profile();
    $("ai-level").innerHTML = LEVELS.map(function (l) { return "<option>" + l + "</option>"; }).join("");
    $("ai-level").value = LEVELS.indexOf(p.level) >= 0 ? p.level : "Class 10";
    $("ai-exam").value = p.exam || "";
  }
  // Same wording as the training data: "Class 7", "UG medicine year 1", "PG Mathematics year 1", "PhD year 1".
  function levelText(subject) {
    var l = $("ai-level").value || "Class 10";
    if (/^UG /.test(l)) return l + " year 1";
    if (l === "PG") return "PG " + subject + " year 1";
    if (l === "PhD") return "PhD year 1";
    return l;
  }
  function examDays() {
    var v = $("ai-exam").value;
    if (!v) return null;
    var d = Math.round((new Date(v + "T00:00:00") - new Date(new Date().toDateString())) / 86400000);
    return d >= 0 && d <= 365 ? d : null;
  }

  /* ---------- building the prompt exactly like the fine-tune data ---------- */
  // "Student data: level=Class 7, weakest=Geography (confidence 1/5), not studied=Science 5 days,
  //  week=5h of 6h goal, exam in 45 days, chapter=Water.\nTip:"
  function buildPrompt(subject, chapter) {
    var d = app().snapshot();
    var h = d.health.filter(function (x) { return x.subject.toLowerCase() === subject.toLowerCase(); })[0];
    var conf = h ? Math.max(1, Math.min(5, Math.round(h.average))) : 2;
    var quiet = d.health.filter(function (x) { return x.subject.toLowerCase() !== subject.toLowerCase() && x.daysSince >= 3; })
      .sort(function (a, b) { return b.daysSince - a.daysSince; })[0];
    var parts = ["level=" + levelText(subject), "weakest=" + subject + " (confidence " + conf + "/5)"];
    if (quiet) parts.push("not studied=" + quiet.subject + " " + quiet.daysSince + " days");
    parts.push("week=" + Math.round(d.weekMinutes / 60) + "h of " + (d.goalHours || 10) + "h goal");
    var ex = examDays();
    if (ex != null) parts.push("exam in " + ex + " days");
    if (chapter) parts.push("chapter=" + chapter);
    // Tips stay in English: in testing our model passed 69% of English tips but only ~33% in Hindi/Telugu.
    return "Student data: " + parts.join(", ") + ".\nTip:";
  }

  // Keep the first line, at most 3 whole sentences, and drop a half sentence the length cap cut off.
  function tidy(s) {
    s = String(s || "").split("\n")[0].trim();
    var sentences = s.match(/[^.!?।]+[.!?।]+/g);
    if (sentences && sentences.length) s = sentences.slice(0, 3).join("").trim();
    return s;
  }

  /* ---------- waking our model ---------- */
  function status(text, pct) {
    $("ai-status").textContent = text;
    $("ai-progress").hidden = pct == null;
    if (pct != null) $("ai-progress-fill").style.width = Math.round(pct * 100) + "%";
  }
  function relabel() {
    $("ai-mode").textContent = model ? t("aiOn") : t("aiOff");
  }

  function wake() {
    if (model || loading) return;
    loading = true; $("ai-wake").disabled = true;
    status("Downloading Tenketsu-Learn-125M (about 145 MB, first time only)…", 0);
    var files = {};
    function progress(p) {
      if (p.status !== "progress" || !p.total) return;
      files[p.file] = [p.loaded, p.total];
      var got = 0, all = 0;
      Object.keys(files).forEach(function (f) { got += files[f][0]; all += files[f][1]; });
      status("Downloading Tenketsu-Learn-125M… " + Math.round(got / 1048576) + " / " + Math.round(all / 1048576) + " MB", got / all);
    }
    import(TJS).then(function (m) {
      lib = m;
      lib.env.allowLocalModels = LOCAL;          // on this laptop, read the copy in ./models/ first
      lib.env.localModelPath = "models/";
      lib.env.allowRemoteModels = true;          // otherwise from Hugging Face, then the browser cache
      lib.env.useBrowserCache = true;
      return lib.AutoTokenizer.from_pretrained(TK_ID, { progress_callback: progress });
    }).then(function (tk) {
      tok = tk;
      return lib.AutoModelForCausalLM.from_pretrained(TK_ID, { dtype: "q8", device: "wasm", progress_callback: progress });
    }).then(function (m) {
      model = m; loading = false;
      status("Tenketsu-Learn-125M is awake, running on your device.", null);
      ready();
    }).catch(function (err) {
      loading = false; $("ai-wake").disabled = false;
      status("Couldn't load the coach here (" + (err && err.message ? err.message.slice(0, 80) : "network") + "). Plan my week still works — try again later.", null);
      $("ai-box").hidden = false; fillProfile();
    });
  }

  function ready() {
    $("ai-wake").hidden = true; $("ai-box").hidden = false; relabel();
    var hint = document.querySelector("#ai-wake-box [data-i18n=wakeHint]");
    if (hint) hint.hidden = true;
    fillProfile();
    var d = app().snapshot();
    say("bot", d.weakest
      ? "Hi! I'm Tenketsu-Learn-125M. **" + d.weakest + "** needs the most love — here's my first tip:"
      : "Hi! I'm Tenketsu-Learn-125M. Type a subject or chapter (like **Physics optics**) and I'll give you a tip.");
    if (d.weakest) tipFor(d.weakest, topicFor(d, d.weakest), true);
  }

  function topicFor(d, subject) {
    var low = null;
    d.topics.forEach(function (x) {
      if (x.subject.toLowerCase() === subject.toLowerCase() && x.topic && (!low || x.confidence < low.confidence)) low = x;
    });
    return low ? low.topic : "";
  }

  /* ---------- asking our model ---------- */
  function generate(prompt, onText) {
    var acc = "";
    var streamer = new lib.TextStreamer(tok, {
      skip_prompt: true, skip_special_tokens: true,
      callback_function: function (piece) { acc += piece; if (onText) onText(tidy(acc) || acc.trim()); }
    });
    var inputs = tok(prompt, { add_special_tokens: false });
    return model.generate(Object.assign({}, inputs, {
      max_new_tokens: 72, do_sample: true, temperature: 0.7, top_k: 50,
      repetition_penalty: 1.15, no_repeat_ngram_size: 4, eos_token_id: 2, streamer: streamer
    })).then(function () { return tidy(acc); });
  }

  // The model sometimes forgets the subject name (its main miss in testing), so it gets one retry.
  function tipFor(subject, chapter, quiet) {
    if (!model || busy) return Promise.resolve();
    busy = true; $("ai-send").disabled = true;
    if (!quiet) say("me", subject + (chapter ? " — " + chapter : ""));
    var bubble = say("bot", ""); bubble.classList.add("typing");
    var prompt = buildPrompt(subject, chapter);
    var draw = function (s) { bubble.textContent = s; $("ai-log").scrollTop = $("ai-log").scrollHeight; };
    var mentions = function (s) { return s.toLowerCase().indexOf(subject.toLowerCase().split(" ")[0]) !== -1; };
    return generate(prompt, draw).then(function (tip) {
      if (tip && !mentions(tip)) return generate(prompt, draw).then(function (again) { return again && mentions(again) ? again : tip; });
      return tip;
    }).then(function (tip) {
      if (!tip || tip.length < 12 || unsafe(tip)) tip = "Spend 25 focused minutes on " + subject + (chapter ? " (" + chapter + ")" : "") + " today, then write 3 things you remember without looking.";
      bubble.classList.remove("typing");
      bubble.innerHTML = esc(tip) + '<span class="tip-src">Tenketsu-Learn-125M · on your device</span>';
    }).catch(function () {
      bubble.classList.remove("typing"); bubble.textContent = "Sorry, I got stuck. Try again.";
    }).then(function () { busy = false; $("ai-send").disabled = false; });
  }

  // "physics optics" -> subject Physics, chapter Optics. Unknown words become the subject itself.
  function readAsk(text) {
    var d = app().snapshot();
    var known = d.health.map(function (h) { return h.subject; });
    var q = window.TenketsuSmart ? window.TenketsuSmart.parseQuick(text, new Date(), known) : {};
    if (q.subject) return { subject: q.subject, chapter: q.topic || "" };
    var words = text.trim().split(/\s+/);
    return { subject: words.slice(0, 2).join(" ").replace(/\b\w/g, function (c) { return c.toUpperCase(); }), chapter: words.slice(2).join(" ") };
  }

  function say(who, text, raw) {
    var li = document.createElement("li");
    li.className = "bubble " + who;
    li.innerHTML = raw ? text : md(text);
    $("ai-log").appendChild(li);
    $("ai-log").scrollTop = $("ai-log").scrollHeight;
    return li;
  }

  /* ---------- Plan my week: from the student's numbers, no model needed ---------- */
  function buildPlan() {
    var d = app().snapshot();
    if (!d.health.length) return null;
    var daily = d.goalHours ? Math.max(15, Math.round((d.goalHours * 60) / 7 / 5) * 5) : 45;
    var ranked = d.health.map(function (h) {
      var score = (5 - h.average) * 2 + (h.trend === "down" ? 2 : 0) + (d.quiet && d.quiet.toLowerCase() === h.subject.toLowerCase() ? 3 : 0);
      return { subject: h.subject, score: score };
    }).sort(function (a, b) { return b.score - a.score; });
    var slots = [];
    ranked.forEach(function (r, i) { var n = Math.max(1, 3 - i); for (var k = 0; k < n; k += 1) slots.push(r.subject); });
    var days = [], date = new Date();
    for (var i = 0; i < 7; i += 1) {
      var main = slots[i % slots.length], second = ranked[(i + 1) % ranked.length].subject;
      var label = date.toLocaleDateString(window.TenketsuI18n.dateLocale(), { weekday: "short", day: "numeric" });
      var mainMin = second === main ? daily : Math.round(daily * 0.65 / 5) * 5;
      days.push({ day: label, main: main, mainMin: mainMin, second: second === main ? "" : second, secondMin: daily - mainMin, topic: topicFor(d, main) });
      date.setDate(date.getDate() + 1);
    }
    return { daily: daily, days: days, top: ranked[0].subject };
  }

  function showPlan() {
    var plan = buildPlan();
    say("me", t("aiPlan"));
    if (!plan) { say("bot", "Log a few sessions first — then I can plan from your real data."); return; }
    say("bot", "<b>Your 7-day plan</b> (" + plan.daily + " min/day, weakest subjects first)<br>" +
      plan.days.map(function (x) {
        return "<br><b>" + esc(x.day) + "</b> — " + esc(x.main) + " " + x.mainMin + " min" + (x.topic ? " (" + esc(x.topic) + ")" : "") +
          (x.second ? " + " + esc(x.second) + " " + x.secondMin + " min" : "");
      }).join(""), true);
    if (model) { say("bot", "And a tip for **" + plan.top + "**, the one to start with:"); tipFor(plan.top, topicFor(app().snapshot(), plan.top), true); }
  }

  /* ---------- the optional big brain (quizzes, explanations) ---------- */
  function wakeBig() {
    if (big || bigLoading) return;
    if (!navigator.gpu) { $("big-status").textContent = "This browser has no WebGPU, so the big brain can't run here. Try Chrome on a laptop."; return; }
    bigLoading = true; $("big-wake").disabled = true;
    $("big-status").textContent = "Downloading Qwen2.5 0.5B (first time only)…";
    import("https://esm.run/@mlc-ai/web-llm").then(function (webllm) {
      return webllm.CreateMLCEngine(BIG, { initProgressCallback: function (r) { $("big-status").textContent = r.text.replace(/\[.*?\]\s*/, ""); } });
    }).then(function (e) {
      big = e; bigLoading = false; $("big-box").classList.add("done");
      say("bot", "Big brain is on. **Quiz me** and **Explain simply** work now.");
    }).catch(function () {
      bigLoading = false; $("big-wake").disabled = false;
      $("big-status").textContent = "Couldn't load the big brain here. Tips from our own model still work.";
    });
  }

  function askBig(messages, onToken) {
    return big.chat.completions.create({ messages: messages, stream: true, temperature: 0.4, max_tokens: 450 }).then(function (stream) {
      var out = "", it = stream[Symbol.asyncIterator]();
      function next() {
        return it.next().then(function (r) {
          if (r.done) return out;
          out += r.value.choices[0].delta.content || "";
          if (onToken) onToken(out);
          return next();
        });
      }
      return next();
    });
  }

  function explain(topic) {
    say("me", "Explain: " + topic);
    var b = say("bot", ""); b.classList.add("typing");
    askBig([
      { role: "system", content: "You are Tenketsu Coach, a friendly study coach for students in India. Short, simple, accurate. Only study help; never medical, legal or financial advice. Reply in " + langName() + "." },
      { role: "user", content: "Explain \"" + topic + "\" simply, like to a Class 8 student, with one everyday example. Under 120 words." }
    ], function (s) { b.innerHTML = md(s); }).then(function (s) {
      b.classList.remove("typing");
      if (!s || unsafe(s) || unsafe(topic)) b.innerHTML = md("That's one for a trusted adult or teacher. I can help with how to study, though!");
    }).catch(function () { b.classList.remove("typing"); b.textContent = "Sorry, I got stuck. Try again."; });
  }

  function quiz(topic) {
    say("me", "Quiz me on " + topic);
    var b = say("bot", "Making 5 questions…"); b.classList.add("typing");
    var prompt = "Write 5 multiple-choice questions about \"" + topic + "\" for a school student. Reply ONLY with JSON: " +
      '[{"q":"question","options":["A","B","C","D"],"answer":0,"why":"one-line reason"}]. answer is the index of the correct option.';
    askBig([{ role: "system", content: "You write accurate, simple quiz questions. Output only valid JSON." }, { role: "user", content: prompt }]).then(function (text) {
      b.classList.remove("typing");
      var qs = null;
      try { var m = text.match(/\[[\s\S]*\]/); qs = m ? JSON.parse(m[0]) : null; } catch (e) { qs = null; }
      qs = (qs || []).filter(function (x) {
        return x && x.q && Array.isArray(x.options) && x.options.length >= 2 && typeof x.answer === "number" && x.options[x.answer] !== undefined;
      }).slice(0, 5);
      if (!qs.length || unsafe(text)) { b.textContent = "I couldn't make a good quiz on that. Try a more specific topic, like \"Newton's laws\"."; return; }
      b.remove(); runQuiz(qs);
    }).catch(function () { b.classList.remove("typing"); b.textContent = "Sorry, I got stuck. Try again."; });
  }
  function runQuiz(qs) {
    var box = say("bot", ""); box.classList.add("quiz-q");
    var i = 0, score = 0, wrong = [];
    function next() {
      if (i >= qs.length) {
        var added = app().addCards(wrong);
        box.innerHTML = "<b>Score: " + score + " / " + qs.length + "</b><br>" +
          (added ? added + " question(s) you missed are now review cards." : "Perfect — nothing to revise!");
        if (score >= Math.ceil(qs.length * 0.6)) app().confetti();
        return;
      }
      var q = qs[i];
      box.innerHTML = "<b>Q" + (i + 1) + ". " + esc(q.q) + "</b>" +
        q.options.map(function (o, k) { return '<button type="button" class="opt" data-k="' + k + '">' + esc(o) + "</button>"; }).join("");
      $("ai-log").scrollTop = $("ai-log").scrollHeight;
    }
    box.addEventListener("click", function (e) {
      var btn = e.target.closest(".opt");
      if (!btn || btn.disabled) return;
      var q = qs[i], k = Number(btn.dataset.k);
      box.querySelectorAll(".opt").forEach(function (o) { o.disabled = true; if (Number(o.dataset.k) === q.answer) o.classList.add("right"); });
      if (k === q.answer) score += 1;
      else { btn.classList.add("wrong"); wrong.push({ question: q.q, answer: q.options[q.answer] + (q.why ? " — " + q.why : "") }); }
      setTimeout(function () { i += 1; next(); }, 1100);
    });
    next();
  }

  /* ---------- buttons ---------- */
  function run(kind) {
    var input = $("ai-input"), text = input.value.trim(), d = app().snapshot();
    if (kind === "plan") { showPlan(); input.value = ""; return; }
    if (kind === "tip") {
      var s = (d.next && d.next.subject) || d.weakest;
      if (!s) { say("bot", "Log a session first, or type a subject below."); return; }
      tipFor(s, topicFor(d, s)); return;
    }
    if (kind === "quiz" || kind === "explain") {
      if (!big) { say("bot", t("needBig")); return; }
      var topic = text || (kind === "quiz" && d.next && d.next.topic) || "";
      if (!topic) { say("bot", "Type a topic first (like Photosynthesis), then tap the button."); return; }
      if (kind === "quiz") quiz(topic); else explain(topic);
      input.value = ""; return;
    }
    if (!text) return;
    if (unsafe(text)) { say("me", text); say("bot", "That's one for a trusted adult, teacher or doctor. I can help you with how to study, though!"); input.value = ""; return; }
    var a = readAsk(text);
    tipFor(a.subject, a.chapter);
    input.value = "";
  }

  $("ai-wake").addEventListener("click", wake);
  $("big-wake").addEventListener("click", wakeBig);
  $("ai-level").addEventListener("change", saveProfile);
  $("ai-exam").addEventListener("change", saveProfile);
  $("ai-form").addEventListener("submit", function (e) { e.preventDefault(); run("ask"); });
  document.querySelectorAll("[data-ai]").forEach(function (b) { b.addEventListener("click", function () { run(b.dataset.ai); }); });
  relabel();
  window.TenketsuAI = { relabel: relabel };
})();
