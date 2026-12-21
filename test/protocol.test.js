import test from "node:test";
import assert from "node:assert/strict";
import fixtures from "../docs/protocol-fixtures.json" with { type: "json" };
import { parsePromptUri } from "../dist/protocol.js";

test("parse the draft exactly once from both input and canonical URIs", () => {
  for (const { name, uri, canonical, draft } of fixtures.valid) {
    assert.equal(parsePromptUri(uri), draft, name);
    assert.equal(parsePromptUri(canonical), draft, name);
  }
});

test("reject invalid prompt URIs", () => {
  for (const uri of fixtures.invalid) assert.throws(() => parsePromptUri(uri), uri);
});
