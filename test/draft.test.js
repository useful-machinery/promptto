import test from "node:test";
import assert from "node:assert/strict";
import { formatDraft } from "../dist/draft.js";

test("preserves literal text and nested URL escapes", () => {
  const url = "https://example.org/?a=1&b=%20#ref";
  assert.equal(formatDraft(" C++ & 50% #1\r\n東京 🚀\r " + url),
    " C++ & 50% #1\n東京 🚀\n " + url);
  assert.equal(formatDraft("/run @plugin &send=1"), "/run @plugin &send=1");
});

test("rejects invalid prompts", () => {
  for (const body of ["", "  \n", "a\0b", "\ud800"]) assert.throws(() => formatDraft(body));
});
