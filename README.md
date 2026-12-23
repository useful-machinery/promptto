# promptto

A `promptto:` link opens an editable draft in the reader’s preferred AI assistant. The publisher supplies the text. The reader chooses the assistant and decides whether to send.

```html
<a href="promptto:?prompt=Explain%20this%20project">Open in AI</a>
```

The URI contains the complete draft. A handler can compose it offline. An optional `context` field carries a reference that stays unfetched unless the reader authorizes retrieval.

## Proposal

The [URI scheme specification](docs/protocol.md) defines the syntax and handler behavior. The [interoperability cases](docs/protocol-fixtures.json) cover valid and invalid URIs. The [registration draft](docs/registration.md) compares related proposals and records the proposed IANA request. The name is unregistered and native support remains experimental.

## Implementation

The [Web Component](docs/component.md) asks an optional picker for an app ID and caches that choice locally. On later clicks the component opens the named app directly. The publisher keeps the draft until handoff. The [roadmap](docs/roadmap.md) tracks implementation work separately from the scheme proposal.

## Development

Run these commands from the project root with Nix and devenv installed. The shell provides Node.js 24 and npm. The full browser suite uses Google Chrome from the host.

```sh
devenv shell
npm ci
npm run dev
```

The dev command starts the [split button demo](http://127.0.0.1:8000/) and the [preference picker](http://127.0.0.1:8001/). This [optional browser fallback](docs/resolver.md) builds a standalone page at `dist/site/index.html`. Run `npm run build` again after edits and refresh.

The component development server serves only `demo/` and the in-memory bundle. It rebuilds the component on request. Refresh the page after editing.

| Command | What it runs |
| --- | --- |
| `npm run build` | TypeScript, the component bundle and its 10 KiB gzip check, and the static resolver |
| `npm run test:unit` | Build and DOM-free tests |
| `npm test` | Build and all tests, including headless Chrome |

After installing dependencies, run `devenv test` from outside the shell for the browser-free checks. `devenv.lock` pins the shell inputs and `package-lock.json` pins JavaScript dependencies. A separate Nix derivation for release artifacts is still planned.
