import { icon } from "./icons.js";
import { picker, requestProvider, returnedProvider } from "./picker.js";
import { linksForDraft } from "./providers.js";
import { createPreference, formatDraft, listProviders, type ProviderId } from "./core.js";

function readDraft(host: HTMLElement, controls: HTMLElement) {
  const invalid = new Error("Use one text prompt or one read-only textarea.");
  let text: string | undefined;
  for (const node of host.childNodes) {
    if (node === controls || node.nodeType === Node.COMMENT_NODE) continue;
    if (node instanceof Text && !node.data.trim()) continue;
    if (text !== undefined) throw invalid;
    if (node instanceof Text) text = node.data;
    else if (node instanceof HTMLTextAreaElement && node.readOnly) text = node.value;
    else throw invalid;
  }
  if (text === undefined) throw invalid;
  return formatDraft(text);
}

const live = createPreference(() => localStorage);
const preview = createPreference(() => localStorage, "promptto.preview.provider");
const changes = new EventTarget();

const visibleAppLimit = 4;
let panelId = 0;
function button(label: string, action: () => void, className = "", symbol?: Parameters<typeof icon>[0]) {
  const el = document.createElement("button");
  el.type = "button";
  el.className = className;
  if (symbol) el.append(icon(symbol));
  el.append(label);
  el.onclick = action;
  return el;
}

class PromptTo extends HTMLElement {
  #controls = document.createElement("div");
  #main = button("Copy prompt", () => this.#write(), "pt-main");
  #toggle = button("", () => this.#toggleChoices(), "pt-toggle", "down");
  #trigger = this.#toggle;
  #panel = document.createElement("div");
  #status = document.createElement("div");
  #back?: () => void;
  #version = 0;
  #pending?: AbortController;
  #interrupted?: string;
  #observer = new MutationObserver(records => {
    if (records.some(record => !this.#controls.contains(record.target))) this.#refresh();
  });

