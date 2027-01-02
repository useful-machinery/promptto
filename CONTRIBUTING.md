# Contributing to promptto

## Run the demo

Run these commands from the project root with Nix and devenv installed. The shell provides Node.js 24, npm and, on Linux, Chromium. On macOS, install Google Chrome. Set `PROMPTTO_CHROMIUM` to use another Chromium executable.

```sh
devenv shell
npm ci
npm run dev
```

The [landing page](http://127.0.0.1:8000/) shares its preference with the [domain resolver](docs/resolver.md) at `/resolve/`. The dev server rebuilds it on each request. Refresh to see your changes. Run `npm run build` to write the deployable files to `dist/site/`.

Run `npm run demo` to regenerate the README GIF in headless Chrome. The recorder intercepts the Claude links and displays their text in a simulated composer. Both prompts stay local.

## Run the tests

| Command | What it runs |
| --- | --- |
| `npm run build` | TypeScript, the component bundle and its 10 KiB gzip check, and the static resolver |
| `npm run test:unit` | Build and DOM-free tests |
| `npm test` | Build, type-check the workflow modules and run all tests, including headless Chrome |

After installing dependencies, run `devenv test` from outside the shell for the browser-free checks.

## CI and release

Run the Workshop workflows from the repository root in a clean checkout of the revision you want to test.

```sh
useful-v1 workflow run start .useful/workflows/ci/workflow.yaml
useful-v1 workflow run start .useful/workflows/release/workflow.yaml
```

CI installs the locked dependencies, runs `npm test` and compares the tested files in `dist/site/` byte for byte with the Nix build. Release builds the site, forces a rebuild and reports the output directory and combined SHA-256 of the three public files. Run CI first. Release has no browser dependency and publishes nothing.

To reproduce the release with Nix alone, run these commands from the same revision.

```sh
nix-build default.nix
nix-build default.nix --check --no-out-link
node --input-type=module -e 'import artifact from "./.useful/workflows/release/artifact.ts"; console.log(artifact().sha256)'
```

[`default.nix`](default.nix) reads the Nixpkgs pin from `devenv.lock` and verifies npm tarballs against `package-lock.json`. The `result` symlink points to the deployable directory. It contains the landing page, hosted module, resolver handler and Pages headers. Compare the combined hash across machines, since Nix store paths can differ by platform.

## Deploy

Run the [deploy workflow](.useful/workflows/deploy/workflow.yaml) from a trusted checkout with Git, Nix, devenv, Node.js and Wrangler on the host. Run `npm ci` first so Workshop can bundle Playwright for the smoke test. Supply `CLOUDFLARE_ACCOUNT_ID` and the dedicated `PROMPTTO_PAGES_TOKEN` through the operator environment. Keep the token out of the checkout.

```sh
useful-v1 workflow run start .useful/workflows/deploy/workflow.yaml --input commit="$(git rev-parse HEAD)"
```

Deploy clones the public repository, checks that the requested commit is the current head of `main`, runs CI and release, then checks `main` again. Only the upload step receives the Pages token. The workflow compares both live hostnames with the release hash and tests the demo, download and cross-site preference in a fresh browser.

If verification fails after upload, the new deployment may already be serving traffic. Check the live hash before retrying. Revert a bad change on `main` and deploy the revert.

### Automate deployment with Useful Machinery

The `push` declaration in `deploy` accepts pushes to `main` and passes the new commit to checkout. While one deployment runs, only the newest pending commit stays queued. CI and release run inside deploy. GitHub version publication remains manual.

Use a dedicated shared runner for the Promptto organization. Install the tools above, including Node.js 24 and Chrome on macOS. On Linux, devenv supplies Chromium. Set the two Cloudflare variables above in the runner service environment. Limit access to the runner to trusted workflows and people. A shared runner executes code from the checkout on its host.

```sh
useful-v1 runner start --org promptto --shared --name promptto-deploy --concurrency 1
```

From a trusted checkout with dependencies installed, publish the workflow after changes to its definition, modules or called workflows. Useful Machinery uses the latest published version when it processes a push.

```sh
useful-v1 workflow publish .useful/workflows/deploy/workflow.yaml --org promptto --handle deploy
```

For the initial binding, verify `useful-machinery/promptto` in the organization's GitHub connection. Use the connection ID and the Promptto CI service account ID below. The operator needs `connection.use` and `service_account.use`. The service account needs `shared_runner.use`. The public checkout only needs GitHub events.

```sh
useful-v1 org connection grant "${connection:?}" --org promptto --workflow deploy \
  --repository useful-machinery/promptto --events-only
useful-v1 workflow trigger create --org promptto --workflow deploy --declaration push \
  --connection "$connection" --repository useful-machinery/promptto --service-account "${account:?}"
```

Set `trigger` to the returned ID. Check the repository, branch filter and account before enabling production deployment.

```sh
useful-v1 workflow trigger show "${trigger:?}" --org promptto
useful-v1 workflow trigger enable "$trigger" --org promptto
```

## Publish a version

The component uses the version in `package.json`. Use a patch for fixes and a minor for new features. Before 1.0, call out any breaking changes in a minor release. From 1.0 onward, breaking changes require a major release. Coordinate the [migration from the redirect protocol](docs/resolver.md#upgrading-from-v010) before deployment. The Internet-Draft has its own revision number.

1. Run `npm version patch --no-git-tag-version` (or `minor` or `major`). Commit both package files with the release changes and push to `main`.
2. Write the release notes outside the checkout. Run the deploy workflow above for that commit. It tests the files, reproduces the build and checks the live files.
3. From the same clean checkout with GitHub CLI authenticated, run `npm run release:github -- /path/to/notes.md`. This checks the remote commit, unused tag and both live site hashes. It then creates the GitHub release and tag at that commit with `promptto.js` and `SHA256SUMS`.

If publication fails after deployment, check GitHub for a draft or an existing tag before retrying. Never move a published tag. To verify the downloaded assets, run `shasum -a 256 -c SHA256SUMS` alongside both files.

## Check an app

Use a throwaway prompt. Include a line break, a plus sign and a non-ASCII character. Include a URL such as `https://example.org/?a=1&b=%20#ref` in the prompt and check that it arrives unchanged.

Record the OS, browser, client version, date, longest encoded draft tested and how to reproduce the result. Check whether the app sends anything, follows a link, runs a tool or replaces work in progress. Try canceling, then editing and sending. Only the edited text should arrive, once.

The browser tests intercept launches. A passing test tells us which URL the browser tried to open. Only a test with the real app can tell us what it did. See [provider verification](docs/providers.md#verification).

## Check the button

Try the [keyboard controls](docs/component.md#appearance-and-keyboard-controls) at a narrow window width. Check that you can switch apps, back out of **More apps** and copy the prompt. Use **Reset preference** to repeat the first visit.

## Review the proposal

Run `devenv shell -- build-draft` to render the [Internet-Draft source](docs/draft-romanko-promptto.md) as RFCXML, HTML and plain text in `dist/`. The first build downloads RFC references. It submits nothing.

If you find a link that two handlers could read differently, include the URI and the draft you expect. Add a [fixture](test/fixtures.json) and run `npm run test:unit`.
