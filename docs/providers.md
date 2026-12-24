# Providers

Ordinary embeds currently offer **Copy prompt**. The [local demo](component.md#try-the-demo) lets you try the links before verification. Set the [clients attribute](component.md#provider-registry) to choose which apps appear and in what order.

## Desktop apps

The local pilot offers ChatGPT (`chatgpt`), Claude (`claude`), Cursor (`cursor`), and Devin Desktop (`devin-desktop`) as native desktop links. If a handler is missing or the browser blocks it, choose **Copy prompt**. A blocked native link never redirects to a web app. Use synthetic prompts until each client’s draft and submission behavior is verified.

[ChatGPT desktop](https://learn.chatgpt.com/docs/app/commands) uses `codex://threads/new?prompt=…`. Saved `codex` preferences migrate to `chatgpt`. Use `chatgpt` in publisher allowlists. Claude uses `claude://new?surface=chat&q=…` based on the installed macOS client. Cursor uses `cursor://anysphere.cursor-deeplink/prompt?text=…`. [Devin Desktop](https://ailinks.swerdlow.dev/devin) uses `devin://cascade?prompt=…`.

## Web apps

**More apps** includes web destinations from [shadcn/ui](https://github.com/shadcn-ui/ui/blob/main/apps/v4/components/docs-copy-page.tsx), [Vercel AI Elements](https://elements.ai-sdk.dev/components/open-in-chat) and [Mintlify](https://www.mintlify.com/docs/ai/contextual-menu).

| Web app | Publisher ID |
| --- | --- |
| v0 | `v0` |
| T3 Chat | `t3` |
| Scira | `scira` |
| Perplexity | `perplexity` |
| Grok | `grok` |
| Google AI Studio | `aistudio` |
| Devin Cloud | `devin` |

**Open in** sends the draft, including any context, directly to the chosen web app in the current tab. The link omits the referrer, but the prompt appears in the URL and may be retained in browser history and provider logs. The provider may submit it immediately. This also applies to remembered choices. Only **Copy prompt** writes to the clipboard. The proposed `promptto:` scheme still requires an editable, unsent draft.

## Verification

The DOM-free core exports `listProviders(clients)` and `resolveHandoff({ id, clients, text, context, target })`. Pass the current allowlist and original prompt text. This local function validates the draft and returns a URL only for the selected provider and an exact verified OS, browser and client version. Missing target information, commands, mentions and overlong encoded drafts yield `undefined`. Invalid drafts and unsupported options throw. The caller must keep Copy available.

Adapter definitions and the reviewed compatibility table live in [src/providers.ts](../src/providers.ts). Only add verification rows with dated evidence and a tested maximum length for the percent-encoded draft including context. Test fixtures never enter the bundled table. All providers currently have zero verified combinations, so standalone embeds without `preview` offer Copy only. For verified integrations, assign `element.targets` a map from provider ID to known `{ os, browser, clientVersion }` values. Leave unknown targets unset. Never derive this object from untrusted link parameters. The browser does not probe for installed apps or infer client versions.
