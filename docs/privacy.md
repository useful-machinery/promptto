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

## Domain resolvers

The demo on the domain resolver uses the same preference as participating sites. You can change or reset it there. Scripts on that origin have access to the preference.

The resolver accepts requests from any site. A site can ask for your saved app or change it without showing you a menu. The resolver checks the app ID, but it can’t verify that you picked it. A new site may then open a prompt in an app you didn’t expect. Use ▾ to choose the destination yourself.

With `resolver`, a hidden iframe can contact the resolver when the page loads, before you click anything. The iframe request omits the referrer. Its host still receives normal request metadata, including your IP address and browser information. The resolver script learns the publisher’s origin from the browser’s message event. The publisher can learn your preferred app without a click.

On desktop, an uncached lookup or explicit app change without silent access can open a [resolver popup](resolver.md#how-the-popup-works) without a referrer. The popup receives the publisher’s origin, a one-time token and any app ID the reader selected. The publisher’s path, query string and prompt stay out of the exchange. The resolver replies with the token and an app ID or an empty result. No return page or session storage is needed.

The publisher caches the app ID locally for each resolver. A named button opens that app without contacting the resolver again. Clearing the resolver’s preference doesn’t clear these local choices.

The hosted script runs with the publisher’s page permissions. Loading it contacts the script host, even if you omit `resolver`. To control the code that runs on your page, serve a reviewed copy of `promptto.js` yourself.

## Subdomain cookies

With `cookie-domain` and no resolver, the publisher sets a cookie containing just the app ID. The browser sends the cookie to the chosen domain and its subdomains, including their servers. Their scripts can read and change it. The cookie lasts up to a year, uses `SameSite=Lax` and is marked `Secure` on HTTPS. The component sets no cookie by default.

## Opening a prompt

A [web link](providers.md#web-apps) puts the prompt in the destination URL. The provider can log it, the browser can save it in history, and the app may submit it immediately. This also applies when you click a remembered app.

**Copy prompt** writes to the clipboard without opening an app. If a desktop link fails, the component won’t silently send the prompt to a web app.

The [proposed scheme](draft-romanko-promptto.md) has a stricter rule. A handler must let you edit or discard the draft before sending.
