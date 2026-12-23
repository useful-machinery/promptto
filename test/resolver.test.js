import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { chromium } from "playwright-core";

const html = readFileSync("dist/site/index.html", "utf8");
const base = "http://127.0.0.1:8001/";

// Capture the external navigation without starting an installed app.
function captureLaunches() {
  const script = html.match(/<script>(.*?)<\/script>/s)[1];
  assert.ok(script.includes("window.location.assign("));
  const stub = script.replace("window.location.assign(", "window.launches.push(");
  const hash = s => createHash("sha256").update(s).digest("base64");
  return html.replace(hash(script), hash(stub)).replace(script, () => stub);
}

test("static resolver in Chrome", async t => {
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage({ viewport: { width: 375, height: 760 } });
  page.setDefaultTimeout(3000);
  const requests = [];
  await page.route("**/*", route => {
    const url = route.request().url();
    requests.push(url);
    if (url === base) return route.fulfill({ contentType: "text/html", body: captureLaunches() });
    if (url === "https://public.test/") return route.fulfill({ path: "dist/site/index.html" });
    if (["https://first.test/", "https://second.test/"].includes(url)) {
      return route.fulfill({ contentType: "text/html",
        body: `<a href="${base}#prompt=C++%20%26%20%3Cimg%3E&context=https%3A%2F%2Fexample.org">Open</a>` });
    }
    return route.abort();
  });
  await page.addInitScript(() => {
    window.launches = [];
    window.copies = [];
    Object.defineProperty(navigator, "clipboard", { value: {
      async writeText(value) {
        if (window.deny) throw Error();
        window.copies.push(value);
      }
    } });
  });
  const button = name => page.getByRole("button", { name });
  const draft = "C++ & <img>\n\nContext: https://example.org";
  await page.goto("https://first.test/");
  await page.getByRole("link").click();
  await button("Open in Cursor").waitFor();
  assert.equal(await page.locator("pre").textContent(), draft);
  assert.equal(await page.locator("img").count(), 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await button("Open in Cursor").click();
  assert.deepEqual(await page.evaluate(() => window.launches),
    ["cursor://anysphere.cursor-deeplink/prompt?text=" + encodeURIComponent(draft)]);
  assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["cursor"]);
  await page.goto("https://second.test/");
  await page.getByRole("link").click();
  await page.locator("#apps > .primary").waitFor();
  assert.equal(await page.getByRole("button").first().innerText(), "Open in Cursor");
  assert.deepEqual(await page.evaluate(() => window.launches), []);
  assert.deepEqual(requests, ["https://first.test/", base, "https://second.test/", base]);
  await button("Open in Codex").click();
  assert.deepEqual(await page.evaluate(() => window.launches), ["codex://new?prompt=" + encodeURIComponent(draft)]);
  await button("Copy").click();
  assert.deepEqual(await page.evaluate(() => window.copies), [draft]);
  assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["codex"]);

  await page.goto(base + "#prompt=bad&send=1");
  await page.getByText("Invalid prompt link").waitFor();
  assert.equal(await page.locator("pre").textContent(), "");
  assert.equal(await page.getByRole("button").count(), 0);
  await page.getByRole("link").click();
  await button("Open in Codex").waitFor();
  await page.addInitScript(() => Object.defineProperty(window, "localStorage", {
    get() { throw Error(); }
  }));
  await page.reload();
  await button("Open in Codex").click();
  assert.match(await page.getByRole("status").innerText(), /page only/);
  await page.goto(base + "#prompt=%2Frun");
  await page.getByText("/run").waitFor();
  assert.equal(await page.getByRole("button").count(), 1);
  await page.evaluate(() => window.deny = true);
  await button("Copy").click();
  assert.equal(await page.evaluate(() => getSelection().toString()), "/run");

  await page.goto("https://public.test/#prompt=Hello");
  await button("Copy").click();
  assert.equal(await page.getByRole("button").count(), 1);
  assert.deepEqual(await page.evaluate(() => window.copies), ["Hello"]);
});

test("split button hands off across origins and leaves Copy local", async t => {
  const browser = await chromium.launch({ channel: "chrome" });
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  const demo = "http://127.0.0.1:8000/";
  let visits = 0;
  await page.route("**/*", route => {
    const url = route.request().url();
    if (url === base) {
      visits++;
      return route.fulfill({ contentType: "text/html", body: captureLaunches() });
    }
    if (url === demo + "dist/promptto.js") return route.fulfill({ path: "dist/promptto.js" });
    if (url === demo) return route.fulfill({ path: "demo/index.html" });
    return route.abort();
  });
  await page.addInitScript(() => {
    window.launches = [];
    window.copies = [];
    Object.defineProperty(navigator, "clipboard", { value: {
      async writeText(value) { window.copies.push(value); }
    } });
  });
  const sample = page.locator("prompt-to").first();
  const choose = async name => {
    await sample.getByRole("button", { name: "Choose assistant" }).click();
    assert.deepEqual(await sample.locator(".pt-panel button").allTextContents(),
      ["Open in Codex", "Open in Cursor", "Copy prompt"]);
    await sample.getByRole("button", { name, exact: true }).click();
  };
  const arrive = async () => {
    await page.waitForURL(base + "#*");
    await page.getByRole("button", { name: "Copy prompt" }).waitFor();
    return page.evaluate(() => window.launches);
  };
  await page.goto(demo);
  await sample.getByText("Open in app").click();
  assert.deepEqual(await arrive(), []);
  await page.getByText("Open in Codex").click();
  await page.goto(demo);
  await sample.getByText("Open in app").click();
  assert.deepEqual(await arrive(), ["codex://new?prompt=Explain%20this%20project%20to%20me."]);
  await page.goto(demo);
  await choose("Open in Cursor");
  assert.deepEqual(await arrive(), ["cursor://anysphere.cursor-deeplink/prompt?text=Explain%20this%20project%20to%20me."]);
  assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["cursor"]);
  await page.reload();
  assert.deepEqual(await page.evaluate(() => window.launches), []);
  await page.goto(base + "#prompt=test&provider=codex");
  await page.getByText("test", { exact: true }).waitFor();
  assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["cursor"]);
  assert.deepEqual(await page.evaluate(() => window.launches), []);
  await page.goto(demo);
  await choose("Copy prompt");
  assert.equal(visits, 4);
  assert.deepEqual(await page.evaluate(() => window.copies), ["Explain this project to me."]);
  assert.equal(await page.evaluate(() => localStorage.length), 0);
  const other = page.locator("prompt-to").last();
  await other.locator("textarea").evaluate(el => el.value = "C++ &provider=codex #東京!");
  await other.getByText("Open in app").click();
  const draft = "C++ &provider=codex #東京!\n\nContext: https://example.org/docs/setup";
  assert.deepEqual(await arrive(), ["cursor://anysphere.cursor-deeplink/prompt?text=" + encodeURIComponent(draft)]);
  for (const opts of ["provider=unknown", "provider=cursor&provider=codex", "clients=cursor&provider=codex"]) {
    await page.goto(base + "#prompt=test&" + opts);
    await page.getByText("Invalid prompt link").waitFor();
    assert.deepEqual(await page.evaluate(() => Object.values(localStorage)), ["cursor"]);
  }
});
