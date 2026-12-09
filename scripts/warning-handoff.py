"""Exercise the guest warning sequence against a served VELYQUA web build."""
import sys
from urllib.parse import urlsplit
from datetime import datetime, timedelta, timezone

from playwright.sync_api import expect, sync_playwright


POLICY_VIOLATIONS = []


def isolated_context(browser, url, **options):
    context = browser.new_context(service_workers="block", **options)
    origin = urlsplit(url).netloc
    context.route("**/*", lambda route: route.continue_() if urlsplit(route.request.url).netloc == origin and route.request.method in ("GET", "HEAD") else route.abort())
    context.expose_function("__recordPolicyViolation", lambda entry: POLICY_VIOLATIONS.append(entry))
    context.add_init_script("""() => document.addEventListener('securitypolicyviolation', event => {
        if (event.disposition === 'enforce') window.__recordPolicyViolation({directive:event.effectiveDirective});
    })""")
    return context


def verify_policy(browser, url):
    context = isolated_context(browser, url)
    response = context.request.get(url)
    assert response.ok
    policy = response.headers["content-security-policy"]
    assert "default-src 'self'" in policy
    assert "script-src 'self'" in policy
    assert "script-src-attr 'none'" in policy
    assert "frame-ancestors 'self' https://authority-engine-app.vercel.app" in policy
    context.close()


def verify(browser, url):
    context = isolated_context(browser, url, timezone_id="UTC")
    page = context.new_page()
    page.goto(url)
    today = datetime.now(timezone.utc).date()
    dates = [str(today - timedelta(days=offset)) for offset in (2, 1)]

    def start():
        page.get_by_role("button", name="Record an observation").click()

    def save():
        page.get_by_text("Save update", exact=True).click()
        expect(page.get_by_text("Quick Update", exact=True)).to_be_hidden()

    def water(parameter, value):
        start()
        page.get_by_text(parameter, exact=True).last.click()
        if value is None:
            page.get_by_role("checkbox", name="I can’t tell").click()
        else:
            page.get_by_label("Water test value").fill(value)
        save()

    def visible(text):
        expect(page.get_by_text(text, exact=True).first).to_be_visible()

    water("ammonia", "0")
    water("nitrate", "10")
    water("nitrite", "0")
    visible("ALL CLEAR")
    for day in dates:
        start()
        page.get_by_text("Care or note", exact=True).click()
        page.get_by_text("body condition", exact=True).last.click()
        page.get_by_label("Fish or group identifier").fill("QA Guppy A")
        page.get_by_label("Observation date", exact=True).fill(day)
        page.get_by_role("radio", name="worsening").click()
        save()
    trend = "Repeated worsening body condition"
    warning = "Nitrite is above zero in a confirmed recent test."
    visible(trend)
    water("nitrite", "0.37")
    visible(warning)
    water("nitrite", None)
    visible(warning)
    expect(page.get_by_text("Retest needed for nitrite.", exact=False).first).to_be_visible()
    water("nitrite", "0")
    visible(trend)
    expect(page.get_by_text("Retest needed for nitrite.", exact=False)).to_have_count(0)
    page.close()
    page = context.new_page()
    page.goto(url)
    visible(trend)
    visible("NEEDS ATTENTION")
    page.get_by_role("button", name="View body condition history").click()
    for day in dates:
        expect(page.get_by_text(f"QA Guppy A · worsening · {day}", exact=False)).to_be_visible()
    context.close()


