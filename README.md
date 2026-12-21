# promptto

`<prompt-to>` lets readers copy a prompt from a web page and review it in their preferred assistant. The source remains selectable even if JavaScript fails.

## Development

Run these commands from the project root with Nix and devenv installed. The shell provides Node.js 24 and npm. The full browser suite uses Google Chrome from the host.

```sh
devenv shell
npm ci
npm run dev
```

The development server serves only `demo/` and the in-memory bundle. It rebuilds the component on request. Refresh the page after editing.

| Command | What it runs |
| --- | --- |
| `npm run build` | TypeScript, the browser bundle and the 10 KiB gzip check |
| `npm run test:unit` | Build and DOM-free tests |
| `npm test` | Build and all tests, including headless Chrome |

After installing dependencies, run `devenv test` from outside the shell for the browser-free checks. `devenv.lock` pins the shell inputs and `package-lock.json` pins JavaScript dependencies. A separate Nix derivation for release artifacts is still planned.

## Try the demo

Open [the pilot page](http://127.0.0.1:8000/). The split button starts with Copy prompt. Use the arrow to choose an assistant. On loopback hosts the demo listens for `promptto-preview` on its examples and requests a real `codex://new?prompt=…` launch on selection. Use synthetic prompts for testing. Cursor and nonlocal previews remain simulated.

Try Copy prompt on each example and paste into a text editor. The second draft should end with a blank line and `Context: https://example.org/docs/setup`. The Chrome tests use a simulated clipboard. Verify real clipboard permissions and screen-reader announcements manually before a pilot.

The last action you choose from the arrow becomes the default on this origin. Choose **Copy prompt** to copy and clear the saved assistant. Using a copy-only fallback leaves your preference intact. Escape closes the list. The demo stores only the ID in `promptto.preview.provider`. Live choices use `promptto.provider`. If storage fails, choices last for this page only. The core exports `createPreference(() => storage, key)` for custom storage.

## Embed

Run `npm run build` and vendor `dist/promptto.js` at the path below. The build checks the 10 KiB gzip budget. The standalone formatter lives in `dist/core.js` and requires no DOM.

```html
<script type="module" src="/assets/promptto.js"></script>
<prompt-to>Explain this project to me.</prompt-to>

<prompt-to clients="codex cursor">
  <textarea readonly aria-label="Prompt">Walk me through setting up this project.</textarea>
  <a data-context href="https://example.org/docs/setup">https://example.org/docs/setup</a>
</prompt-to>
```

Use one direct text node or one read-only textarea. Escape dynamic content for its HTML context. Keep the optional reference label identical to the full HTTPS URL. The component reads the current textarea value on click. Invalid markup stays in place with a validation message.

## Provider registry

Expand **Publisher settings**. The [demo registry](http://127.0.0.1:8000/#registry) edits the second example’s `clients` attribute. Omit it for the bundled order, use `clients="cursor codex"` to reorder, or use `clients=""` for Copy only. Unknown IDs and later duplicates are ignored. The element’s `providers` getter returns the current list of candidate IDs and names. Listing a provider says nothing about whether its app is installed or verified.

The DOM-free core exports `listProviders(clients)` and `resolveHandoff({ id, clients, text, context, target })`. Pass the current allowlist and original prompt text. The resolver validates the draft and returns a URL only for the selected provider and an exact verified OS, browser and client version. Missing target information, commands, mentions and overlong encoded drafts yield `undefined`. Invalid drafts and unsupported options throw. The caller must keep Copy available.

Adapter definitions and the reviewed compatibility table live in `src/providers.ts`. Only add verification rows with dated evidence and a tested maximum length for the percent-encoded draft including context. Test fixtures never enter the bundled table. Both providers currently have zero verified combinations, so embeds without `preview` offer Copy only. For verified integrations, assign `element.targets` a map from provider ID to known `{ os, browser, clientVersion }` values. Leave unknown targets unset. Never derive this object from untrusted link parameters. The browser does not probe for installed apps or infer client versions.

## Pilot and release

Compare the same Useful Machinery setup task with manual copying. With participants’ consent, record time to an editable draft, completion and fallback use outside the component. Check that each client preserves the draft, allows cancellation and waits for explicit submission.

## Current limits

Shared preferences across sites remain out of scope for the local component. No telemetry is collected. The example uses placeholder setup text. Package publication, locked Nix builds, reproducibility checks and signing remain future work.
