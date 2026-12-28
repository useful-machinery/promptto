import test from "node:test";
import assert from "node:assert/strict";
import { createPreference } from "../dist/preference.js";
import { listProviders, resolveHandoff } from "../dist/providers.js";

const request = { id: "chatgpt", text: "C++ & 50% #1\r\n東京 🚀 &send=1\nhttps://example.org/?a=1&b=%20#ref" };

test("allowlists preserve first occurrence, skip unknowns and distinguish empty from missing", () => {
  assert.deepEqual(listProviders(null).map(p => p.id), "chatgpt claude cursor devin-desktop antigravity claude-code claude-cowork copilot goose vscode zed v0 t3 scira perplexity grok aistudio devin".split(" "));
  assert.deepEqual(listProviders(" cursor\t__proto__ codex chatgpt unknown cursor "), [
    { id: "cursor", name: "Cursor" }, { id: "chatgpt", name: "ChatGPT" }
  ]);
  assert.deepEqual(listProviders("  "), []);
  listProviders()[0].name = "other";
  assert.equal(listProviders()[0].name, "ChatGPT");
});

test("rejects unsupported launch options", () => {
  assert.throws(() => resolveHandoff({ ...request, send: true }), /Unsupported/);
  assert.throws(() => resolveHandoff({ ...request, context: "https://example.org" }), /Unsupported/);
});

test("desktop adapters encode one exact argument without submitting or changing existing escapes", () => {
  const expected = "C++ & 50% #1\n東京 🚀 &send=1\nhttps://example.org/?a=1&b=%20#ref";
  for (const [id, prefix] of [
    ["chatgpt", "codex://threads/new?prompt="],
    ["claude", "claude://claude.ai/new?q="],
    ["cursor", "cursor://anysphere.cursor-deeplink/prompt?text="],
    ["devin-desktop", "devin://cascade?prompt="],
    ["antigravity", "antigravity://open?prompt="],
    ["claude-code", "claude://code/new?q="],
    ["claude-cowork", "claude://cowork/new?q="],
    ["copilot", "ghapp://session/new?prompt="],
    ["goose", "goose://new-session?prompt="],
    ["zed", "zed://agent?prompt="]]) {
    const encoded = encodeURIComponent(expected);
    assert.equal(resolveHandoff({ ...request, id }), prefix + encoded);
  }
});

test("VS Code decodes the query before Copilot reads a single prompt", () => {
  const link = resolveHandoff({ ...request, id: "vscode" });
  assert.ok(link.startsWith("vscode://GitHub.Copilot-Chat/chat?prompt="));
  const params = new URLSearchParams(decodeURIComponent(new URL(link).search.slice(1)));
  assert.deepEqual([...params], [["prompt", request.text.replace("\r\n", "\n")]]);
  assert.equal(resolveHandoff({ id: "vscode", text: "+".repeat(900) }), undefined);
});

test("allowlists and draft limits apply without client detection", () => {
  const atLimit = { id: "cursor", text: " ".repeat(1365) + "x" };
  assert.ok(resolveHandoff(atLimit));
  assert.equal(resolveHandoff({ ...atLimit, text: atLimit.text + "x" }), undefined);
  for (const change of [
    { clients: "" }, { clients: "cursor" }, { id: "codex" }, { id: "constructor" },
    { text: "  /run" }, { text: "hello\n /run" }, { text: "use @plugin" }
  ]) assert.equal(resolveHandoff({ ...request, ...change }), undefined);
});

test("retired Codex preferences migrate to ChatGPT without bypassing allowlists", () => {
  const storage = new Map([["app", "codex"]]);
  const preference = createPreference(() => ({
    getItem: key => storage.get(key),
    setItem: (key, value) => storage.set(key, value)
  }), "app");
  assert.equal(preference.read("claude cursor"), undefined);
  assert.equal(storage.get("app"), "chatgpt");
  assert.equal(preference.read().name, "ChatGPT");
  assert.deepEqual(listProviders("codex"), []);
  assert.throws(() => preference.save("codex"), /Unknown provider/);
});

test("web deep links encode the complete draft as a single parameter", () => {
  for (const [id, prefix] of Object.entries({
    v0: "https://v0.app/?q=", t3: "https://t3.chat/new?q=", scira: "https://scira.ai/?q=",
    perplexity: "https://www.perplexity.ai/search?q=", grok: "https://grok.com/?q=",
    aistudio: "https://aistudio.google.com/prompts/new_chat?prompt=", devin: "https://app.devin.ai/?prompt="
  })) {
    const draft = request.text.replace("\r\n", "\n");
    const link = resolveHandoff({ ...request, id });
    assert.equal(link, prefix + encodeURIComponent(draft));
    assert.deepEqual([...new URL(link).searchParams.values()], [draft]);
    assert.equal(resolveHandoff({ id, text: "/run" }), undefined);
  }
});
