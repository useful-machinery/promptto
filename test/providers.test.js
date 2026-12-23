import test from "node:test";
import assert from "node:assert/strict";
import { createPreference, listProviders, resolveHandoff } from "../dist/core.js";
import { previewLink, resolveVerified } from "../dist/providers.js";

const target = { os: "macos", browser: "fixture", clientVersion: "test" };
const request = { target, id: "chatgpt", text: "C++ & 50% #1\r\n東京 🚀 &send=1",
  context: "https://example.org/?a=1&b=%20#ref" };
const fixture = { ...target, id: "chatgpt", maxEncodedLength: 1024,
  testedOn: "2026-12-21", evidence: "synthetic only" };

test("allowlists preserve first occurrence, skip unknowns and distinguish empty from missing", () => {
  assert.deepEqual(listProviders(null).map(p => p.id), "chatgpt claude cursor devin-desktop v0 t3 scira perplexity grok aistudio devin".split(" "));
  assert.deepEqual(listProviders(" cursor\t__proto__ codex chatgpt unknown cursor "), [
    { id: "cursor", name: "Cursor" }, { id: "chatgpt", name: "ChatGPT" }
  ]);
  assert.deepEqual(listProviders("  "), []);
  listProviders()[0].name = "other";
  assert.equal(listProviders()[0].name, "ChatGPT");
});

test("bundled registry has no evidence for synthetic targets and rejects launch options", () => {
  for (const { id } of listProviders()) assert.equal(resolveHandoff({ ...request, id }), undefined);
  assert.throws(() => resolveHandoff({ ...request, send: true }), /Unsupported/);
  assert.throws(() => resolveHandoff({ ...request, context: "/local" }), /HTTPS/);
});

test("fixture adapters encode one exact argument without submitting or changing existing escapes", () => {
  const expected = "C++ & 50% #1\n東京 🚀 &send=1\n\nContext: " + request.context;
  for (const [id, prefix] of [
    ["chatgpt", "codex://threads/new?prompt="],
    ["claude", "claude://new?surface=chat&q="],
    ["cursor", "cursor://anysphere.cursor-deeplink/prompt?text="],
    ["devin-desktop", "devin://cascade?prompt="]]) {
    const encoded = encodeURIComponent(expected);
    const row = { ...fixture, id, maxEncodedLength: encoded.length };
    assert.equal(resolveVerified({ ...request, id }, [row]), prefix + encoded);
    assert.equal(resolveVerified({ ...request, id }, [{ ...row, maxEncodedLength: encoded.length - 1 }]), undefined);
  }
});

test("unsupported targets, commands and disallowed choices never switch destinations", () => {
  for (const change of [
    { clients: "" }, { clients: "cursor" }, { id: "cursor" }, { id: "constructor" },
    { target: undefined }, { target: { ...target, os: "ios" } },
    { target: { ...target, browser: "other" } }, { target: { ...target, clientVersion: "other" } },
    { text: "  /run" }, { text: "hello\n /run" }, { text: "use @plugin" }
  ]) assert.equal(resolveVerified({ ...request, ...change }, [fixture]), undefined);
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
    const draft = request.text.replace("\r\n", "\n") + "\n\nContext: " + request.context;
    const link = previewLink(id, draft);
    assert.equal(link, prefix + encodeURIComponent(draft));
    assert.deepEqual([...new URL(link).searchParams.values()], [draft]);
    assert.equal(previewLink(id, "/run"), undefined);
    assert.equal(resolveVerified({ ...request, id }, [{ ...fixture, id }]), link);
  }
});
