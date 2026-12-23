import { canPreview } from "./providers.js";
import { createPreference, formatDraft, listProviders, resolveHandoff, type Target, type ProviderId } from "./core.js";

function readDraft(host: HTMLElement, controls: HTMLElement) {
  const invalid = new Error("Use one text prompt or one read-only textarea and at most one reference.");
  let text: string | undefined;
  let context: string | undefined;
  for (const node of host.childNodes) {
    if (node === controls || node.nodeType === Node.COMMENT_NODE) continue;
    if (node instanceof HTMLAnchorElement && node.hasAttribute("data-context")) {
      const href = node.getAttribute("href");
      if (context !== undefined || !href || node.childElementCount || node.innerText !== href) {
        throw new Error("Show one reference labeled with its full URL.");
      }
      context = href;
      continue;
    }
    if (node instanceof Text && !node.data.trim()) continue;
    if (text !== undefined) throw invalid;
    if (node instanceof Text) text = node.data;
    else if (node instanceof HTMLTextAreaElement && node.readOnly) text = node.value;
    else throw invalid;
  }
  if (text === undefined) throw invalid;
  return { text, context, draft: formatDraft(text, context) };
}

function resolverUrl(value: string, source: ReturnType<typeof readDraft>) {
  const url = new URL(value);
  const local = ["127.0.0.1", "localhost", "[::1]"].includes(url.hostname);
  if (!(url.protocol === "https:" || (local && url.protocol === "http:")) ||
      url.username || url.password || url.search || url.hash) {
    throw new Error("Use a resolver HTTPS URL without credentials, query or fragment.");
  }
  const encode = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g,
    c => "%" + c.charCodeAt(0).toString(16).toUpperCase());
  url.hash = "prompt=" + encode(source.text.replace(/\r\n?/g, "\n")) +
    (source.context ? "&context=" + encode(source.context) : "");
  return url.href;
}

const live = createPreference(() => localStorage);
const preview = createPreference(() => localStorage, "promptto.preview.provider");
const changes = new EventTarget();

function button(label: string, action: () => void, className = "") {
  const el = document.createElement("button");
  el.type = "button";
  el.className = className;
  el.textContent = label;
  el.onclick = action;
  return el;
}

class PromptTo extends HTMLElement {
  #controls = document.createElement("div");
  #main = button("Copy prompt", () => this.#write(), "pt-main");
  #toggle = button("▾", () => this.#toggleChoices(), "pt-toggle");
  #panel = document.createElement("div");
  #status = document.createElement("div");
  #version = 0;
  #targets: Partial<Record<ProviderId, Target>> = {};
  #observer = new MutationObserver(records => {
    if (records.some(record => !this.#controls.contains(record.target))) this.#refresh();
  });

