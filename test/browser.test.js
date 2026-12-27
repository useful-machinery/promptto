import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright-core";

test("pilot page in Chrome", async t => {
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  async function load(mode) {
    const page = await browser.newPage({ javaScriptEnabled: mode !== "disabled" });
    page.setDefaultTimeout(3000);
    await page.route("**/*", route => {
      switch (route.request().url()) {
        case "https://pilot.test/": return route.fulfill({ path: "demo/index.html" });
        case "https://pilot.test/dist/promptto.js":
          // Intercept native launches inside the real component.
          if (mode !== "failed") return route.fulfill({ contentType: "text/javascript",
            body: readFileSync("dist/promptto.js", "utf8")
              .replaceAll("window.location.assign(", "window.launchRequests.push(") });
      }
      return route.abort();
    });
    await page.addInitScript(() => {
      window.writes = [];
      window.launchRequests = [];
      Object.defineProperty(navigator, "clipboard", { value: {
        async writeText(text) {
          if (window.deny) throw Error("denied");
          window.writes.push(text);
        }
      } });
    });
    await page.goto("https://pilot.test/");
    return page;
  }

  await t.test("standalone desktop launch uses the current draft once per click", async () => {
    const page = await load();
    const sample = page.locator("prompt-to").last();
    const text = "C++ & 50% #1\n東京 🚀 &send=1";
    await sample.locator("textarea").evaluate((node, value) => node.value = value, text);
    await sample.getByRole("button", { name: "Open in app" }).click();
    assert.deepEqual(await page.evaluate(() => window.launchRequests), []);
    await sample.getByRole("button", { name: "Open in ChatGPT" }).click();
    await page.locator("prompt-to").first().getByRole("button", { name: "Open in ChatGPT" }).click();
    await sample.getByRole("button", { name: "Change assistant" }).click();
    await sample.getByRole("button", { name: "Open in Cursor" }).click();
    assert.deepEqual(await page.evaluate(() => window.launchRequests), [
      "codex://threads/new?prompt=" + encodeURIComponent(text),
      "codex://threads/new?prompt=Explain%20this%20project%20to%20me.",
      "cursor://anysphere.cursor-deeplink/prompt?text=" + encodeURIComponent(text)
    ]);
    assert.deepEqual(await page.evaluate(() => window.writes), []);
  });

  await t.test("Antigravity moves from More apps to the main button", async () => {
    const page = await load();
    const el = page.locator("prompt-to").first();
    await el.locator(".pt-toggle").click();
    await el.getByText("More apps").click();
    await el.getByText("Open in Antigravity").click();
    assert.deepEqual(await page.evaluate(() => window.launchRequests),
      ["antigravity://open?prompt=Explain%20this%20project%20to%20me."]);
    await page.reload();
    assert.equal(await el.locator(".pt-main").textContent(), "Open in Antigravity");
  });

  await t.test("standalone web links omit the referrer and become the default", async () => {
    const page = await load();
    const el = page.locator("prompt-to").first();
    await page.route("https://v0.app/**", route => route.fulfill({ contentType: "text/html", body: "<title>Intercepted</title>" }));
    await el.locator(".pt-toggle").click();
    await el.getByText("More apps").click();
    for (let i = 0; i < 2; i++) {
      const pending = page.waitForRequest("https://v0.app/**");
      await el.getByText("Open in v0").click();
      const request = await pending;
      assert.equal(request.url(), "https://v0.app/?q=Explain%20this%20project%20to%20me.");
      assert.equal(request.headers().referer, undefined);
      await page.goto("https://pilot.test/");
    }
    await el.evaluate(node => node.textContent = "/run");
    assert.deepEqual(await el.getByRole("button").allTextContents(), ["Copy prompt"]);
  });

  await t.test("explicit preview simulates launches without changing live preferences", async () => {
    const page = await load();
    const el = page.locator("prompt-to").first();
    await el.evaluate(node => node.setAttribute("preview", ""));
    await el.locator(".pt-toggle").click();
    await el.getByText("Open in Claude").click();
    assert.match(await el.getByRole("status").innerText(), /Claude selected/);
    assert.deepEqual(await page.evaluate(() => window.launchRequests), []);
    await el.evaluate(node => node.removeAttribute("preview"));
    assert.equal(await el.locator(".pt-main").textContent(), "Open in app");
  });

  for (const mode of ["disabled", "failed"]) {
    await t.test("source survives scripting " + mode, async () => {
      const page = await load(mode);
      assert.equal(await page.locator("button").count(), 0);
      assert.equal(await page.locator("prompt-to").first().innerText(), "Explain this project to me.");
      assert.equal(await page.locator("textarea").inputValue(), "Walk me through setting up this project.");
    });
  }

  await t.test("direct choices skip preview, persist across reload and survive Copy", async () => {
    const page = await load();
    const first = page.locator("prompt-to").first();
    const second = page.locator("prompt-to").last();
    const button = (root, name) => root.getByRole("button", { name });
    const open = button(first, "Choose assistant");
    assert.equal(await page.locator("dialog").count(), 0);
    assert.deepEqual(await first.getByRole("button").allTextContents(), ["Open in app", ""]);
    const main = button(first, "Open in app");
    await main.press("Enter");
    assert.equal(await main.getAttribute("aria-expanded"), "true");
    await page.keyboard.press("Escape");
    assert.ok(await main.evaluate(el => el.matches(":focus")));
    assert.equal(await main.getAttribute("aria-expanded"), "false");
    await open.press("Enter");
    await page.keyboard.press("Escape");
    assert.ok(await open.evaluate(el => el.matches(":focus")));
    await open.click();
    await page.locator("h1").click();
    assert.equal(await open.getAttribute("aria-expanded"), "false");
    await open.click();
    assert.equal(await first.getByRole("checkbox").count(), 0);
    await button(first, "Cursor").click();
    assert.equal(await first.locator(".pt-panel").isVisible(), false);
    assert.equal(await first.locator("textarea, dialog").count(), 0);
    assert.match(await first.getByRole("status").innerText(), /Opening Cursor/);
    assert.deepEqual(await page.evaluate(() => window.writes), []);
    assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["cursor"]);
    await button(second, "Open in Cursor").waitFor();
    await button(second, "Change assistant").click();
    await button(second, "Open in ChatGPT").click();
    assert.equal(await second.locator(".pt-panel").isVisible(), false);
    assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["chatgpt"]);
    await button(first, "Open in ChatGPT").click();
    assert.match(await first.getByRole("status").innerText(), /Opening ChatGPT/);
    assert.equal(await first.locator(".pt-panel").isVisible(), false);
    assert.deepEqual(await page.evaluate(() => window.writes), []);
    await page.reload();
    await button(first, "Change assistant").click();
    await button(first, "Copy prompt").click();
    assert.deepEqual(await page.evaluate(() => window.writes.splice(0)), ["Explain this project to me."]);
    assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["chatgpt"]);
    await page.reload();
    await button(first, "Change assistant").click();
    await button(first, "Cursor").click();
    await button(second, "Open in Cursor").waitFor();
    await second.evaluate(el => el.setAttribute("clients", "chatgpt"));
    await button(second, "Open in app").waitFor();
    await button(first, "Change assistant").click();
    assert.deepEqual(await first.getByRole("button").allTextContents(),
      ["Open in Cursor", "", "Open in ChatGPT", "Open in Claude", "Open in Devin Desktop", "More apps", "Copy prompt"]);
    await button(first, "Copy prompt").click();
    assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["cursor"]);
    assert.ok(await button(first, "Open in Cursor").isVisible());
    assert.deepEqual(await page.evaluate(() => window.writes), ["Explain this project to me."]);
  });

  await t.test("storage denial, changed draft and live fallback", async () => {
    const page = await load();
    await page.addInitScript(() => Object.defineProperty(window, "localStorage", {
      get() { throw Error("denied"); }
    }));
    await page.reload();
    const el = page.locator("prompt-to").last();
    await el.getByRole("button", { name: "Choose assistant" }).click();
    await el.locator(":scope > textarea").evaluate(node => node.value = "Fresh draft");
    await el.getByRole("button", { name: "ChatGPT" }).click();
    assert.equal(await el.locator("textarea").count(), 1);
    assert.equal(await el.locator("textarea").inputValue(), "Fresh draft");
    await el.getByRole("button", { name: "Change assistant" }).click();
    await el.getByRole("button", { name: "Cursor" }).click();
    assert.match(await el.getByRole("status").innerText(), /page only/);
    await page.keyboard.press("Escape");
    await el.getByRole("button", { name: "Open in Cursor" }).waitFor();
    await el.evaluate(node => node.setAttribute("clients", ""));
    assert.deepEqual(await el.getByRole("button").allTextContents(), ["Copy prompt"]);
    assert.deepEqual(await page.evaluate(() => window.writes), []);
  });

  await t.test("keyboard navigation wraps, jumps to edges and returns focus", async () => {
    const page = await load();
    const sample = page.locator("prompt-to").first();
    const toggle = sample.getByRole("button", { name: "Choose assistant" });
    const focused = () => page.evaluate(() => document.activeElement.textContent);
    await toggle.press("ArrowUp");
    assert.equal(await focused(), "Copy prompt");
    await page.keyboard.press("ArrowDown");
    assert.equal(await focused(), "Open in ChatGPT");
    await page.keyboard.press("End");
    assert.equal(await focused(), "Copy prompt");
    await page.keyboard.press("Home");
    assert.equal(await focused(), "Open in ChatGPT");
    await page.keyboard.press("Escape");
    assert.ok(await toggle.evaluate(el => el.matches(":focus")));
    assert.equal(await toggle.getAttribute("aria-expanded"), "false");
    assert.deepEqual(await page.evaluate(() => window.writes), []);
  });

  await t.test("more apps keeps four visible targets and promotes an overflow choice", async () => {
    const page = await load();
    await page.setViewportSize({ width: 375, height: 650 });
    const sample = page.locator("prompt-to").first();
    const toggle = sample.locator(".pt-toggle");
    const panel = sample.locator(".pt-panel");
    const labels = () => panel.getByRole("button").allTextContents();
    const compact = async () => assert.ok((await panel.boundingBox()).width < 280);
    const focused = () => page.evaluate(() => document.activeElement.textContent);
    await sample.evaluate(el => el.setAttribute("clients", "chatgpt claude devin-desktop cursor"));
    await toggle.click();
    assert.deepEqual(await labels(), ["Open in ChatGPT", "Open in Claude", "Open in Devin Desktop", "Open in Cursor", "Copy prompt"]);
    await compact();
    await page.keyboard.press("Escape");

    await sample.evaluate(el => el.setAttribute("clients", "chatgpt claude devin-desktop v0 cursor"));
    await toggle.click();
    assert.deepEqual(await labels(), ["Open in ChatGPT", "Open in Claude", "Open in Devin Desktop",
      "Open in v0", "More apps", "Copy prompt"]);
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("ArrowRight");
    assert.deepEqual(await labels(), ["Back", "Open in Cursor", "Copy prompt"]);
    assert.equal(await focused(), "Open in Cursor");
    await page.keyboard.press("Escape");
    assert.equal(await focused(), "More apps");
    await panel.getByText("More apps").click();
    await panel.getByText("Back").click();
    assert.equal(await focused(), "More apps");
    await page.keyboard.press("Enter");
    await page.keyboard.press("Enter");
    assert.equal(await panel.isVisible(), false);
    assert.equal(await sample.locator(".pt-main").textContent(), "Open in Cursor");
    assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["cursor"]);

    await sample.evaluate(el => el.setAttribute("clients", "chatgpt claude devin-desktop v0 t3 cursor"));
    await toggle.click();
    assert.deepEqual(await labels(), ["Open in ChatGPT", "Open in Claude", "Open in Devin Desktop",
      "More apps", "Copy prompt"]);
    await panel.getByText("More apps").click();
    assert.deepEqual(await labels(), ["Back", "Open in v0", "Open in T3 Chat", "Copy prompt"]);
    await compact();
    await page.keyboard.press("ArrowLeft");
    assert.equal(await focused(), "More apps");
    await page.keyboard.press("Escape");
    assert.ok(await toggle.evaluate(el => el.matches(":focus")));
    assert.deepEqual(await page.evaluate(() => window.writes), []);
  });

  await t.test("menu flips above the button on a small screen without moving content", async () => {
    const page = await load();
    await page.setViewportSize({ width: 320, height: 380 });
    const sample = page.locator("prompt-to").last();
    const toggle = sample.locator(".pt-toggle");
    await toggle.evaluate(el => el.scrollIntoView({ block: "end" }));
    const before = await sample.boundingBox();
    await toggle.click();
    const panel = await sample.locator(".pt-panel").boundingBox();
    const trigger = await toggle.boundingBox();
    assert.ok(panel.x >= 0 && panel.x + panel.width <= 320);
    assert.ok(panel.y >= 0 && panel.y + panel.height <= trigger.y);
    assert.deepEqual(await sample.boundingBox(), before);
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  });

  const page = await load();
  const first = page.locator("prompt-to").first();
  const second = page.locator("prompt-to").last();
  assert.equal(await page.getByRole("button", { name: "Open in app" }).count(), 2);
  await page.locator("summary").click();
  assert.deepEqual(await page.evaluate(() => window.writes), []);
  const input = page.locator("#clients");
  const output = page.locator("#registry output");
  assert.equal(await output.innerText(), "ChatGPT → Claude → Cursor → Devin Desktop → Antigravity → Claude Code → Claude Cowork → GitHub Copilot → Goose → VS Code → Zed → v0 → T3 Chat → Scira → Perplexity → Grok → Google AI Studio → Devin Cloud");
  await input.fill("cursor chatgpt cursor unknown");
  assert.equal(await output.innerText(), "Cursor → ChatGPT");
  await input.fill("");
  assert.equal(await output.innerText(), "Copy only");
  assert.deepEqual(await page.evaluate(() => window.writes), []);
  await first.getByRole("button", { name: "Open in app" }).click();
  await first.getByRole("button", { name: "Copy prompt" }).press("Enter");
  assert.equal(await first.getByRole("status").innerText(), "Prompt copied.");
  await second.evaluate(el => {
    el.remove();
    document.querySelector("main").append(el);
    el.setAttribute("clients", "");
    el.querySelector(":scope > textarea").value = "東京 🚀";
  });
  await second.getByRole("button", { name: "Copy prompt" }).click();
  assert.deepEqual(await page.evaluate(() => window.writes),
    ["Explain this project to me.", "東京 🚀"]);

  await first.evaluate(el => { el.textContent = "Changed"; window.deny = true; });
  await first.getByRole("button", { name: "Open in app" }).click();
  await first.getByRole("button", { name: "Copy prompt" }).click();
  assert.match(await first.getByRole("status").innerText(), /manually/);
  await second.locator("textarea").evaluate(el => el.readOnly = false);
  assert.equal(await second.getByRole("button").count() > 0, false);
  assert.match(await second.getByRole("status").innerText(), /read-only textarea/);
  await first.evaluate(el => el.prepend(document.createElement("strong")));
  assert.equal(await first.getByRole("button").count() > 0, false);
  assert.match(await first.innerText(), /Changed/);
});
