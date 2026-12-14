"""Optional WebGL smoke test. Run with npm start in a second terminal."""
import os
from playwright.sync_api import sync_playwright, expect

URL = os.environ.get("TOWN_URL", "http://localhost:3000/")


def check(page):
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("console", lambda msg: errors.append(msg.text) if msg.type == "error" else None)
    page.set_default_timeout(60000)
    page.goto(URL)
    page.wait_for_selector(".loader.done", state="attached")
    page.evaluate("navigator.serviceWorker.ready.then(() => true)")
    expect(page.locator(".meter-title b")).to_have_text("0%")
    page.locator("#drinkBtn").click()
    page.locator(".bottle-card").nth(1).click()
    page.locator("#gulpBtn").click()
    expect(page.locator(".meter-title b")).to_have_text("25%")
    page.wait_for_function("WT.state.logs.length === 1")
    page.locator('[data-tab="diary"]').click()
    expect(page.locator(".log-item").first).to_contain_text("500")
    page.locator("#backBtn").click()
    page.locator("#drinkBtn").click()
    page.locator("#gulpBtn").click()
    page.wait_for_function("WT.scene.landLevel === 1")
    expect(page.locator(".meter-title b")).to_have_text("50%")
    print("Drinks, diary and land expansion passed", flush=True)
    page.locator("#hudCard button").click()
    expect(page.locator(".hud-land")).to_contain_text("3×3")
    page.keyboard.press("Escape")
    page.locator("#bagBtn").click()
    page.locator('[data-b="seed"]').click()
    page.wait_for_function("WT.scene.elevation > 1 && WT.scene.overlay.children.length")
    point = page.evaluate("""() => {
        const s = WT.scene;
        const spot = s.overlay.children.find(o => o.userData.kind === 'cellmark');
        const p = spot.position.clone().project(s.camera);
        return [(p.x + 1) * innerWidth/2, (1 - p.y) * innerHeight/2];
    }""")
    page.mouse.click(*point)
    page.locator('[data-p="ok"]').click()
    page.wait_for_function("!WT.scene.plan && WT.state.inventory.seeds === 0")
    print("Map and seed placement passed", flush=True)
    page.locator("#focusBtn").click()
    expect(page.locator(".dock")).to_be_hidden()
    page.locator("#focusBtn").click()
    page.locator("#cameraBtn").click()
    page.locator(".photo-frame img").wait_for()
    assert page.locator(".photo-frame img").evaluate("img => img.naturalWidth > 300")
    page.keyboard.press("Escape")
    page.locator('[data-tab="shop"]').click()
    page.locator('[data-cat="seed"]').click()
    page.locator('[data-buy="seed"]').click()
    page.wait_for_function("WT.state.inventory.seeds === 1")
    page.keyboard.press("Escape")
    page.locator("#backBtn").click()
    page.locator('[data-tab="dex"]').click()
    expect(page.locator(".dex-grid .dex-item")).to_have_count(25)
    page.locator("#backBtn").click()
    print("Photo, shop and collection passed", flush=True)
    page.locator("#settingsBtn").click()
    page.locator('[data-lang="en"]').click()
    expect(page.locator("#drinkBtn")).to_contain_text("Log water")
    page.context.set_offline(True)
    page.reload()
    page.wait_for_selector(".loader.done", state="attached")
    expect(page.locator("#drinkBtn")).to_contain_text("Log water")
    expect(page.locator(".meter-title b")).to_have_text("50%")
    assert page.evaluate("WT.scene.landLevel === 1 && WT.state.logs.length === 2")
    assert not errors, errors
    print("Language, saved state and offline reload passed", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv("CHROMIUM"), args=["--enable-unsafe-swiftshader"])
        check(browser.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce"))
        browser.close()
