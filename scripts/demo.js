import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import gifenc from "gifenc";
import { chromium } from "playwright-core";
import { PNG } from "pngjs";
import { buildSite } from "./resolver.js";

const { html } = await buildSite();
assert.ok(html.includes("window.location.assign("), "Native launch interception needs updating");
const browser = await chromium.launch({ channel: "chrome" });
try {
  // Run a local copy with the native launch intercepted, including on the second click.
  const page = await browser.newPage({ viewport: { width: 800, height: 520 }, bypassCSP: true });
  page.setDefaultTimeout(4000);
  await page.route("**/*", route => route.request().url() === "https://demo.test/"
    ? route.fulfill({ contentType: "text/html", body: html.replaceAll("window.location.assign(", "window.showDraft(") })
    : route.abort());
  await page.goto("https://demo.test/");
  await page.addStyleTag({ content: `
    header, main > :not(.example), footer { display:none }
    .example { min-height:100vh }
    #pointer { position:fixed; pointer-events:none; z-index:2000; filter:drop-shadow(0 1px 1px #0005) }
    #preview { position:fixed; inset:0; background:#faf9f5; color:#302f2b; place-content:center }
    #preview:not([hidden]) { display:grid }
    #preview h3 { display:flex; align-items:center; justify-content:center; gap:12px;
      font:46px/1 Georgia,serif; letter-spacing:-.045em; margin:0 0 30px }
    #preview svg { width:42px; color:#d97757 }
    #compose { background:white; border:1px solid #deddd6; border-radius:22px; width:620px;
      padding:21px 22px 15px; box-shadow:0 4px 14px #3927130a; font:20px/1.5 Arial,sans-serif }
    #compose span { border-right:2px solid #302f2b; padding-right:2px }
    #compose div { display:flex; justify-content:space-between; align-items:center; margin-top:38px }
    #compose b { color:white; background:#c96442; border-radius:11px; width:36px; text-align:center }
  ` });
  await page.evaluate(() => {
    document.body.insertAdjacentHTML("beforeend", `
      <svg id="pointer" width="24" height="30" viewBox="0 0 24 30">
        <path d="M2 2 L2 23 L8 17 L13 28 L18 26 L13 15 L22 15 Z" stroke="white" stroke-width="2" stroke-linejoin="round"/>
      </svg>
      <section id="preview" hidden>
        <h3>Claude</h3>
        <div id="compose"><span></span><div>＋<b>↑</b></div></div>
      </section>`);
    const preview = document.querySelector("#preview");
    const claude = [...document.querySelectorAll("#logos span")].find(el => el.textContent === "Claude");
    preview.querySelector("h3").prepend(claude.querySelector("svg").cloneNode(true));
    window.showDraft = link => {
      if (!link.startsWith("claude://claude.ai/new?q=")) throw Error(link);
      preview.querySelector("span").textContent = new URL(link).searchParams.get("q");
      preview.hidden = false;
    };
  });

  const gif = gifenc.GIFEncoder();
  let previous;
  async function frame(delay) {
    const png = await page.screenshot();
    const { data, width, height } = PNG.sync.read(png);
    const palette = gifenc.quantize(data, 255);
    const pixels = gifenc.applyPalette(data, palette);
    // Leave unchanged pixels transparent so moving the cursor costs very little.
    const rgba = new Uint32Array(data.buffer, data.byteOffset, pixels.length);
    if (previous) {
      for (let i = 0; i < pixels.length; i++) if (rgba[i] === previous[i]) pixels[i] = palette.length;
    }
    gif.writeFrame(pixels, width, height, { delay, dispose: 1, transparent: !!previous,
      transparentIndex: palette.length, palette: [...palette, [0, 0, 0]] });
    previous = rgba;
  }

  const pointer = page.locator("#pointer");
  let x = 600, y = 410;
  async function move(left, top) {
    await page.mouse.move(left, top);
    await pointer.evaluate((el, [x, y]) => {
      el.style.left = x + "px";
      el.style.top = y + "px";
    }, [left, top]);
  }
  async function click(selector) {
    const target = page.locator(selector);
    const box = await target.boundingBox();
    const endX = box.x + box.width * .74, endY = box.y + box.height * .63;
    for (let i = 1; i <= 9; i++) {
      const t = (1 - Math.cos(Math.PI * i / 9)) / 2;
      await move(x + (endX - x) * t, y + (endY - y) * t);
      await frame(i === 9 ? 230 : 40);
    }
    x = endX;
    y = endY;
    await page.mouse.click(x, y);
  }
  async function composer() {
    const prompt = await page.locator("prompt-to").evaluate(node => node.firstChild.textContent);
    await page.locator("#preview").waitFor();
    assert.equal(await page.locator("#compose span").textContent(), prompt);
    await pointer.evaluate(el => el.style.visibility = "hidden");
    previous = undefined;
    await frame(1550);
    previous = undefined;
    await page.locator("#preview").evaluate(el => el.hidden = true);
    await pointer.evaluate(el => el.style.visibility = "");
  }

  await move(x, y);
  await frame(950);
  await click(".pt-main");
  await frame(550);
  await click('.pt-panel button:text-is("Open in Claude")');
  await composer();
  await page.locator(".promptto-controls [role=status]:empty").waitFor({ state: "attached" });
  await frame(350);
  await click("#next");
  await frame(950);
  await click(".pt-main");
  await composer();
  gif.finish();
  await writeFile("docs/assets/demo.gif", gif.bytes());
} finally {
  await browser.close();
}