def verify_missing_fish(browser, url):
    context = isolated_context(browser, url, timezone_id="UTC")
    page = context.new_page()
    page.goto(url)
    for name, outcome, note in [
        ("QA Guppy A", "Mark found", "Reported missing fish found"),
        ("QA Guppy B", "Confirm loss", "Loss confirmed by keeper"),
    ]:
        page.get_by_role("button", name="Record an observation").click()
        page.get_by_text("Care or note", exact=True).click()
        page.get_by_text("fish missing", exact=True).last.click()
        page.get_by_label("Fish identifier", exact=True).fill(name)
        page.get_by_text("Save update", exact=True).click()
        expect(page.get_by_text("Quick Update", exact=True)).to_be_hidden()
        expect(page.get_by_text("Missing fish report needs follow-up", exact=True).first).to_be_visible()
        page.get_by_role("button", name="Review missing fish reports").click()
        page.get_by_role("button", name=f"{outcome} for {name}").click()
        expect(page.get_by_text(f"{name} · {note}", exact=False)).to_be_visible()
        page.close()
        page = context.new_page()
        page.goto(url)
        page.get_by_role("tab", name="History").click()
        expect(page.get_by_role("button", name=f"{outcome} for {name}")).to_have_count(0)
        expect(page.get_by_text(f"{name} · Owner logged fish missing", exact=False)).to_be_visible()
        expect(page.get_by_text(f"{name} · {note}", exact=False)).to_have_count(1)
        expect(page.get_by_text("livestock loss", exact=True)).to_have_count(int(outcome == "Confirm loss"))
        page.get_by_role("tab", name="Home").click()
    context.close()


def verify_sample_source(browser, url):
    context = isolated_context(browser, url)
    page = context.new_page()
    page.goto(url)
    def water(parameter, value, tap=False):
        page.get_by_role("button", name="Record an observation").click()
        expect(page.get_by_role("radio", name="Tank", exact=True)).to_be_checked()
        if tap:
            page.get_by_role("radio", name="Tap water").click()
        page.get_by_text(parameter, exact=True).last.click()
        page.get_by_label("Water test value").fill(value)
        page.get_by_text("Save update", exact=True).click()
        expect(page.get_by_text("Quick Update", exact=True)).to_be_hidden()
    water("ammonia", "0")
    water("nitrate", "10")
    water("nitrite", "0.37")
    water("nitrite", "0", tap=True)
    warning = "Nitrite is above zero in a confirmed recent test."
    expect(page.get_by_text(warning, exact=True).first).to_be_visible()
    page.close()
    page = context.new_page()
    page.goto(url)
    expect(page.get_by_text(warning, exact=True).first).to_be_visible()
    page.get_by_role("tab", name="History").click()
    import re
    history = page.locator("body")
    for source, value in [("Tank", "0.37"), ("Tap water", "0")]:
        expect(history).to_contain_text(re.compile(r"nitrite\s+[^\n]*manual entry · " + source + r"\s+" + re.escape(value) + r" mg/L", re.I), use_inner_text=True)
    page.get_by_role("tab", name="Home").click()
    water("nitrite", "0")
    expect(page.get_by_text("ALL CLEAR", exact=True).first).to_be_visible()
    context.close()


def verify_breathing(browser, url):
    context = isolated_context(browser, url)
    page = context.new_page()
    page.goto(url)
    def start():
        page.get_by_role("button", name="Record an observation").click()
    def save():
        page.get_by_text("Save update", exact=True).click()
        expect(page.get_by_text("Quick Update", exact=True)).to_be_hidden()
    def water(parameter, value):
        start()
        page.get_by_text(parameter, exact=True).last.click()
        page.get_by_label("Water test value").fill(value)
        save()
    water("ammonia", "0")
    water("nitrite", "0")
    water("nitrate", "10")
    expect(page.get_by_text("ALL CLEAR", exact=True).first).to_be_visible()
    start()
    page.get_by_text("Care or note", exact=True).click()
    page.get_by_text("breathing observation", exact=True).last.click()
    page.get_by_label("Affected fish or group").fill("QA tetras")
    expect(page.get_by_role("checkbox", name="Still happening")).to_be_checked()
    save()
    reason = "You reported gasping in QA tetras and marked it as ongoing."
    expect(page.get_by_text(reason, exact=True).first).to_be_visible()
    page.close()
    page = context.new_page()
    page.goto(url)
    expect(page.get_by_text(reason, exact=True).first).to_be_visible()
    water("nitrite", "0")
    expect(page.get_by_text(reason, exact=True).first).to_be_visible()
    water("ammonia", "0.2")
    page.get_by_role("button", name="Review breathing observations").click()
    page.get_by_role("button", name="Mark breathing resolved for QA tetras").click()
    expect(page.get_by_text("Keeper marked the behavior resolved", exact=False)).to_be_visible()
    expect(page.get_by_text("ongoing at observation", exact=False)).to_be_visible()
    page.get_by_role("tab", name="Home").click()
    expect(page.get_by_text("Ammonia is above zero in a confirmed recent test.", exact=True).first).to_be_visible()
    context.close()


