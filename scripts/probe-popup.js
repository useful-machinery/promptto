// Standalone browser experiment. No installed assistant or real prompt is used.
import { chromium, firefox, webkit } from "playwright-core";
import assert from "node:assert/strict";

const resolver = "https://preferences.test";
const publishers = ["https://one.test", "https://two.test"];
const apps = ["chatgpt", "cursor"];
const publisher = `
<meta name="referrer" content="no-referrer">
<button id="open">Open in app</button>
<button id="switch">Cursor</button>
<button id="direct">Direct control</button>
<script>
const endpoint = "${resolver}";
const providers = ${JSON.stringify(apps)};
let child, explicit;
window.events = [];
function record(action) {
  events.push([action, navigator.userActivation?.isActive]);
}
function launch(id) {
  record("attempt " + id);
  console.log("events=" + JSON.stringify(events));
  // Deliberately unregistered scheme. A navigation request is not a successful launch.
  location.assign("promptto-test-unregistered://" + id + "?prompt=synthetic");
}
document.querySelector("#direct").onclick = () => launch("chatgpt");
for (const id of ["open", "switch"]) {
  document.querySelector("#" + id).onclick = () => {
    explicit = id === "switch" ? "cursor" : null;
    record("click");
    child = window.open(endpoint, "_blank", "popup,width=420,height=500");
    record(child ? "opened" : "blocked");
    setTimeout(() => record("next tick"), 0);
  };
}
onmessage = e => {
  if (!child || e.source !== child || e.origin !== endpoint) return;
  if (e.data === "ready") {
    child.postMessage({ explicit }, endpoint);
  } else if (providers.includes(e.data) && (!explicit || e.data === explicit)) {
    record("reply");
    child.close();
    child = null;
    launch(e.data);
  }
};
</script>`;
const picker = `
<button hidden>ChatGPT</button>
<script>
if (opener) {
  const origins = ${JSON.stringify(publishers)};
  onmessage = e => {
    if (!origins.includes(e.origin) || e.source !== opener) return;
    const reply = id => {
      localStorage.setItem("app", id);
      opener.postMessage(id, e.origin);
    };
    const id = e.data.explicit || localStorage.getItem("app");
    if (id) return reply(id);
    const button = document.querySelector("button");
    button.hidden = false;
    button.onclick = () => reply("chatgpt");
  };
  // Only the constant readiness signal is public. All data messages use exact origins.
  opener.postMessage("ready", "*");
}
</script>`;

for (const engine of [chromium, firefox, webkit]) {
  if (process.argv.length > 2 && !process.argv.includes(engine.name())) continue;
  let context;
  try {
    context = await engine.launchPersistentContext("", engine === chromium ? { channel: "chrome", ignoreDefaultArgs: ["--disable-popup-blocking"] } : {});
    console.log(engine.name(), context.browser()?.version());
    context.setDefaultTimeout(5000);
    const page = await context.newPage();

    page.on("pageerror", err => console.log("page error:", err.message));
    if (engine === chromium) {
      const session = await context.newCDPSession(page);
      await session.send("Page.enable");
      await session.send("Log.enable");
      session.on("Log.entryAdded", ({entry}) => console.log("chrome:", entry.text));
      session.on("Page.frameRequestedNavigation", e => console.log("request:", e.url));
    }
    const requests = [];
    await context.route("**/*", route => {
      const request = route.request();
      const origin = new URL(request.url()).origin;
      requests.push([request.url(), request.headers().referer]);
      if (![...publishers, resolver].includes(origin)) return route.abort();
      return route.fulfill({contentType: "text/html", body: origin === resolver ? picker : publisher});
    });
    for (const [site, action, expected] of [
      [0, "direct", "chatgpt"], [0, "first", "chatgpt"], [1, "return", "chatgpt"],
      [1, "switch", "cursor"], [0, "return", "cursor"]
    ]) {
      await page.goto(publishers[site]);
      const button = ["first","return"].includes(action) ? "open" : action;
      const popup = action === "first" && page.waitForEvent("popup");
      const attempt = page.waitForEvent("console", msg => msg.text().startsWith("events="));
      const box = await page.locator("#" + button).boundingBox();
      // Avoid locator.click() automation reactivating the publisher after window.open().
      await page.mouse.click(box.x + 5, box.y + 5);
      if (popup) await (await popup).click("button");
      const events = JSON.parse((await attempt).text().slice(7));
      console.log(site, action, events.map(([event, active]) => event + "=" + active).join(", "));
      assert.equal(events.at(-1)[0], "attempt " + expected);
      await page.waitForTimeout(250);
    }
    const visits = requests.filter(([url]) => url.startsWith(resolver));
    assert.deepEqual(visits, Array(4).fill([resolver + "/", undefined]));
    console.log("4 clean resolver visits");
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  } finally {
    await context?.close();
  }
}
