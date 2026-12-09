/* ai.js — the optional AI coach. A small language model runs INSIDE the browser (WebLLM + WebGPU),
   so nothing the student types ever leaves the device. No server, no key.
   If WebGPU is missing it uses the tiny Transformers.js model from coach.js ("lite").
   "Plan my week" never needs the model: it is built from the student's own numbers.
   The app works fully without this file. */

(function () {
  "use strict";
  var MODEL = "Qwen2.5-0.5B-Instruct-q4f16_1-MLC";   // ~400 MB, downloaded once, then cached by the browser
  var engine = null, loading = false, history = [];
  var $ = function (id) { return document.getElementById(id); };
  var app = function () { return window.TenketsuApp; };
  var t = function (k, v) { return window.TenketsuI18n.t(k, v); };

  var SYSTEM = "You are Tenketsu Coach, a friendly study coach for school and college students in India. " +
    "Give short, specific, practical study help (under 120 words unless asked). Use simple words and bullet points. " +
    "Only general study advice: never medical, mental-health, legal or financial advice; for those, kindly suggest a trusted adult. " +
    "Never ask for personal details.";

  function langName() { var l = app() ? app().snapshot().lang : "en"; return l === "hi" ? "Hindi" : l === "te" ? "Telugu" : "English"; }
  function dataLine() {
    var d = app() && app().snapshot();
    if (!d) return "";
    var subj = Object.keys(d.subjects).map(function (k) { return k + " " + d.subjects[k] + " min"; }).join(", ");
    var health = d.health.map(function (h) { return h.subject + " " + h.average + "/5 (" + h.trend + ")"; }).join(", ");
    return " Student's own data — this week " + d.weekMinutes + " min" + (d.goalHours ? " of a " + d.goalHours + " h goal" : "") +
      ". By subject: " + (subj || "none") + ". Confidence: " + (health || "none") + ". Weakest: " + (d.weakest || "unknown") +
      ". Not studied for 3+ days: " + (d.quiet || "none") + ".";
  }
  function unsafe(s) { return window.TenketsuCoach ? window.TenketsuCoach.looksUnsafe(s) : false; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  // Tiny markdown: **bold** and line breaks only.
  function md(s) { return esc(s).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\n/g, "<br>"); }

  /* ---------- waking the model ---------- */
  function status(text, pct) {
    $("ai-status").textContent = text;
    $("ai-progress").hidden = pct == null;
    if (pct != null) $("ai-progress-fill").style.width = Math.round(pct * 100) + "%";
  }
  function relabel() {
    $("ai-mode").textContent = !engine ? t("aiOff") : engine === "lite" ? t("aiLite") : t("aiOn");
  }
  function wake() {
    if (engine || loading) return;
    if (!navigator.gpu) {
      engine = "lite";
      status("No WebGPU in this browser — using the smaller backup model (still on your device).", null);
      ready(); return;
    }
    loading = true; $("ai-wake").disabled = true;
    status("Downloading the coach (first time only)…", 0);
    import("https://esm.run/@mlc-ai/web-llm").then(function (webllm) {
      return webllm.CreateMLCEngine(MODEL, { initProgressCallback: function (r) { status(r.text.replace(/\[.*?\]\s*/, ""), r.progress); } });
    }).then(function (e) {
      engine = e; loading = false;
      status("Coach is awake and running on your device.", null);
      ready();
    }).catch(function () {
      loading = false; engine = "lite";
      status("Couldn't load the big model here, so the smaller backup is on. Still on your device.", null);
      ready();
    });
  }
  function ready() {
    $("ai-wake").hidden = true; $("ai-box").hidden = false; relabel();
    var d = app() && app().snapshot();
    say("bot", d && d.weakest
      ? "Hi! I can see **" + d.weakest + "** needs the most love. Ask me anything, or tap a button above."
      : "Hi! Ask me how to study any topic, or tap a button above.");
    $("ai-input").focus();
  }

  /* ---------- asking ---------- */
  function ask(messages, onToken) {
    if (engine && engine !== "lite") {
      return engine.chat.completions.create({ messages: messages, stream: true, temperature: 0.4, max_tokens: 450 }).then(function (stream) {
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
    var last = messages[messages.length - 1].content;
    if (window.TenketsuCoach) return window.TenketsuCoach.askModel(last.slice(0, 400)).then(function (x) { if (onToken) onToken(x); return x; });
    return Promise.resolve("Try 25-minute focus sessions on your weakest subject first, then a 5-minute break.");
  }

  function say(who, text, raw) {
    var li = document.createElement("li");
    li.className = "bubble " + who;
    li.innerHTML = raw ? text : md(text);
    $("ai-log").appendChild(li);
    $("ai-log").scrollTop = $("ai-log").scrollHeight;
    return li;
  }

  function send(text, shown) {
    if (!text || !engine) return;
    say("me", shown || text);
    var bubble = say("bot", ""); bubble.classList.add("typing");
    var msgs = [{ role: "system", content: SYSTEM + " Reply in " + langName() + "." + dataLine() }]
      .concat(history.slice(-6)).concat([{ role: "user", content: text }]);
    $("ai-send").disabled = true;
    ask(msgs, function (partial) { bubble.innerHTML = md(partial); $("ai-log").scrollTop = $("ai-log").scrollHeight; })
      .then(function (answer) {
        bubble.classList.remove("typing");
        if (!answer || unsafe(answer) || unsafe(text)) {
          answer = "That's one for a trusted adult, teacher or doctor. I can help you with how to study, though!";
          bubble.innerHTML = md(answer);
        }
        history.push({ role: "user", content: text }, { role: "assistant", content: answer });
      })
      .catch(function () { bubble.classList.remove("typing"); bubble.textContent = "Sorry, I got stuck. Try again."; })
      .then(function () { $("ai-send").disabled = false; });
  }

  /* ---------- Plan my week: from the student's numbers, no model needed ---------- */
  function buildPlan() {
    var d = app().snapshot();
    if (!d.health.length) return null;
    var daily = d.goalHours ? Math.max(15, Math.round((d.goalHours * 60) / 7 / 5) * 5) : 45;
    // Lower confidence and "not studied lately" both push a subject up the list.
    var ranked = d.health.map(function (h) {
      var score = (5 - h.average) * 2 + (h.trend === "down" ? 2 : 0) + (d.quiet && d.quiet.toLowerCase() === h.subject.toLowerCase() ? 3 : 0);
      return { subject: h.subject, score: score };
    }).sort(function (a, b) { return b.score - a.score; });
    // Weighted rotation: the top subject appears most, everyone appears at least once.
    var slots = [];
    ranked.forEach(function (r, i) { var n = Math.max(1, 3 - i); for (var k = 0; k < n; k += 1) slots.push(r.subject); });
    var topics = {};
    d.topics.forEach(function (x) { if (!topics[x.subject] || x.confidence < topics[x.subject].confidence) topics[x.subject] = x; });
    var days = [], date = new Date();
    for (var i = 0; i < 7; i += 1) {
      var main = slots[i % slots.length], second = ranked[(i + 1) % ranked.length].subject;
      var label = date.toLocaleDateString(window.TenketsuI18n.dateLocale(), { weekday: "short", day: "numeric" });
      var mainMin = second === main ? daily : Math.round(daily * 0.65 / 5) * 5;
      days.push({ day: label, main: main, mainMin: mainMin, second: second === main ? "" : second, secondMin: daily - mainMin,
        topic: topics[main] ? topics[main].topic : "" });
      date.setDate(date.getDate() + 1);
    }
    return { daily: daily, days: days };
  }

  function showPlan() {
    var plan = buildPlan();
    say("me", t("aiPlan"));
    if (!plan) { say("bot", "Log a few sessions first — then I can plan from your real data."); return; }
    var html = "<b>Your 7-day plan</b> (" + plan.daily + " min/day, weakest subjects first)<br>" +
      plan.days.map(function (x) {
        return "<br><b>" + esc(x.day) + "</b> — " + esc(x.main) + " " + x.mainMin + " min" + (x.topic ? " (" + esc(x.topic) + ")" : "") +
          (x.second ? " + " + esc(x.second) + " " + x.secondMin + " min" : "");
      }).join("");
    say("bot", html, true);
    if (engine && engine !== "lite") {
      send("Here is my study plan for the week: " + plan.days.map(function (x) { return x.day + ": " + x.main + (x.topic ? " (" + x.topic + ")" : ""); }).join("; ") +
        ". Give me 3 short, specific tips to make it work.", "Tips for this plan?");
    }
  }

  /* ---------- Quiz me ---------- */
  function quiz(topic) {
    if (engine === "lite") { say("bot", "Quizzes need the full coach (a browser with WebGPU, like Chrome on a laptop). Try Plan my week or Explain."); return; }
    say("me", "Quiz me on " + topic);
    var b = say("bot", "Making 5 questions…"); b.classList.add("typing");
    var prompt = "Write 5 multiple-choice questions about \"" + topic + "\" for a school student. Reply ONLY with JSON: " +
      '[{"q":"question","options":["A","B","C","D"],"answer":0,"why":"one-line reason"}]. answer is the index of the correct option.';
    ask([{ role: "system", content: "You write accurate, simple quiz questions. Output only valid JSON." }, { role: "user", content: prompt }]).then(function (text) {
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
          (added ? added + " question(s) you missed are now review cards (left side)." : "Perfect — nothing to revise!");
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

  function run(kind) {
    var input = $("ai-input"), text = input.value.trim(), d = app().snapshot();
    if (kind === "plan") showPlan();
    else if (kind === "quiz") {
      var topic = text || (d.next && d.next.topic) || (d.topics[0] ? d.topics[0].topic : "");
      if (!topic) { say("bot", "Type a topic first (like Photosynthesis), then tap Quiz me."); return; }
      quiz(topic);
    } else if (kind === "explain") {
      if (!text) { say("bot", "Type the topic you want explained, then tap Explain simply."); return; }
      send("Explain \"" + text + "\" simply, like to a Class 8 student, with one everyday example.", "Explain: " + text);
    } else {
      if (!text) return;
      send(text);
    }
    input.value = "";
  }

  $("ai-wake").addEventListener("click", wake);
  $("ai-form").addEventListener("submit", function (e) { e.preventDefault(); run("chat"); });
  document.querySelectorAll("[data-ai]").forEach(function (b) { b.addEventListener("click", function () { run(b.dataset.ai); }); });
  relabel();
  window.TenketsuAI = { relabel: relabel };
})();