def verify_ammonia_retest(browser, url):
    import re
    context = isolated_context(browser, url)
    page = context.new_page()
    page.goto(url)
    def ammonia(value, source="Tank"):
        page.get_by_role("button", name="Record an observation").click()
        page.get_by_role("radio", name=source, exact=True).click()
        page.get_by_text("ammonia", exact=True).last.click()
        if value is None:
            page.get_by_role("checkbox", name="I can’t tell").click()
        else:
            page.get_by_label("Water test value").fill(value)
        page.get_by_text("Save update", exact=True).click()
        expect(page.get_by_text("Quick Update", exact=True)).to_be_hidden()
    ammonia("0")
    ammonia(None)
    ammonia("0", "Tap water")
    page.close()
    page = context.new_page()
    page.goto(url)
    expect(page.get_by_text("Retest needed", exact=True).first).to_be_visible()
    expect(page.get_by_text("Last confirmed ammonia: 0 mg/L", exact=False)).to_be_visible()
    ammonia("0.25")
    expect(page.get_by_text("Retest needed", exact=True)).to_have_count(0)
    expect(page.get_by_text("Ammonia is above zero in a confirmed recent test.", exact=True).first).to_be_visible()
    page.get_by_role("tab", name="History").click()
    history = page.locator("body")
    for source, value in [("Tank", "0"), ("Tap water", "0"), ("Tank", "0.25")]:
        expect(history).to_contain_text(re.compile(r"ammonia\s+[^\n]*manual entry · " + source + r"\s+" + re.escape(value) + r" mg/L", re.I), use_inner_text=True)
    expect(page.get_by_text("Uncertain ammonia test · Tank", exact=False)).to_be_visible()
    page.get_by_role("tab", name="Home").click()
    ammonia(None)
    expect(page.get_by_text("Ammonia is above zero in a confirmed recent test.", exact=True).first).to_be_visible()
    expect(page.get_by_text("Retest needed for ammonia.", exact=False).first).to_be_visible()
    context.close()


def verify_nitrate_comparison(browser, url):
    context = isolated_context(browser, url)
    page = context.new_page()
    page.goto(url)
    for source, value in [("Tap water", "30"), ("Tank", "10")]:
        page.get_by_role("button", name="Record an observation").click()
        page.get_by_role("radio", name=source, exact=True).click()
        page.get_by_text("nitrate", exact=True).last.click()
        page.get_by_label("Water test value").fill(value)
        page.get_by_text("Save update", exact=True).click()
        expect(page.get_by_text("Quick Update", exact=True)).to_be_hidden()
        page.get_by_role("tab", name="History").click()
        if source == "Tap water":
            expect(page.get_by_text("Record a tank nitrate test.", exact=True)).to_be_visible()
            page.get_by_role("tab", name="Home").click()
    message = "Tank nitrate measured 20 mg/L lower than tap water."
    expect(page.get_by_text(message, exact=True)).to_be_visible()
    page.close()
    page = context.new_page()
    page.goto(url)
    page.get_by_role("tab", name="History").click()
    expect(page.get_by_text(message, exact=True)).to_be_visible()
    context.close()


