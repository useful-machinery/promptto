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
        case "http://127.0.0.1/":
          // Capture the exact navigation request without invoking a desktop app in CI.
          return route.fulfill({ contentType: "text/html", body: readFileSync("demo/index.html", "utf8")
            .replace("window.location.assign(", "window.launchRequests.push(") });
        case "https://pilot.test/": return route.fulfill({ path: "demo/index.html" });
        case "http://127.0.0.1/dist/promptto.js":
        case "https://pilot.test/dist/promptto.js":
          if (mode !== "failed") return route.fulfill({ path: "dist/promptto.js" });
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
    await page.goto(mode === "local" ? "http://127.0.0.1/" : "https://pilot.test/");
    return page;
  }

  await t.test("local ChatGPT launch uses the current draft once per click", async () => {
    const page = await load("local");
    const sample = page.locator("prompt-to").last();
    const text = "C++ & 50% #1\n東京 🚀 &send=1";
    await sample.locator("textarea").evaluate((node, value) => node.value = value, text);
    await sample.getByRole("button", { name: "Choose assistant" }).click();
    assert.deepEqual(await page.evaluate(() => window.launchRequests), []);
    await sample.getByRole("button", { name: "Open in ChatGPT" }).click();
    await page.locator("prompt-to").first().getByRole("button", { name: "Open in ChatGPT" }).click();
    await sample.getByRole("button", { name: "Change assistant" }).click();
    await sample.getByRole("button", { name: "Open in Cursor" }).click();
    assert.deepEqual(await page.evaluate(() => window.launchRequests), [
      "codex://threads/new?prompt=" + encodeURIComponent(text + "\n\nContext: https://example.org/docs/setup"),
      "codex://threads/new?prompt=Explain%20this%20project%20to%20me."
    ]);
    assert.deepEqual(await page.evaluate(() => window.writes), []);
  });

  for (const mode of ["disabled", "failed"]) {
    await t.test("source survives scripting " + mode, async () => {
      const page = await load(mode);
      assert.equal(await page.locator("button").count(), 0);
      assert.equal(await page.locator("prompt-to").first().innerText(), "Explain this project to me.");
      assert.equal(await page.locator("textarea").inputValue(), "Walk me through setting up this project.");
      assert.equal(await page.locator("a[data-context]").innerText(), "https://example.org/docs/setup");
    });
  }

  await t.test("direct choices skip preview, persist across reload and reset on Copy", async () => {
    const page = await load();
    const first = page.locator("prompt-to").first();
    const second = page.locator("prompt-to").last();
    const button = (root, name) => root.getByRole("button", { name });
    const open = button(first, "Choose assistant");
    assert.equal(await page.locator("dialog").count(), 0);
    assert.deepEqual(await first.getByRole("button").allTextContents(), ["Copy prompt", ""]);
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
    assert.match(await first.getByRole("status").innerText(), /Cursor selected/);
    assert.deepEqual(await page.evaluate(() => window.writes), []);
    assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["cursor"]);
    await button(second, "Open in Cursor").waitFor();
    await button(second, "Change assistant").click();
    await button(second, "Open in ChatGPT").click();
    assert.equal(await second.locator(".pt-panel").isVisible(), false);
    assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["chatgpt"]);
    await button(first, "Open in ChatGPT").click();
    assert.match(await first.getByRole("status").innerText(), /ChatGPT selected/);
    assert.equal(await first.locator(".pt-panel").isVisible(), false);
    assert.deepEqual(await page.evaluate(() => window.writes), []);
    await page.reload();
    await button(first, "Change assistant").click();
    await button(first, "Copy prompt").click();
    assert.deepEqual(await page.evaluate(() => window.writes.splice(0)), ["Explain this project to me."]);
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    await page.reload();
    await open.click();
    await button(first, "Cursor").click();
    await button(second, "Open in Cursor").waitFor();
    await second.evaluate(el => el.setAttribute("clients", "chatgpt"));
    await button(second, "Copy prompt").waitFor();
    await button(first, "Change assistant").click();
    assert.deepEqual(await first.getByRole("button").allTextContents(),
      ["Open in Cursor", "", "Open in ChatGPT", "Open in Claude", "Open in Devin Desktop", "More apps", "Copy prompt"]);
    await button(first, "Copy prompt").click();
    assert.equal(await page.evaluate(() => localStorage.length), 0);
    assert.ok(await open.isVisible());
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
    await el.evaluate(node => node.removeAttribute("preview"));
    assert.deepEqual(await el.getByRole("button").allTextContents(), ["Copy prompt"]);
    assert.deepEqual(await page.evaluate(() => window.writes), []);
  });

  await t.test("keyboard navigation wraps, jumps to edges and returns focus", async () => {
    const page = await load();
    const sample = page.locator("prompt-to").first();
    const toggle = sample.getByRole("button", { name: "Choose assistant" });
    const focused = () => page.evaluate(() => document.activeElement.textContent);
    await toggle.press("ArrowUp");
    assert.equal(await focused(), "More apps");
    await page.keyboard.press("ArrowDown");
    assert.equal(await focused(), "Open in ChatGPT");
    await page.keyboard.press("End");
    assert.equal(await focused(), "More apps");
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
    assert.deepEqual(await labels(), ["Open in ChatGPT", "Open in Claude", "Open in Devin Desktop", "Open in Cursor"]);
    await compact();
    await page.keyboard.press("Escape");

    await sample.evaluate(el => el.setAttribute("clients", "chatgpt claude devin-desktop v0 cursor"));
    await toggle.click();
    assert.deepEqual(await labels(), ["Open in ChatGPT", "Open in Claude", "Open in Devin Desktop",
      "Open in v0", "More apps"]);
    await page.keyboard.press("End");
    await page.keyboard.press("ArrowRight");
    assert.deepEqual(await labels(), ["Back", "Open in Cursor"]);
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
  assert.equal(await page.getByRole("button", { name: "Copy prompt" }).count(), 2);
  await page.locator("summary").click();
  assert.deepEqual(await page.evaluate(() => window.writes), []);
  const input = page.locator("#clients");
  const output = page.locator("#registry output");
  assert.equal(await output.innerText(), "ChatGPT → Claude → Cursor → Devin Desktop → v0 → T3 Chat → Scira → Perplexity → Grok → Google AI Studio → Devin Cloud");
  await input.fill("cursor chatgpt cursor unknown");
  assert.equal(await output.innerText(), "Cursor → ChatGPT");
  await input.fill("");
  assert.equal(await output.innerText(), "Copy only");
  assert.equal(await page.locator("a[data-context]").count(), 1);
  assert.deepEqual(await page.evaluate(() => window.writes), []);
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
    ["Explain this project to me.", "東京 🚀\n\nContext: https://example.org/docs/setup"]);

  await first.evaluate(el => { el.textContent = "Changed"; window.deny = true; });
  await first.getByRole("button", { name: "Copy prompt" }).click();
  assert.match(await first.getByRole("status").innerText(), /manually/);
  await second.locator("a").evaluate(a => a.href = "https://other.test/");
  assert.equal(await second.getByRole("button").count() > 0, false);
  assert.match(await second.getByRole("status").innerText(), /full URL/);
  await first.evaluate(el => el.prepend(document.createElement("strong")));
  assert.equal(await first.getByRole("button").count() > 0, false);
  assert.match(await first.innerText(), /Changed/);
});
