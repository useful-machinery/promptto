# Contributing to promptto

## Run the demo

Run these commands from the project root with Nix and devenv installed. The shell provides Node.js 24 and npm. The full browser suite uses Google Chrome from the host.

```sh
devenv shell
npm ci
npm run dev
```

The dev command starts the [split button demo](http://127.0.0.1:8000/) and the [preference picker](http://127.0.0.1:8001/). It builds the [resolver](docs/resolver.md) as a standalone page at `dist/site/index.html`. After editing the picker, run `npm run build` in another shell and refresh.

The demo server rebuilds the component on each request. Refresh the page to see your changes.

## Run the tests

| Command | What it runs |
| --- | --- |
| `npm run build` | TypeScript, the component bundle and its 10 KiB gzip check, and the static resolver |
| `npm run test:unit` | Build and DOM-free tests |
| `npm test` | Build and all tests, including headless Chrome |

After installing dependencies, run `devenv test` from outside the shell for the browser-free checks. `devenv.lock` pins the shell inputs and `package-lock.json` pins JavaScript dependencies. A separate Nix derivation for release artifacts is still planned.

## Check an app

Use a throwaway prompt. Include a line break, a plus sign and a non-ASCII character. Try the second demo example with its context link. Check the received text, including the blank line before `Context: https://example.org/docs/setup`.

Record the OS, browser, client version, date, longest encoded draft tested and how to reproduce the result. Check whether the app sends anything, fetches a reference, runs a tool or replaces work in progress. Try canceling, then editing and sending. Only the edited text should arrive, once.

The browser tests intercept launches. A passing test tells us which URL the browser tried to open. Only a test with the real app can tell us what it did. See [provider verification](docs/providers.md#verification).

## Check the button

Try the [keyboard controls](docs/component.md#appearance-and-keyboard-controls) at a narrow window width. Check that you can switch apps, back out of **More apps** and copy the prompt. Use **Reset preferences** to repeat the first visit.

## Review the proposal

If you find a link that two handlers could read differently, include the URI and the draft you expect. Add a [fixture](docs/protocol/fixtures.json) and run `npm run test:unit`. See the [roadmap](docs/roadmap.md) for open questions.