def verify_public_walkthrough(browser, url):
    """Exercise the public synthetic scenario at mobile and desktop widths."""
    for width in (390, 1280):
        context = isolated_context(browser, url, viewport={"width": width, "height": 844})
        page = context.new_page()
        page.goto(url)
        observe = page.get_by_role("button", name="1 · Observe", exact=True)
        compare = page.get_by_role("button", name="2 · Compare", exact=True)
        expect(observe).to_be_visible()
        expect(page.get_by_text("SCENARIO 1 OF 4 · SIMULATED", exact=True)).to_be_visible()
        previous = page.get_by_role("button", name="Previous", exact=True)
        expect(previous).to_be_disabled()
        compare.focus()
        compare.press("Enter")
        expect(page.get_by_role("heading", name="Look for a change, not a diagnosis")).to_be_visible()
        missing = page.get_by_role("button", name="Measurement unavailable", exact=True)
        missing.click()
        expect(page.get_by_role("heading", name="A missing measurement changes the question")).to_be_visible()
        expect(page.get_by_text("Unavailable", exact=True)).to_be_visible()
        next_button = page.get_by_role("button", name="Continue →", exact=True)
        for control in (previous, next_button, missing):
            box = control.bounding_box()
            assert box is not None and box["height"] >= 43.5, f"Touch target below 44px at {width}px"
            assert box["x"] >= -1 and box["x"] + box["width"] <= width + 1, f"Control overflows {width}px viewport"
        next_button.click()
        expect(page.get_by_text("SCENARIO 3 OF 4 · SIMULATED", exact=True)).to_be_visible()
        next_button.click()
        expect(page.get_by_text("No outcome inferred", exact=True)).to_be_visible()
        page.get_by_role("button", name="Replay journey ↺", exact=True).click()
        expect(page.get_by_text("SCENARIO 1 OF 4 · SIMULATED", exact=True)).to_be_visible()
        compare.click()
        expect(page.get_by_role("heading", name="Look for a change, not a diagnosis")).to_be_visible()
        expect(page.get_by_text("6.7 mg/L", exact=True)).to_be_visible()
        context.close()


def verify_ammonia_experiment(browser, url):
    for width in (390, 768, 1280):
        context = isolated_context(browser, url, viewport={"width": width, "height": 844})
        page = context.new_page()
        page.goto(url)
        before = page.get_by_text("MORE INFORMATION", exact=True).first
        expect(before).to_be_visible()
        open_button = page.get_by_role("button", name="Explore ammonia experiment", exact=True)
        open_button.focus()
        open_button.press("Enter")
        expect(page.get_by_text("5.75%", exact=True)).to_be_visible()
        page.get_by_role("button", name="Narrow example bounds", exact=True).click()
        expect(page.get_by_text("Conditional sensitivity range", exact=True)).to_be_visible()
        narrow = page.get_by_text("Molecular NH₃ range:", exact=False).inner_text()
        page.get_by_role("button", name="Wide example bounds", exact=True).click()
        expect(page.get_by_text("Molecular NH₃ range:", exact=False)).not_to_have_text(narrow)
        page.get_by_role("button", name="pH 9", exact=True).click()
        expect(page.get_by_text("5.75%", exact=True)).to_have_count(0)
        for choice in ("Temperature unavailable", "Measurements misaligned", "Reporting convention unknown"):
            control = page.get_by_role("button", name=choice, exact=True)
            control.click()
            expect(page.get_by_role("heading", name="Estimate unavailable", exact=True)).to_be_visible()
            expect(page.get_by_text("Estimated molecular NH₃:", exact=False)).to_have_count(0)
            expect(page.get_by_text("Conditional sensitivity range", exact=True)).to_have_count(0)
            box = control.bounding_box()
            assert box is not None and box["height"] >= 43.5
            assert box["x"] >= -1 and box["x"] + box["width"] <= width + 1
        page.get_by_role("button", name="Reset ammonia experiment", exact=True).click()
        expect(page.get_by_text("5.75%", exact=True)).to_be_visible()
        expect(before).to_be_visible()
        expect(page.get_by_text("Conditional sensitivity range", exact=True)).to_have_count(0)
        page.get_by_role("tab", name="History").click()
        expect(page.get_by_text("No water history yet", exact=True)).to_be_visible()
        page.reload()
        expect(page.get_by_role("button", name="Explore ammonia experiment", exact=True)).to_be_visible()
        expect(page.get_by_text("5.75%", exact=True)).to_have_count(0)
        context.close()


