import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import artifact, { files } from "../release/artifact.ts";

export const inputs = { commit: "text", site: "text", sha256: "text" };

function git(...args: string[]) {
  return execFileSync("git", args, { encoding: "utf8" }).trim();
}

export default function preflight({ commit, site, sha256 }: Record<keyof typeof inputs, string>) {
  assert.ok(!process.env.PROMPTTO_PAGES_TOKEN, "Upload credential exposed to preflight");
  assert.equal(git("status", "--porcelain"), "", "Build changed the checkout");
  assert.equal(git("rev-parse", "HEAD"), commit, "Checkout moved during the build");
  assert.deepEqual(readdirSync(site).sort(), ["_headers", "index.html", "promptto.js", "resolve"]);
  assert.deepEqual(readdirSync(join(site, "resolve")), ["index.html"]);
  assert.deepEqual(artifact(), { site, sha256 }, "Release changed after verification");
  for (const file of [...files, "_headers"]) {
    assert.ok(readFileSync(join(site, file)).equals(readFileSync(join("dist/site", file))),
      "Release differs from the tested page or assets: " + file);
  }
  const latest = git("ls-remote", "https://github.com/useful-machinery/promptto.git", "refs/heads/main");
  assert.equal(latest.split(/\s/)[0], commit, "main changed during the build");
  return {};
}
