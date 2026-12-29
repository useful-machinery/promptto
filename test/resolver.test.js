import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { webkit } from "playwright-core";
import { launchChrome } from "../scripts/chrome.ts";

const hosted = "https://resolver.test/";
const handler = hosted + "resolve/";
const bundle = readFileSync("dist/promptto.js", "utf8")
  .replaceAll("window.location.assign(", "window.recordLaunch(navigator.userActivation.isActive, ");
const useWebKit = process.env.PROMPTTO_WEBKIT === "1";
const button = (root, name) => root.getByRole("button", { name, exact: true });

test("domain cookie shares only an app ID across sibling sites", async t => {
  const browser = useWebKit ? await webkit.launch() : await launchChrome();
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(4000);
  await page.exposeFunction("recordLaunch", () => {});
  await page.route("**/*", route => route.fulfill(route.request().url().endsWith(".js")
    ? { contentType: "text/javascript", body: bundle }
    : { contentType: "text/html", body: `<script type="module" src="/component.js"></script>
      <prompt-to cookie-domain="example.test">Private prompt</prompt-to>` }));
  await page.goto("https://marketing.example.test/");
  await button(page, "Open in app").click();
  await button(page, "Open in Claude").click();
  const [cookie] = await page.context().cookies();
  assert.equal(cookie.domain, ".example.test");
  assert.equal(cookie.value, "claude");
  assert.equal(cookie.secure, true);
  assert.equal(cookie.sameSite, "Lax");
  await page.goto("https://docs.example.test/");
  await button(page, "Open in Claude").waitFor();
  await page.locator(".pt-toggle").click();
  await button(page, "Open in Cursor").click();
  await page.goto("https://marketing.example.test/");
  await button(page, "Open in Cursor").waitFor();
  await page.goto("https://other.test/");
  await button(page, "Open in app").waitFor();
  await page.goto("https://docs.example.test/");
  await page.locator("prompt-to").evaluate(el => el.resetPreference());
  assert.equal((await page.context().cookies()).length, 0);
});

test("one silent resolver handles reads and writes without leaving the publisher", async t => {
  const browser = useWebKit ? await webkit.launch() : await launchChrome();
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const launches = [];
  const frames = [];
  const trips = [];
  await page.exposeFunction("recordLaunch", (active, url) => launches.push([active, url]));
  // Simulate an explicit StorageAccessHandle independently of browser privacy settings.
  await page.addInitScript(() => {
    Object.defineProperty(document, "requestStorageAccess", { value: async options => {
      if (!options.localStorage) throw Error("Expected a localStorage request");
      const values = new Map([["promptto.provider", "claude"]]);
      window.saved = values;
      return { localStorage: {
        getItem: key => values.get(key),
        setItem: (key, value) => values.set(key, value)
      } };
    } });
  });
  await page.context().route("**/*", route => {
    const req = route.request();
    if (req.url() === handler) {
      if (req.frame() === page.mainFrame()) trips.push(req.url());
      else frames.push([req.url(), req.headers().referer]);
      return route.fulfill({ path: "dist/site/resolve/index.html" });
    }
    if (req.url().endsWith(".js")) return route.fulfill({ contentType: "text/javascript", body: bundle });
    if (req.url().startsWith("https://v0.app/")) return route.fulfill({ body: "Intercepted" });
    return route.fulfill({ contentType: "text/html", body: `<script type="module" src="/component.js"></script>
      <prompt-to resolver="${hosted}" cookie-domain="example.test" clients="claude cursor v0">Hello</prompt-to>
      <prompt-to resolver="${hosted}" clients="cursor">World</prompt-to>` });
  });
  const url = "https://docs.example.test/private?secret=1";
  await page.goto(url);
  const first = page.locator("prompt-to").first();
  const second = page.locator("prompt-to").last();
  await button(first, "Open in Claude").waitFor();
  await button(second, "Open in app").click();
  await button(second, "Open in Cursor").waitFor();
  await page.keyboard.press("Escape");
  assert.deepEqual(frames, [[handler, undefined]]);
  assert.deepEqual(await page.context().cookies(), []);
  assert.deepEqual(launches, []);
  await first.locator(".pt-toggle").click();
  await button(first, "Open in Cursor").click();
  const frame = page.frames().find(f => f.url().startsWith(hosted));
  await frame.waitForFunction(() => window.saved.get("promptto.provider") === "cursor");
  await button(second, "Open in Cursor").waitFor();
  assert.equal(page.url(), url);
  assert.deepEqual(await page.context().cookies(), []);
  assert.deepEqual(launches, [[true, "cursor://anysphere.cursor-deeplink/prompt?text=Hello"]]);
  await frame.evaluate(() => window.saved.set("promptto.provider", "claude"));
  await first.locator(".pt-main").click();
  assert.deepEqual(launches[1], launches[0], "the visible name wins during this click");
  await page.reload();
  await button(first, "Open in Claude").waitFor();
  assert.equal(await page.evaluate(() => localStorage.getItem("promptto.cache:https://resolver.test/")), "claude");
  await first.locator(".pt-toggle").click();
  const opened = page.context().waitForEvent("page");
  await button(first, "Open in v0").click();
  await (await opened).waitForURL("https://v0.app/**");
  assert.equal(page.url(), url);
  assert.deepEqual(trips, []);
  assert.deepEqual(await page.context().cookies(), []);
});