  constructor() {
    super();
    this.#controls.className = "promptto-controls";
    this.#status.setAttribute("role", "status");
    this.#toggle.setAttribute("aria-label", "Choose assistant");
    this.#panel.className = "pt-panel";
    this.#controls.append(this.#main, this.#toggle, this.#panel, this.#status);
    this.#controls.onkeydown = e => {
      if (e.key === "Escape" && !this.#panel.hidden) {
        e.preventDefault();
        this.#close(true);
      }
    };
  }

  #outside = (e: Event) => {
    if (!e.composedPath().includes(this.#controls)) this.#close(false);
  };

  #close(focus: boolean) {
    document.removeEventListener("pointerdown", this.#outside, true);
    document.removeEventListener("focusin", this.#outside, true);
    this.#panel.hidden = true;
    this.#panel.replaceChildren();
    this.#toggle.setAttribute("aria-expanded", "false");
    if (focus) this.#toggle.focus();
  }

  get providers() { return listProviders(this.getAttribute("clients")); }
  get #preview() { return this.hasAttribute("preview"); }
  get #preference() { return this.#preview ? preview : live; }

  set targets(value: Partial<Record<ProviderId, Target>>) {
    this.#targets = { ...value };
    if (this.isConnected) this.#refresh();
  }

  connectedCallback() {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", this.#mount, { once: true });
    } else this.#mount();
  }

  disconnectedCallback() {
    this.#version++;
    this.#close(false);
    document.removeEventListener("DOMContentLoaded", this.#mount);
    this.#observer.disconnect();
    changes.removeEventListener("change", this.#refresh);
    window.removeEventListener("storage", this.#refresh);
  }

  #mount = () => {
    this.append(this.#controls);
    changes.addEventListener("change", this.#refresh);
    window.addEventListener("storage", this.#refresh);
    this.#observer.observe(this, {
      childList: true, characterData: true, subtree: true,
      attributes: true, attributeFilter: ["readonly", "data-context", "href", "clients", "preview", "resolver"]
    });
    this.#refresh();
  };

  #read() {
    const source = readDraft(this, this.#controls);
    const clients = this.getAttribute("clients");
    const endpoint = this.getAttribute("resolver");
    if (endpoint !== null) {
      const choices = canPreview(source.draft) ? this.providers.map(p => ({ ...p, url: undefined })) : [];
      let resolver = choices.length ? resolverUrl(endpoint, source) : undefined;
      if (resolver && clients !== null) resolver += "&clients=" + choices.map(p => p.id).join(",");
      return { draft: source.draft, choices, resolver, saved: undefined };
    }
    const choices = this.providers.map(p => ({
      ...p,
      url: this.#preview ? undefined : resolveHandoff({
        id: p.id, target: this.#targets[p.id], clients, text: source.text, context: source.context
      })
    })).filter(p => this.#preview || p.url);
    const saved = choices.length ? this.#preference.read(clients) : undefined;
    return { draft: source.draft, choices, resolver: undefined, saved: choices.find(p => p.id === saved?.id) };
  }

  #refresh = () => {
    this.#version++;
    if (this.#controls.parentNode !== this) this.append(this.#controls);
    this.#close(false);
    this.#status.textContent = "";
    try {
      const state = this.#read();
      const saved = state.saved;
      this.#main.hidden = false;
      this.#main.textContent = state.resolver ? "Open in app" : saved ? "Open in " + saved.name : "Copy prompt";
      this.#main.onclick = state.resolver ? () => this.#route() : saved ? () => this.#choose(saved.id) : () => this.#write();
      this.#main.classList.toggle("pt-split", !!state.choices.length);
      this.#toggle.hidden = !state.choices.length;
      this.#toggle.setAttribute("aria-label", saved ? "Change assistant" : "Choose assistant");
      return state;
    } catch (error) {
      this.#main.hidden = this.#toggle.hidden = true;
      this.#status.textContent = error instanceof Error ? error.message : "Invalid prompt.";
    }
  };

  #toggleChoices() {
    if (this.#toggle.getAttribute("aria-expanded") === "true") {
      this.#close(true);
      return;
    }
    const state = this.#refresh();
    if (!state?.choices.length) return;
    for (const p of state.choices) {
      if (p.id !== state.saved?.id) {
        this.#panel.append(button("Open in " + p.name, () => {
          if (state.resolver) this.#route(p.id);
          else this.#choose(p.id);
        }));
      }
    }
    if (state.resolver) {
      this.#panel.append(document.createElement("hr"), button("Copy prompt", () => this.#write()));
    } else if (state.saved) {
      this.#panel.append(button("Copy prompt", () => {
        this.#save(null);
        this.#main.focus();
        this.#write();
      }));
    }
    this.#panel.hidden = false;
    this.#toggle.setAttribute("aria-expanded", "true");
    document.addEventListener("pointerdown", this.#outside, true);
    document.addEventListener("focusin", this.#outside, true);
    this.#panel.querySelector("button")?.focus();
  }

  #route(id?: ProviderId) {
    const state = this.#refresh();
    if (!state?.resolver || (id && !state.choices.some(p => p.id === id))) return;
    this.#main.focus();
    window.location.assign(state.resolver + (id ? "&provider=" + id : ""));
  }

  #save(id: ProviderId | null) {
    const stored = this.#preference.save(id);
    changes.dispatchEvent(new Event("change"));
    if (!stored) this.#status.textContent = "Remembered for this page only.";
  }

  #choose(id: ProviderId) {
    const state = this.#refresh();
    const choice = state?.choices.find(p => p.id === id);
    if (!state || !choice) return;
    if (state.resolver) return;
    if (state.saved?.id !== id) this.#save(id);
    this.#main.focus();
    if (this.#preview) {
      const event = new CustomEvent("promptto-preview", {
        cancelable: true, detail: { id, draft: state.draft }
      });
      this.#status.textContent += this.dispatchEvent(event)
        ? " " + choice.name + " selected. Demo only."
        : " Didn’t open? Copy prompt.";
    } else if (choice.url) {
      this.#status.textContent += " Didn’t open? Copy prompt.";
      window.location.assign(choice.url);
    }
  }

  async #write() {
    if (this.#toggle.getAttribute("aria-expanded") === "true") this.#close(true);
    const version = ++this.#version;
    let text;
    try {
      text = readDraft(this, this.#controls).draft;
    } catch {
      this.#refresh();
      return;
    }
    this.#status.textContent = "";
    try {
      await navigator.clipboard.writeText(text);
      if (version === this.#version) this.#status.textContent = "Prompt copied.";
    } catch {
      if (version === this.#version) {
        this.#status.textContent = "Select the draft above and copy manually.";
      }
    }
  }
}

if (!customElements.get("prompt-to")) {
  const style = document.createElement("style");
  style.textContent = `
    .promptto-controls {
      --pt-accent: var(--promptto-accent, #176356);
      margin-top: .9em; font-size: .92em;
    }
    .promptto-controls button {
      font: inherit; font-weight: 550; cursor: pointer; padding: .52em .9em;
      background: var(--pt-accent); color: var(--promptto-on-accent, white);
      border: 0; border-radius: .55em;
    }
    .promptto-controls button:hover { filter: brightness(1.15) }
    .promptto-controls .pt-split { border-radius: .55em 0 0 .55em }
    .promptto-controls .pt-toggle {
      border-radius: 0 .55em .55em 0; border-left: 1px solid #ffffff55; padding-inline: .8em;
    }
    .promptto-controls .pt-panel {
      margin-top: .45em; padding: .4em; width: fit-content; max-width: 100%;
      box-sizing: border-box; border: 1px solid #8885; border-radius: .65em;
    }
    .promptto-controls .pt-panel hr { border: 0; border-top: 1px solid #8885; margin: .25em }
    .promptto-controls .pt-panel button {
      background: transparent; color: inherit; text-align: left; padding: .45em .7em;
    }
    .promptto-controls .pt-panel button:hover { background: #8882 }
    .promptto-controls [aria-expanded=true] + .pt-panel button { display: block; width: 100% }
    .promptto-controls [role=status]:not(:empty) { margin-top: .6em; font-size: .93em }
    .promptto-controls :focus-visible { outline: 2px solid var(--pt-accent); outline-offset: 2px }
  `;
  document.head.append(style);
  customElements.define("prompt-to", PromptTo);
}
