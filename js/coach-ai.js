/* coach-ai.js - the AI Coach tab. A small language model runs INSIDE the browser (WebLLM + WebGPU),
   so nothing the student types or logs ever leaves the device. If WebGPU is missing, it falls back to the
   tiny Transformers.js model in coach.js, and if that fails too, to rule-based answers. It never breaks the app.
   Modes: Chat, Plan my week, Quiz me (makes flashcards from wrong answers), Explain simply. */
(function () {
  "use strict";
  var MODEL = "Qwen2.5-0.5B-Instruct-q4f16_1-MLC";      // about 400 MB once, then cached by the browser
  var engine = null, loading = false, mode = "chat", history = [];
  var $ = function (id) { return document.getElementById(id); };

  var SYSTEM = "You are Tenketsu Coach, a friendly study coach for school and college students in India. " +
    "Give short, specific, practical study help (max 120 words unless asked for more). Use simple words. " +
    "Only general study advice: never medical, mental-health, legal or financial advice. If asked about those, " +
    "say kindly that a trusted adult or professional should help. Never ask for personal details.";

  function lang() { var a = window.TenketsuApp; var l = a ? a.snapshot().lang : "en"; return l === "hi" ? "Hindi" : l === "te" ? "Telugu" : "English"; }
  function data() { return window.TenketsuApp ? window.TenketsuApp.snapshot() : null; }
  function dataLine() {
    var d = data(); if (!d) return "";
    var subj = Object.keys(d.subjects).map(function (k) { return k + " " + d.subjects[k] + " min"; }).join(", ");
    return "Student's own numbers this week: " + d.weekMinutes + " min of a " + d.goalHours + " h goal. By subject: " + (subj || "none yet") +
      ". Weakest (lowest confidence): " + (d.weakest || "unknown") + ". Not studied recently: " + (d.quiet || "none") + ".";
  }
  function unsafe(t) { return window.TenketsuCoach && window.TenketsuCoach.looksUnsafe ? window.TenketsuCoach.looksUnsafe(t) : false; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }

  /* ---------------- loading the model ---------------- */
  function setStatus(text, pct) {
    $("coach-status").textContent = text;
    var bar = $("coach-progress");
    if (pct == null) bar.hidden = true; else { bar.hidden = false; $("coach-progress-fill").style.width = Math.round(pct * 100) + "%"; }
  }
  function wake() {
    if (engine || loading) return;
    if (!navigator.gpu) {
      setStatus("This browser has no WebGPU, so the coach uses its smaller backup brain (still on your device).", null);
      engine = "lite"; ready(); return;
    }
    loading = true; $("coach-wake").disabled = true;
    setStatus("Downloading the coach to this device (about 400 MB, only the first time)...", 0);
    import("https://esm.run/@mlc-ai/web-llm").then(function (webllm) {
      return webllm.CreateMLCEngine(MODEL, { initProgressCallback: function (r) { setStatus(r.text.replace(/\[.*?\]\s*/, ""), r.progress); } });
    }).then(function (e) {
      engine = e; loading = false; ready();
    }).catch(function () {
      loading = false; engine = "lite";
      setStatus("Couldn't load the big coach here, so the smaller backup brain is on. It still runs on your device.", null);
      ready();
    });
  }
  function ready() {
    $("coach-wake").hidden = true; $("coach-box").hidden = false;
    if (engine !== "lite") setStatus("Coach is awake - running on your device. Your data never leaves it.", null);
    if (window.TenketsuFX) window.TenketsuFX.toast("Coach is ready!");
    say("bot", greeting());
  }
  function greeting() {
    var d = data();
    if (d && d.weakest) return "Hi! I can see " + d.weakest + " needs some love. Ask me anything, or tap Plan my week.";
    return "Hi! Ask me how to study a topic, or tap Plan my week / Quiz me / Explain.";
  }

  /* ---------------- asking ---------------- */
  function ask(messages, onToken) {
    if (engine && engine !== "lite") {
      return engine.chat.completions.create({ messages: messages, stream: true, temperature: 0.4, max_tokens: 400 }).then(function (stream) {
        var out = "";
        var it = stream[Symbol.asyncIterator]();
        function next() {
          return it.next().then(function (r) {
            if (r.done) return out;
            out += (r.value.choices[0].delta.content || ""); if (onToken) onToken(out);
            return next();
          });
        }
        return next();
      });
    }
    var last = messages[messages.length - 1].content;
    if (window.TenketsuCoach && window.TenketsuCoach.askModel) return window.TenketsuCoach.askModel(last.slice(0, 400)).then(function (t) { if (onToken) onToken(t); return t; });
    return Promise.resolve("Try 25-minute focus sessions on your weakest subject first, then a 5-minute break.");
  }

  /* ---------------- chat UI ---------------- */
  function say(who, text) {
    var li = document.createElement("li");
    li.className = "bubble " + who;
    li.innerHTML = esc(text).replace(/\n/g, "<br>");
    $("coach-log").appendChild(li);
    li.scrollIntoView({ behavior: "smooth", block: "end" });
    return li;
  }
  function send(text) {
    if (!text || !engine) return;
    say("me", text);
    var bubble = say("bot", "..."); bubble.classList.add("typing");
    var sys = SYSTEM + " Answer in " + lang() + ". " + dataLine();
    var msgs = [{ role: "system", content: sys }].concat(history.slice(-6)).concat([{ role: "user", content: text }]);
    $("coach-send").disabled = true;
    ask(msgs, function (partial) { bubble.innerHTML = esc(partial).replace(/\n/g, "<br>"); }).then(function (answer) {
      bubble.classList.remove("typing");
      if (!answer || unsafe(answer)) { answer = "That's better asked to a trusted adult or teacher. I can help with how to study it!"; bubble.textContent = answer; }
      history.push({ role: "user", content: text }, { role: "assistant", content: answer });
    }).catch(function () { bubble.textContent = "Sorry, I got stuck. Try again."; })
      .then(function () { $("coach-send").disabled = false; });
  }

  /* ---------------- quiz ---------------- */
  function quiz(topic) {
    if (!engine) return;
    say("me", "Quiz me on " + topic);
    var b = say("bot", "Making 5 questions..."); b.classList.add("typing");
    var prompt = "Write 5 multiple-choice questions about \"" + topic + "\" for a school student. Reply ONLY with JSON: " +
      '[{"q":"question","options":["A","B","C","D"],"answer":0,"why":"one-line reason"}]. answer is the index of the correct option.';
    ask([{ role: "system", content: "You make accurate, simple quiz questions. Output only valid JSON." }, { role: "user", content: prompt }]).then(function (text) {
      b.classList.remove("typing");
      var qs = null;
      try { var m = text.match(/\[[\s\S]*\]/); qs = m ? JSON.parse(m[0]) : null; } catch (e) { qs = null; }
      qs = (qs || []).filter(function (x) { return x && x.q && Array.isArray(x.options) && x.options.length >= 2 && typeof x.answer === "number" && x.options[x.answer]; }).slice(0, 5);
      if (!qs.length || unsafe(text)) { b.textContent = "I couldn't make a good quiz on that. Try a more specific topic (e.g. \"Newton's laws\")."; return; }
      b.remove(); runQuiz(topic, qs);
    });
  }
  function runQuiz(topic, qs) {
    var box = document.createElement("li"); box.className = "bubble bot quiz";
    $("coach-log").appendChild(box);
    var i = 0, score = 0, wrong = [];
    function show() {
      if (i >= qs.length) {
        var added = window.TenketsuApp ? window.TenketsuApp.addCards(wrong) : 0;
        box.innerHTML = "<strong>Score: " + score + " / " + qs.length + "</strong><br>" +
          (added ? added + " question(s) you missed are now flashcards in Review." : "Perfect - nothing to revise!");
        if (score >= Math.ceil(qs.length * 0.6) && window.TenketsuFX) window.TenketsuFX.confetti(120);
        return;
      }
      var q = qs[i];
      box.innerHTML = "<p class='quiz-q'>Q" + (i + 1) + ". " + esc(q.q) + "</p>" +
        q.options.map(function (o, k) { return "<button type='button' class='opt' data-k='" + k + "'>" + esc(o) + "</button>"; }).join("");
      box.querySelectorAll(".opt").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var k = +btn.dataset.k, right = k === q.answer;
          box.querySelectorAll(".opt").forEach(function (b2) { b2.disabled = true; if (+b2.dataset.k === q.answer) b2.classList.add("right"); });
          if (right) score++; else { btn.classList.add("wrong"); wrong.push({ question: q.q, answer: q.options[q.answer] + (q.why ? " - " + q.why : "") }); }
          setTimeout(function () { i++; show(); }, 1100);
        });
      });
      box.scrollIntoView({ behavior: "smooth", block: "end" });
    }
    show();
  }

  /* ---------------- modes ---------------- */
  function run(kind) {
    var input = $("coach-input"), text = input.value.trim(), d = data();
    if (kind === "plan") {
      send("Plan my study week day by day (Mon-Sun), with minutes per subject and one focus topic per day. Put my weakest and most neglected subjects first. " + (text ? "Extra info: " + text : ""));
    } else if (kind === "quiz") {
      var topic = text || (d && d.topics[0] ? d.topics[0].topic || d.topics[0].subject : "");
      if (!topic) { say("bot", "Type a topic first (e.g. Photosynthesis), or log a study session."); return; }
      quiz(topic);
    } else if (kind === "explain") {
      if (!text) { say("bot", "Type the topic you want explained simply."); return; }
      send("Explain \"" + text + "\" simply, like to a Class 8 student, with one everyday example. Keep it short.");
    } else {
      if (!text) return;
      send(text);
    }
    input.value = "";
  }

  document.addEventListener("DOMContentLoaded", function () {
    if (!$("coach-wake")) return;
    $("coach-wake").addEventListener("click", wake);
    $("coach-form").addEventListener("submit", function (e) { e.preventDefault(); run("chat"); });
    document.querySelectorAll("[data-coach]").forEach(function (b) { b.addEventListener("click", function () { run(b.getAttribute("data-coach")); }); });
  });
})();
