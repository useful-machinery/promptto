import test from "node:test";
import assert from "node:assert/strict";
import { listProviders, resolveHandoff } from "../dist/core.js";
import { resolveVerified } from "../dist/providers.js";

const target = { os: "macos", browser: "fixture", clientVersion: "test" };
const request = { target, id: "codex", text: "C++ & 50% #1\r\n東京 🚀 &send=1",
  context: "https://example.org/?a=1&b=%20#ref" };
const fixture = { ...target, id: "codex", maxEncodedLength: 1024,
  testedOn: "2026-12-21", evidence: "synthetic only" };

test("allowlists preserve first occurrence, skip unknowns and distinguish empty from missing", () => {
  assert.deepEqual(listProviders(null).map(p => p.id), ["codex", "cursor"]);
  assert.deepEqual(listProviders(" cursor\t__proto__ codex unknown cursor "), [
    { id: "cursor", name: "Cursor" }, { id: "codex", name: "Codex" }
  ]);
  assert.deepEqual(listProviders("  "), []);
  listProviders()[0].name = "other";
  assert.equal(listProviders()[0].name, "Codex");
});

test("bundled registry has no evidence for synthetic targets and rejects launch options", () => {
  for (const { id } of listProviders()) assert.equal(resolveHandoff({ ...request, id }), undefined);
  assert.throws(() => resolveHandoff({ ...request, send: true }), /Unsupported/);
  assert.throws(() => resolveHandoff({ ...request, context: "/local" }), /HTTPS/);
});

test("fixture adapters encode one exact argument without submitting or changing existing escapes", () => {
  const expected = "C++ & 50% #1\n東京 🚀 &send=1\n\nContext: " + request.context;
  for (const [id, prefix] of [["codex", "codex://new?prompt="],
    ["cursor", "cursor://anysphere.cursor-deeplink/prompt?text="]]) {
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
