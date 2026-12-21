# The promptto URI scheme

**Working draft 0.1** · Proposed for interoperability testing. The scheme name is unregistered and open for review.

A `promptto:` URI describes a new, editable user draft for an AI assistant. The URI carries all the information needed to compose the draft offline. The reader chooses the handler through their device or application. The publisher cannot select a destination.

Activation requests composition only. The handler must wait for a separate, deliberate action by the reader before sending anything.

## Example

A documentation author wants a reader to ask “How do I install C++?” with a link to a setup guide.

```text
promptto:?prompt=How%20do%20I%20install%20C%2B%2B%3F&context=https%3A%2F%2Fexample.org%2Fsetup
```

A text-only assistant should show exactly this draft.

```text
How do I install C++?

Context: https://example.org/setup
```

The reader can edit, cancel or send. Opening the draft must never trigger model submission, tool execution or retrieval of the reference. Canceling must leave existing drafts and conversations intact.

## Syntax

Use the generic syntax of [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986.html) and [ABNF](https://www.rfc-editor.org/rfc/rfc5234.html) with [case-sensitive literals](https://www.rfc-editor.org/rfc/rfc7405.html). Import `unreserved` and `pct-encoded` from RFC 3986 §2.

```abnf
promptto-uri = "promptto:" "?" fields
fields       = prompt [ "&" context ] / context "&" prompt
prompt       = %s"prompt=" value
context      = %s"context=" value
value        = 1*( unreserved / pct-encoded / "+" )
```

The scheme name is case-insensitive. The path is empty. There is no authority. The query carries the draft. Fragments have no defined role and this profile rejects them. Only complete absolute URIs are supported. A bare path such as `promptto:hello` is invalid.


## Data model

| Field | Occurrences | Meaning |
| --- | --- | --- |
| `prompt` | Exactly one | Plain text supplied by the publisher |
| `context` | Zero or one | An absolute HTTPS reference supplied by the publisher |

**Prompt.** Accept Unicode scalar values except U+0000. Reject malformed Unicode and text consisting entirely of whitespace, including empty text. For this draft, whitespace means U+0009–U+000D, U+0020, U+00A0, U+1680, U+2000–U+200A, U+2028, U+2029, U+202F, U+205F, U+3000 and U+FEFF. Replace CRLF and remaining CR with LF. Preserve all other characters, including leading and trailing spaces, repeated line breaks and combining marks. Do not trim or normalize Unicode.

**Context.** Require a literal `https://` prefix, matched case-insensitively, followed by a nonempty authority. Reject whitespace, ASCII controls, DEL, backslashes and any literal `@` in the authority, including empty credentials. Parse without a base using the [URL Standard](https://url.spec.whatwg.org/#concept-basic-url-parser). Reject parsing failure, missing host or credentials. Keep the original validated string, including query, escapes and fragment. Never infer a reference from the publisher URL or referrer.

The link cannot specify an assistant, callback, model, system instruction, working directory, attachment, tool, execution mode or send flag. Text such as `&send=1` inside the prompt is ordinary content.

## Encoding and decoding

### Writing a link

1. Validate the fields and normalize prompt line endings.
2. Encode each value separately as [UTF-8](https://www.rfc-editor.org/rfc/rfc3629.html). Leave only ASCII letters, digits and `-._~` unescaped. Write every other byte as a percent sign and two uppercase hexadecimal digits, following [RFC 3986](https://www.rfc-editor.org/rfc/rfc3986.html#section-2).
3. Begin with lowercase `promptto:?`. Write `prompt` first and `context` second when present. Use a literal `&` between fields. When embedding the resulting URI in HTML, escape the attribute separately, including writing the separator as `&amp;` in HTML source.

A space becomes `%20`. A plus becomes `%2B`. The three characters `%20` already present in a reference become `%2520` in the outer link.

### Reading a link

1. Match the complete URI against the grammar before decoding. Read the raw query after `promptto:?`. Reject an authority, a nonempty path or a fragment, including an empty fragment delimiter.
2. Split on literal `&` before decoding. Each segment must have a literal field name, one literal `=` and a value. Accept either field order. Reject missing, duplicate, unknown, encoded or incorrectly cased names and empty segments.
3. Accept only unescaped ASCII letters, digits, `-._~`, literal `+` and complete percent escapes in each value. Accept either hexadecimal case. Treat a literal `+` as plus. Form decoding would change it to a space.
4. Decode percent escapes exactly once. Reject invalid UTF-8 instead of inserting replacement characters. Apply the data model above. Never split or decode the resulting text again.

Reject an invalid link as a whole. Explain the error without echoing the draft in logs. Do not open an assistant, fetch a reference, change a preference or write to the clipboard.

Two drafts are equivalent when their normalized prompts and original validated context strings match exactly, including whether context is absent. To serialize either draft canonically, follow the writing rules above.

## Handler behavior

A handler may decline the request. If it accepts, it must open a fresh composer and show the full draft. Editing or canceling must leave earlier drafts and conversations intact. A send action must submit only the content the reader approved, exactly once.

A client with a separate reference field may show the prompt and full reference separately. A text-only client uses the prompt followed, when context exists, by exactly two LF characters, `Context: ` and the original validated URL. Add no final newline. The reference is inert text. Receiving the URI does not authorize fetching it.

If an implementation cannot preserve the draft, handle its length or prevent command interpretation, it must decline the handoff. It must never truncate the text, split it into multiple requests, silently change destinations or write to the clipboard without a reader action.

## Security and privacy

Treat links from any source as untrusted. A registered handler could be malicious. A link provides no proof of publisher identity. A saved preference selects a composer only. Never execute commands, fetch resources, pass text to a shell or elevate text to system instructions. Reveal misleading control characters during review or decline the handoff if faithful display is impossible. Require a separate deliberate send action.

Do not place secrets in URIs. Browsers, operating systems, applications and link-sharing services may retain them. Validate input before decoding into application structures, bound resource use, and decline oversized input without truncation or logging the prompt. Prompt text and references must never choose a callback or destination.

## Interoperability

The [test cases](protocol-fixtures.json) contain complete URIs. For each valid case, compare the decoded fields, canonical URI and text-only draft. For invalid cases, verify rejection before any side effect. Test two independent handlers for fidelity, cancellation and explicit submission. Include offline composition and confirm that neither opening nor canceling retrieves the optional reference.

The draft number identifies this document. There is no version field on the wire.
