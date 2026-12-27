# Open questions

## What happens after a click?

The [local demo](component.md#try-the-demo) uses the same links as ordinary embeds. Browser tests check where the links point. Collect [results from real apps](../CONTRIBUTING.md#check-an-app) to document which clients preserve the draft and which submit it immediately.

Check the button with a keyboard and screen reader. Try an interrupted return, disabled storage and a missing desktop app. Can the reader still copy the prompt and tell what happened?

## Is a shared preference worth another site?

The [domain resolver](resolver.md) lets a new site ask which app to use. A returning site uses its own cached choice, even if the reader switched apps elsewhere. Try both paths across browser profiles and compare the result with a site that remembers only its own choice.

With consent, compare the time it takes to reach an editable draft by hand and with the button. Record failures and uses of Copy outside the component.

## Can two apps agree on a draft?

The [parser](../src/protocol.ts) checks the [fixtures](protocol/fixtures.json) and returns draft text. Add a public encoder and round-trip tests. Settle length limits and versioning before freezing the [syntax](protocol/specification.md).

Run the same cases through two independent handlers. Check that each can compose offline and preserve the text. Neither handler should need the domain resolver.

Review [existing proposals](protocol/prior-art.md) with the AI Links authors before pursuing [registration](protocol/registration.md).

## Can someone else reproduce a release?

The build checks the component’s 10 KiB gzip budget. The devenv lock pins the development shell. Package the release with Nix, compare artifact hashes from independent builds and sign the release.
