# Using the prompt-to component

This guide describes the current prototype. See the [project overview](../README.md) for the proposed link format and [development instructions](../README.md#development) for running the demo.

## Try the demo

Run `npm run dev` and open [the pilot page](http://127.0.0.1:8000/). **Open in app** opens the [preference picker](resolver.md). Choose an app there on first use. Once the site remembers your choice, the button reads **Open in** followed by the app name. Clicking it skips the picker, even after a reload. Use ▾ to choose a different app in one step or **Copy prompt** to copy locally without changing your preference. Escape closes the list.

Click **Reset preferences** at the top of the demo to clear the demo cache and shared picker choice together. The next click on **Open in app** shows the picker again. Other sites keep their own caches.

The [provider list](providers.md) covers desktop and web links. Use sample text. A web app may submit the prompt as soon as it opens. See [what each party receives](privacy.md).

## Embed

Run `npm run build` and vendor `dist/promptto.js` at the path below. The build checks the 10 KiB gzip budget. The standalone formatter lives in `dist/core.js` and requires no DOM.

```html
<script type="module" src="/assets/promptto.js"></script>
<prompt-to resolver="http://127.0.0.1:8001/">Explain this project to me.</prompt-to>

<prompt-to resolver="http://127.0.0.1:8001/" clients="chatgpt cursor">
  <textarea readonly aria-label="Prompt">Walk me through setting up this project.</textarea>
  <a data-context href="https://example.org/docs/setup">https://example.org/docs/setup</a>
</prompt-to>
```

The `resolver` attribute opts into a separate site. Supply an absolute HTTPS URL without credentials, query or fragment. HTTP is allowed on loopback for development. The picker must have a different origin. The component shares eligible provider IDs and any explicit selection. It keeps prompt text, context and launch URLs on the publisher page. A cached choice only applies to that resolver URL and must still be eligible. Other sites may remember different choices until you switch there.

Without `resolver`, local embeds start with Copy and use the publisher’s own storage. In that mode selecting Copy from the dropdown resets the local choice. The optional `preview` attribute enables simulated providers for testing standalone embeds.

Use one direct text node or one read-only textarea. Escape dynamic content for its HTML context. Keep the optional reference label identical to the full HTTPS URL. The component reads the current textarea value on click. Invalid markup stays in place with a validation message.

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

Tab to the arrow and press Enter, Space or ↓ to open the first action. ↑ opens the last one. Use ↑ and ↓ to cycle, Home and End to jump, and Escape to return to the arrow. The list opens above the button when space below is limited.

With more than four eligible apps, **More apps** shows the remaining choices in the same dropdown. The named primary button counts toward the four. **Back**, ← or Escape returns to the first list. Press → on **More apps** to enter it. Copy stays available on both lists or on the main button.

## Provider registry

Expand **Publisher settings**. The [demo registry](http://127.0.0.1:8000/#registry) edits the second example’s `clients` attribute. Omit it for the bundled order, use `clients="cursor chatgpt"` to reorder, or use `clients=""` for Copy only. Unknown IDs and later duplicates are ignored. The element’s `providers` getter returns the current list of candidate IDs and names. Listing a provider says nothing about whether its app is installed or verified.

See [provider verification](providers.md#verification) for the checks that determine which apps appear.
