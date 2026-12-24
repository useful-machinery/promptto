# Open questions

## What happens after a click?

The [local demo](component.md#try-the-demo) builds links to eleven destinations. Browser tests check where the links point. We still need [evidence from real apps](../CONTRIBUTING.md#check-an-app) before enabling any of them in ordinary embeds.

Check the button with a keyboard and screen reader. Try a blocked popup, disabled storage and a missing desktop app. Can the reader still copy the prompt and tell what happened?

## Is a shared preference worth another site?

The [resolver](resolver.md) lets a new site ask which app to use. A returning site uses its own cached choice, even if the reader switched apps elsewhere. Try both paths across browser profiles and compare the result with a site that remembers only its own choice.

With consent, compare the time it takes to reach an editable draft by hand and with the button. Record failures and uses of Copy outside the component.

## Can two apps agree on a draft?

The [parser](../src/protocol.ts) checks the [fixtures](protocol/fixtures.json) and returns draft text. Add a public encoder and round-trip tests. Settle length limits and versioning before freezing the [syntax](protocol/specification.md).

Run the same cases through two independent handlers. Check that each can compose offline, preserve the text and leave the reference alone. Neither handler should need the browser resolver.

Review [existing proposals](protocol/prior-art.md) with the AI Links authors before pursuing [registration](protocol/registration.md).

## Can someone else reproduce a release?

The build checks the component’s 10 KiB gzip budget. The devenv lock pins the development shell. Package the release with Nix, compare artifact hashes from independent builds and sign the release.
