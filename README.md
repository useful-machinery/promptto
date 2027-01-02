# promptto

**Like `mailto:`, but for prompts.**

[Try the demo](https://promptto.link/) · [Run it locally](#development) · [Use the component](docs/component.md) · [Read the Internet-Draft](https://datatracker.ietf.org/doc/draft-romanko-promptto/)

![A reader chooses Claude and sees the prompt in a draft. The next prompt opens in Claude with one click.](docs/assets/demo.gif)

## Why?

**Copy prompt** is… fine? That is, if you don’t mind spending the agentic era shuttling text between websites and chatbot windows.

Can’t we do better?

We solved this for email [28 years ago](https://www.rfc-editor.org/rfc/rfc2368.html). When I put my email address on a page, you don’t have to copy it and paste it into your mail app. You click a `mailto:` link and your preferred mail app opens a draft addressed to me. I can even fill in the subject and body for you. Lo! A miracle! Let’s do the same for prompts.

## What is this?

Building the AI equivalent of `mailto:` means getting a lot of humans to agree. Then there’s the chicken-and-egg problem. Why would you put a link on your site that no app can open? And why would anyone who makes an AI harness support a link nobody uses, especially when they already have one that opens their own app?

IANA has [provisionally registered `promptto:`](https://www.iana.org/assignments/uri-schemes/prov/promptto). Now we just need to get the harness makers on board.

This is going to be a slow burn. And in 2026, nobody does slow.

This repo is a bridge. It gets us most of the way there with a few tradeoffs.

- A [web component](docs/component.md) lets you put an **Open in app** button next to a prompt. By default it remembers the reader’s last choice in that site’s local storage.
- An optional [domain resolver](docs/resolver.md) lets sites share that choice across domains without sharing the prompt.
- An [Internet-Draft for `promptto:` links](https://datatracker.ietf.org/doc/draft-romanko-promptto/) could, if adopted, make this entire project obsolete.

## Getting started

Paste these two elements into your page. Load the script once and wrap each prompt in `<prompt-to>`. There’s nothing to host.

```html
<script type="module" src="https://promptto.link/promptto.js"></script>

<prompt-to resolver="https://promptto.link/">
  Explain this project to me.
</prompt-to>
```

Click **Open in app**. If you’ve already picked an app on another site that uses [promptto.link](https://promptto.link/), you may be all set. Otherwise, pick one. Use ▾ to switch apps or copy the prompt.

Omit `resolver` to remember the choice on your site alone.

To pin a version, use a [GitHub release](https://github.com/useful-machinery/promptto/releases) and follow that version’s instructions. You can check the loaded version in the browser console with `customElements.get("prompt-to").version`.

If JavaScript is unavailable, you can still select and copy the text normally.

The [component guide](docs/component.md) shows how to customize the component’s appearance and choose which apps to offer.

## How can we share someone’s preferred client across sites?

Say you picked Claude on Site A. Site B can’t read Site A’s local storage. But both sites can ask the same [domain resolver](docs/resolver.md) which app you picked.

The resolver stores one app ID in your browser. **Your prompt goes straight to the app.**

```mermaid
sequenceDiagram
    participant A as Site A
    participant R as Domain resolver
    participant B as Site B
    participant C as Claude

    Note over A: You choose Claude
    A->>R: Remember “claude”
    A->>C: Site A’s prompt
    B->>R: Which app?
    R-->>B: “claude”
    Note over B: You click Open in Claude
    B->>C: Site B’s prompt
```

If your browser blocks sharing, each site remembers its own choice. **Open in Claude** always opens Claude, even if you’ve since picked another app elsewhere.

Anyone can host a resolver. Each has its own preference store. For sites on the same domain, a [shared cookie](docs/component.md#embed) may be enough.

See [browser compatibility](docs/resolver.md#browser-compatibility) and [who sees what](docs/privacy.md).

## Supported Apps

| Link | Apps |
| --- | --- |
| Desktop | ChatGPT, Claude, Cursor, Devin Desktop, Antigravity, Claude Code, Claude Cowork, GitHub Copilot, Goose, VS Code, Zed |
| Web | v0, T3 Chat, Scira, Perplexity, Grok, Google AI Studio, Devin Cloud |

On phones and tablets, ChatGPT and Claude use web links. The other desktop apps stay hidden.

A desktop link needs an installed app. If the link doesn’t work, **Copy prompt** is always available. See the [provider list](docs/providers.md) for IDs, link formats, and verification status.

## Development

Run these commands from the project root. The [devenv](https://devenv.sh/getting-started/) shell uses [Nix](https://nixos.org/download/) to provide Node.js 24. If you already have Node.js 24.2 or later and npm, skip the first command.

```sh
devenv shell
npm ci
npm run dev
```

Open the [demo](http://127.0.0.1:8000/), choose an app, and reload. Click **Reset preference** to start over. The landing page and the small handler at `/resolve/` share the same origin and preference.

## Contributing

See [Contributing](CONTRIBUTING.md) for tests and reporting instructions.

promptto is available under the [MIT License](LICENSE).

## The `promptto:` proposal

Here’s what I want to replace this project with.

```html
<a href="promptto:?prompt=Explain%20this%20project">Open in app</a>
```

Your device would open the link in your preferred app. You could edit the draft, send it, or close the window.

---

<p align="center">
  <a href="https://usefulmachinery.com/"><img src="docs/assets/a-bit-of-useful-machinery.svg" alt="a bit of Useful Machinery" width="160"></a>
</p>
