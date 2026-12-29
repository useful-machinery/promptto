import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { launchChrome } from "../../../scripts/chrome.ts";

export default async function smoke() {
  const executable = process.platform === "linux"
    ? execFileSync("devenv", ["shell", "--", "printenv", "PROMPTTO_CHROMIUM"], { encoding: "utf8" }).trim()
    : undefined;
  const browser = await launchChrome(executable);
  try {
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    page.setDefaultTimeout(10000);
    const errors: string[] = [];
    page.on("pageerror", error => errors.push(error.message));
    const button = (name: string) => page.getByRole("button", { name, exact: true });
    // Cloudflare can inject scripts into browser responses that fetch() never sees.
    for (const path of ["resolve/", ""]) {
      const response = await page.goto("https://promptto.link/" + path);
      assert.ok(response && (await response.body()).equals(readFileSync("dist/site/" + path + "index.html")),
        "Browser received modified HTML at /" + path);
    }
    const prompt = page.locator("prompt-to");
    const first = await prompt.innerText();
    await button("Another prompt").click();
    assert.notEqual(await prompt.innerText(), first);
    await button("Open in app").click();
    await button("Open in Claude").waitFor();
    await page.keyboard.press("Escape");
    const pending = page.waitForEvent("download");
    await page.locator("#download").click();
    const download = await pending;
    assert.equal(download.suggestedFilename(), "promptto.js");
    assert.ok(readFileSync(await download.path()).equals(readFileSync("dist/promptto.js")));

    // An empty preference opens the chooser without launching an app.
    await page.route("https://publisher.test/**", route => route.fulfill({
      contentType: "text/html", headers: { "Content-Security-Policy": "frame-src 'none'" },
      body: '<script type="module" src="https://promptto.link/promptto.js"></script>' +
        '<prompt-to resolver="https://promptto.link/">Test</prompt-to>'
    }));
    await page.goto("https://publisher.test/");
    await button("Open in app").click();
    await button("Open in Claude").waitFor();
    assert.equal(await page.getByRole("status").textContent(), "");
    assert.equal(page.url(), "https://publisher.test/");
    assert.deepEqual(errors, []);
    console.log("Verified the demo, downloads and cross-site preference.");
  } finally {
    await browser.close();
  }
  return {};
}
