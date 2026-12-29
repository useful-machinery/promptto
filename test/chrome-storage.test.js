import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import { chromium } from "playwright-core";

const resolver = "https://resolver.test/";
const handler = resolver + "resolve/";
const publisher = "https://publisher.test/";

test("Chrome recovers the shared choice with and without iframe access", async t => {
  // Playwright normally disables ThirdPartyStoragePartitioning. Keep Chrome's
  // storage defaults and use a temporary, non-incognito profile instead.
  const dir = await mkdtemp(join(tmpdir(), "promptto-storage-"));
  let context;
  t.after(async () => {
    await context?.close();
    await rm(dir, { recursive: true, force: true });
  });
  const executablePath = process.env.PROMPTTO_CHROMIUM;
  context = await chromium.launchPersistentContext(dir, {
    ...(executablePath ? { executablePath } : { channel: "chrome" }),
    ignoreDefaultArgs: true,
    args: ["--user-data-dir=" + dir, "--remote-debugging-pipe", "--headless=new",
      "--disable-background-networking", "--no-first-run", "--no-default-browser-check", "about:blank"]
  });
  context.setDefaultTimeout(8000);
  const page = await context.newPage();
  const navigations = [];
  // Only transport is intercepted. Use both shipped files and the native storage API.
  await context.route("**/*", route => {
    const req = route.request();
    if (req.isNavigationRequest()) navigations.push(req.url());
    if (req.url() === handler) return route.fulfill({ path: "dist/site/resolve/index.html" });
    if (req.url() === resolver) return route.fulfill({ path: "dist/site/index.html" });
    if (req.url() === publisher + "promptto.js") return route.fulfill({ path: "dist/promptto.js" });
    const blocked = req.url() === publisher + "?redirect";
    if (req.url() === publisher || blocked) return route.fulfill({ contentType: "text/html",
      headers: blocked ? { "Content-Security-Policy": "frame-src 'none'" } : {}, body:
      `<script type="module" src="/promptto.js"></script>
       <prompt-to resolver="${resolver}" clients="claude v0">Hello</prompt-to>` });
    if (req.url().startsWith("https://v0.app/")) return route.fulfill({ contentType: "text/html", body: "Intercepted" });
    return route.abort();
  });

  await page.goto(resolver);
  await page.evaluate(() => localStorage.setItem("promptto.provider", "claude"));
  await page.goto(publisher);
  await page.getByRole("button", { name: "Open in Claude" }).waitFor();
  const frame = page.frames().find(f => f.url().startsWith(resolver));
  assert.equal(await frame.evaluate(() => localStorage.getItem("promptto.provider")), null,
    "ordinary iframe storage must be partitioned");
  await page.locator(".pt-toggle").click();
  const web = context.waitForEvent("page");
  await page.getByRole("button", { name: "Open in v0" }).click();
  await (await web).waitForURL("https://v0.app/?q=Hello");
  assert.equal(page.url(), publisher);
  assert.deepEqual(navigations, [resolver, publisher, handler, "https://v0.app/?q=Hello"]);
  await page.goto(resolver);
  assert.equal(await page.evaluate(() => localStorage.getItem("promptto.provider")), "v0");

  for (const mode of ["silent", "blocked", "reloaded"]) {
    await page.goto(mode === "silent" ? publisher : publisher + "?redirect");
    if (mode === "silent") await page.getByRole("button", { name: "Open in v0" }).waitFor();
    await page.locator("prompt-to").evaluate(el => el.resetPreference());
    if (mode === "reloaded") await page.reload();
    navigations.length = 0;
    const current = page.url();
    const target = context.waitForEvent("page", async tab => {
      try { await tab.waitForURL("https://v0.app/?q=Hello"); return true; } catch { return false; }
    });
    await page.getByRole("button", { name: "Open in app" }).click();
    if (mode !== "silent") {
      await page.locator("[role=status]:not(:empty)").waitFor();
      if (await page.getByRole("link").count()) await page.getByRole("link", { name: "Continue to v0" }).click();
    }
    await (await target).close();
    assert.equal(page.url(), current);
    assert.equal(navigations.filter(url => url === handler).length, mode === "silent" ? 0 : 1);
  }
});
