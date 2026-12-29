# Using the prompt-to component

See the [project overview](../README.md) for the proposed link format and [development instructions](../README.md#development) for running the demo.

## Try the demo

Run `npm run dev` and open the [landing page](http://127.0.0.1:8000/). Click **Open in app** and choose an app. Click **Another prompt** to see how the same button works once you’ve picked an app. Use ▾ to switch apps or copy the prompt.

The demo runs on the [domain resolver](resolver.md) itself, so it can save your shared choice directly. **Reset preference** clears that choice. Sites can still have a cached choice.

The [provider list](providers.md) covers desktop and web links. See [what each party receives](privacy.md).

## Embed

Load the hosted script once per page. To pin a version or avoid loading third-party code, [download the component](https://promptto.link/#install) or build it with `npm run build` and point `src` at your own copy.

```html
<script type="module" src="https://promptto.link/promptto.js"></script>
<prompt-to resolver="https://promptto.link/">Explain this project to me.</prompt-to>

<prompt-to resolver="https://promptto.link/" clients="chatgpt cursor">
  <textarea readonly aria-label="Prompt">Walk me through setting up this project.</textarea>
</prompt-to>
```

The `resolver` attribute enables [cross-site sharing](resolver.md). Use an absolute HTTPS URL on a different origin without credentials, query or fragment. HTTP is allowed on loopback for development. A named button opens the displayed app directly. Where supported, a hidden iframe refreshes the site’s cache on page load. Without silent access, an uncached desktop lookup or app change can open a popup. Phones and blocked popups use a local choice. See [publisher policies](resolver.md#publisher-policies) for CSP and opener settings.

To skip the resolver and share a choice only between `example.com` and `docs.example.com`, use the same explicit parent domain on both sites.

```html
<prompt-to cookie-domain="example.com">
  Explain this project to me.
</prompt-to>
```

If you specify both attributes, the resolver takes precedence and the component ignores the cookie. Use the same configuration across siblings. Omit `cookie-domain` to avoid setting a cookie. All subdomains can read and change the cookie, so use a parent domain you trust. See [Who sees what?](privacy.md).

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

Edit the app list under [Customize it](https://promptto.link/#registry). Changing the list updates the demo and the embed snippet. Omit it for the bundled order, use `clients="cursor chatgpt"` to reorder, or use `clients=""` for Copy only. Unknown IDs and later duplicates are ignored. The element’s `providers` getter returns the current list of candidate IDs and names. Listing a provider says nothing about whether its app is installed or verified.

See [link selection](providers.md#link-selection) for the checks that determine which apps appear.
