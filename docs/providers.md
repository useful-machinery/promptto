# Providers

Set the [clients attribute](component.md#provider-registry) to choose which apps appear and in what order.

## Phones and tablets

ChatGPT uses `https://chatgpt.com/?q=…` and Claude uses `https://claude.ai/new?q=…`. The other desktop links are hidden, even if listed in `clients`. The web apps below are still available. A desktop-only list leaves **Copy prompt**.

In signed-out iPhone Safari tests, **ChatGPT submitted the prompt immediately**. Claude kept the prompt in the sign-in return URL. We haven’t verified what happens after sign-in.

## Desktop apps

| App | Publisher ID | Deep link |
| --- | --- | --- |
| [ChatGPT](https://chatgpt.com/download/) | `chatgpt` | [`codex://threads/new?prompt=…`](https://learn.chatgpt.com/docs/app/commands) |
| [Claude](https://claude.com/download) | `claude` | [`claude://claude.ai/new?q=…`](https://support.claude.com/en/articles/14729294-open-claude-desktop-with-a-link) |
| [Cursor](https://cursor.com/download) | `cursor` | `cursor://anysphere.cursor-deeplink/prompt?text=…` |
| [Devin Desktop](https://devin.ai/download) | `devin-desktop` | [`devin://cascade?prompt=…`](https://ailinks.swerdlow.dev/devin) |
| [Antigravity](https://antigravity.google/download/) | `antigravity` | `antigravity://open?prompt=…` |
| [Claude Code](https://claude.com/product/claude-code) | `claude-code` | [`claude://code/new?q=…`](https://support.claude.com/en/articles/14729294-open-claude-desktop-with-a-link) |
| [Claude Cowork](https://claude.com/product/cowork) | `claude-cowork` | [`claude://cowork/new?q=…`](https://support.claude.com/en/articles/14729294-open-claude-desktop-with-a-link) |
| [GitHub Copilot](https://docs.github.com/en/copilot/concepts/copilot-surfaces/github-copilot-app) | `copilot` | [`ghapp://session/new?prompt=…`](https://docs.github.com/en/copilot/how-tos/github-copilot-app/open-with-deep-links) |
| [Goose](https://goose-docs.ai/docs/getting-started/installation/) | `goose` | [`goose://new-session?prompt=…`](https://github.com/aaif-goose/goose/blob/250d77def390b48065d22aa8841e1404361b69d8/ui/desktop/src/main.ts#L661-L686) |
| [VS Code](https://code.visualstudio.com/download) | `vscode` | [`vscode://GitHub.Copilot-Chat/chat?prompt=…`](https://github.com/microsoft/vscode/blob/1e006e43601fb480563f8963045818048b153eb5/src/vs/workbench/contrib/chat/browser/chatSetup/chatSetupContributions.ts#L739-L758) |
| [Zed](https://zed.dev/download) | `zed` | [`zed://agent?prompt=…`](https://github.com/zed-industries/zed/pull/68235) |

[OpenCode](https://github.com/anomalyco/opencode/blob/1df3dca34ca83a4894fb6c1bf90c84ebbb2cf3ac/packages/desktop/crates/opencode-runtime/src/machines/deep_link.rs#L42-L85) requires a local project directory to prefill a prompt. A website has no way to know that path, so OpenCode is currently unsupported.

## Web apps

| Web app | Publisher ID |
| --- | --- |
| [v0](https://v0.app/) | `v0` |
| [T3 Chat](https://t3.chat/) | `t3` |
| [Scira](https://scira.ai/) | `scira` |
| [Perplexity](https://www.perplexity.ai/) | `perplexity` |
| [Grok](https://grok.com/) | `grok` |
| [Google AI Studio](https://aistudio.google.com/) | `aistudio` |
| [Devin Cloud](https://app.devin.ai/) | `devin` |

**Open in** sends the prompt directly to the chosen web app in a new tab with a resolver or the current tab without one. The link omits the referrer, but the prompt appears in the URL and may be retained in browser history and provider logs. The provider may submit it immediately. This also applies to remembered choices.

## Link selection

The component offers the apps in the publisher’s list. It falls back to **Copy prompt** if the list is empty, the draft contains an `@`, a line starts with `/` after optional whitespace, or the percent-encoded draft exceeds 4,096 characters.

`dist/providers.js` exports `listProviders(clients)` and `resolveHandoff({ id, clients, text })`. Pass the original text. The function returns a link for an eligible provider or `undefined` for a disallowed choice or draft. Invalid drafts and unsupported options throw. The [registry](../src/providers.ts) supplies all destination URLs.

## Verification

The component doesn’t probe for installed apps or require a particular browser or client version. The tests check which link the browser opens. They can’t tell us whether an app preserved the text or sent it immediately. See [how to check an app](../CONTRIBUTING.md#check-an-app).