def verify_authorized_embedding(browser, url):
    """Synthetic HTTPS origins, fulfilled solely from the loopback candidate."""
    allowed = "https://authority-engine-app.vercel.app"
    denied = "https://untrusted-embedding.invalid"
    child = "https://velyqua.vercel.app"
    for parent, permitted in [(allowed, True), (denied, False)]:
        context = browser.new_context(service_workers="block")
        messages = []
        def route_fixture(route):
            target = urlsplit(route.request.url)
            origin = target.scheme + "://" + target.netloc
            if route.request.method not in ("GET", "HEAD"):
                return route.abort()
            if origin == parent and target.path == "/":
                return route.fulfill(status=200, content_type="text/html", body='<iframe title="VELYQUA fixture" src="' + child + '/" width="1100" height="900"></iframe>')
            if origin == child:
                resource = url.rstrip("/") + target.path
                if target.query:
                    resource += "?" + target.query
                response = context.request.get(resource, max_redirects=0)
                return route.fulfill(response=response)
            return route.abort()
        context.route("**/*", route_fixture)
        page = context.new_page()
        page.on("console", lambda message: messages.append(message.text))
        page.goto(parent + "/", wait_until="load")
        fixture = page.frame_locator('iframe[title="VELYQUA fixture"]')
        if permitted:
            expect(fixture.get_by_role("button", name="Record an observation")).to_be_visible(timeout=20000)
            expect(fixture.get_by_role("button", name="1 · Observe", exact=True)).to_be_visible()
        else:
            page.wait_for_timeout(1000)
            assert any("frame-ancestors" in message.lower() for message in messages), messages[-10:]
            assert not any(frame.url.startswith(child + "/") for frame in page.frames), "untrusted parent loaded the application"
        context.close()
    print("PASS synthetic authorized embedding and denied foreign parent under candidate CSP")


def verify_offline_shell(browser, url):
    """Actual service worker, disposable browser storage; no hosted backend."""
    context = browser.new_context()
    origin = urlsplit(url).netloc
    context.route("**/*", lambda route: route.continue_() if urlsplit(route.request.url).netloc == origin and route.request.method in ("GET", "HEAD") else route.abort())
    context.expose_function("__recordPolicyViolation", lambda entry: POLICY_VIOLATIONS.append(entry))
    context.add_init_script("""() => document.addEventListener('securitypolicyviolation', event => {
        if (event.disposition === 'enforce') window.__recordPolicyViolation({directive:event.effectiveDirective});
    })""")
    page = context.new_page()
    page.goto(url, wait_until="load")
    expect(page.get_by_role("button", name="Record an observation")).to_be_visible()
    page.wait_for_function("async () => !!(await navigator.serviceWorker.getRegistration())?.active", timeout=20000)
    # A reload puts the page under control of the newly installed worker.
    page.reload(wait_until="load")
    page.wait_for_function("() => !!navigator.serviceWorker.controller", timeout=20000)
    expect(page.get_by_role("button", name="Record an observation")).to_be_visible()
    page.wait_for_function("""async () => {
        const cache = await caches.open('velyqua-shell-v2');
        const urls = (await cache.keys()).map(r => new URL(r.url).pathname);
        return urls.includes('/') && urls.some(path => path.startsWith('/_expo/static/') && path.endsWith('.js'));
    }""", timeout=20000)
    context.set_offline(True)
    page.reload(wait_until="load")
    expect(page.get_by_role("button", name="Record an observation")).to_be_visible(timeout=20000)
    expect(page.get_by_role("button", name="1 · Observe", exact=True)).to_be_visible()
    context.close()
    print("PASS actual worker-controlled cached offline shell under enforced CSP")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        with playwright.chromium.launch() as browser:
            verify_policy(browser, sys.argv[1])
            verify_authorized_embedding(browser, sys.argv[1])
            verify_offline_shell(browser, sys.argv[1])
            verify(browser, sys.argv[1])
            verify_missing_fish(browser, sys.argv[1])
            verify_sample_source(browser, sys.argv[1])
            verify_breathing(browser, sys.argv[1])
            verify_ammonia_retest(browser, sys.argv[1])
            verify_nitrate_comparison(browser, sys.argv[1])
            verify_public_walkthrough(browser, sys.argv[1])
            verify_ammonia_experiment(browser, sys.argv[1])
            assert not POLICY_VIOLATIONS, POLICY_VIOLATIONS
            print('PASS enforced CSP: local guest and synthetic walkthrough browser journeys')
