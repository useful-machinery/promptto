import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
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
    await page.goto("https://promptto.link/");
    const prompt = page.locator("prompt-to");
    const first = await prompt.innerText();
    await button("Another prompt").click();
    assert.notEqual(await prompt.innerText(), first);
    await button("Open in app").click();
    await button("Open in Claude").waitFor();
    await page.keyboard.press("Escape");
    for (const [id, file] of [["download", "promptto.js"], ["return", "promptto-return.html"]]) {
      const pending = page.waitForEvent("download");
      await page.locator("#" + id).click();
      const download = await pending;
      assert.equal(download.suggestedFilename(), file);
      assert.ok(readFileSync(await download.path()).equals(readFileSync("dist/" + file)), file);
    }

    // Exercise the live resolver without launching an app or sending a prompt.
    await page.route("https://publisher.test/**", route => route.fulfill({
      contentType: "text/html", body: '<a href="https://promptto.link/">Resolve</a>'
    }));
    for (const app of ["claude", ""]) {
      const token = randomUUID();
      await page.goto("https://publisher.test/");
      await page.locator("a").evaluate((a, hash) => a.setAttribute("href", "https://promptto.link/#" + hash), new URLSearchParams({
        token, apps: "claude,cursor", app
      }).toString());
      await page.locator("a").click();
      await page.waitForURL("https://publisher.test/promptto-return.html#" + token + ":claude");
    }
    assert.deepEqual(errors, []);
    console.log("Verified the demo, downloads and cross-site preference.");
  } finally {
    await browser.close();
  }
  return {};
}
