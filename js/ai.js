/* ai.js — study tips from Tenketsu-Learn-125M, our own model, running INSIDE the browser.
   Tenketsu-Base-125M was trained from scratch by us, then fine-tuned on 5,000 study tips (Class 1 to PhD).
   int8 ONNX, about 145 MB, plain WebAssembly through Transformers.js, so it runs on any phone or laptop.
   It writes short, specific tips from the student's own numbers, in exactly the prompt format it was trained on.
   "Plan my week" never needs the model. Nothing the student types leaves the device. */

(function () {
  "use strict";
  var TK_ID = "udithuzumaki/Tenketsu-Learn-125M";
  var TJS = "https://cdn.jsdelivr.net/npm/@huggingface/transformers@3.7.6";
  var LOCAL = /^(localhost|127\.0\.0\.1|\[::1\])$/.test(location.hostname);
  var PROFILE_KEY = "tenketsu-coach-profile";

  var lib = null, tok = null, model = null, loading = false, busy = false;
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
    s = String(s || "").split("\n")[0].trim()
      .replace(/\b(exam|test)(s?)( is)? in (\d+) (minutes?|hours?)\b/gi, "$1$2$3 in $4 days");   // the small model mixes up units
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
    status(t("dlStart"), 0);
    var files = {};
    function progress(p) {
      if (p.status !== "progress" || !p.total) return;
      files[p.file] = [p.loaded, p.total];
      var got = 0, all = 0;
      Object.keys(files).forEach(function (f) { got += files[f][0]; all += files[f][1]; });
      status(t("dlProgress", { a: Math.round(got / 1048576), b: Math.round(all / 1048576) }), got / all);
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
      status("", null);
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
      ? t("tipHello", { s: d.weakest })
      : t("tipHelloEmpty"));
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
      bubble.textContent = tip;
    }).catch(function () {
      bubble.classList.remove("typing"); bubble.textContent = "Sorry, I got stuck. Try again.";
    }).then(function () { busy = false; $("ai-send").disabled = false; });
  }

  // Only real study questions reach the model: the text must name one of the student's subjects
  // (or a common short name for one) or one of their chapters. Anything else gets a plain reply instead,
  // so "hi bro" never turns into a made-up "Hi Bro" subject.
  var GREETING = /^(hi+|hello|hey+|hlo|yo|sup|bro|bhai|namaste|namaskar|good (morning|evening|night|afternoon)|thanks?|thank you|ok(ay)?)\b/i;
  function readAsk(text) {
    var clean = text.trim().replace(/\s+/g, " "), low = " " + clean.toLowerCase().replace(/[^a-z0-9ऀ-෿ ]+/g, " ") + " ";
    var known = window.TenketsuYear ? window.TenketsuYear.knownChapters() : app().snapshot().health.map(function (h) { return { subject: h.subject, chapters: [] }; });
    // 1. a chapter name anywhere in the text
    for (var i = 0; i < known.length; i += 1) {
      for (var j = 0; j < known[i].chapters.length; j += 1) {
        var ch = known[i].chapters[j], name = ch.replace(/^[^:]+:\s*/, "").toLowerCase();
        if (name.length >= 4 && low.indexOf(" " + name.replace(/[^a-z0-9ऀ-෿ ]+/g, " ").replace(/\s+/g, " ").trim() + " ") >= 0) return { subject: known[i].subject, chapter: ch };
      }
    }
    // 2. a subject name (or alias like "maths", "bio", "sst") — then the rest is the chapter
    var q = window.TenketsuSmart ? window.TenketsuSmart.parseQuick(clean, new Date(), known.map(function (k) { return k.subject; })) : {};
    if (q.subject) {
      var mine = known.filter(function (k) { return k.subject.toLowerCase() === q.subject.toLowerCase(); })[0];
      var topic = q.topic || "", hit = "";
      if (mine && topic) {
        var tl = topic.toLowerCase();
        mine.chapters.forEach(function (c) { if (!hit && tl.length >= 4 && c.toLowerCase().indexOf(tl) >= 0) hit = c; });
      }
      return { subject: mine ? mine.subject : q.subject, chapter: hit || (topic && !GREETING.test(topic) ? topic : "") };
    }
    return GREETING.test(clean) ? { greet: true } : null;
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
    if (model) { say("bot", t("tipPlan", { s: plan.top })); tipFor(plan.top, topicFor(app().snapshot(), plan.top), true); }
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
    if (!text) return;
    if (unsafe(text)) { say("me", text); say("bot", "That's one for a trusted adult, teacher or doctor. I can help you with how to study, though!"); input.value = ""; return; }
    var a = readAsk(text);
    input.value = "";
    if (!a || a.greet) {
      say("me", text);
      var subs = (window.TenketsuYear ? window.TenketsuYear.knownChapters() : []).map(function (k) { return k.subject; }).slice(0, 4);
      say("bot", t(a ? "askGreet" : "askOff", { s: subs.length ? subs.join(", ") : "Maths, Science" }));
      return;
    }
    tipFor(a.subject, a.chapter);
  }

  $("ai-wake").addEventListener("click", wake);
  $("ai-level").addEventListener("change", saveProfile);
  $("ai-exam").addEventListener("change", saveProfile);
  $("ai-form").addEventListener("submit", function (e) { e.preventDefault(); run("ask"); });
  document.querySelectorAll("[data-ai]").forEach(function (b) { b.addEventListener("click", function () { run(b.dataset.ai); }); });
  relabel();
  window.TenketsuAI = { relabel: relabel };
})();
