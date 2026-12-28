import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { webkit } from "playwright-core";
import { launchChrome } from "../scripts/chrome.js";

const first = "http://127.0.0.1:8000/";
const resolver = "http://127.0.0.1:8001/";
const hosted = "https://resolver.test/";
const bundle = readFileSync("dist/promptto.js", "utf8")
  .replaceAll("window.location.assign(", "window.recordLaunch(navigator.userActivation.isActive, ");
const publisher = readFileSync("test/publisher.html", "utf8")
  .replaceAll("<prompt-to>", `<prompt-to resolver="${resolver}">`);
const useWebKit = process.env.PROMPTTO_WEBKIT === "1";
const button = (root, name) => root.getByRole("button", { name, exact: true });

test("same-tab resolver in " + (useWebKit ? "WebKit" : "Chrome"), async t => {
  const browser = useWebKit ? await webkit.launch() : await launchChrome();
  t.after(() => browser.close());
  const context = await browser.newContext();
  context.setDefaultTimeout(5000);
  const page = await context.newPage();
  const sample = page.locator("prompt-to").first();
  const other = page.locator("prompt-to").last();
  const visits = [];
  const launches = [];
  const active = [];
  const copies = [];
  const web = [];
  const requests = [];
  let changed = false;
  let pages = 0;
  context.on("page", () => pages++);
  await context.exposeBinding("recordLaunch", (_, click, url) => { active.push(click); launches.push(url); });
  await context.exposeBinding("recordCopy", (_, text) => copies.push(text));
  await context.exposeBinding("recordVisit", (_, info) => visits.push(info));
  await context.addInitScript(() => {
    if (window === top && (location.port === "8001" || location.hostname === "resolver.test")) {
      window.recordVisit([location.href, document.referrer]);
    }
    Object.defineProperty(navigator, "clipboard", { value: { writeText: window.recordCopy } });
  });
  await context.route("**/*", route => {
    const request = route.request();
    const url = new URL(request.url());
    if ([resolver, hosted].includes(url.origin + "/")) {
      requests.push([request.url(), request.headers().referer]);
      return route.fulfill({ path: "dist/site/index.html" });
    }
    if (url.pathname === "/promptto-return.html") return route.fulfill({ path: "dist/promptto-return.html" });
    if (url.pathname === "/dist/promptto.js") return route.fulfill({ contentType: "text/javascript", body: bundle });
    if (url.origin === "https://v0.app") {
      web.push([url.href, request.headers().referer]);
      return route.fulfill({ contentType: "text/html", body: "<title>Intercepted</title>" });
    }
    if (url.origin + "/" === first) return route.fulfill({ contentType: "text/html", body: publisher });
    if (url.hostname.endsWith(".test")) {
      const clients = url.pathname === "/limited" ? 'clients="cursor"' : "";
      return route.fulfill({ contentType: "text/html", body:
        '<script type="module" src="/dist/promptto.js"></script><prompt-to resolver="' + hosted +
        '" ' + clients + '>' + (changed ? "Changed" : "Hello") + '</prompt-to>' });
    }
    return route.abort();
  });
  async function menu(name, root = sample) {
    await root.locator(".pt-toggle").click();
    await button(root, name).click();
  }
  async function launched(action, expected, sync = false) {
    const count = launches.length;
    const original = page.url();
    const returning = sync && page.waitForEvent("framenavigated", f => f.url().includes("promptto-return.html"));
    await action();
    if (returning) {
      await returning;
      await page.waitForURL(original);
      await page.waitForFunction(() => !sessionStorage.getItem("promptto.pending"));
    } else {
      await page.waitForFunction(() => document.querySelector('[role="status"]:not(:empty)'));
    }
    assert.deepEqual(launches.slice(count), [expected]);
    if (sync) assert.equal(active[count], true, "desktop choice must launch during the click");
  }
  const url = first + "?private=yes#section";
  const draft = "Walk me through setting up this project.";
  const cursor = "cursor://anysphere.cursor-deeplink/prompt?text=";
  const claude = "claude://claude.ai/new?q=";
  await page.goto("https://previous.test/");
  await page.goto(url);
  assert.equal(visits.length, 0);
  await button(other, "Open in app").click();
  await button(other, "Open in Cursor").waitFor();
  assert.equal(page.url(), url);
  assert.equal(visits.length, 1);
  assert.equal(await other.locator(".pt-main").getAttribute("aria-expanded"), "true");
  assert.deepEqual(launches, []);
  await launched(() => button(other, "Open in Cursor").click(), cursor + encodeURIComponent(draft), true);
  assert.equal(page.url(), url);
  assert.equal(await page.evaluate(() => sessionStorage.getItem("promptto.pending")), null);
  assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["cursor"]);
  assert.deepEqual(requests, [[resolver, first], [resolver, first]]);
  for (const [href, referrer] of visits) {
    const params = new URLSearchParams(new URL(href).hash.slice(1));
    assert.equal(referrer, first);
    assert.deepEqual([...params.keys()], ["token", "apps", "app"]);
    assert.match(params.get("token"), /^[a-f0-9-]{36}$/);
    assert.ok(!decodeURIComponent(href).includes(draft));
    assert.ok(!href.includes("private"));
  }
  await page.reload();
  await launched(() => button(sample, "Open in Cursor").click(), cursor + "Explain%20this%20project%20to%20me.");
  await menu("Copy prompt");
  assert.deepEqual(copies, ["Explain this project to me."]);
  assert.equal(visits.length, 2);
  await page.goBack();
  assert.equal(page.url(), "https://previous.test/");

  // Direct visits see and reset the same preference that publishers use.
  await page.goto(resolver);
  await button(sample, "Open in Cursor").waitFor();
  await page.evaluate(() => localStorage.setItem("unrelated", "keep"));
  await button(page, "Reset preference").click();
  await page.getByText("Preference reset.", { exact: true }).waitFor();
  assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["keep"]);
  await page.goto(first);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await button(other, "Open in app").click();
  await button(other, "Open in ChatGPT").waitFor();
  await page.keyboard.press("Escape");
  assert.ok(await other.locator(".pt-main").evaluate(el => el.matches(":focus")));

  // First ChatGPT click launches before navigation, then the return only saves.
  await launched(() => menu("Open in ChatGPT"), "codex://threads/new?prompt=Explain%20this%20project%20to%20me.", true);
  await launched(() => button(other, "Open in ChatGPT").click(), "codex://threads/new?prompt=" + encodeURIComponent(draft));
  assert.equal(active.at(-1), true);

  // Explicit choices skip the read. A new publisher can use the shared default.
  // WebKit can initialize a document twice for one cross-site navigation.
  const trips = () => new Set(visits.map(([url]) => url)).size;
  const before = trips();
  await page.goto("https://one.test/docs?secret=1#anchor");
  await launched(() => menu("Open in Claude"), claude + "Hello", true);
  assert.equal(trips(), before + 1);
  assert.equal(visits.at(-1)[1], "https://one.test/");
  await page.goto("https://two.test/");
  await launched(() => button(sample, "Open in app").click(), claude + "Hello");
  await launched(() => menu("Open in Cursor"), cursor + "Hello", true);
  await page.goto("https://one.test/limited");
  await launched(() => button(sample, "Open in app").click(), cursor + "Hello");
  await page.goto("https://three.test/");
  await launched(() => menu("Open in Claude"), claude + "Hello", true);
  await page.goto("https://four.test/limited");
  await button(sample, "Open in app").click();
  await button(sample, "Open in Cursor").waitFor();
  assert.deepEqual(await sample.locator(".pt-panel button").allTextContents(), ["Open in Cursor", "Copy prompt"]);

  // The pending selection must never launch a different prompt on return.
  const count = launches.length;
  await page.goto("https://five.test/");
  await context.route(hosted, route => { changed = true; return route.fallback(); }, { times: 1 });
  await menu("More apps");
  await button(sample, "Open in v0").click();
  await page.getByText("Changed", { exact: false }).first().waitFor();
  await page.waitForFunction(() => !sessionStorage.getItem("promptto.pending"));
  assert.equal(launches.length, count);
  assert.equal(await page.evaluate(() => localStorage.length), 0);
  changed = false;

  // Overflow choices and remembered web apps use a referrer-free link.
  await page.goto("https://six.test/");
  await menu("More apps");
  await button(sample, "Open in v0").click();
  await page.waitForURL("https://v0.app/**");
  await page.goto("https://seven.test/");
  await button(sample, "Open in app").click();
  await page.waitForURL("https://v0.app/**");
  assert.deepEqual(web, Array(2).fill(["https://v0.app/?q=Hello", undefined]));

  // A return cannot override an explicit choice, even with another allowed app.
  await page.goto("https://mismatch.test/");
  await context.route("https://mismatch.test/promptto-return.html", route =>
    route.fulfill({ contentType: "text/html", body: readFileSync("dist/promptto-return.html", "utf8")
      .replace("...pending, result", '...pending, result: "claude"') }));
  const returned = page.waitForEvent("framenavigated", frame => frame.url().includes("promptto-return.html"));
  await menu("More apps");
  await button(sample, "Open in v0").click();
  await returned;
  await page.waitForURL("https://mismatch.test/");
  await page.waitForFunction(() => !sessionStorage.getItem("promptto.pending"));
  assert.equal(launches.length, count);
  assert.equal(await page.evaluate(() => localStorage.length), 0);

  // Back from a failed resolver must leave a usable local menu.
  await page.goto("https://offline.test/");
  await context.route(hosted, route => route.fulfill({ contentType: "text/html",
    body: "<script>history.back()</script>" }), { times: 1 });
  await button(sample, "Open in app").click();
  await button(sample, "Open in Cursor").waitFor();
  const interrupted = trips();
  await launched(() => button(sample, "Open in Cursor").click(), cursor + "Hello");
  assert.equal(trips(), interrupted);

  // The demo writes the shared choice directly. Web links are intercepted above.
  await page.goto(hosted);
  await button(sample, "Open in v0").waitFor();
  await button(page, "Reset preference").click();
  await button(sample, "Open in app").waitFor();
  const direct = requests.length;
  const sampleText = await sample.evaluate(el => el.firstChild.textContent);
  await menu("More apps");
  await button(sample, "Open in v0").click();
  await page.waitForURL("https://v0.app/**");
  assert.equal(requests.length, direct);
  assert.deepEqual(web.at(-1), ["https://v0.app/?q=" + encodeURIComponent(sampleText), undefined]);
  await page.goto("https://new-site.test/");
  await button(sample, "Open in app").click();
  await page.waitForURL("https://v0.app/**");
  assert.deepEqual(web.at(-1), ["https://v0.app/?q=Hello", undefined]);

  const previous = visits.length;
  await page.addInitScript(() => {
    for (const key of ["sessionStorage", "localStorage"]) {
      Object.defineProperty(window, key, { get() { throw Error("denied"); } });
    }
  });
  await page.goto("https://eight.test/");
  await button(sample, "Open in app").click();
  await launched(() => button(sample, "Open in Cursor").click(), cursor + "Hello");
  await launched(() => button(sample, "Open in Cursor").click(), cursor + "Hello");
  assert.equal(visits.length, previous);
  assert.equal(pages, 0);

  // Storage may become unavailable while the reader is away from the publisher.
  await page.goto("https://eight.test/promptto-return.html");
  await page.getByText("Use Back to return to your prompt.").waitFor();
});
