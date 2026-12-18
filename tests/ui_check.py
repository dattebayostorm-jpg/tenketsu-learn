"""Opens Tenketsu Learn in a real browser and checks the six features,
on a laptop screen and on a phone screen. Not part of the app.

    pip install playwright
    python tests/ui_check.py                      (local server on port 8765)
    python tests/ui_check.py https://example.com/ (any other address)
"""
import sys
from datetime import date, timedelta
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8765/"
SHOTS = sys.argv[2] if len(sys.argv) > 2 else None
failures = []


def check(name, ok, extra=""):
    print(("ok   " if ok else "FAIL ") + name + ("" if ok else "  -> " + str(extra)[:300]))
    if not ok:
        failures.append(name)


def run(browser, label, size, phone):
    ctx = browser.new_context(viewport=size, is_mobile=phone, has_touch=phone, service_workers="block")
    p = ctx.new_page()
    p.set_default_timeout(8000)
    errors = []
    p.on("pageerror", lambda e: errors.append(str(e)))
    p.on("dialog", lambda d: d.accept())
    today = date.today()

    def view(name):
        p.click('.tab[data-view="%s"]:visible' % name)

    def text(sel):
        return p.inner_text(sel)

    def fill(subject, topic, minutes, conf, day=today):
        p.fill("#f-date", day.isoformat() if day else "")
        p.fill("#f-subject", subject)
        p.fill("#f-topic", topic)
        p.fill("#f-minutes", minutes)
        if conf:
            p.locator('#conf label:has(input[value="%d"])' % conf).click()

    def save():
        p.click("#save-btn")
        p.wait_for_timeout(350)

    def close_popups():
        if p.locator("#levelup-ok").is_visible():
            p.click("#levelup-ok")

    def c(name, ok, extra=""):
        check(label + ": " + name, ok, extra)

    p.goto(URL, wait_until="networkidle")
    c("sample week is offered on the first screen", p.locator("#su-sample").is_visible())
    p.click("#su-skip")
    p.wait_for_timeout(500)

    # F1: wrong inputs are stopped
    view("log")
    fill("", "", "", None, None)
    save()
    for f in ("date", "subject", "topic", "minutes", "confidence"):
        c("blank %s is stopped" % f, text("#e-" + f).strip() != "")
    for bad in ("-20", "0", "twenty", "1441", "1e2", " "):
        fill("Maths", "Algebra", bad, 3)
        save()
        c("minutes %r are stopped" % bad, text("#e-minutes").strip() != "")
    fill("Maths", "Algebra", "45", 3, today + timedelta(days=1))
    save()
    c("a future date is stopped", text("#e-date").strip() != "")
    view("history")
    c("nothing wrong was saved", p.locator('[data-act="edit"]').count() == 0)

    # F1 + F2: save, then refresh; newest first
    for args in (("Maths", "Algebra", "300", 3), ("Science", "Light", "30", 2, today - timedelta(days=2)),
                 ("English", "<b>Poem</b>", "60", 5, today - timedelta(days=6)),
                 ("History", "Mughals", "90", 4, today - timedelta(days=7))):
        view("log"); fill(*args); save(); close_popups()
    p.reload(wait_until="networkidle")
    view("history")
    h = text("#history")
    order = [h.find(x) for x in ("Algebra", "Light", "Poem", "Mughals")]
    c("history survives a refresh, newest first", -1 not in order and order == sorted(order), order)
    c("typed HTML is shown as plain text", "<b>Poem</b>" in h, h)
    view("home")
    c("week counts today and the 6 days before (6.5 h)", "6.5" in text("#week-hours"), text("#week-hours"))

    # F3: edit and delete
    view("history")
    p.locator('[data-act="edit"]').first.click()
    p.fill("#f-minutes", "30"); save(); close_popups()
    view("home")
    c("editing 300 to 30 drops the total to 2 h", text("#week-hours").strip() in ("2", "2.0"), text("#week-hours"))
    view("history")
    n = p.locator('[data-act="del"]').count()
    p.locator('[data-act="del"]').first.click()
    p.wait_for_timeout(300)
    c("delete removes one", p.locator('[data-act="del"]').count() == n - 1)
    view("home")
    c("delete drops the total to 1.5 h", "1.5" in text("#week-hours"), text("#week-hours"))

    # F4: filters
    view("history")
    p.fill("#q", "mugh"); p.wait_for_timeout(300)
    c("search finds the topic only", "Mughals" in text("#history") and "Light" not in text("#history"))
    p.click("#clear-filters")
    p.select_option("#filter-subject", label="Science"); p.wait_for_timeout(300)
    c("subject filter", "Light" in text("#history") and "Mughals" not in text("#history"))
    p.click("#clear-filters")
    p.fill("#filter-from", (today - timedelta(days=3)).isoformat()); p.wait_for_timeout(300)
    c("date filter", "Light" in text("#history") and "Poem" not in text("#history"))
    p.click("#clear-filters"); p.wait_for_timeout(200)
    c("clear shows everything", p.locator('[data-act="edit"]').count() == 3)

    # F5 + F6: goal, dashboard, alerts
    view("home")
    for bad in ("-5", "0", "abc", ""):
        p.fill("#goal-input", bad); p.click('#goal-form button'); p.wait_for_timeout(200)
        c("goal %r is stopped" % bad, text("#goal-error").strip() != "")
    p.fill("#goal-input", "10"); p.click('#goal-form button'); p.wait_for_timeout(300)
    c("goal alert says 8.5 hours short", "8.5" in text("#alerts"), text("#alerts"))
    c("weakest subject is Science", "Science" in text("#weak-subject"), text("#weak-subject"))
    c("the plan starts with the weakest subject", "Science" in text("#next-subject"), text("#next-card"))
    c("chart is drawn", p.evaluate("""() => { const c = document.getElementById('subject-chart');
        return c.width > 0 && c.getContext('2d').getImageData(0,0,c.width,c.height).data.some(v => v) }"""))
    before = text("#alerts")
    c("date alert is shown", "revise" in before.lower(), before)
    for s in ("History", "English", "Science"):
        view("log"); fill(s, "Revision", "20", 4); save(); close_popups()
    view("home")
    c("date alert goes once those subjects are logged", "revise" not in text("#alerts").lower(), text("#alerts"))
    p.fill("#goal-input", "1"); p.click('#goal-form button'); p.wait_for_timeout(300)
    c("goal alert goes once the goal is met", "short of" not in text("#alerts"), text("#alerts"))

    # Sample week, every screen, every language
    p.fill("#goal-input", "10"); p.click('#goal-form button'); p.wait_for_timeout(300)
    view("me"); p.click("#load-sample"); p.wait_for_timeout(800); close_popups()
    c("sample week: the plan agrees with the weakest subject", text("#weak-subject").strip() == text("#next-subject").strip(),
      text("#next-subject") + " / " + text("#weak-subject"))
    for lang in ("hi", "te", "en"):
        p.evaluate("l => { const s = document.getElementById('lang'); s.value = l; s.dispatchEvent(new Event('change', {bubbles: true})) }", lang)
        for v in ("home", "log", "history", "year", "coach", "me"):
            view(v); p.wait_for_timeout(150)
            over = p.evaluate("document.documentElement.scrollWidth - document.documentElement.clientWidth")
            c("%s %s fits the screen" % (lang, v), over <= 1, "%dpx too wide" % over)
            if SHOTS and lang == "en":
                p.wait_for_timeout(500)
                p.screenshot(path="%s/%s-%s.png" % (SHOTS, label, v), full_page=True)
    c("no page errors", not errors, errors)
    ctx.close()


with sync_playwright() as pw:
    b = pw.chromium.launch(channel="msedge", headless=True)
    for args in (("laptop", {"width": 1280, "height": 800}, False), ("phone", {"width": 360, "height": 740}, True)):
        try:
            run(b, *args)
        except Exception as e:
            check(args[0] + ": finished the run", False, e)
    b.close()
print("%d failed" % len(failures) if failures else "All UI checks passed")
sys.exit(1 if failures else 0)
