# Roadmap

## 1. Define the draft protocol

Given the same link, do two independent clients show the same editable draft?

Review the [working draft](protocol.md) and [fixtures](protocol-fixtures.json). Implement a DOM-free encoder and decoder, then check round trips and rejection cases against the fixtures. Compare the result with the [existing formatter](../src/draft.ts). Resolve versioning and length limits before freezing the syntax.

Review [prior art and the provisional registration template](registration.md). Seek a shared inline format with AI Links before requesting a new scheme. Registration alone would tell us nothing about client support.

Run the protocol fixtures against two independent clients. Record the OS, browser, client version, date, maximum verified encoded length and evidence. Confirm that opening and canceling leave existing drafts intact and cause no submission, tool use or reference retrieval. After editing and sending, only the edited text should arrive, exactly once.

## 2. Test a temporary browser fallback

The [resolver experiment](resolver.md) is an optional deployment aid while native support is limited. Evaluate it separately from scheme conformance. Native handlers must work without it.

## 3. Polish the optional component

Keep one split button and no intermediate editor. The [component](component.md) can delegate preferences to the optional resolver or keep them on the publisher origin.

Test a generic **Open in app** action for native links alongside the existing **Copy prompt** default for local embeds. Keep the source selectable if scripting fails. Preserve keyboard navigation, focus return and clipboard feedback. Use the same protocol fixtures for plain links and component-generated links.

For the Useful Machinery pilot, compare the same setup task with manual copying. With consent, measure time to an editable draft, completion and fallback use outside the component. Use the results to decide whether a wider rollout is worthwhile.

## Release engineering

Keep the browser bundle within 10 KiB gzipped. Add a locked Nix package build, independently reproduced hashes and signed artifacts before publishing. The current devenv lock covers the development shell.
