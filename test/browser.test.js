import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { webkit } from "playwright-core";
import pkg from "../package.json" with { type: "json" };
import { launchChrome } from "../scripts/chrome.ts";

const useWebKit = process.env.PROMPTTO_WEBKIT === "1";
const launchBrowser = () => useWebKit ? webkit.launch() : launchChrome();

test("standalone embeds in " + (useWebKit ? "WebKit" : "Chrome"), async t => {
  const browser = await launchBrowser();
  t.after(() => browser.close());
  async function load(mode) {
    const page = await browser.newPage({ javaScriptEnabled: mode !== "disabled" });
    page.setDefaultTimeout(3000);
    await page.route("**/*", route => {
      switch (route.request().url()) {
        case "https://standalone.test/": return route.fulfill({ path: "test/publisher.html" });
        case "https://standalone.test/dist/promptto.js":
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
    await page.goto("https://standalone.test/");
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

  await t.test("dialog focus during a menu press preserves the click and outside dismissal", async () => {
    const page = await load();
    const sample = page.locator("prompt-to").first();
    await sample.evaluate((el, simulateFocus) => {
      const dialog = document.createElement("dialog");
      const outside = document.createElement("button");
      outside.textContent = "Outside";
      el.before(dialog);
      dialog.append(outside, el);
      dialog.showModal();
      // Safari can focus the enclosing modal before the menu button receives click.
      if (simulateFocus) el.querySelector(".pt-panel").addEventListener("pointerdown", () => dialog.focus());
    }, !useWebKit);
    const panel = sample.locator(".pt-panel");
    const toggle = sample.locator(".pt-toggle");
    await toggle.click();
    await panel.getByText("Copy prompt").click();
    assert.deepEqual(await page.evaluate(() => window.writes), ["Explain this project to me."]);
    await toggle.click();
    await panel.getByText("Open in ChatGPT").click();
    assert.deepEqual(await page.evaluate(() => window.launchRequests),
      ["codex://threads/new?prompt=Explain%20this%20project%20to%20me."]);
    await toggle.click();
    await page.getByText("Outside").click();
    assert.equal(await panel.isVisible(), false);
    await toggle.click();
    await page.locator("dialog").focus();
    assert.equal(await panel.isVisible(), false);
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
      await page.goto("https://standalone.test/");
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

test("the resolver landing page runs offline from a single file", async t => {
  const browser = await launchBrowser();
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(3500);
  const requests = [];
  const errors = [];
  page.on("pageerror", error => errors.push(error.message));
  page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
  await page.route("**/*", route => {
    requests.push(route.request().url());
    return route.fulfill({ path: "dist/site/index.html" });
  });
  await page.addInitScript(() => {
    window.writes = [];
    Object.defineProperty(navigator, "clipboard", { value: {
      async writeText(text) { window.writes.push(text); }
    } });
  });
  const url = "https://resolver.test/";
  await page.goto(url);
  const maker = page.getByRole("link", { name: "a bit of Useful Machinery" });
  assert.equal(await maker.getAttribute("href"), "https://usefulmachinery.com/");
  assert.ok(await maker.isVisible());
  assert.equal(await page.evaluate(() => customElements.get("prompt-to").version), pkg.version);
  assert.equal(await page.locator("#install .version a").getAttribute("href"),
    "https://github.com/useful-machinery/promptto/releases/tag/v" + pkg.version);
  for (const file of ["promptto.js", "promptto-return.html"]) {
    assert.ok(readFileSync("dist/" + file, "utf8").split("\n")[0].includes("promptto v" + pkg.version));
  }
  const example = page.locator("prompt-to");
  const button = name => page.getByRole("button", { name, exact: true });
  const initial = await example.innerText();
  await button("Another prompt").click();
  assert.notEqual(await example.innerText(), initial);
  for (let i = 1; i < 6; i++) await button("Another prompt").click();
  assert.equal(await example.innerText(), initial);
  await button("Open in app").click();
  await button("Copy prompt").click();
  assert.equal(await page.evaluate(() => window.writes[0]), await example.evaluate(el => el.firstChild.textContent));
  await button("+13 more").click();
  assert.equal(await page.locator(".apps svg:visible").count(), 18);
  await button("Show less").click();
  assert.deepEqual(await page.locator("main h2").allTextContents(),
    ["Example prompt", "What is promptto?", "Add it to your site", "Customize it"]);
  const opening = '<prompt-to resolver="https://promptto.link/"';
  await button("Copy").click();
  assert.ok((await page.evaluate(() => window.writes.at(-1))).includes(opening + ">"));
  const input = page.locator("#clients");
  await input.fill("cursor chatgpt cursor unknown");
  assert.equal(await page.locator("output").innerText(), "Cursor → ChatGPT");
  await button("Copy").click();
  assert.ok((await page.evaluate(() => window.writes.at(-1))).includes(opening + ' clients="cursor chatgpt">'));
  await input.fill("");
  assert.equal(await page.locator("output").innerText(), "Copy only");
  assert.deepEqual(await example.getByRole("button").allTextContents(), ["Copy prompt"]);
  await button("Restore all apps").click();
  await button("Copy").click();
  assert.ok((await page.evaluate(() => window.writes.at(-1))).includes(opening + ">"));
  await button("Open in app").waitFor();
  for (const file of ["promptto.js", "promptto-return.html"]) {
    const download = page.waitForEvent("download");
    await page.locator(`[download="${file}"]`).click();
    const saved = await download;
    assert.equal(saved.suggestedFilename(), file);
    assert.deepEqual(readFileSync(await saved.path()), readFileSync("dist/" + file));
  }
  for (const fragment of ["#install", "#registry"]) {
    await page.goto(url + fragment);
    await page.locator(fragment).waitFor({ state: "visible" });
  }
  assert.deepEqual(requests, [url]);
  assert.deepEqual(errors, []);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
});
