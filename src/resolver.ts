import { createPreference } from "./preference.js";
import { listProviders, previewLink } from "./providers.js";
import { parsePromptUri } from "./protocol.js";

const preference = createPreference(() => localStorage, "promptto.resolver.preview");
const local = ["127.0.0.1", "localhost", "[::1]"].includes(location.hostname);
const heading = document.querySelector("h1")!;
const message = document.querySelector("#message")!;
const example = document.querySelector<HTMLElement>("#example")!;
const content = document.querySelector<HTMLElement>("#content")!;
const text = document.querySelector("pre")!;
const apps = document.querySelector("#apps")!;
const copy = document.querySelector<HTMLButtonElement>("#copy")!;
const feedback = document.querySelector("[role=status]")!;
const icons = {
  codex: "M5 3h14q3 0 3 3v12q0 3-3 3H5q-3 0-3-3V6q0-3 3-3ZM6 8l4 4-4 4m6 0h6",
  cursor: "M12 2 3 7v10l9 5 9-5V7ZM3 7l9 5 9-5M12 12v10M3 7l18 10"
};

function readRequest() {
  const fields: string[] = [];
  let provider: string | undefined;
  let clients: string | undefined;
  for (const field of location.hash.slice(1).split("&")) {
    if (field.startsWith("provider=")) {
      if (provider !== undefined) throw new Error();
      provider = field.slice("provider=".length);
    } else if (field.startsWith("clients=")) {
      if (clients !== undefined) throw new Error();
      clients = field.slice("clients=".length).split(",").join(" ");
      if (listProviders(clients).map(p => p.id).join(" ") !== clients || !clients) throw new Error();
    } else fields.push(field);
  }
  const choices = listProviders(clients);
  if (provider !== undefined && !choices.some(p => p.id === provider)) throw new Error();
  return { draft: parsePromptUri("promptto:?" + fields.join("&")), provider, clients, choices };
}

// Only the local demo can request a launch on arrival. A pasted link,
// reload, history traversal or fragment edit must never replace a default.
function fromDemo() {
  const navigation = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming;
  return local && window.top === window && navigation?.type === "navigate" &&
    !!document.referrer && ["http://127.0.0.1:8000", "http://localhost:8000", "http://[::1]:8000"]
      .includes(new URL(document.referrer).origin);
}

function render(auto = false) {
  apps.replaceChildren();
  content.hidden = true;
  copy.onclick = null;
  text.textContent = feedback.textContent = message.textContent = "";
  example.hidden = false;
  if (!location.hash && !location.search) {
    heading.textContent = "Open a prompt";
    message.textContent = "Follow a prompt link to open a draft in your preferred app or copy it to your clipboard.";
    return;
  }
  let request;
  try {
    if (location.search) throw new Error();
    request = readRequest();
  } catch {
    heading.textContent = "Invalid prompt link";
    message.textContent = "Ask the sender for a new link with a prompt after #prompt=.";
    return;
  }

  const { draft, provider, clients } = request;
  example.hidden = true;
  content.hidden = false;
  text.textContent = draft;
  const saved = preference.read(clients);
  const choices = local ? request.choices : [];
  const target = provider ?? saved?.id;
  let launch: (() => void) | undefined;
  choices.sort((a, b) => Number(b.id === saved?.id) - Number(a.id === saved?.id));
  for (const { id, name } of choices) {
    const link = previewLink(id, draft);
    if (!link) continue;
    const button = document.createElement("button");
    const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    icon.setAttribute("viewBox", "0 0 24 24");
    icon.setAttribute("aria-hidden", "true");
    const path = document.createElementNS(icon.namespaceURI, "path");
    path.setAttribute("d", icons[id]);
    icon.append(path);
    button.append(icon, "Open in " + name);
    button.setAttribute("aria-label", "Open in " + name);
    if (saved?.id === id) button.className = "primary";
    const open = () => {
      const stored = preference.save(id);
      for (const item of apps.children) item.classList.toggle("primary", item === button);
      feedback.textContent = (stored ? "" : "Choice saved for this page only. ") +
        "If " + name + " didn’t open, copy the prompt.";
      window.location.assign(link);
    };
    button.onclick = open;
    if (id === target) launch = open;
    apps.append(button);
  }
  heading.textContent = !apps.childElementCount ? "Your prompt" :
    saved ? "Open prompt" : "Choose an app";
  if (apps.childElementCount) {
    feedback.textContent = "This browser remembers your last app.";
  } else if (local) {
    feedback.textContent = "Use Copy for long prompts, commands or mentions.";
  }

  copy.onclick = async () => {
    const url = location.href;
    try {
      await navigator.clipboard.writeText(draft);
      if (url !== location.href) return;
      feedback.textContent = "Prompt copied.";
    } catch {
      if (url !== location.href) return;
      window.getSelection()?.selectAllChildren(text);
      feedback.textContent = "Clipboard unavailable. Copy the selected text manually.";
    }
  };
  if (auto) launch?.();
}

window.addEventListener("hashchange", () => render());
render(fromDemo());