const site = "https://publisher.test/";
const template = `<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><script type="module" src="/component.js"></script>
  <input><dialog><prompt-to resolver="${hosted}" clients="claude chatgpt v0"><textarea readonly>Hello</textarea></prompt-to></dialog>
  <script>document.querySelector("dialog").showModal()</script>`;

async function publisher(t, options = {}) {
  const browser = useWebKit ? await webkit.launch() : await launchChrome();
  t.after(() => browser.close());
  const context = await browser.newContext(options.mobile ? { isMobile: true, hasTouch: true, userAgent: options.ua ?? "Mozilla/5.0 (iPhone) Mobile", viewport: { width: 390, height: 844 } } : {});
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const launches = [];
  await page.exposeFunction("recordLaunch", (_, url) => launches.push(url));
  await page.addInitScript(() => {
    window.launchCount = 0;
    const record = window.recordLaunch;
    window.recordLaunch = (...args) => { window.launchCount++; return record(...args); };
  });
  const requests = [];
  await context.route("**/*", route => {
    const req = route.request();
    if (req.url() === hosted) return route.fulfill({ path: "dist/site/index.html" });
    if (req.url() === handler) {
      requests.push([req.url(), req.headers().referer]);
      return route.fulfill({ path: "dist/site/resolve/index.html" });
    }
    if (req.url().endsWith(".js")) return route.fulfill({ contentType: "text/javascript", body: bundle });
    if (req.url().startsWith("https://v0.app/")) return route.fulfill({ body: "Intercepted" });
    return route.fulfill({ contentType: "text/html", body: template,
      headers: { "Cross-Origin-Opener-Policy": options.coop ?? "unsafe-none", "Content-Security-Policy": "frame-src 'none'" + (options.block ? "; sandbox allow-scripts allow-same-origin allow-modals" : "") } });
  });
  await page.goto(site + "?private=yes#step1");
  const initial = await page.evaluate(() => {
    document.querySelector("input").value = "unsaved";
    window.inMemory = true;
    history.pushState({ step: 2 }, "", "#step2");
    return history.length;
  });
  async function intact(step = 2) {
    assert.equal(page.url(), site + "?private=yes#step" + step);
    assert.deepEqual(await page.evaluate(() => [
      window.inMemory, document.querySelector("input").value, document.querySelector("dialog").open,
      history.length, history.state?.step
    ]), [true, "unsaved", true, initial, step === 2 ? 2 : undefined]);
  }
  return { page, context, launches, requests, intact, main: page.locator(".pt-main") };
}

test("named buttons reuse the site choice without touching the resolver or host history", async t => {
  const { page, context, launches, requests, intact, main } = await publisher(t);
  const claude = "claude://claude.ai/new?q=Hello";
  const chatgpt = "codex://threads/new?prompt=Hello";
  await main.click();
  await button(page, "Open in Claude").click();
  await page.getByText(/Opening Claude/).waitFor();
  await intact();
  assert.deepEqual(launches, [claude]);
  assert.deepEqual(requests, [[handler, undefined], [handler, undefined]]);
  const other = await context.newPage();
  await other.goto(hosted);
  assert.equal(await other.evaluate(() => localStorage.getItem("promptto.provider")), "claude");
  await other.evaluate(() => localStorage.setItem("promptto.provider", "chatgpt"));
  for (let i = 0; i < 3; i++) await main.click();
  assert.deepEqual(launches, [claude, claude, claude, claude]);
  assert.equal(requests.length, 2);
  await intact();
  await page.goBack();
  await intact(1);
  assert.equal(await page.evaluate(() => sessionStorage.length), 0);
  await page.reload();
  await main.click();
  assert.equal(requests.length, 2);
  assert.equal(launches.at(-1), claude);
  await page.locator("prompt-to").evaluate(el => el.resetPreference());
  await main.click();
  await page.getByText(/Opening ChatGPT/).waitFor();
  assert.equal(launches.at(-1), chatgpt);
  await other.evaluate(() => localStorage.setItem("promptto.provider", "cursor"));
  await page.locator("prompt-to").evaluate(el => el.resetPreference());
  await main.click();
  await button(page, "Open in Claude").waitFor();
  assert.equal(launches.length, 6, "ineligible IDs only open the chooser");
  await page.keyboard.press("Escape");
  await other.close();
  await page.waitForFunction(() => document.querySelector(".pt-panel").hidden);
  assert.equal(context.pages().length, 1);
});

