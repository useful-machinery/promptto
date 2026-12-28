# Who sees what?

Suppose you pick Claude to open “Explain this project to me.”

- **The publisher** is the site where you found the prompt. It already has the text, learns that you chose Claude and can save `claude` in your browser’s local storage for that site.
- **The [domain resolver](resolver.md)** is an optional page that remembers your preferred app across sites. The component sends it app IDs and a one-time token. It never sends the prompt or the link that opens Claude.
- **The Claude app** gets the draft when your browser opens the link in Claude. What happens next depends on the app.

## How the data flows

Site A and Site B use the same domain resolver. They share your choice of app. Each site sends its own prompt directly to Claude.

```mermaid
sequenceDiagram
    participant A as Site A
    participant R as Domain resolver
    participant B as Site B
    participant C as Claude

    Note over A: You click Open in app
    A->>R: Available app IDs
    R-->>A: No saved choice
    Note over A: You choose Claude from Site A’s dropdown
    Note over A: Caches claude locally
    A->>C: Site A’s prompt
    A->>R: Available app IDs and your choice
    Note over R: Saves only the app ID (claude)
    R-->>A: Returns to Site A

    Note over B: You click Open in app
    B->>R: Available app IDs
    R-->>B: claude
    Note over B: Caches claude locally
    B->>C: Site B’s prompt
```

## Domain resolvers

The demo on the domain resolver uses the same preference as participating sites. You can change or reset it there. Scripts on that origin have access to the preference.

The resolver accepts requests from any site. A site can ask for your saved app or change it without showing you a menu. The resolver checks the app ID, but it can’t verify that you picked it. A new site may then open a prompt in an app you didn’t expect. Use ▾ to choose the destination yourself.

On a publisher’s site the component contacts the domain resolver only when you ask to open an app. The domain resolver sees the publisher’s origin, a one-time token, the list of available apps and any app you picked. Its host receives the usual request metadata (e.g., your IP address and your browser’s user agent).

The [same-tab return](resolver.md#how-does-the-browser-get-back) uses the publisher’s session storage. A fingerprint of the page URL and prompt stays on the publisher’s origin so the component can detect a change before launching an app.

Sites can share a preference only when they use the same domain resolver in the same browser profile and storage is available. A site with a cached choice skips the lookup. Changing your choice elsewhere won’t update that cache.

## Opening a prompt

A [web link](providers.md#web-apps) puts the prompt in the destination URL. The provider can log it, the browser can save it in history, and the app may submit it immediately. This also applies when you click a remembered app.

**Copy prompt** writes to the clipboard without opening an app. If a desktop link fails, the component won’t silently send the prompt to a web app.

The [proposed scheme](draft-romanko-promptto.md) has a stricter rule. A handler must let you edit or discard the draft before sending.
