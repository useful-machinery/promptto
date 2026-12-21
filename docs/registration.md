# URI scheme review and provisional registration

**Decision proposed for review, 21 December 2026.** Ask the AI Links authors and URI reviewers about an interoperable inline form before requesting another name. No request has been sent.

## Can we adopt an existing proposal?

Our minimum operation is to carry the whole draft in the link, preserve its text and optional reference, and leave submission to the reader. A handler must be able to construct the draft without fetching a manifest or contacting a publisher.

| Candidate | What it identifies or carries | Fit |
| --- | --- | --- |
| [AI Links v0.1](https://github.com/ail-spec/ail/blob/main/spec/ail-v0.1.md) and its [universal link proposal](https://github.com/ail-spec/ail/blob/main/proposals/universal-link.md) | A provider-neutral conversation manifest. The proposed `ail:` handler retrieves JSON from an HTTPS URL. | Closest match. Good for editable, hosted content. The authors deliberately exclude inline text. The manifest also requires metadata, strips some characters and lets consumers omit resources from the rendered message. |
| [Boone’s prompt draft, revision 01](https://datatracker.ietf.org/doc/html/draft-boone-prompt-uri-scheme-01) | A locator for a past interaction in an agent session log. | Useful for provenance. It cannot express our new unsent draft. Avoid overloading `prompt:`. |
| [Sogomonian’s ai draft](https://datatracker.ietf.org/doc/draft-sogomonian-ai-uri-scheme/) and [Seqentra’s review request](https://mailarchive.ietf.org/arch/msg/uri-review/dsYsFFPXXICirUBnXn7tkxa9euE/) | AI resource access and typed resource references respectively. | Different operations with competing spellings for `ai:`. |
| [Registered agtp scheme](https://www.iana.org/assignments/uri-schemes/prov/agtp) | An agent whose network endpoint is resolved through a registry. | The reader chooses an assistant locally in our design. The link contains no agent address. |

The [IANA registry](https://www.iana.org/assignments/uri-schemes/) checked on 21 December 2026 had no entry for `promptto`, `prompt` or `ail`. That check cannot rule out pending requests or unregistered use. A public proposal or an individual Internet-Draft does not establish registration or IETF endorsement.

### Question for AIL and URI reviewers

> Would you support a self-contained draft alongside the hosted-manifest form? Our use case is a publisher embedding an exact prompt and optional HTTPS reference in a README. The handler must be able to populate the composer offline, preserve the text, leave the reference unfetched and wait for an explicit Send. Is there an existing or pending scheme we should implement or extend?

Offer the [test cases](protocol-fixtures.json) for comparison. If a shared design satisfies these requirements, adopt its spelling and retire this candidate. Do not ship a private interpretation of `ail:`.

## If a new name is needed

The [scheme definition](protocol.md) gives applications a common way to request local composition. Publishers can express an exact draft without naming an assistant or requiring the handler to retrieve anything. This lets a reader use the same handler across publishers, even offline.

Follow [RFC 7595 §§4 and 7](https://www.rfc-editor.org/rfc/rfc7595.html#section-4). Provisional registration uses First Come First Served. Permanent registration requires Expert Review and prior mailing list review. An Internet-Draft is optional for a standalone provisional request.

1. Recheck the registry, deployed uses, Internet-Drafts and [URI review archives](https://mailarchive.ietf.org/arch/browse/uri-review/). Resolve conflicts before filing.
2. Confirm a public contact and change controller. Publish an immutable version of the definition and fixtures. Replace the placeholders below.
3. Request feedback at `uri-review@ietf.org` on the need for the scheme, prior art, grammar and security model. This is a voluntary step for the provisional route. Revise in light of feedback.
4. After approval to submit, send the completed template and stable reference to `iana@iana.org` under [§7.2](https://www.rfc-editor.org/rfc/rfc7595.html#section-7.2). The request is an IETF contribution. Keep the public record updated if the design changes.

## Draft request

The six fields follow [RFC 7595 §7.4](https://www.rfc-editor.org/rfc/rfc7595.html#section-7.4). The [scheme specification](protocol.md) contains the grammar, processing rules and security considerations.

```text
Scheme name: promptto

Status: Provisional

Applications/protocols that use this scheme name:
  Proposed for documentation tools, link generators and interactive
  AI assistant clients. The URI describes a new editable user draft
  with an optional HTTPS reference. The reader selects a handler
  and explicitly approves submission. Native deployment is pending.

Contact:
  [Public contact name and email]

Change controller:
  [Responsible person or organization and public contact email]

References:
  [Author], "The promptto URI scheme", working draft 0.1,
  21 December 2026, [stable URL to the scheme specification].
```
