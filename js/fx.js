/* fx.js - Tenketsu Learn v2 motion: confetti, "+XP" fly-ups, number count-ups, toasts.
   It only WATCHES the page (MutationObserver) - the app logic in app.js is untouched. */
(function () {
  "use strict";
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- confetti (own tiny particle system on one canvas) ---------- */
  var canvas, ctx, parts = [], running = false;
  var COLORS = ["#22d3ee", "#a78bfa", "#fb923c", "#34d399", "#f472b6", "#fde68a"];
  function ensureCanvas() {
    if (canvas) return;
    canvas = document.createElement("canvas");
    canvas.id = "fx-canvas";
    document.body.appendChild(canvas);
    ctx = canvas.getContext("2d");
    resize();
    window.addEventListener("resize", resize);
  }
  function resize() { if (!canvas) return; canvas.width = innerWidth * devicePixelRatio; canvas.height = innerHeight * devicePixelRatio; }
  function confetti(n) {
    if (reduce) return;
    ensureCanvas();
    var d = devicePixelRatio;
    for (var i = 0; i < (n || 140); i++) {
      parts.push({
        x: canvas.width / 2 + (Math.random() - 0.5) * 200 * d, y: canvas.height * 0.35,
        vx: (Math.random() - 0.5) * 16 * d, vy: (-Math.random() * 14 - 6) * d,
        w: (6 + Math.random() * 6) * d, h: (8 + Math.random() * 8) * d,
        r: Math.random() * 6.28, vr: (Math.random() - 0.5) * 0.3,
        c: COLORS[i % COLORS.length], life: 160 + Math.random() * 60
      });
    }
    if (!running) { running = true; requestAnimationFrame(tick); }
  }
  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var d = devicePixelRatio;
    parts = parts.filter(function (p) { return p.life > 0 && p.y < canvas.height + 40; });
    parts.forEach(function (p) {
      p.vy += 0.35 * d; p.vx *= 0.99; p.x += p.vx; p.y += p.vy; p.r += p.vr; p.life--;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(p.r);
      ctx.globalAlpha = Math.min(1, p.life / 40); ctx.fillStyle = p.c;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h); ctx.restore();
    });
    if (parts.length) requestAnimationFrame(tick); else { running = false; ctx.clearRect(0, 0, canvas.width, canvas.height); }
  }

  /* ---------- "+N XP" fly-up near the XP pill ---------- */
  function flyXP(n) {
    if (reduce || !n) return;
    var pill = document.getElementById("hud-xp"); if (!pill) return;
    var r = pill.getBoundingClientRect();
    var el = document.createElement("div");
    el.className = "xp-fly"; el.textContent = "+" + n + " XP";
    el.style.left = (r.left + r.width / 2 - 30) + "px"; el.style.top = (r.bottom + 4) + "px";
    document.body.appendChild(el);
    setTimeout(function () { el.remove(); }, 1300);
  }

  /* ---------- count-up animation for big numbers ---------- */
  function countUp(el) {
    if (reduce || el.dataset.fxBusy) return;
    var text = el.textContent, m = text.match(/\d+/); if (!m) return;
    var target = parseInt(m[0], 10); if (target < 2) return;
    el.dataset.fxBusy = "1";
    var start = performance.now(), dur = 700;
    (function step(t) {
      var k = Math.min(1, (t - start) / dur), v = Math.round(target * (1 - Math.pow(1 - k, 3)));
      el.textContent = text.replace(m[0], String(v));
      if (k < 1) requestAnimationFrame(step); else { el.textContent = text; delete el.dataset.fxBusy; }
    })(start);
  }

  function toast(msg) {
    var t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 2600);
  }

  /* ---------- watch the app ---------- */
  function num(s) { var m = String(s || "").match(/\d+/); return m ? parseInt(m[0], 10) : 0; }
  document.addEventListener("DOMContentLoaded", function () {
    var xpEl = document.getElementById("hud-xp"), lastXP = xpEl ? num(xpEl.textContent) : 0, ready = false;
    setTimeout(function () { ready = true; lastXP = xpEl ? num(xpEl.textContent) : 0; }, 800);   // ignore the first render
    if (xpEl) new MutationObserver(function () {
      var now = num(xpEl.textContent);
      if (ready && now > lastXP) flyXP(now - lastXP);
      lastXP = now;
    }).observe(xpEl, { childList: true, characterData: true, subtree: true });

    var lvl = document.querySelector(".level-up");
    if (lvl) new MutationObserver(function () { if (!lvl.hidden) confetti(180); }).observe(lvl, { attributes: true, attributeFilter: ["hidden"] });

    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        var t = m.target;
        if (t.classList && t.classList.contains("quest") && t.classList.contains("is-just-done")) confetti(90);
        if (t.classList && t.classList.contains("badge") && t.classList.contains("is-earned") && ready && m.oldValue && m.oldValue.indexOf("is-earned") < 0) { confetti(60); toast("Badge unlocked!"); }
      });
    }).observe(document.body, { attributes: true, attributeFilter: ["class"], attributeOldValue: true, subtree: true });

    // count up the week number whenever Home is shown
    document.querySelectorAll('.nav button[data-view="home"]').forEach(function (b) {
      b.addEventListener("click", function () { document.querySelectorAll(".week-number").forEach(countUp); });
    });
    setTimeout(function () { document.querySelectorAll(".week-number").forEach(countUp); }, 300);
  });

  window.TenketsuFX = { confetti: confetti, flyXP: flyXP, toast: toast };
})();
