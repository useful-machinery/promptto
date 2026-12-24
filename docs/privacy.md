# Who sees what?

Suppose you pick Claude to open “Explain this project to me.”

- **The publisher** already has the prompt. It learns that you chose Claude and can save `claude` in local storage.
- **The optional picker** can save `claude` on its own origin. The component sends app IDs to the picker. It never sends the prompt, the context URL or the link that opens Claude.
- **Claude** gets the draft when the browser hands the link to the app. What happens next depends on the app.

## Choosing a picker

The component waits until you ask to open an app before contacting the picker. The picker sees the site’s origin and a list of eligible app IDs. Its host receives the usual request metadata.

Choose a picker you trust. On a first visit it could return any app on the list. If you explicitly choose an app from the dropdown, the component accepts only that ID. Host the picker on a dedicated origin and leave out third-party scripts.

A site can [host its own picker](resolver.md) or leave it out. Sites share a preference only if they use the same picker in the same browser profile and storage is available. A site with a cached choice skips the lookup. Changing your choice elsewhere won’t update that cache.

## Opening a prompt

A [web link](providers.md#web-apps) puts the prompt and any context in the destination URL. The provider can log it, the browser can save it in history, and the app may submit it immediately. This also applies when you click a remembered app.

**Copy prompt** writes to the clipboard without opening an app. If a desktop link fails, the component won’t silently send the prompt to a web app.

The [proposed scheme](protocol/specification.md) has a stricter rule. A handler must let you edit or discard the draft before sending. It needs separate permission to fetch a context URL.