test("blocked popup offers a local choice and remembers it", async t => {
  const { page, main, intact, launches, requests } = await publisher(t, { block: true });
  await main.click();
  await page.getByText(/Choose an app for this site/).waitFor();
  assert.deepEqual(launches, []);
  await button(page, "Open in ChatGPT").click();
  await page.getByText(/Opening ChatGPT/).waitFor();
  assert.equal(await main.innerText(), "Open in ChatGPT");
  await main.click();
  assert.deepEqual(launches, Array(2).fill("codex://threads/new?prompt=Hello"));
  assert.deepEqual(requests, []);
  await intact();
});

test("only a fresh matching popup reply may launch an unchanged draft", async t => {
  const { page, main, launches, intact } = await publisher(t);
  // A controlled WindowProxy lets us exercise wrong-source and late replies.
  await page.evaluate(() => {
    const frame = document.createElement("iframe");
    document.body.append(frame);
    window.open = () => {
      const proxy = frame.contentWindow;
      proxy.document.createElement = () => ({ click() {} });
      proxy.postMessage = data => { window.request = data; };
      proxy.close = () => {};
      window.reply = (origin, token, same = true) => dispatchEvent(new MessageEvent("message", {
        origin, source: same ? proxy : window, data: { token, id: "claude" }
      }));
      return proxy;
    };
  });
  await main.click();
  await page.waitForFunction(() => window.request);
  await page.evaluate(() => {
    const { token } = window.request;
    window.reply("https://other.test", token);
    window.reply("https://resolver.test", "wrong");
    window.reply("https://resolver.test", token, false);
  });
  assert.deepEqual(launches, []);
  await page.evaluate(() => {
    document.querySelector("textarea").value = "Changed";
    window.reply("https://resolver.test", window.request.token);
  });
  await intact();
  assert.deepEqual(launches, []);
});

test("mobile web handoffs keep the publisher intact on selection and repeat taps", async t => {
  const { page, context, main, intact, launches, requests } = await publisher(t, { mobile: true });
  const host = page.locator("prompt-to");
  await host.evaluate(el => {
    el.removeAttribute("clients");
    el.querySelector("textarea").value = "Hello & #雪?";
  });
  assert.deepEqual(await host.evaluate(el => el.providers.map(p => p.id)),
    ["chatgpt", "claude", "v0", "t3", "scira", "perplexity", "grok", "aistudio", "devin"]);
  await main.tap();
  for (const [name, url] of [["ChatGPT", "https://chatgpt.com/"], ["Claude", "https://claude.ai/new"]]) {
    if (name === "Claude") await page.locator(".pt-toggle").tap();
    for (let i = 0; i < 3; i++) {
      const opened = context.waitForEvent("page", { timeout: 5000 });
      await button(page, "Open in " + name).tap();
      const destination = await opened;
      await destination.waitForURL(url + "?q=" + encodeURIComponent("Hello & #雪?"), { timeout: 5000 });
      await destination.close();
      assert.equal(await main.textContent(), "Open in " + name);
      await intact();
    }
  }
  assert.deepEqual(launches, []);
  assert.deepEqual(requests, []);
  await page.reload();
  await button(page, "Open in Claude").waitFor();
});

test("mobile ignores saved and explicitly listed desktop apps", async t => {
  for (const ua of ["Mozilla/5.0 (Linux; Android 14)", "Mozilla/5.0 (Macintosh; Intel Mac OS X)"]) {
    const { page, main } = await publisher(t, { mobile: true, ua });
    if (ua.includes("Macintosh")) {
      await page.addInitScript(() => Object.defineProperty(navigator, "maxTouchPoints", { value: 5 }));
    }
    await page.evaluate(() => localStorage.setItem("promptto.cache:https://resolver.test/", "cursor"));
    await page.reload();
    const host = page.locator("prompt-to");
    await host.evaluate(el => el.setAttribute("clients", "cursor claude vscode chatgpt"));
    assert.deepEqual(await host.evaluate(el => el.providers.map(p => p.id)), ["claude", "chatgpt"]);
    assert.equal(await main.textContent(), "Open in app");
    await host.evaluate(el => el.setAttribute("clients", "cursor vscode"));
    assert.equal(await main.textContent(), "Copy prompt");
  }
});

