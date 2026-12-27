# Domain resolver

The domain resolver remembers an app ID across participating sites. The publisher shows the dropdown and opens the app. The domain resolver never receives the prompt.

## Try it

Run `npm run dev` and open the [landing page](http://127.0.0.1:8000/). Choose an app, then click **Another prompt**. The button shows the app you chose. Click **Reset preference** to start over.

A direct visit shows the landing page. Its demo reads and writes the domain resolver’s preference locally, so trying the button doesn’t require a round trip. A request from a publisher skips the demo and returns to the publisher. The browser tests exercise both paths.

## When do I have to choose?

Suppose you picked Claude on Site A. The first time you click **Open in app** on Site B, the component asks the domain resolver which app you prefer. If Site B offers Claude, the domain resolver replies with `claude` without asking you again. If you haven’t picked an app yet or Site B doesn’t offer Claude, Site B opens its own dropdown.

Site B saves the app ID locally and builds the link to Claude itself. The next time you click **Open in Claude**, Site B skips the domain resolver. Changing your preference elsewhere won’t update Site B’s saved choice.

## How do I switch apps?

Choose **Open in Cursor** from Site B’s dropdown. Site B opens Cursor immediately, then visits the domain resolver to save your choice. Site A keeps its saved choice until you switch there too.

## Why does the page change?

Browsers can [give an embedded page separate storage on each site](https://developer.mozilla.org/en-US/docs/Web/Privacy/Guides/State_Partitioning). To read or write the same preference across sites, the component visits the domain resolver in the current tab and comes back. It never opens a popup.

- **Open in app** takes one trip to look up your choice. If there’s no match, the dropdown opens on the publisher’s page. Choosing an app takes another trip to save it.
- **Picking an app from ▾** skips the lookup. The component requests a desktop launch during your click, before the trip to save your choice. Web apps open after the trip because they use the same tab.
- **Open in Claude** and **Copy prompt** skip the domain resolver.

The browser may reload the page on return. If your site has unsaved work or generates a different prompt on each load, consider leaving out the domain resolver. If a browser blocks the desktop launch after navigation, click the named button to retry directly.

## How does the browser get back?

1. The component saves a one-time token, the button’s position, the eligible apps, any explicit choice, the resolver URL and a fingerprint of the page URL and prompt in the publisher’s session storage. The request expires after one minute.
2. The browser sends the publisher’s origin as the referrer. The domain resolver reads the token and app IDs from the URL fragment. It never gets the publisher’s path, query, fragment or prompt.
3. The domain resolver reads or writes the preference and replaces its history entry with `/promptto-return.html` on the referring origin. It puts the token and app ID in the fragment. An empty ID means no match or a failed save.
4. The return page matches the token, records the result in session storage and goes back. If the component already requested a desktop launch, it discards the result to avoid a second launch. Otherwise it checks the original page, prompt, resolver and eligible apps before building the app link. An explicit selection must match.

If session storage is unavailable, the component skips the trip. If the trip is interrupted, use Back to choose locally. A failed save still lets you open your chosen app.

## Hosting and testing

Run `npm run build` and serve `dist/site/index.html` at the root of the resolver origin. That file contains the landing page, live demo, component and return page downloads, and preference handler. All scripts and styles are covered by a hash-based content security policy. The page loads no external assets or analytics.

Each participating publisher serves `dist/promptto-return.html` at `/promptto-return.html` on its own origin. Serve that file directly, without redirects, routing middleware that rewrites the page, or third-party scripts. Review [what the domain resolver can see](privacy.md) before choosing a host.

`npm test` checks the round trip in Chrome. It intercepts launch requests without starting desktop apps.