  constructor() {
    super();
    this.#controls.className = "promptto-controls";
    this.#status.setAttribute("role", "status");
    this.#toggle.setAttribute("aria-label", "Choose assistant");
    this.#panel.className = "pt-panel";
    this.#panel.hidden = true;
    this.#panel.id = "promptto-options-" + ++panelId;
    this.#panel.setAttribute("role", "group");
    this.#panel.setAttribute("aria-label", "Prompt actions");
    this.#panel.popover = "manual";
    this.#toggle.setAttribute("aria-controls", this.#panel.id);
    this.#controls.append(this.#main, this.#toggle, this.#panel, this.#status);
    this.#controls.onkeydown = e => {
      if (this.#back && (e.key === "Escape" || e.key === "ArrowLeft")) {
        e.preventDefault();
        this.#back();
        return;
      }
      if (e.key === "ArrowRight" && e.target === this.#panel.querySelector(".pt-more")) {
        e.preventDefault();
        (e.target as HTMLButtonElement).click();
        return;
      }
      if (e.key === "Escape" && !this.#panel.hidden) {
        e.preventDefault();
        this.#close(true);
        return;
      }
      const arrow = e.key === "ArrowDown" || e.key === "ArrowUp";
      if (arrow && (e.target === this.#toggle || (e.target === this.#main && this.#main.hasAttribute("aria-controls")))) {
        e.preventDefault();
        if (this.#panel.hidden) this.#toggleChoices(e.key === "ArrowUp", e.target as HTMLButtonElement);
        else this.#focusEdge(e.key === "ArrowUp");
      } else if (this.#panel.contains(e.target as Node) && (arrow || e.key === "Home" || e.key === "End")) {
        e.preventDefault();
        const items = Array.from(this.#panel.querySelectorAll("button"));
        const index = items.indexOf(e.target as HTMLButtonElement);
        const next = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 :
          (index + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length;
        items[next]?.focus();
      }
    };
  }

  #outside = (e: Event) => {
    if (!e.composedPath().includes(this.#controls)) this.#close(false);
  };

  #focusEdge(last: boolean) {
    const items = this.#panel.querySelectorAll("button");
    this.#panel.scrollTop = last ? this.#panel.scrollHeight : 0;
    items[last ? items.length - 1 : 0]?.focus({ preventScroll: true });
  }

  #position = () => {
    const panel = this.#panel;
    const rect = this.#main.getBoundingClientRect();
    const width = document.documentElement.clientWidth;
    const height = document.documentElement.clientHeight;
    if (rect.bottom < 0 || rect.top > height) return this.#close(false);
    const below = height - rect.bottom - 16;
    const above = rect.top - 16;
    const up = below < panel.scrollHeight + 2 && above > below;
    panel.style.maxHeight = Math.max(0, up ? above : below) + "px";
    panel.style.left = Math.max(8, Math.min(rect.left, width - panel.offsetWidth - 8)) + "px";
    panel.style.top = (up ? rect.top - panel.offsetHeight - 6 : rect.bottom + 6) + "px";
  };

  #close(focus: boolean) {
    this.#back = undefined;
    window.removeEventListener("resize", this.#position);
    window.removeEventListener("scroll", this.#position, true);
    if (this.#panel.isConnected && !this.#panel.hidden) this.#panel.hidePopover?.();
    document.removeEventListener("pointerdown", this.#outside, true);
    document.removeEventListener("focusin", this.#outside, true);
    this.#panel.hidden = true;
    this.#panel.replaceChildren();
    this.#toggle.setAttribute("aria-expanded", "false");
    if (this.#main.hasAttribute("aria-controls")) this.#main.setAttribute("aria-expanded", "false");
    if (focus) this.#trigger.focus();
  }

  get providers() { return listProviders(this.getAttribute("clients")); }
  get #preview() { return this.hasAttribute("preview"); }
  get #preference() { return this.#preview ? preview : live; }

  connectedCallback() {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", this.#mount, { once: true });
    } else this.#mount();
  }

  disconnectedCallback() {
    this.#pending?.abort();
    this.#version++;
    this.#close(false);
    document.removeEventListener("DOMContentLoaded", this.#mount);
    this.#observer.disconnect();
    changes.removeEventListener("change", this.#refresh);
    window.removeEventListener("pageshow", this.#resume);
    window.removeEventListener("storage", this.#refresh);
  }

  #mount = () => {
    this.append(this.#controls);
    changes.addEventListener("change", this.#refresh);
    window.addEventListener("pageshow", this.#resume);
    window.addEventListener("storage", this.#refresh);
    this.#observer.observe(this, {
      childList: true, characterData: true, subtree: true,
      attributes: true, attributeFilter: ["readonly", "clients", "preview", "resolver"]
    });
    this.#refresh();
  };

  #read() {
    const draft = readDraft(this, this.#controls);
    const clients = this.getAttribute("clients");
    const endpoint = this.getAttribute("resolver");
    const resolver = endpoint === null ? undefined : picker(endpoint);
    const choices = !resolver && this.#preview
      ? this.providers.map(p => ({ ...p, url: undefined }))
      : linksForDraft(draft, clients);
    const saved = choices.length ? (resolver?.cache ?? this.#preference).read(clients) : undefined;
    return { draft, choices, resolver: choices.length ? resolver : undefined,
      saved: choices.find(p => p.id === saved?.id) };
  }

  #refresh = () => {
    this.#pending?.abort();
    this.#version++;
    if (this.#controls.parentNode !== this) this.append(this.#controls);
    this.#close(false);
    this.#status.textContent = "";
    try {
      const state = this.#read();
      const saved = state.saved;
      this.#main.hidden = false;
      const hasApps = state.choices.length > 0;
      this.#main.replaceChildren(icon(saved?.id ?? (hasApps ? "open" : "copy")),
        saved ? "Open in " + saved.name : hasApps ? "Open in app" : "Copy prompt");
      this.#main.removeAttribute("aria-controls");
      this.#main.removeAttribute("aria-expanded");
      if (!hasApps) this.#main.onclick = () => this.#write();
      else if (saved) this.#main.onclick = state.resolver ? () => this.#route() : () => this.#choose(saved.id);
      else {
        this.#main.setAttribute("aria-controls", this.#panel.id);
        this.#main.setAttribute("aria-expanded", "false");
        this.#main.onclick = () => {
          if (state.resolver && this.#panel.hidden) this.#route();
          else this.#toggleChoices(false, this.#main);
        };
      }
      this.#main.classList.toggle("pt-split", hasApps);
      this.#toggle.hidden = !hasApps;
      this.#toggle.setAttribute("aria-label", saved ? "Change assistant" : "Choose assistant");
      return state;
    } catch (error) {
      this.#main.hidden = this.#toggle.hidden = true;
      this.#status.textContent = error instanceof Error ? error.message : "Invalid prompt.";
    }
  };

  #toggleChoices(last = false, trigger = this.#toggle) {
    if (this.#toggle.getAttribute("aria-expanded") === "true") {
      this.#close(true);
      return;
    }
    const state = this.#refresh();
    if (!state?.choices.length) return;
    this.#trigger = trigger;
    // The named main action already occupies one of the four visible app slots.
    const alternatives = state.choices.filter(p => p.id !== state.saved?.id);
    const limit = visibleAppLimit - Number(!!state.saved);
    const render = (overflow: boolean) => {
      this.#panel.replaceChildren();
      this.#panel.setAttribute("aria-label", overflow ? "More apps" : "Prompt actions");
      this.#back = overflow ? () => render(false) : undefined;
      if (this.#back) this.#panel.append(button("Back", this.#back, "pt-back", "down"));
      const items = overflow ? alternatives.slice(limit) : alternatives.slice(0, limit);
      for (const p of items) {
        this.#panel.append(button("Open in " + p.name, () => {
          if (state.resolver) this.#route(p.id);
          else this.#choose(p.id);
        }, "", p.id));
      }
      if (!overflow && alternatives.length > limit) {
        this.#panel.append(button("More apps", () => render(true), "pt-more", "down"));
      }
      if (this.#panel.childElementCount) this.#panel.append(document.createElement("hr"));
      this.#panel.append(button("Copy prompt", () => this.#write(), "", "copy"));
      if (!this.#panel.hidden) {
        this.#position();
        this.#panel.scrollTop = 0;
        this.#panel.querySelector<HTMLButtonElement>(overflow ? ".pt-back + button" : ".pt-more")?.focus();
      }
    };
    render(false);
    this.#panel.hidden = false;
    this.#panel.showPopover?.();
    this.#position();
    window.addEventListener("resize", this.#position);
    window.addEventListener("scroll", this.#position, true);
    this.#toggle.setAttribute("aria-expanded", "true");
    if (this.#main.hasAttribute("aria-controls")) this.#main.setAttribute("aria-expanded", "true");
    document.addEventListener("pointerdown", this.#outside, true);
    document.addEventListener("focusin", this.#outside, true);
    this.#focusEdge(last);
  }

  async #route(selected?: ProviderId) {
    const state = this.#refresh();
    if (!state?.resolver) return;
    const choice = selected && state.choices.find(p => p.id === selected);
    if (selected && !choice) return;
    this.#main.focus();
    if (!selected && state.saved?.url) return this.#launch(state.saved.url, state.saved.name);
    if (this.#interrupted === state.resolver.url.href) return this.#complete(state.draft, selected, true);
    // A desktop protocol handler needs the original click, before the page navigates.
    const launched = !!choice?.url && !choice.url.startsWith("https://");
    if (launched) this.#complete(state.draft, selected, false);
    const pending = this.#pending = new AbortController();
    const leaving = await requestProvider(this, state.resolver.url, state.draft,
      state.choices.map(p => p.id), selected, pending.signal, launched);
    if (!leaving && !pending.signal.aborted && !launched) this.#complete(state.draft, selected, true);
  }

  #resume = async () => {
    const state = this.#refresh();
    if (!state?.resolver) return;
    const version = this.#version;
    const result = await returnedProvider(this, state.resolver.url, state.draft);
    if (!result || version !== this.#version) return;
    // Back or a stripped referrer must not trap the reader in another round trip.
    if (result.interrupted) this.#interrupted = state.resolver.url.href;
    this.#complete(state.draft, result.id, result.local);
  };

  #complete(draft: string, id: ProviderId | undefined, local: boolean) {
    const state = this.#refresh();
    if (!state?.resolver || state.draft !== draft) return;
    this.#main.focus();
    if (!id) return this.#toggleChoices(false, this.#main);
    const choice = state.choices.find(p => p.id === id);
    if (!choice?.url) return;
    const persisted = state.resolver.cache.save(id);
    changes.dispatchEvent(new Event("change"));
    if (!persisted) this.#status.textContent = "Remembered for this page only. ";
    else if (local) this.#status.textContent = "Remembered on this site only. ";
    this.#launch(choice.url, choice.name);
  }

  #launch(url: string, name: string) {
    this.#status.textContent += "Opening " + name + "…";
    this.#clearFeedback();
    if (url.startsWith("https://")) {
      const link = document.createElement("a");
      link.rel = "noreferrer";
      link.href = url;
      link.click();
    } else {
      window.location.assign(url);
    }
  }

  #save(id: ProviderId) {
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
      this.#launch(choice.url, choice.name);
    }
  }

  #clearFeedback() {
    const version = this.#version;
    window.setTimeout(() => {
      if (version === this.#version) this.#status.textContent = "";
    }, 3000);
  }

  async #copyDraft(draft: string) {
    try {
      await navigator.clipboard.writeText(draft);
      return true;
    } catch {
      return false;
    }
  }

  async #write() {
    if (this.#toggle.getAttribute("aria-expanded") === "true") this.#close(true);
    const version = ++this.#version;
    let text;
    try {
      text = readDraft(this, this.#controls);
    } catch {
      this.#refresh();
      return;
    }
    this.#status.textContent = "";
    const success = await this.#copyDraft(text);
    if (version !== this.#version) return;
    if (success) {
      this.#status.textContent = "Prompt copied.";
      this.#clearFeedback();
    } else {
      this.#status.textContent = "Select the draft above and copy manually.";
    }
  }
}

if (!customElements.get("prompt-to")) {
  const style = document.createElement("style");
  style.textContent = `
    .promptto-controls {
      --pt-accent: var(--promptto-accent, #116151);
      --pt-radius: var(--promptto-radius, .65em);
      display: flex; align-items: stretch; flex-wrap: wrap; row-gap: .5em; margin-top: 1em;
      font-size: .92em; line-height: 1.35;
    }
    .promptto-controls [hidden] { display: none }
    .promptto-controls button {
      display: inline-flex; align-items: center; justify-content: center; gap: .55em;
      font: inherit; font-weight: 600; cursor: pointer; padding: .65em 1em;
      background: var(--pt-accent); color: var(--promptto-on-accent, white);
      border: 0; border-radius: var(--pt-radius); box-sizing: border-box;
      min-height: 2.75rem; margin: 0; overflow-wrap: anywhere;
    }
    .promptto-controls svg {
      width: 1.14em; height: 1.14em; flex: none; fill: none; stroke: currentColor;
      stroke-width: 1.8; stroke-linecap: round; stroke-linejoin: round;
    }
    .promptto-controls > button:hover { filter: brightness(1.12) }
    .promptto-controls > button:active { filter: brightness(.92) }
    .promptto-controls .pt-split { max-width: calc(100% - 2.75rem); border-start-end-radius: 0; border-end-end-radius: 0 }
    .promptto-controls .pt-toggle {
      border-start-start-radius: 0; border-end-start-radius: 0;
      border-inline-start: 1px solid #ffffff55; padding-inline: .4em; width: 2.75rem; flex: none;
    }
    .promptto-controls .pt-toggle[aria-expanded=true] svg { transform: rotate(180deg) }
    .promptto-controls .pt-panel {
      position: fixed; inset: auto; z-index: 1000; margin: 0; padding: .35em;
      width: max-content; min-width: min(13em, 100vw - 1rem); max-width: calc(100vw - 1rem);
      background: var(--promptto-surface, Canvas); color: var(--promptto-text, CanvasText);
      font: inherit; overflow: auto; box-sizing: border-box; border: 1px solid #81938d55;
      border-radius: calc(var(--pt-radius) + .18em);
      box-shadow: 0 12px 32px #082f2721, 0 2px 6px #082f2712;
    }
    .promptto-controls .pt-panel hr { border: 0; border-top: 1px solid #81938d44; margin: .25em .5em }
    .promptto-controls .pt-panel button {
      display: flex; width: 100%; background: transparent; color: inherit; font-weight: 500; gap: .8em;
      justify-content: flex-start; text-align: start; padding: .55em .75em;
    }
    .promptto-controls .pt-back svg { transform: rotate(90deg) }
    .promptto-controls .pt-more svg { transform: rotate(-90deg); order: 1; margin-inline-start: auto }
    .promptto-controls .pt-panel button:hover,
    .promptto-controls .pt-panel button:focus-visible { background: var(--promptto-hover, #81938d22) }
    .promptto-controls [role=status]:empty { position: absolute }
    .promptto-controls [role=status]:not(:empty) {
      align-self: center; padding-inline-start: .75em; font-size: .88em; overflow-wrap: anywhere;
    }
    .promptto-controls :focus-visible { outline: 2px solid var(--pt-accent); outline-offset: 2px; z-index: 1 }
    .promptto-controls .pt-panel :focus-visible { outline-offset: -2px }
  `;
  document.head.append(style);
  customElements.define("prompt-to", PromptTo);
}
