import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { digest } from "../.useful/workflows/release/artifact.ts";
import verify from "../.useful/workflows/deploy/verify.ts";
import pkg from "../package.json" with { type: "json" };
import { buildSite } from "./resolver.js";

const repo = "useful-machinery/promptto";
const tag = "v" + pkg.version;
const notes = process.argv[2];
assert.ok(notes && readFileSync(notes, "utf8").trim(), "Pass a file containing the release notes");
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
const hash = data => createHash("sha256").update(data).digest("hex");
assert.equal(git("status", "--porcelain"), "", "Release from a clean checkout");
const commit = git("rev-parse", "HEAD");
const remote = git("ls-remote", `https://github.com/${repo}.git`, "refs/heads/main", "refs/tags/" + tag);
assert.equal(remote, commit + "\trefs/heads/main", "Expected current main and an unused tag");

// Verify all three public responses before publishing.
const { html, component, handler } = await buildSite();
await verify({ sha256: digest([html, component, handler]) });
const directory = mkdtempSync(join(tmpdir(), "promptto-release-"));
try {
  const files = { "promptto.js": component };
  const sums = Object.entries(files).map(([name, data]) => hash(data) + "  " + name + "\n").join("");
  const assets = Object.entries({ ...files, "SHA256SUMS": sums }).map(([name, data]) => {
    const path = join(directory, name);
    writeFileSync(path, data);
    return path;
  });
  execFileSync("gh", ["release", "create", tag, "--repo", repo, "--target", commit,
    "--title", "promptto " + tag, "--notes-file", notes, ...assets], { stdio: "inherit" });
} finally {
  rmSync(directory, { recursive: true, force: true });
}
