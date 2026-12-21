import test from "node:test";
import assert from "node:assert/strict";
import { formatDraft } from "../dist/core.js";

test("preserves literal text and nested URL escapes", () => {
  const url = "https://example.org/?a=1&b=%20#ref";
  assert.equal(formatDraft(" C++ & 50% #1\r\n東京 🚀\r ", url),
    " C++ & 50% #1\n東京 🚀\n \n\nContext: " + url);
  assert.equal(formatDraft("/run @plugin &send=1"), "/run @plugin &send=1");
});

test("rejects invalid bodies and unsafe references", () => {
  for (const body of ["", "  \n", "a\0b", "\ud800"]) assert.throws(() => formatDraft(body));
  for (const url of ["", "/docs", "http://example.org", "https:///path", "https://@example.org",
    "https://a:b@example.org", "https://example.org/\n", "https://example.org/\ud800"]) {
    assert.throws(() => formatDraft("hello", url));
  }
});
