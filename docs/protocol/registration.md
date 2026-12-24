# Provisional registration

This is a draft. No request has been sent. First, [check whether an existing proposal can carry the draft](prior-art.md).

## If a new name is needed

The [scheme definition](specification.md) gives applications a common way to request local composition. Publishers can express an exact draft without naming an assistant or requiring the handler to retrieve anything. This lets a reader use the same handler across publishers, even offline.

Follow [RFC 7595 §§4 and 7](https://www.rfc-editor.org/rfc/rfc7595.html#section-4). Provisional registration uses First Come First Served. Permanent registration requires Expert Review and prior mailing list review. An Internet-Draft is optional for a standalone provisional request.

1. Recheck the registry, deployed uses, Internet-Drafts and [URI review archives](https://mailarchive.ietf.org/arch/browse/uri-review/). Resolve conflicts before filing.
2. Confirm a public contact and change controller. Publish an immutable version of the definition and fixtures. Replace the placeholders below.
3. Request feedback at `uri-review@ietf.org` on the need for the scheme, prior art, grammar and security model. This is a voluntary step for the provisional route. Revise in light of feedback.
4. After approval to submit, send the completed template and stable reference to `iana@iana.org` under [§7.2](https://www.rfc-editor.org/rfc/rfc7595.html#section-7.2). The request is an IETF contribution. Keep the public record updated if the design changes.

## Draft request

The six fields follow [RFC 7595 §7.4](https://www.rfc-editor.org/rfc/rfc7595.html#section-7.4). The [scheme specification](specification.md) contains the grammar, processing rules and security considerations.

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