for (const coop of ["same-origin", "same-origin-allow-popups"]) {
  test("popup under COOP " + coop, async t => {
    const { page, context, main, launches, intact } = await publisher(t, { coop });
    const other = await context.newPage();
    await other.goto(hosted);
    await other.evaluate(() => localStorage.setItem("promptto.provider", "claude"));
    await other.close();
    await main.click();
    await page.locator("[role=status]:not(:empty)").waitFor({timeout:8500});
    // WebKit under Playwright can retain the channel under both policies.
    if (coop === "same-origin" && (!useWebKit || !launches.length)) {
      await page.getByText(/Choose an app for this site/).waitFor({ timeout: 8500 });
      assert.deepEqual(launches, []);
    } else {
      await page.getByText(/Opening Claude/).waitFor();
      assert.equal(launches.length, 1);
    }
    await intact();
  });
}

test("a pending popup cannot launch after a client-side route change", async t => {
  const { page, context, main, launches } = await publisher(t);
  await context.route(handler, async route => {
    await page.evaluate(() => history.pushState({}, "", "#new"));
    await route.fulfill({ path: "dist/site/resolve/index.html" });
  });
  const popup = context.waitForEvent("page");
  await page.locator(".pt-toggle").click();
  await button(page, "Open in Claude").click();
  const child = await popup;
  if (!child.isClosed()) await child.waitForEvent("close", { timeout: 5000 });
  assert.equal(page.url(), site + "?private=yes#new");
  assert.equal(await main.innerText(), "Open in app");
  assert.deepEqual(launches, []);
});

test("the resolver has no opener, prompt or publisher path and closing it offers a chooser", async t => {
  const { page, context, main, launches, intact } = await publisher(t);
  await context.route(handler, route => route.fulfill({ contentType: "text/html", body: "<title>Waiting</title>" }));
  const popup = context.waitForEvent("page");
  await main.click();
  const child = await popup;
  await child.waitForURL(handler + "#**");
  assert.equal(await child.evaluate(() => window.opener === null && !document.referrer), true);
  const params = new URLSearchParams(new URL(child.url()).hash.slice(1));
  assert.deepEqual([...params.keys()], ["popup", "origin"]);
  assert.equal(params.get("origin"), new URL(site).origin);
  assert.match(params.get("popup"), /^[a-f0-9-]{36}$/);
  await child.close();
  await page.getByText(/Choose an app for this site/).waitFor();
  await intact();
  assert.deepEqual(launches, []);
});

test("web apps offer a direct new-tab link when the popup spends activation", async t => {
  const { page, main, intact, context } = await publisher(t);
  await page.evaluate(() => Object.defineProperty(navigator, "userActivation", { value: { isActive: false } }));
  await page.locator(".pt-toggle").click();
  await button(page, "Open in v0").click();
  const link = page.getByRole("link", { name: "Continue to v0" });
  await link.waitFor();
  assert.equal(await link.getAttribute("target"), "_blank");
  assert.equal(await link.getAttribute("rel"), "noreferrer");
  assert.equal(await main.innerText(), "Open in v0");
  const web = context.waitForEvent("page");
  await link.click();
  await (await web).waitForURL("https://v0.app/?q=Hello");
  await intact();
});

test("the published snippet works with no assets on the publisher", async t => {
  const browser = useWebKit ? await webkit.launch() : await launchChrome();
  t.after(() => browser.close());
  const page = await browser.newPage();
  page.setDefaultTimeout(6000);
  const context = page.context();
  let snippet;
  const requests = [];
  await context.route("**/*", route => {
    const url = route.request().url();
    requests.push(url);
    if (url === site) return route.fulfill({ contentType: "text/html", body: snippet });
    if (url === "https://promptto.link/") return route.fulfill({ path: "dist/site/index.html" });
    if (url === "https://promptto.link/promptto.js") return route.fulfill({
      path: "dist/site/promptto.js", headers: { "Access-Control-Allow-Origin": "*" }
    });
    if (url === "https://promptto.link/resolve/") return route.fulfill({ path: "dist/site/resolve/index.html" });
    return route.abort();
  });
  await page.goto("https://promptto.link/");
  snippet = await page.locator("#code").textContent();
  await page.goto(site);
  await button(page, "Open in app").click();
  await button(page, "Open in Claude").waitFor();
  assert.equal(page.url(), site);
  assert.deepEqual(requests.filter(url => url.startsWith(site)), [site]);
  assert.ok(requests.includes("https://promptto.link/resolve/"));
});
