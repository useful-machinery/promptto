import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium, webkit } from "playwright-core";

const resolver = "http://127.0.0.1:8001/";
const first = "http://127.0.0.1:8000/";
const second = "http://localhost:8000/";
const bundle = readFileSync("dist/promptto.js", "utf8")
  .replaceAll("window.location.assign(", "window.launches.push(");

const useWebKit = process.env.PROMPTTO_WEBKIT === "1";
test("preference-only resolver in " + (useWebKit ? "WebKit" : "Chrome"), async t => {
  const browser = useWebKit ? await webkit.launch() : await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const context = await browser.newContext();
  context.setDefaultTimeout(4000);
  const visits = [];
  const messages = [];
  const copied = [];
  await context.exposeBinding("recordCopy", (_, text) => copied.push(text));
  await context.exposeBinding("recordRequest", (_, data) => messages.push(data));
  await context.addInitScript(() => {
    window.launches = [];
    window.copies = [];
    addEventListener("message", event => {
      if (location.port === "8001") window.recordRequest(event.data);
    });
    Object.defineProperty(navigator, "clipboard", { value: {
      async writeText(text) { window.copies.push(text); await window.recordCopy(text); }
    } });
  });
  await context.route("**/*", route => {
    const url = route.request().url();
    if (url === resolver) {
      visits.push(route.request().headers().referer);
      return route.fulfill({ path: "dist/site/index.html" });
    }
    if ([first, second].includes(url)) return route.fulfill({ path: "demo/index.html" });
    if ([first, second].some(site => url === site + "dist/promptto.js")) {
      return route.fulfill({ contentType: "text/javascript", body: bundle });
    }
    return route.abort();
  });
  const page = await context.newPage();
  const sample = page.locator("prompt-to").first();
  const other = page.locator("prompt-to").last();
  const button = (root, name) => root.getByRole("button", { name, exact: true });
  const launches = () => page.evaluate(() => window.launches);
  async function menu(name) {
    await sample.locator(".pt-toggle").click();
    await button(sample, name).click();
  }
  async function waitForLaunch(count) {
    await page.waitForFunction(n => window.launches.length >= n, count);
  }
  await page.goto(first);
  await button(sample, "Open in app").waitFor();
  assert.equal(visits.length, 0);
  const draft = "C++ &provider=chatgpt #東京!";
  await other.locator("textarea").evaluate((el, value) => el.value = value, draft);
  const opened = context.waitForEvent("page");
  await button(other, "Open in app").click();
  const popup = await opened;
  await popup.getByText("Choose an app", { exact: true }).waitFor();
  assert.equal(popup.url(), resolver);
  assert.deepEqual(await popup.evaluate(() => [opener, document.referrer]), [null, ""]);
  assert.equal((await popup.locator("body").innerText()).includes(draft), false);
  assert.deepEqual(await launches(), []);
  await button(popup, "Open in Cursor").click();
  await waitForLaunch(1);
  assert.deepEqual(await launches(), ["cursor://anysphere.cursor-deeplink/prompt?text=" +
    encodeURIComponent(draft + "\n\nContext: https://example.org/docs/setup")]);
  assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["cursor"]);
  await button(sample, "Open in Cursor").click();
  await waitForLaunch(2);
  await page.reload();
  await button(sample, "Open in Cursor").click();
  await waitForLaunch(1);
  await menu("Copy prompt");
  assert.deepEqual(await page.evaluate(() => window.copies), ["Explain this project to me."]);
  assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["cursor"]);
  assert.equal(visits.length, 1);

  await page.goto(second);
  await button(sample, "Open in app").click();
  await waitForLaunch(1);
  assert.deepEqual(await launches(), ["cursor://anysphere.cursor-deeplink/prompt?text=Explain%20this%20project%20to%20me."]);
  await menu("Open in ChatGPT");
  await waitForLaunch(2);
  await button(other, "Open in ChatGPT").click();
  await waitForLaunch(3);
  assert.match((await launches())[2], /^codex:/);
  assert.deepEqual(visits, [undefined, undefined, undefined]);
  assert.ok(messages.some(m => m.selected === "chatgpt"));
  for (const request of messages) {
    if (request === "promptto:close") continue;
    assert.deepEqual(Object.keys(request).sort(), ["allowed", "selected", "type"]);
    assert.equal(request.type, "promptto:pick");
    assert.deepEqual(request.allowed, "chatgpt claude cursor devin-desktop v0 t3 scira perplexity grok aistudio devin".split(" "));
    assert.ok(request.selected === undefined || request.selected === "chatgpt");
  }

  // Another publisher keeps its own last choice until the local cache is cleared.
  await page.goto(first);
  await button(sample, "Open in Cursor").waitFor();
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await button(sample, "Open in app").click();
  await waitForLaunch(1);
  assert.match((await launches())[0], /^codex:/);
  await sample.evaluate(el => el.setAttribute("clients", "cursor"));
  await button(sample, "Open in app").waitFor();
  const limited = context.waitForEvent("page");
  await button(sample, "Open in app").click();
  const picker = await limited;
  await button(picker, "Open in Cursor").waitFor();
  assert.equal(await picker.getByRole("button").count(), 1);
  await picker.close();
  assert.equal((await launches()).length, 1);
  await sample.evaluate(el => el.setAttribute("clients", ""));
  await button(sample, "Copy prompt").waitFor();

  await page.evaluate(() => localStorage.clear());
  await page.reload();
  const pending = context.waitForEvent("page");
  await other.evaluate(el => el.setAttribute("clients", "cursor"));
  await button(other, "Open in app").click();
  const waiting = await pending;
  await button(waiting, "Open in Cursor").waitFor();
  await page.evaluate(() => {
    // An unrelated window cannot supply a choice even with a matching origin string.
    dispatchEvent(new MessageEvent("message", { origin: "http://127.0.0.1:8001", source: window,
      data: { type: "promptto:choice", id: "cursor" } }));
  });
  await other.locator("textarea").evaluate(el => el.value = "Changed while choosing");
  const closed = waiting.waitForEvent("close");
  await button(waiting, "Open in Cursor").click();
  await closed;
  assert.deepEqual(await launches(), []);
  assert.equal(await page.evaluate(() => localStorage.length), 0);

  await page.reload();
  await button(sample, "Open in app").click();
  await waitForLaunch(1);
  await button(sample, "Open in Cursor").waitFor();
  await page.evaluate(() => localStorage.setItem("unrelated", "keep"));
  await button(page, "Reset preferences").click();
  await page.getByText("Preferences reset.", { exact: true }).waitFor();
  await button(sample, "Open in app").waitFor();
  await button(other, "Open in app").waitFor();
  assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["keep"]);
  assert.equal((await launches()).length, 1);
  await page.reload();
  const fresh = context.waitForEvent("page");
  await button(sample, "Open in app").click();
  const freshPicker = await fresh;
  await button(freshPicker, "Open in ChatGPT").waitFor();
  await button(freshPicker, "Open in Claude").waitFor();
  assert.equal(await freshPicker.getByRole("button").count(), 11);
  assert.equal(await freshPicker.locator("body").evaluate(el => getComputedStyle(el).display), "grid");
  assert.ok(await freshPicker.locator("main").evaluate(el => el.offsetWidth <= 448));
  await button(freshPicker, "Open in Cursor").waitFor();
  assert.deepEqual(await launches(), []);
  await button(freshPicker, "Open in ChatGPT").click();
  await waitForLaunch(1);
  await button(sample, "Open in ChatGPT").click();
  await waitForLaunch(2);
  await menu("Open in Claude");
  await waitForLaunch(3);
  await other.locator("textarea").evaluate((el, value) => el.value = value, draft);
  await button(other, "Open in Claude").click();
  await waitForLaunch(4);
  const gpt = "codex://threads/new?prompt=Explain%20this%20project%20to%20me.";
  assert.deepEqual(await launches(), [gpt, gpt, "claude://new?surface=chat&q=Explain%20this%20project%20to%20me.",
    "claude://new?surface=chat&q=" + encodeURIComponent(draft + "\n\nContext: https://example.org/docs/setup")]);

  await sample.locator(".pt-toggle").click();
  await button(sample, "Open in Devin Desktop").click();
  await waitForLaunch(5);
  assert.equal((await launches())[4], "devin://cascade?prompt=Explain%20this%20project%20to%20me.");

  // Serve a local stand-in for the provider and return to the demo after each launch.
  const links = [];
  await page.route("https://v0.app/**", async route => {
    links.push([route.request().url(), route.request().headers().referer]);
    await route.fulfill({ contentType: "text/html", body: "<title>Intercepted</title>" });
  });
  async function openWeb(name, root, expected) {
    const response = page.waitForURL("https://v0.app/**");
    await button(root, name).click();
    await response;
    assert.deepEqual(links.at(-1), ["https://v0.app/?q=" + encodeURIComponent(expected), undefined]);
    await page.goto(first);
  }
  await menu("More apps");
  await openWeb("Open in v0", sample, "Explain this project to me.");
  await other.locator("textarea").evaluate((el, value) => el.value = value, draft);
  await openWeb("Open in v0", other, draft + "\n\nContext: https://example.org/docs/setup");
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await openWeb("Open in app", sample, "Explain this project to me.");
  await button(sample, "Open in v0").waitFor();
  assert.equal(links.length, 3);
  assert.deepEqual(copied, ["Explain this project to me."]);
  assert.deepEqual(await launches(), []);

  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", { get() { throw Error("denied"); } });
    window.open = () => null;
  });
  await page.reload();
  await button(sample, "Open in app").click();
  await sample.getByText(/picker unavailable/).waitFor();
  assert.deepEqual(await launches(), []);
  await menu("Open in Cursor");
  await waitForLaunch(1);
  await button(other, "Open in Cursor").click();
  await waitForLaunch(2);
  assert.equal(visits.length, 13);
});
