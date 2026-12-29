# Domain resolver

**Open in Claude** opens Claude. The click goes straight to the app, even if you chose ChatGPT elsewhere. Use ▾ to change the choice on this site.

The publisher caches the app ID in local storage under the resolver URL. If storage fails, the choice lasts for the page. The resolver never needs the prompt.

## Browser compatibility

A named button and **Copy prompt** always skip the resolver. The table covers **Open in app** when the site has no choice yet, and what happens when you pick an app from ▾.

| Browser conditions | Open in app | Pick an app |
| --- | --- | --- |
| Shared storage available through the iframe | Use the shared choice if offered, otherwise show the menu | Save the choice through the iframe |
| Desktop, iframe blocked or still loading | Ask the resolver in a popup | Save through a popup |
| Phone, tablet or coarse pointer, iframe unavailable | Show the menu on the page | Remember the choice on this site |
| Popup blocked, closed or unanswered | Show the menu on the page | Remember the choice on this site |

If the site can’t use local storage, it remembers your choice only until you leave or reload the page. On mobile, [ChatGPT and Claude use web links](providers.md#phones-and-tablets). Desktop-only apps stay hidden.

## When does a window open?

On page load, a hidden iframe tries to read the shared preference. It requests explicit storage access because browsers may [partition iframe storage by site](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/State_Partitioning). If the site offers the returned app, it updates the button and its local copy of the choice. Otherwise it keeps the local choice.

When the iframe isn’t ready, the desktop popup opens during the click. Waiting for the iframe could cost the gesture needed to open a window. If an active iframe fails mid-request, the component falls back to a local choice for that click. The resolver never navigates the publisher’s page.

Opening a popup can consume user activation. If a native link doesn’t open, use the direct retry link. Web apps open in a separate tab. When activation has expired, **Continue to** gives the reader a fresh click.

## Publisher policies

Allow the resolver in `frame-src` for silent lookups. If you use the hosted script, allow its origin in `script-src` too.

The default [Cross-Origin-Opener-Policy](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Cross-Origin-Opener-Policy) works without a header. If you set an opener policy and want cross-origin popup replies, use `same-origin-allow-popups` where compatible with your isolation requirements. Strict `same-origin` can sever the channel. Keep strict isolation if your site needs it. The chooser works without the popup.

In local macOS tests, Chrome and Zen received replies with `same-origin-allow-popups`. Safari fell back to the chooser with that header and received replies with the default policy, including in full screen.

## How the popup works

The publisher opens a blank window synchronously, detaches its opener and loads `resolve/` without a referrer. The fragment carries the publisher origin and a random single-use token. The publisher sends the token and any explicit app ID to that window with the resolver’s exact origin as the target.

The handler checks the origin and token, replies to the sending window and closes itself. The publisher checks the replying window, origin and token. A closed channel or six seconds without a matching reply ends the lookup. A changed URL or draft invalidates the pending launch. Only the publisher builds app links from its own registry.

See [Who sees what?](privacy.md) for more detail.

## Hosting and testing

The [hosted embed](component.md#embed) requires no publisher files. To host a resolver, serve the contents of `dist/site/` after `npm run build`. The iframe and popup use `resolve/index.html`. The demo shares its origin and preference. Serve `promptto.js` with `Access-Control-Allow-Origin: *` for cross-origin module imports.

Run `npm run dev` and open [Marketing](http://marketing.promptto.localhost:8000/preferences). Enter an unsaved note, choose an app and repeat the named action. [Popup only](http://localhost:8000/preferences?popup) blocks the iframe. Try [strict isolation](http://localhost:8000/preferences?popup&strict) and [allow popups](http://localhost:8000/preferences?popup&allow). Clear the site preference before testing first use. These pages open real app links.

## Upgrading from v0.1.0

The new resolver no longer redirects readers to `/promptto-return.html`. **Old embeds that use `resolver` need an update.** If you never set `resolver`, there’s no migration.

1. Remove `resolver` from old embeds before the resolver changes. Readers can still choose apps locally.
2. Once the new resolver is live, load the new component and restore `resolver` as shown in the [embed example](component.md#embed). If you run your own resolver, deploy the complete `dist/site/` first.
3. Check that **Open in app** leaves the publisher’s page intact. Once no old embeds depend on it, remove `/promptto-return.html` from the publisher’s site.
