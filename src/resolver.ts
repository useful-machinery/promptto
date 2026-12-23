import { icon } from "./icons.js";
import { createPreference } from "./preference.js";
import { listProviders, type ProviderId } from "./providers.js";

const preference = createPreference(() => localStorage, "promptto.resolver.preview");
const heading = document.querySelector("h1")!;
const apps = document.querySelector("#apps")!;
const feedback = document.querySelector("[role=status]")!;
function show(allowed: ProviderId[], reply?: (id: ProviderId) => void) {
  apps.replaceChildren();
  const saved = preference.read();
  for (const { id, name } of listProviders()) {
    if (!allowed.includes(id)) continue;
    const button = document.createElement("button");
    button.append(icon(id), reply ? "Open in " + name : name);
    button.setAttribute("aria-pressed", String(saved?.id === id));
    button.onclick = () => {
      const stored = preference.save(id);
      if (reply) return reply(id);
      show(allowed);
      feedback.textContent = stored ? name + " saved." : "Storage unavailable. Choice lasts for this page.";
    };
    apps.append(button);
  }
}

const ids = listProviders().map(p => p.id);
function receive(event: MessageEvent) {
  const { origin, data, source } = event;
  if (!source || source === window || !("closed" in source) || origin === "null" ||
      data?.type !== "promptto:pick" || !Array.isArray(data.allowed)) return;
  const allowed = ids.filter(id => data.allowed.includes(id));
  if (!allowed.length || allowed.length !== data.allowed.length ||
      (data.selected !== undefined && !allowed.includes(data.selected))) return;

  window.removeEventListener("message", receive);
  // With opener detached, browsers can ignore a cross-origin window.close().
  window.addEventListener("message", ack => {
    if (ack.origin === origin && ack.source === source && ack.data === "promptto:close") window.close();
  });
  source.postMessage("promptto:ready", origin);
  const reply = (id: ProviderId) => source.postMessage({ type: "promptto:choice", id }, origin);
  const saved = preference.read();
  // Only the local pilot can change a shared default without a click here.
  const trusted = ["http://127.0.0.1:8000", "http://localhost:8000", "http://[::1]:8000"].includes(origin);
  if (data.selected && trusted) {
    preference.save(data.selected);
    return reply(data.selected);
  }
  if (!data.selected && saved && allowed.includes(saved.id)) return reply(saved.id);

  heading.textContent = "Choose an app";
  feedback.textContent = "Your choice will be shared with " + origin + ".";
  show(data.selected ? [data.selected] : allowed, reply);
}

if (window.parent !== window && location.origin === "http://127.0.0.1:8001") {
  // Demo only. Never expose reset to arbitrary publishers or a hosted resolver.
  window.addEventListener("message", event => {
    if (event.source !== window.parent || event.origin !== "http://127.0.0.1:8000" ||
        event.data !== "promptto:reset") return;
    const ok = preference.save(null);
    window.parent.postMessage(ok ? "promptto:reset-done" : "promptto:reset-failed", event.origin);
  });
} else if (window.top === window && !location.search && !location.hash) {
  show(ids);
  window.addEventListener("message", receive);
} else {
  heading.textContent = "Use Open in app";
  feedback.textContent = "Return to the page with your prompt to choose an app.";
}
