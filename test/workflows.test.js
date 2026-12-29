import assert from "node:assert/strict";
import childProcess from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import cleanup from "../.useful/workflows/deploy/cleanup.ts";
import preflight from "../.useful/workflows/deploy/preflight.ts";
import upload from "../.useful/workflows/deploy/upload.ts";
import artifact from "../.useful/workflows/release/artifact.ts";

const commit = "a".repeat(40);

function mockCommands(t, run) {
  const mock = t.mock.method(childProcess, "execFileSync", run);
  syncBuiltinESMExports();
  t.after(() => {
    mock.mock.restore();
    syncBuiltinESMExports();
  });
}

test("preflight checks the tested page, release hash and current main", t => {
  const original = process.cwd();
  const root = mkdtempSync(join(tmpdir(), "promptto-test-"));
  t.after(() => {
    process.chdir(original);
    rmSync(root, { recursive: true, force: true });
  });
  process.chdir(root);
  mkdirSync("site");
  symlinkSync("site", "result", "dir");
  mkdirSync("dist/site", { recursive: true });
  for (const dir of ["site", "dist/site"]) {
    mkdirSync(join(dir, "resolve"));
    for (const file of ["index.html", "resolve/index.html", "promptto.js", "_headers"]) writeFileSync(join(dir, file), file);
  }
  const release = { commit, ...artifact() };
  assert.match(release.sha256, /^[a-f0-9]{64}$/);

  let main = commit;
  mockCommands(t, (program, [command]) => {
    assert.equal(program, "git");
    return { status: "", "rev-parse": commit, "ls-remote": main + "\trefs/heads/main" }[command];
  });
  preflight(release);
  main = "b".repeat(40);
  assert.throws(() => preflight(release), /main changed/);
  writeFileSync("dist/site/resolve/index.html", "other");
  assert.throws(() => preflight(release), /tested page/);
  writeFileSync("site/resolve/index.html", "other");
  assert.throws(() => preflight(release), /Release changed/);
  writeFileSync("site/extra", "");
  assert.throws(() => preflight(release));
});

test("only the production project and requested commit are passed to Wrangler", t => {
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = { CLOUDFLARE_ACCOUNT_ID: "account" };
  const run = t.mock.fn((program, args, { cwd }) => {
    assert.notEqual(cwd, process.cwd());
    mkdirSync(join(cwd, ".wrangler", "tmp"), { recursive: true });
  });
  mockCommands(t, run);
  assert.throws(() => upload({ commit }), /Missing Pages/);
  process.env.PROMPTTO_PAGES_TOKEN = "test-only";
  upload({ commit });
  assert.equal(run.mock.callCount(), 1);
  const [program, args, options] = run.mock.calls[0].arguments;
  assert.equal(program, "wrangler");
  assert.deepEqual(args, ["pages", "deploy", process.cwd(), "--project-name",
    "useful-machinery-promptto", "--branch", "main", "--commit-hash", commit]);
  assert.equal(options.env.CLOUDFLARE_API_TOKEN, "test-only");
  assert.equal(existsSync(options.cwd), false);
});

test("cleanup only accepts a temporary deployment directory", () => {
  const directory = mkdtempSync(join(tmpdir(), "promptto-deploy-"));
  assert.throws(() => cleanup({ directory: join(directory, "promptto-deploy-abcdef") }));
  assert.throws(() => cleanup({ directory: tmpdir() }));
  cleanup({ directory });
  assert.equal(existsSync(directory), false);
});
