# Temporary browser fallback

**Implementation experiment only.** A separate website could help readers try handoffs while native handlers are scarce. Retire it wherever direct links work. Neither the URI specification nor the registration request depends on this experiment.

## Local pilot

Run `npm run resolver` and open [an example](http://127.0.0.1:8001/#prompt=Explain%20this%20project). A plain link works without any script on the publishing site. The resolver itself needs JavaScript to read the fragment.

```html
<a href="http://127.0.0.1:8001/#prompt=Explain%20this%20project" referrerpolicy="no-referrer">Open prompt</a>
```

Use the [protocol field encoding](protocol.md#encoding-and-decoding) after the hash. The resolver extracts two optional fields before parsing the prompt and context. The dropdown adds a provider ID such as `&provider=cursor`. A publisher can limit the picker with `&clients=codex,cursor`. Both fields belong only to the resolver. An unknown or disallowed provider invalidates the link. Query strings are rejected. The page displays references as plain text.

On loopback, choose Codex or Cursor to try a real, unverified app link. Commands, mentions and drafts over 4096 encoded characters use Copy only. This is a pilot limit. Other hosts offer Copy until clients pass review.

The page saves the selected provider ID in local storage. Subsequent links to the same resolver show that app first with a highlighted button. On a new top-level navigation from the local demo on port 8000, the resolver tries the explicit provider or the last allowed choice. If neither exists, it shows the picker. A direct visit, reload, fragment change or missing or unrecognized referrer requires a click in the picker. The pilot trusts the demo origin to represent a deliberate choice. A referrer alone cannot prove a click.

Selecting another app replaces the preference. Copy leaves it intact. When storage is blocked, the choice lasts only for this page. A navigation attempt cannot prove that the app opened, so Copy stays available.

## Build

`npm run build` writes a standalone `dist/site/index.html` with inline styles and script. The content security policy allows only the bundled script and styles by hash. These hashes provide no independent proof of what a host served.

## What the resolver can see

The fallback page reads the draft. The [fragment](https://developer.mozilla.org/en-US/docs/Web/URI/Reference/Fragment) stays out of the initial HTTP request, but the page’s JavaScript can read it. The host still receives request metadata. Links can also appear in browser history or be recorded by the application that shared them.

The page uses no analytics, external assets, cookies or network requests to process the draft. Opening an app passes it the draft. Use manual copying for sensitive prompts. A shared default applies only to links using the same resolver origin in the same browser profile while its storage remains available.

## Verification

`npm test` exercises two publisher origins, preference changes, malformed links, blocked storage and clipboard access, and the public Copy fallback. The test intercepts external navigation. Real app behavior, browser launch restrictions and deployment provenance remain unverified.
