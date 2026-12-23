# Preference-only resolver

The resolver remembers an app ID across participating sites. It is optional and separate from the [URI scheme](protocol.md). The component builds app links on the publisher page. The picker never needs a prompt or context URL.

## Try it

Run `npm run dev`. On the [demo](http://127.0.0.1:8000/), click **Open in app**. Pick ChatGPT, Claude or Cursor. The publisher caches the ID and labels both buttons with that app. Reload and click the named button to launch directly. Use ▾ to switch apps. Copy stays local and leaves both preferences intact.

The local pilot enables native desktop links and [web deep links](component.md#try-the-demo) only when both origins are on loopback. Other resolver embeds use the same verified adapters as standalone embeds. Until a client passes review, those embeds offer Copy. Commands, mentions and drafts longer than 4096 encoded characters also use Copy in the pilot.

## How it works

1. The component checks local storage for a provider ID scoped to the resolver URL. It checks the current draft and allowed clients before each launch. A local choice wins even if another site changed the shared preference.
2. On a cache miss or explicit switch, the component opens a blank popup, clears its opener and navigates without a referrer. The resolver URL contains no draft, context, query or fragment.
3. The publisher sends the allowed IDs and an optional selected ID to the exact resolver origin. The picker returns a saved eligible ID or asks the reader to choose. Only the local demo origins on port 8000 can set a shared choice without a click in the picker. Other explicit changes require confirmation there.
4. The component checks the replying window, origin, allowed IDs and explicit selection. It closes the popup, rechecks the draft, caches the ID and attempts the handoff locally. The picker cannot supply a destination URL.
5. If the app fails to open, the named button retries directly. If the popup is blocked, use the dropdown to select locally. When storage is denied the publisher can remember the choice in memory. Closing the picker cancels an outstanding choice.

The shared preference persists in the resolver origin's local storage while the browser permits it. Opening the [picker directly](http://127.0.0.1:8001/) can change this default for future lookups. It cannot invalidate existing publisher caches.

## Privacy and limits

The publisher learns the chosen ID. The picker sees the publisher origin through messaging, along with eligible IDs, and its host receives request metadata. Treat the picker as trusted to choose among allowed apps. A malicious picker could return the wrong allowed ID on an initial lookup. Explicit selections constrain the reply. Use a dedicated origin and avoid third-party scripts. The component does not contact the picker on page load.

The static build in `dist/site/index.html` includes the script and styles with a hash-based content security policy. The page has no app URL templates, draft parser, analytics or external assets. Links using the former prompt fragment are no longer supported.

`npm test` captures launch attempts in Chrome without starting desktop apps. Browser popup policies, isolation headers and external protocol prompts can prevent automatic handoff. A launch request cannot prove that an app opened.
