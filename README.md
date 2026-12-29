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

This is going to be a slow burn. And in 2026, nobody does slow.

This repo is a bridge. It gets us most of the way there with a few tradeoffs.

- A [web component](docs/component.md) lets you put an **Open in app** button next to a prompt. By default it remembers the reader’s last choice in that site’s local storage.
- An optional [domain resolver](docs/resolver.md) lets sites share that choice across domains without sharing the prompt.
- An [Internet-Draft for `promptto:` links](https://datatracker.ietf.org/doc/draft-romanko-promptto/) could, if adopted, make this entire project obsolete.

## Getting started

Use our [domain resolver](docs/resolver.md) at [promptto.link](https://promptto.link/) so readers can use the app they’ve already picked on another site.

Paste this into your page. The hosted script needs no files on your server.

```html
<script type="module" src="https://promptto.link/promptto.js"></script>

<prompt-to resolver="https://promptto.link/">
  Explain this project to me.
</prompt-to>
```

Click **Open in app** to use your preferred app. If there’s no match, choose one from the dropdown. Once the site verifies your choice, the button names the app. Use ▾ to switch apps or copy the prompt without changing your choice. If no apps are eligible, the button says **Copy prompt**.

To remember the choice only on your site, omit `resolver`.

To pin a version, use a [GitHub release](https://github.com/useful-machinery/promptto/releases) and follow that version’s instructions. You can check the loaded version in the browser console with `customElements.get("prompt-to").version`.

If JavaScript is unavailable, you can still select and copy the text normally.

The [component guide](docs/component.md) shows how to customize the component’s appearance and choose which apps to offer.

## How can we share someone’s preferred client across sites?

Browsers keep each site’s local storage separate. If you pick Claude on one site, a second site can’t read that choice. What we can do is use a “[domain resolver](docs/resolver.md).” It’s a small page that saves your preferred app’s ID in its own local storage.

**The domain resolver never receives the prompt.** Where the browser allows it, a hidden iframe reads your preference on page load. Without silent access, a desktop site with no saved choice uses a popup when you click **Open in app**. Phones use the on-page chooser. The page with your prompt stays put. Without a resolver, sibling sites can [share a cookie](docs/component.md#embed) with `cookie-domain="example.com"`.

```mermaid
sequenceDiagram
    participant A as Site A
    participant R as Domain resolver
    participant B as Site B
    participant C as Claude

    Note over A: You choose Claude
    A->>R: Save app ID (claude)
    Note over R: Stores only the ID in your browser
    R-->>A: claude
    A->>C: Site A’s prompt
    alt Silent access available
        B->>R: Ask on page load
        R-->>B: claude
        Note over B: You click Open in Claude
    else Desktop without silent access or a cached choice
        Note over B: You click Open in app
        B->>R: Open popup with origin and token
        R-->>B: Reply with claude and token
    end
    B->>C: Site B’s prompt
```

Each site builds its own link to Claude. A named button opens the app it shows directly. If the browser blocks silent updates, the site may keep an older choice until you switch it with ▾.

Anyone can host a domain resolver. Each has its own preference store, so sites need to use the same one to share a choice.

See [Who sees what](docs/privacy.md) for more details.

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
