# Domain resolver

**Open in Claude** opens Claude. The click goes straight to the app, even if you chose ChatGPT elsewhere. Use ▾ to change the choice on this site.

The publisher caches the app ID in local storage under the resolver URL. If storage fails, the choice lasts for the page. The resolver never needs the prompt.

## When does a window open?

1. **On page load**, a hidden iframe tries to read the shared preference. It uses the browser’s explicit storage access handle because ordinary iframe storage may be [partitioned by site](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/State_Partitioning). An eligible reply refreshes the label and local cache. Otherwise the site keeps its own choice.
2. **On a named button**, the site opens the displayed app during the click. No lookup or popup is needed. **Copy prompt** also skips the resolver.
3. **On Open in app** with no local choice, the component asks the resolver. **Choosing from ▾** asks it to save that choice. Both use the iframe if it’s ready. Otherwise the desktop click opens a short-lived popup. Waiting for the iframe first could cost the gesture needed to open it.
4. **On phones and coarse-pointer devices**, a popup could mean a full tab switch. If the iframe isn’t ready the component skips the popup and remembers the choice locally. This also works in mobile webviews that don’t support opening windows.

A blocked, closed or unresponsive window leaves the publisher’s page intact. If you already chose an app, it opens and the site remembers it locally. Otherwise the menu opens. A failed iframe request takes the same local path. The component never redirects the publisher.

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

**Migration from v0.1.0 is a breaking change.** Older resolver embeds rely on the redirect protocol. Update those embeds before retiring the old resolver. For a staged migration, temporarily omit `resolver` from old embeds, deploy the new site, then enable the new embed. The new component has no return page.

Run `npm run dev` and open [Marketing](http://marketing.promptto.localhost:8000/preferences). Enter an unsaved note, choose an app and repeat the named action. [Popup only](http://localhost:8000/preferences?popup) blocks the iframe. Try [strict isolation](http://localhost:8000/preferences?popup&strict) and [allow popups](http://localhost:8000/preferences?popup&allow). Clear the site preference before testing first use. These pages open real app links.
