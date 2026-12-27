# Using the prompt-to component

See the [project overview](../README.md) for the proposed link format and [development instructions](../README.md#development) for running the demo.

## Try the demo

Run `npm run dev` and open the [landing page](http://127.0.0.1:8000/). Click **Open in app** and choose an app. Click **Another prompt** to see how the same button works once you’ve picked an app. Use ▾ to switch apps or copy the prompt.

The demo runs on the [domain resolver](resolver.md) itself, so it can save your shared choice directly. **Reset preference** clears that choice. Other sites keep their own cached choices.

The [provider list](providers.md) covers desktop and web links. See [what each party receives](privacy.md).

## Embed

To use our domain resolver, [download both files](https://promptto.link/#install) or run `npm run build`. This example serves `promptto.js` from `/assets/` and `promptto-return.html` from the root of your site. The build checks the 10 KiB gzip budget. The standalone formatter lives in `dist/core.js` and requires no DOM.

```html
<script type="module" src="/assets/promptto.js"></script>
<prompt-to resolver="https://promptto.link/">Explain this project to me.</prompt-to>

<prompt-to resolver="https://promptto.link/" clients="chatgpt cursor">
  <textarea readonly aria-label="Prompt">Walk me through setting up this project.</textarea>
</prompt-to>
```

The `resolver` attribute enables [same-tab preference sharing](resolver.md#hosting-and-testing). Supply an absolute HTTPS URL without credentials, query or fragment. HTTP is allowed on loopback for development. The domain resolver must have a different origin. The component sends a one-time token, eligible app IDs and any explicit selection. It keeps the prompt and launch URL on the publisher page. A cached choice only applies to that resolver URL and must still be eligible. Other sites may remember different choices until you switch there.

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

Expand **Choose which apps to offer** on the [landing page](http://127.0.0.1:8000/#registry). Changing the list updates the demo and the embed snippet. Omit it for the bundled order, use `clients="cursor chatgpt"` to reorder, or use `clients=""` for Copy only. Unknown IDs and later duplicates are ignored. The element’s `providers` getter returns the current list of candidate IDs and names. Listing a provider says nothing about whether its app is installed or verified.

See [link selection](providers.md#link-selection) for the checks that determine which apps appear.
