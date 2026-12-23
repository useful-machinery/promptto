# Using the prompt-to component

This guide describes the current prototype. See the [project overview](../README.md) for the proposed link format and [development instructions](../README.md#development) for running the demo.

## Try the demo

Run `npm run dev` and open [the pilot page](http://127.0.0.1:8000/). **Open in app** opens the [preference picker](resolver.md). Choose an app there on first use. Once the site remembers your choice, the button reads **Open in Codex** or **Open in Cursor**. Clicking it skips the picker, even after a reload. Use ▾ to choose a different app in one step or **Copy prompt** to copy locally without changing your preference. Escape closes the list.

Click **Reset preferences** at the top of the demo to clear the demo cache and shared picker choice together. The next click on **Open in app** shows the picker again. Other sites keep their own caches.

Codex and Cursor use real, unverified app links in this local pilot. Use synthetic prompts. The second draft should end with a blank line and `Context: https://example.org/docs/setup`.

## Embed

Run `npm run build` and vendor `dist/promptto.js` at the path below. The build checks the 10 KiB gzip budget. The standalone formatter lives in `dist/core.js` and requires no DOM.

```html
<script type="module" src="/assets/promptto.js"></script>
<prompt-to resolver="http://127.0.0.1:8001/">Explain this project to me.</prompt-to>

<prompt-to resolver="http://127.0.0.1:8001/" clients="codex cursor">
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

## Provider registry

Expand **Publisher settings**. The [demo registry](http://127.0.0.1:8000/#registry) edits the second example’s `clients` attribute. Omit it for the bundled order, use `clients="cursor codex"` to reorder, or use `clients=""` for Copy only. Unknown IDs and later duplicates are ignored. The element’s `providers` getter returns the current list of candidate IDs and names. Listing a provider says nothing about whether its app is installed or verified.

The DOM-free core exports `listProviders(clients)` and `resolveHandoff({ id, clients, text, context, target })`. Pass the current allowlist and original prompt text. This local function validates the draft and returns a URL only for the selected provider and an exact verified OS, browser and client version. Missing target information, commands, mentions and overlong encoded drafts yield `undefined`. Invalid drafts and unsupported options throw. The caller must keep Copy available.

Adapter definitions and the reviewed compatibility table live in [src/providers.ts](../src/providers.ts). Only add verification rows with dated evidence and a tested maximum length for the percent-encoded draft including context. Test fixtures never enter the bundled table. Both providers currently have zero verified combinations, so standalone embeds without `preview` offer Copy only. For verified integrations, assign `element.targets` a map from provider ID to known `{ os, browser, clientVersion }` values. Leave unknown targets unset. Never derive this object from untrusted link parameters. The browser does not probe for installed apps or infer client versions.
