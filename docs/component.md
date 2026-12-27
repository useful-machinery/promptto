# Using the prompt-to component

See the [project overview](../README.md) for the proposed link format and [development instructions](../README.md#development) for running the demo.

## Try the demo

Run `npm run dev` and open [the demo](http://127.0.0.1:8000/). **Open in app** checks the [domain resolver](resolver.md) for a saved choice. If there’s no match, pick an app from the dropdown on the demo page. Once the site remembers your choice, the button reads **Open in** followed by the app name. Clicking it skips the domain resolver, even after a reload. Use ▾ to choose a different app or **Copy prompt** to copy locally without changing your preference. Escape closes the list.

Click **Reset preferences** at the top of the demo to clear the demo cache and the choice saved by the domain resolver together. The next click on **Open in app** opens the dropdown again. Other sites keep their own caches.

The [provider list](providers.md) covers desktop and web links. See [what each party receives](privacy.md).

## Embed

Run `npm run build` and vendor `dist/promptto.js` at the path below. The build checks the 10 KiB gzip budget. The standalone formatter lives in `dist/core.js` and requires no DOM.

```html
<script type="module" src="/assets/promptto.js"></script>
<prompt-to resolver="http://127.0.0.1:8001/">Explain this project to me.</prompt-to>

<prompt-to resolver="http://127.0.0.1:8001/" clients="chatgpt cursor">
  <textarea readonly aria-label="Prompt">Walk me through setting up this project.</textarea>
</prompt-to>
```

The optional `resolver` attribute enables [same-tab preference sharing](resolver.md#hosting-and-testing). Serve `dist/promptto-return.html` at `/promptto-return.html` on your own site when using it. Supply an absolute HTTPS URL without credentials, query or fragment. HTTP is allowed on loopback for development. The domain resolver must have a different origin. The component sends a one-time token, eligible app IDs and any explicit selection. It keeps the prompt and launch URL on the publisher page. A cached choice only applies to that resolver URL and must still be eligible. Other sites may remember different choices until you switch there.

Without `resolver`, **Open in app** opens the same dropdown immediately. Pick Claude and the button becomes **Open in Claude**. The next click opens Claude directly.

In either mode, use ▾ to switch apps or choose **Copy prompt** without changing your preferred app. If [no apps are eligible](providers.md#link-selection), **Copy prompt** is the only button.

The optional `preview` attribute simulates app launches for testing standalone embeds.

Use one direct text node or one read-only textarea. Escape dynamic text before inserting it into HTML. The component reads the current textarea value on click. Invalid markup stays in place with a validation message.

## Appearance and keyboard controls

The component inherits the surrounding font. Set CSS properties on the element or an ancestor to match your site.

```css
prompt-to {
  --promptto-accent: #116151;
  --promptto-on-accent: white;
  --promptto-radius: .65em;
  --promptto-surface: white;
  --promptto-text: #183a33;
  --promptto-hover: #ecf5ef;
}
```

Tab to the arrow and press Enter, Space or ↓ to open the first action. ↑ opens the last one. Use ↑ and ↓ to cycle, Home and End to jump, and Escape to return to the button that opened the list. The list opens above the button when space below is limited.

With more than four eligible apps, **More apps** shows the remaining choices in the same dropdown. The named primary button counts toward the four. **Back**, ← or Escape returns to the first list. Press → on **More apps** to enter it. **Copy prompt** appears in both lists.

## Provider registry

Expand **Publisher settings**. The [demo registry](http://127.0.0.1:8000/#registry) edits the second example’s `clients` attribute. Omit it for the bundled order, use `clients="cursor chatgpt"` to reorder, or use `clients=""` for Copy only. Unknown IDs and later duplicates are ignored. The element’s `providers` getter returns the current list of candidate IDs and names. Listing a provider says nothing about whether its app is installed or verified.

See [link selection](providers.md#link-selection) for the checks that determine which apps appear.
