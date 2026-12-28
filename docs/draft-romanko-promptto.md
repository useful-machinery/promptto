---
title: The promptto URI Scheme
docname: draft-romanko-promptto-00
category: info
submissiontype: IETF
v: 3
author:
  - fullname: Brian Romanko
    email: brian@usefulmachinery.com
informative:
  AIL:
    title: "Proposal: one universal AIL link, opened by the person's default assistant"
    target: https://github.com/ail-spec/ail/blob/main/proposals/universal-link.md
    author:
      - organization: AI Links
    date: 2026
...

--- abstract

This document defines the "promptto" Uniform Resource Identifier (URI)
scheme for opening an editable prompt in an assistant chosen by the user.
The URI carries the complete text so a handler can compose the draft
offline. Opening the URI neither submits the prompt nor authorizes the
assistant to act on it.

--- middle

# Introduction

A publisher can offer a prompt without knowing which assistant the reader
uses. An HTTPS link identifies a host, and an application-specific link
selects a client. Neither expresses the request to compose this text in
the reader's preferred assistant. Like "mailto" {{?RFC6068}}, "promptto"
requests composition. It omits the recipient and carries only plain text.

For example, this URI opens a draft containing "How do I install C++?":

~~~
promptto:?prompt=How%20do%20I%20install%20C%2B%2B%3F
~~~

# Related Work

The proposed "ail" scheme {{AIL}} points to a manifest that the handler
fetches over HTTPS. The proposed "prompt" scheme
{{?I-D.boone-prompt-uri-scheme-01}} identifies a past interaction in an
agent's session log. A "promptto" URI carries the complete text of a new,
unsent prompt so the handler can compose it offline.

# Conventions

{::boilerplate bcp14}

# Syntax

The following grammar uses ABNF {{!RFC5234}} with case-sensitive strings
{{!RFC7405}}. The rules unreserved and pct-encoded come from {{!RFC3986}}.

~~~ abnf
promptto-uri = "promptto:" "?" %s"prompt=" value
value        = 1*( unreserved / pct-encoded / "+" )
~~~

The scheme is case-insensitive. The field name is case-sensitive.
The path is empty. There is no authority, fragment or second field.

# Prompt text

A prompt is a sequence of Unicode scalar values. Producers and handlers
MUST reject U+0000, malformed text and empty or whitespace-only prompts.
Whitespace comprises U+0009 through U+000D, U+0020, U+00A0, U+1680,
U+2000 through U+200A, U+2028, U+2029, U+202F, U+205F, U+3000 and U+FEFF.

Both parties MUST replace CRLF pairs with LF, then replace remaining CR
characters with LF. They MUST preserve all other characters. Two prompts
are equivalent if their resulting scalar sequences are identical.

# Encoding and decoding

Producers MUST encode the validated text as UTF-8 {{!RFC3629}}, leave
unreserved bytes unchanged and percent-encode every other byte using
uppercase hexadecimal digits. They prepend `promptto:?prompt=`.

Handlers MUST match the entire URI against the grammar before decoding.
They MUST reject unknown or duplicate fields and even empty fragments.
They MUST decode percent escapes exactly once, accept either hexadecimal
case and reject invalid UTF-8. They then apply the prompt text rules above.

A literal plus sign decodes to a plus sign, never a space. For example,
`C++%20%2520` decodes to `C++ %20`. Form decoders can corrupt this text.
An encoded ampersand is content, even in `%26send%3D1`.

# Handler behavior

A handler MUST reject invalid URIs without opening a composer, changing
preferences or writing to the clipboard. It SHOULD explain the error.
It MAY decline any request. If it accepts, it MUST display
the complete prompt in a fresh, editable draft. Editing or canceling MUST
leave existing conversations and drafts intact.

Opening or canceling MUST NOT trigger model submission or tool execution.
The handler MAY use the network to initialize the composer, but MUST NOT
transmit any part of the prompt until the user explicitly chooses to send
it. The handler MUST submit only the text the user approved, exactly once.

# Security Considerations

Treat all input as untrusted. A URI authenticates neither the publisher
nor the handler. The handler MUST NOT let the URI select an assistant or
model, override the user's destination, or supply system instructions,
attachments or callbacks. It MUST treat embedded URLs as text and MUST NOT
pass the prompt to a shell, execute commands or write to the clipboard
as a side effect of opening the URI.

Handlers MUST reveal misleading control characters during review or
decline the request. They MUST bound resource use and reject drafts they
cannot display faithfully, including oversized drafts, without truncation.

Browsers, operating systems and messaging services can retain complete
URIs. Producers SHOULD exclude secrets. Handlers MUST NOT log prompt text.

# IANA Considerations

IANA is requested to add the following entry to the Uniform Resource
Identifier (URI) Schemes registry under {{?RFC7595}}.

Scheme name:
: promptto

Status:
: Provisional

Applications/protocols that use this scheme name:
: Proposed for publishers of prompts and interactive assistant clients.

Contact:
: Brian Romanko (brian@usefulmachinery.com)

Change controller:
: Brian Romanko (brian@usefulmachinery.com)

References:
: This document.

--- back
