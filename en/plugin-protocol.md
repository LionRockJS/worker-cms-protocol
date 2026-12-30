# CMS Plugin Protocol

<!-- {% raw %} Keeps Jekyll from running the template code shown in this file. -->

**Version:** 1 (draft)
**Draft revision:** 1 ([changes](changelog.md))
**Status:** Draft revision 1 finalized
**Reference host:** [Worker CMS](https://github.com/LionRockJS/worker-cms)
**Reference plugin SDK:** `@lionrockjs/worker-cms-plugin`
**Companions:** [CMS Core Protocol](cms-core-protocol.md), [CMS Features Protocol](cms-features-protocol.md), [CMS Publish Protocol](cms-publish-protocol.md), [CMS Security Protocol](cms-security-protocol.md), [CMS Conformance Protocol](cms-conformance-protocol.md)

This document specifies how a content management system (the *host*) and an
independently deployed extension (a *plugin*) discover, authenticate and call
each other over HTTPS. It is written so that a developer can build either side
without reading the reference implementation: a new CMS that runs existing
plugins, or a new plugin that runs on any conforming CMS. The content model that both
sides share is in the companion document,
[CMS Core Protocol](cms-core-protocol.md). Media, search, credits and other optional
features are in the [CMS Features Protocol](cms-features-protocol.md).

## Contents

1. [Conventions](#1-conventions)
2. [Architecture](#2-architecture)
3. [Conformance](#3-conformance)
4. [Transport and authentication](#4-transport-and-authentication)
5. [Manifest](#5-manifest)
6. [Registration, identity and approval](#6-registration-identity-and-approval)
7. [Tenant enrollment](#7-tenant-enrollment)
8. [Content model](#8-content-model)
9. [Host API: core](#9-host-api-core)
10. [Host API: optional modules](#10-host-api-optional-modules)
    - [CMS peer replication](#108-cms-peer-replication)
11. [Lifecycle hooks](#11-lifecycle-hooks)
12. [Publish targets](#12-publish-targets)
13. [Admin UI](#13-admin-ui)
14. [Editor, create and read views](#14-editor-create-and-read-views)
15. [Errors, limits and retries](#15-errors-limits-and-retries)
16. [Versioning and extension](#16-versioning-and-extension)
17. [Security considerations](#17-security-considerations)
18. [Appendix A: minimal plugin](#appendix-a-minimal-plugin)
19. [Appendix B: implementation checklists](#appendix-b-implementation-checklists)
20. [Appendix C: reference host notes](#appendix-c-reference-host-notes)

---

## 1. Conventions

The key words MUST, MUST NOT, REQUIRED, SHOULD, SHOULD NOT, RECOMMENDED, MAY and
OPTIONAL are to be interpreted as described in RFC 2119 and RFC 8174 when, and
only when, they appear in capitals.

An instruction in a rule that uses none of these words, such as "Require a reason" or
"Never store a token", is as binding as MUST or MUST NOT. Parts marked informative are the
exception.

- JSON bodies are UTF-8 and sent with `content-type: application/json`.
- Regular expressions use ECMAScript syntax.
- Header names are case-insensitive and shown in lower case.
- `KiB` and `MiB` are powers of 1024.
- A trailing `?` on a field in a shape marks it optional.
- Unless a section states their format, timestamps in responses are opaque strings
  that sort chronologically within one host. Consumers SHOULD NOT assume one exact
  format for them.

| Term | Meaning |
| --- | --- |
| Host | The CMS. Owns content, users, permissions and approvals. |
| Plugin | A standalone HTTPS service that extends the host. |
| Tenant | One host as seen by a plugin that serves several. |
| Tenant id | The host's canonical origin, such as `https://cms.example.com`. |
| Pairwise secret | The shared secret for exactly one (host, plugin) pair. |
| Page | The unit of content. Every page has a *page type*. |
| Lect | A page's structured content, a JSON object, see 8.2. |
| Blueprint | The field declaration for a page type. |
| Owned type | A page type declared in the plugin's own blueprint. |
| Delegated type | A page type owned elsewhere that a plugin asks to read or write. |
| Admin | A person who may manage plugins on the host. |

## 2. Architecture

```
              GET  /__plugin/manifest            (public)
              POST /__plugin/hooks/*             (secret)
  +--------+  POST /__plugin/publish/*           (secret)   +----------+
  |        |  ANY  /__plugin/admin/*             (secret)   |          |
  |  HOST  | ------------------------------------------->   |  PLUGIN  |
  |        |                                                |          |
  |        | <-------------------------------------------   |          |
  +--------+  ANY  /__cms/*                      (secret)   +----------+
```

- The host calls the plugin under the reserved path prefix `/__plugin`.
- The plugin calls the host under the reserved path prefix `/__cms`.
- Static plugin assets are served from the plugin's `/assets/`.
- Browsers talk only to the host. The host proxies plugin pages, so a plugin
  never receives the host's cookies.

A plugin's manifest is a **request** for access. The host's admin decides what
is granted. Declaring something never grants it.

## 3. Conformance

Each participant MUST follow the [CMS Security Protocol](cms-security-protocol.md)
for its role and enabled features. Use the [CMS Conformance Protocol](cms-conformance-protocol.md)
to test and report the parts implemented. Optional modules remain optional.

An implementation conforms to **Core** and to any set of the optional modules.

| Module | Host provides | Plugin provides | Section |
| --- | --- | --- | --- |
| **Core** | Registration, approvals, authentication, page and tag API | Manifest, secret checks | 4, 5, 6, 8, 9, 15 |
| Enrollment | Ticket issue and claim endpoint | Enroll and revoke endpoints | 7 |
| Hooks | Event delivery | Hook endpoints | 11 |
| Replication | Scoped reads and conditional updates | Private replica and queued push | 10.8 |
| Publishing | Publish fan-out, publish API | Publish endpoints | 12, 10.1 |
| Admin UI | Admin proxy, navigation, sanitizing, shared pages and assets | Admin routes and templates | 13 |
| Editor views | Delegated edit, create and read views | View endpoints | 14 |
| State | Key-value API | none | 10.2 |
| Sequences | Counter API | none | 10.3 |
| Files | File API | none | 10.4 |
| Limits | Quota enforcement and API | none | 10.5 |
| Credits | Pricing, charging and API | none | 10.6 |
| Audit and holds | Audit and retention API | none | 10.7 |

Rules:

- A host that omits an optional module MUST answer that module's routes with
  `404`. It MUST still accept a manifest that declares the module's fields and
  ignore them. Explicit `requiresSecurity` requirements still apply (5.2).
  Replication uses existing routes. A request for peer registration MUST
  stay inactive when §10.8 is unsupported. Never treat it as a normal plugin.
- A plugin MUST treat `404` on an optional module's collection route as "not
  supported" and either degrade or report the missing module clearly.
- A plugin MUST declare only the features it implements.
- A host states its modules at `GET /__cms/protocol`, see 16.2.

## 4. Transport and authentication

### 4.1 URLs

- All calls MUST use HTTPS. A host MAY allow `http://localhost` for development.
- The plugin's base URL is registered by an admin. A host MUST reject URLs that
  resolve to loopback, private, link-local or otherwise internal addresses,
  except where its operator has explicitly allowed one. It MUST check at
  registration and enforce this policy on every connection, as in
  [Security §3](cms-security-protocol.md#3-connections-and-tenants).
- The host MUST NOT follow redirects on calls to a plugin, and the plugin MUST NOT
  follow redirects on calls to the host. A redirect would hand the request, with its
  tokens and data, to another origin.
- The host MUST time out plugin calls. 15 seconds is RECOMMENDED.
- The plugin MUST call the host at its canonical origin. A host MAY answer a
  request on any other origin with `308` (GET, HEAD) or `404` (all other
  methods).

### 4.2 The pairwise secret

Each (host, plugin) pair has its own secret. Both sides sign their requests with keys that
they derive from it (4.7). The secret itself is sent only once, in the enrollment claim
(7.3).

- The secret MUST be at least 32 characters from a cryptographically secure
  source.
- For calls using the pairwise secret, both sides MUST check the signature before
  parsing any other trusted header or performing any work.
- Neither side may log the secret, place it in a URL, or send it in a request or response,
  with the single exception of the enrollment claim.
- A secret MUST NOT be reused for signing public links or tokens. Use a separate
  key for those.

### 4.3 Host to plugin requests

| Header | Sent on | Value |
| --- | --- | --- |
| `x-cms-signature`, `x-cms-timestamp`, `x-cms-request-id` | Every call using the pairwise secret | Proof of the sender, see 4.7 |
| `x-cms-tenant` | Every call using the pairwise secret | Tenant id. Omitted only when the host has no canonical origin configured |
| `x-cms-user` | Admin and view calls | JSON, see 4.4 |
| `x-cms-ui-locale` | Admin calls | Locale code of the admin interface |
| `x-cms-operation-id` | Hooks, publish calls and replayed work | Idempotency key. The same operation keeps its id on retry |
| `x-cms-page-revision` | Publish page and remove page | Increasing revision for the page at this target (12) |
| `x-cms-background-job` | Replayed admin work | `1` when no person is waiting for the response |

The plugin MUST resolve the tenant and the secret from the **same** stored
record: look up `x-cms-tenant`, then check the signature with that record's
secret. It MUST take the host's URL from that record and MUST NOT
accept a host URL from request input.

If `x-cms-tenant` is absent, a plugin MAY accept the call only while it has
exactly one tenant configured.

A failed check MUST answer `403`. A plugin with no tenant configured SHOULD
answer `500`.

These plugin routes are public and MUST NOT require a signature:

- `GET /__plugin/manifest`
- `GET /__plugin/views/*`
- `GET /assets/*`
- `POST /__plugin/tenants/enroll` (authenticated by its ticket)

Every other `/__plugin/*` route MUST require one.

### 4.4 The `x-cms-user` object

```json
{
  "id": 42,
  "email": "***",
  "name": "***",
  "role": "editor,moderator",
  "permissions": ["events:edit"],
  "pii_reveal": false,
  "acting_token": "opaque-string"
}
```

| Field | Meaning |
| --- | --- |
| `id` | Stable user id, a number or string. Use this for identity |
| `email`, `name` | Display values. A host MAY mask them as `***`, so a plugin MUST NOT rely on them. A plugin that needs the email asks for it, see 8.9 |
| `role` | Comma-separated role names. Every host has `admin`, `editor`, `moderator` and `viewer`, see core protocol [11.2](cms-core-protocol.md#112-roles) |
| `permissions` | Only the permissions **this plugin** declared and this user holds |
| `pii_reveal` | Whether the user may see protected fields on the host. It grants the plugin nothing by itself, see 8.8 |
| `acting_token` | REQUIRED proof on signed-in admin and view calls, see 4.6 |

A plugin MUST trust this header only after the signature check, and MUST enforce
its own permissions from `permissions`. The host has authorized entry to the
plugin, not each action inside it.

### 4.5 Plugin to host requests

The unsigned enrollment claim follows §7.3 instead of this table.

| Header | Required | Value |
| --- | --- | --- |
| `x-plugin-id` | Yes | The manifest `id` |
| `x-cms-signature`, `x-cms-timestamp`, `x-cms-request-id` | Yes | Proof of the sender, see 4.7 |
| `x-acting-user-token` | For user actions | The `acting_token` from the request being served |
| `x-cms-service-token` | For unattended actions under Security §5, §§8.8 and 10.8 | Host-issued, scoped service credential |
| `If-Match` | Optional for ordinary single-page PUT/PATCH, required for peer PATCH | Copy the ETag from the single-page GET (§§9.4, 10.8) |
| `x-cms-operation-id` | Peer PATCH, `POST /pages/unpublish`, `DELETE /files` | Unique operation UUID, unchanged on retry (§§10.8, 15.3) |
| `x-acting-user-id` | No | A user id. An unverified claim, see 4.6 |
| `x-mask-style` | No | `partial` asks for partial masks instead of `***`, see 8.5 |

Authentication failures:

| Status | `error` | Cause |
| --- | --- | --- |
| 400 | `missing_plugin_id` | No `x-plugin-id` |
| 403 | `unknown_plugin` | Not registered, disabled or unavailable |
| 403 | `forbidden` | Missing or wrong signature |
| 403 | `request_expired` | Signed too long ago, or too far in the future (4.7) |
| 409 | `request_replayed` | The request id was used before (4.7) |
| 503 | `plugin_api_unavailable` | The host holds no secret for this plugin |

Host API routes MUST NOT use cookies.

### 4.6 Acting for a user

When a plugin calls the host because a signed-in user asked for it, it MUST
return that user's `acting_token` as `x-acting-user-token`. This lets the host
attribute a change with proof, decide what a search may match (8.6), and charge
that user (10.6).

- The token is opaque. A plugin MUST NOT parse, store or log it.
- The host MUST bind the token to the tenant, the plugin, the user and a short
  lifetime. 15 minutes is RECOMMENDED. For interactive work it MUST bind it
  to the live session. At execution, recheck current roles, user status and
  applicable page access. For host replay see [Features §8.2](cms-features-protocol.md#82-actions-of-plugins).
- Apply [Security §4](cms-security-protocol.md#4-acting-for-a-user) on user calls.
  Unattended creating, copying, updating, deleting, publishing and uploading, usage
  reports and retention holds require the separate authorization in [Security
  §5](cms-security-protocol.md#5-service-actions). Never accept a service token in place
  of required user proof. See §§8.8 and 10.8 for scheduled reads and the separate
  disclosure checks.
- `x-acting-user-id` alone is the plugin's own claim. A host MUST record it as
  unverified and MAY refuse it. It MUST NOT charge anyone on that claim.
- Work a plugin hands to its own queue or background task, but finishes while the
  token is valid, can pass the token along. It MUST NOT be stored for later.
- Scheduled and public flows have no acting user. A plugin MUST NOT invent one.

| Status | `error` | Cause |
| --- | --- | --- |
| 401 | `invalid_acting_token` | Expired, malformed or bound to something else |
| 400 | `acting_user_conflict` | The token and `x-acting-user-id` disagree |
| 401 | `acting_token_required` | Required proof is absent |
| 400 | `acting_context_conflict` | Both service and user credentials or claims |
| 401 | `invalid_service_token` | Invalid, expired, revoked or mismatched service proof |
| 403 | `forbidden_service_action`, `forbidden_user_action` | The caller lacks authority for this operation |

### 4.7 Signed requests

Both directions require signatures for calls using the pairwise secret.
Public plugin routes (§4.3) and the ticket claim (§7.3) are exempt.
For every other call the receiver MUST refuse a missing or invalid signature.
A sender MUST NOT send the secret itself, for example in
`x-plugin-secret`, and a receiver MUST NOT accept it in place of a signature.

| Header | Value |
| --- | --- |
| `x-cms-timestamp` | The time of signing, in whole seconds since 1970 (UTC) |
| `x-cms-request-id` | A new random UUID for every request, retries included |
| `x-cms-signature` | `v1=`, then the signature as base64url without padding |

The signed text is UTF-8. It has these lines, with one line feed between them and none at
the end:

1. `0xcms/request/v1`;
2. the method in capitals;
3. the path and query, exactly as sent;
4. the SHA-256 of the body as sent, in lower-case hex. A request without a body has the
   hash of zero bytes;
5. one line for each signed header, as `name:value`, sorted by name. The name is in lower
   case, and the value has no spaces around it.

The signed headers are `content-type`, `if-match`, `x-mask-style` and every header whose
name starts with `x-cms-`, `x-acting-` or `x-plugin-`, except `x-cms-signature`. The
receiver takes them from the request that arrived. A header that was added, changed or
removed on the way therefore makes the signature wrong.

The signature is HMAC-SHA-256 of that text. Each direction has its own key of 32 bytes,
derived with HKDF and SHA-256 from the UTF-8 bytes of the pairwise secret, with an empty
salt. The info text is `0xcms/request-signing/v1/host-to-plugin` or
`0xcms/request-signing/v1/plugin-to-host`.

- The receiver MUST compare the signature in constant time, and MUST refuse a request in
  which a signed header appears twice.
- It MUST then refuse a timestamp that is more than five minutes from its own clock.
- It MUST then refuse a request id that it has accepted before from the same sender. It
  MUST remember an id for at least ten minutes, in a place that all its instances share.
  It MAY leave this check out for `GET` and `HEAD`.
- A retry is a new request with its own time, id and signature. `x-cms-operation-id` stays
  the same and tells the receiver that the work is the same.
- The value of a signed header MUST be ASCII. In a header with JSON, write other
  characters as `\u` and four hex digits.
- Responses are not signed. HTTPS proves who sent them.

Examples:

```json
{
  "secret": "test-secret-0123456789-abcdefghij",
  "requests": [
    {
      "direction": "host-to-plugin",
      "method": "POST",
      "target": "/__plugin/hooks/create?x=a%20b",
      "headers": {
        "content-type": "application/json",
        "user-agent": "cms",
        "x-cms-operation-id": "op-1",
        "x-cms-request-id": "5b1f0c52-3a5e-4c1e-9d55-6f2f6d0c7a11",
        "x-cms-tenant": "https://cms.example.com",
        "x-cms-timestamp": "1775039400"
      },
      "body": "{\"page\":{\"id\":7,\"page_type\":\"event\"}}",
      "signed_text": "0xcms/request/v1\nPOST\n/__plugin/hooks/create?x=a%20b\ndaa8de76fa5b175ee7efa5139f24c5c113101a8aa33539b3d5f5c8ae5eb77d29\ncontent-type:application/json\nx-cms-operation-id:op-1\nx-cms-request-id:5b1f0c52-3a5e-4c1e-9d55-6f2f6d0c7a11\nx-cms-tenant:https://cms.example.com\nx-cms-timestamp:1775039400",
      "signature": "v1=bumOXpNui8I28Iqg6HLrnU-lkF_W2_DN21uxy40fClk"
    },
    {
      "direction": "plugin-to-host",
      "method": "GET",
      "target": "/__cms/protocol",
      "headers": {
        "x-cms-request-id": "0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d",
        "x-cms-timestamp": "1775039401",
        "x-plugin-id": "labeler"
      },
      "body": "",
      "signed_text": "0xcms/request/v1\nGET\n/__cms/protocol\ne3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855\nx-cms-request-id:0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d\nx-cms-timestamp:1775039401\nx-plugin-id:labeler",
      "signature": "v1=4k7MQ3YYvDZ1Ku0syO3YXoI2ucmbLkXpDJXlLn7mzOs"
    }
  ]
}
```

### 4.8 What each route needs

Every route in this table needs a valid signature (4.7). The unsigned enrollment
claim follows §7.3. A route that takes a user or a service grant answers
`401 acting_token_required` without either. When a user token is sent, the host also checks
the user's own permission ([Security §4](cms-security-protocol.md#4-acting-for-a-user)), except
for a lookup (8.7) and where the plugin's permissions stand in for it (8.10).

Without a user, no route reads, finds or changes a page with limited access. The page counts
as not found, even where the table says that no user is needed (core protocol,
[11.4](cms-core-protocol.md#114-page-access)).

| Route under `/__cms` | Scope or approval | User or service grant |
| --- | --- | --- |
| `GET /protocol`, `/content-meta`, `/limits` | None | Not needed |
| `GET /pages`, `GET /pages/:id`, `POST /pages/list-batch`, `/pages/search` | Read scope | Not needed for masked values. Real values and searches of labelled fields as in 8.6 and 8.8 |
| `POST /pages/lookup` | Read scope and `lookup:<type>` | Not needed (8.7) |
| `POST /pages`, `/pages/batch`, `/pages/duplicate` | Write scope | User, or `page-create` only if no positive fee applies (10.6) |
| `PUT`, `PATCH /pages/:id`, `PATCH /pages/batch` | Write scope | User, or `page-update`. A service also needs `page-publish` to change the publication window or republish automatically ([Security §5](cms-security-protocol.md#5-service-actions)) |
| All deletions of pages (9.9) | Write scope | User, or `page-delete` |
| `POST /pages/publish`, `/pages/unpublish` | Write scope and `publish:trigger` | User, or `page-publish` |
| `POST /tags/ensure` | A taxonomy the plugin may use (9.11) | Not needed |
| `POST /taxonomies/ensure` | `taxonomy:create` | Not needed |
| `POST /ingest/submissions` | The `submission` hook | Not needed |
| All of `/state` and `/sequences` | None | Not needed |
| `GET`, `HEAD /files` | An approved prefix | Not needed |
| `PUT /files` | An approved prefix | User, or `file-upload` |
| `DELETE /files` | An approved prefix | User, or `file-delete` |
| `GET /credits`, `/credits/quote`, `/credits/subscriptions` | None | Not needed |
| `POST /credits/charge` | None | User only |
| `POST /credits/usage` | None | User, or `usage-report` |
| `POST /credits/refund`, `/credits/plugin-grant` | None | Not needed |
| `POST /audit/events` | Read scope | Not needed |
| `GET /audit/events` | Read scope and `audit:read` | User only |
| `POST /holds` | Write scope and `holds:place` | User, or `place-hold` |

A peer registration may use fewer routes, with the proof stated in 10.8.

## 5. Manifest

`GET /__plugin/manifest` returns one JSON object. It MUST be public, MUST contain
no secrets, and MUST be at most 256 KiB. A host SHOULD cache it briefly (60
seconds is RECOMMENDED).

```json
{
  "id": "events",
  "name": "Events",
  "version": "1.4.0",
  "protocolVersion": 1,
  "requiresSecurity": ["tenant-isolation", "acting-user-required"],
  "trustLevel": "trusted-ui",
  "autoTenant": true,
  "hooks": ["publish", "delete"],
  "nav": [{ "label": "Events", "href": "list", "permissions": ["events:view"] }],
  "permissions": [
    { "value": "events:view", "label": "View events" },
    { "value": "events:edit", "label": "Edit events" }
  ],
  "contentTypes": {
    "blueprint": {
      "event": ["name", "@date", "*venue", { "speakers": ["@email", "name"] }]
    },
    "sensitiveFields": {
      "event": { "fields": { "speakers[*].email": { "class": "pii", "kind": "email" } } }
    },
    "readTypes": ["contact"]
  }
}
```

A host MUST ignore fields it does not recognize. Unknown requirements in
the recognized `requiresSecurity` array follow Security §2.

### 5.1 Identity fields

| Field | Type | Rules |
| --- | --- | --- |
| `id` | string | REQUIRED. `^[a-z][a-z0-9-]{0,63}$`. Permanent |
| `name` | string | REQUIRED. 1 to 200 characters |
| `version` | string | REQUIRED. 1 to 100 characters. SemVer is RECOMMENDED |
| `protocolVersion` | integer | OPTIONAL, RECOMMENDED. The protocol version the plugin speaks, default 1, see 16.1 |
| `protocolDraft` | integer | OPTIONAL, RECOMMENDED while version 1 is a draft. The draft revision the plugin was built for, see 16.1 |
| `workerVersion` | string or `{ id, tag?, timestamp? }` | OPTIONAL deployment revision, used to refresh cached views and assets. Falls back to `version` |

### 5.2 Behavior fields

All except `trustLevel` are OPTIONAL.

| Field | Type | Meaning |
| --- | --- | --- |
| `requiresSecurity` | string[] | Required host controls. Missing requirements block activation, see [Security §2](cms-security-protocol.md#2-security-requirements) |
| `trustLevel` | string | REQUIRED. `server-only`, `sandboxed-ui` or `trusted-ui`, see 5.3 |
| `capabilities` | string[] | Extra powers needing their own approval. Defined: `taxonomy:create`, `publish:trigger`, `audit:read`, `holds:place` (10.7), `identity:email` (8.9), `permit:own-pages` and `permit:approved-reads` (8.10), `lookup:` (8.7), `reveal:`, `reveal-spi:`, `reveal-phi:` (8.8) and `replicate:` (10.8) followed by a page type. Only `reveal:*` may request multiple types for review |
| `hooks` | string[] | Any of `create`, `submission`, `update`, `publish`, `unpublish`, `delete`, `restore`, `purge`, `tag`, see section 11. A host ignores a name it does not know |
| `replication` | boolean | Requests peer registration under §10.8. Default false. No authority by itself |
| `publishTarget` | boolean | Receives publish traffic, see section 12 |
| `pageRevisions` | boolean | Supports ordered publication and removal in section 12. Required for new page deliveries |
| `staleRevisionErrors` | boolean | Returns `409` and `latest` as specified in §12. Required for new page deliveries |
| `autoPublishTypes` | string[] | Owned types proposed for republication on save once live. Separate approval per type (6.3) |
| `autoTenant` | boolean | Supports enrollment, see section 7 |
| `tenantVars` | string[] | Names of plugin settings an admin can set per tenant, see 5.8 |
| `serviceJobs` | object[] | Unattended jobs an admin can allow, see 5.11 |
| `nav` | object[] | Admin navigation, see 5.4 |
| `permissions` | object[] | Plugin permissions, see 5.5 |
| `assets` | object[] | Browser scripts and styles, see 5.6 |
| `fieldTypes` | `{ type }[]` | Editor field renderers, see 13.6 |
| `editViews`, `newViews`, `readViews` | string[] | Page types whose view the plugin renders, see section 14 |
| `i18n` | boolean | The plugin serves `locales/<code>.json` with its views |
| `uuids` | boolean | The plugin accepts pointers that hold a `uuid`, see 9.12 |
| `contentTypes` | object | Content declarations, see 5.7 |
| `filePrefixes` | string[] | File storage areas, see 5.9 |
| `limits` | object[] | Quotas, see 10.5 |
| `credits` | object[] | Prices, see 10.6 |
| `portableConfigFields` | string[] | Names of plugin configuration fields safe to include in a settings export |

### 5.3 Trust levels

| Level | Meaning | MUST NOT declare |
| --- | --- | --- |
| `server-only` | No interface at all | `nav`, `assets`, `editViews`, `newViews`, `readViews` |
| `sandboxed-ui` | Pages run in an isolated, opaque-origin frame. Top-level requests are `GET` and `HEAD` only | `editViews`, `newViews`, `readViews` |
| `trusted-ui` | Pages render inside the admin interface | none |

`trusted-ui` MUST require an explicit admin grant. Until it is granted, the host
MUST treat the plugin as `sandboxed-ui` and ignore `fieldTypes`, `editViews`,
`newViews` and `readViews`. A manifest without a `trustLevel` is invalid (5.10).

### 5.4 Navigation

```ts
{ label: string, href: string, roles?: string[], permissions?: string[], group?: "settings" }
```

`href` is relative to the plugin's admin root. `"list"` opens
`/admin/plugins/<id>/list`. An item is shown only to users who hold one of the
listed roles or permissions, when given. Hiding an item is not access control;
the plugin MUST still check permissions on the route.

### 5.5 Permissions

```ts
{ value: string, label: string }
```

`value` MUST be `<id>:<suffix>` where `<id>` is the plugin's id and `<suffix>`
matches `^[a-z][a-z0-9]*(?:-[a-z0-9]+)*$`. A host MUST drop entries outside the
plugin's namespace and MUST honor at least the first 32 entries. Admins assign
these to roles on the host.

### 5.6 Assets

```ts
{ path: string, label?: string, editorTypes?: string[] }
```

`path` is on the plugin's origin, for example `/assets/editor.js`. It MUST start with
`/assets/` and MUST NOT contain `..`, a query or a fragment. `editorTypes` asks for the
asset to load in the host's native editor for those page types.

An asset MUST NOT run in a browser until an admin approves it. On approval the
host records the SHA-384 hash of its bytes. If the bytes later differ, the host
MUST refuse to serve the asset (`409`) until it is approved again.

### 5.7 Content types

| Field | Type | Meaning |
| --- | --- | --- |
| `blueprint` | `{ [type]: Entry[] }` | Page types this plugin owns, see 8.3 |
| `blocks` | `{ [name]: Entry[] }` | Block types |
| `blockLists` | `{ [type]: string[] }` | Blocks offered for a page type |
| `taxonomies` | `{ [slug]: name }` | Tag groups |
| `taxonomyLists` | `{ [type]: string[] }` | Taxonomies offered for a page type |
| `readTypes` | string[] | Delegated types to read. `"*"` asks for all |
| `writeTypes` | string[] | Delegated types to read and write. `"*"` asks for all |
| `publishLect` | `{ [type]: { keep?: string[], drop?: string[] } }` | Fields to publish or withhold |
| `submissionTypes` | string[] | Owned types that public sites write, see below |
| `sensitiveFields` | object | Fields to protect at rest, see below |

Page-type slugs MUST match `^[a-z][a-z0-9_-]{0,63}$` and MUST NOT be
`__proto__`, `prototype` or `constructor`. `"*"` is a scope only. It MUST NOT be
used as a page type in a request.

`publishLect` applies to owned types only. When both lists are given, `keep`
wins. With `keep`, `_type` and `_pointers` survive as well. No other key does, so a
type that publishes its blocks MUST name `_blocks`.

`submissionTypes` names owned types that a public site writes straight to the published
store, such as answers to a form. The host imports these records (10.1) and never
publishes pages of the type, see the publish protocol,
[section 11](cms-publish-protocol.md#11-submissions). The type stays a submission type
until an admin changes that, also when the plugin stops declaring it.

`sensitiveFields` declares personal, sensitive personal or health data in owned types:

```json
{
  "guest": {
    "publish": "strip",
    "fields": {
      "email": { "class": "pii", "search": "exact", "kind": "email" },
      "id_no": { "class": "spi", "search": "exact", "kind": "id" },
      "visits[*].note": { "class": "phi" }
    }
  }
}
```

| Key | Values |
| --- | --- |
| `publish` | OPTIONAL. Always `strip`: the fields are not published |
| `fields` | 1 to 64 lect paths, up to four segments, where `[*]` marks a repeatable. MAY be absent beside `pageName` |
| `pageName` | OPTIONAL. `{ "class": "pii" }` or another class, when the page `name` itself is personal data, such as the name of a guest, see below |
| `class` | `pii`: personal, such as an email. `spi`: sensitive personal, such as an identity document number, religion or bank account. `phi`: health |
| `search` | `none` (default), `exact`, `ngram` or `exact+ngram`. `spi` and `phi` allow only `none` and `exact` |
| `kind` | `text`, `name`, `email`, `phone` or `id` |

A plugin MUST declare every field of its types that is meant for personal data. Personal
data is not published unless an administrator approves a `pii` field as public, see the
publish protocol, [section
12](cms-publish-protocol.md#12-personal-data-approved-as-public).

A host that supports protection at rest MUST encrypt these fields, MUST mask them
in API reads, and MUST never publish `spi` or `phi`. A host that does not support
it MUST refuse the manifest or warn the admin. It MUST NOT ignore the declaration
silently.

Plugins MUST declare the correct class and MUST NOT substitute `phi` for
`spi` to accommodate older hosts. A host that does not recognize a class
MUST reject the manifest. On refresh it MUST suspend the affected activation
and retain existing protections.

**Personal page names.** Everything here about a labelled field also applies to a `name`
that `pageName` labels, with these differences:

- The host MUST mask the name (8.5) and leave it out of searches, filters and sorting (8.6).
  Peers always receive it masked (10.8). Encrypting it is RECOMMENDED only.
- The host MUST NOT make the slug from the name. It gives a new page a random slug with at
  least 64 random bits. Apply this rule on import and restore too. A plugin MUST NOT
  request a slug containing personal data.
- When adding the label, replace every existing slug unless the host can verify it
  was generated randomly under this rule. Until then withhold the old slug from reads,
  search and replication and block publication. Replace or withdraw affected live
  copies and invalidate old URLs and caches under Publish §4.1.
- Snapshots use the page type as the name unless Publish §12 permits the name.
  Approval never permits a personal slug.

A plugin declaring `pageName` MUST include `personal-page-names` in `requiresSecurity`
and verify the authenticated offer before sending personal names (Security §2).
The host MUST keep the registration inactive if either declaration or support
is missing. Retain existing protections on loss of support.

The host MUST keep the last accepted `publishLect` and `sensitiveFields` for
each tenant and owned type separately from host rules. Use that copy while the
plugin is disabled, unreachable or no longer declares the type. If the host
cannot establish the applicable policy, refuse publication and replication
and withhold affected values. A missing copy is not an empty declaration.

**Combining rules.** The host MUST enforce mandatory host policy, the accepted
plugin rules and host administrator restrictions together. An administrator
MAY add protected paths or tighten rules at any time. A manifest refresh MUST
NOT overwrite host restrictions. For each field, including repeatable paths:

- Protect every path covered by any source. Intersect permitted search modes
  and publication fields across sources. Within one rule, `keep` wins when both
  lists are present. A `keep` cannot reinstate a field another rule
  excludes.
- Use the class order `pii`, `spi`, `phi` for detecting a downgrade. Never use
  this order to grant disclosure. If classes conflict, enforce every applicable
  restriction and require all applicable grants under §8.8. Withhold the value
  where the combined policy cannot be enforced or represented safely. A
  class change that admits new readers also requires downgrade approval.
- Apply additions and tighter restrictions immediately, including the tighter parts of a
  mixed change. Keep the existing protection for any removed label, lower class or newly
  permitted search mode until approved under §6.3. Review any change that expands
  publication separately under [Publish
  §4.1](cms-publish-protocol.md#41-reducing-the-lect).

For example, if the plugin labels `guest.email` as personal with exact search,
the host may disable search. Removing that host restriction requires review
while data remains. It cannot remove the plugin's label.

### 5.8 Tenant variables

`tenantVars` lists up to 64 unique names matching `^[A-Z][A-Z0-9_]{0,127}$`. An
admin can set a value for each through the routes in 7.4. A setting without one
uses the plugin's own value.

A plugin MUST NOT copy its own values into a tenant's record, or return any value
to a host. They are often credentials, and whoever enrolls would be able to read
them.

These names are reserved: `CMS_URL`, `PLUGIN_SECRET`, `SIGN_KEY`,
`PUBLIC_BASE_URL`, `CMS_TENANT_ID`, `CMS_TENANT_REF`, `CMS_TENANT_LEGACY`,
`TENANTS`.

### 5.9 File prefixes

Up to 32 unique strings, each at most 1024 bytes and ending in `/`. Every segment
MUST match `^[A-Za-z0-9][A-Za-z0-9._-]*$`.

### 5.10 Validation

An invalid identity field, protocol version, `requiresSecurity` array, `replication`
flag, trust level, blueprint key, sensitive field, tenant
variable, service job, file prefix, or a declared collection of the wrong JSON type makes the
whole manifest invalid. The host MUST NOT run a plugin whose manifest is
invalid. Malformed entries inside `permissions`, `limits` and `credits` are
dropped one by one.

### 5.11 Service jobs

`serviceJobs` is OPTIONAL. It lists up to 32 unattended jobs
([Security §5](cms-security-protocol.md#5-service-actions)) that an admin can allow
from the host's own screens. A plugin that declares it MUST also require
`scoped-service-identity`. It grants nothing by itself.

```json
{
  "job": "links",
  "label": "Approval links",
  "token": "SERVICE_TOKEN_LINKS",
  "actions": ["page-read", "page-update", "file-upload"],
  "types": ["event"],
  "prefixes": ["events/"],
  "reveal": ["event"],
  "destination": "Anyone holding a signed link"
}
```

- `job` is unique and matches `^[a-z0-9][a-z0-9._-]{0,79}$`. `label` is for the admin.
- `token` is the unique name of the setting that receives the job's token. It follows
  5.8, is not in `tenantVars` and is accepted by `PUT /__plugin/tenants/config` (7.4).
- `actions` lists service actions other than `usage-report`. `types` is present exactly
  when one of them is about pages, and `prefixes` when one is about files. The job may
  reach every page of its types. `*` is not allowed.
- `reveal` and `destination` are present exactly when `actions` has `page-read`. `reveal`
  lists types from `types` whose ordinary personal data the job reads, and `destination`
  says who receives it (8.8).

When an admin allows a job, the host:

1. MUST show the actions, types, prefixes, `reveal` and `destination`, and approve exactly
   what was shown. If the manifest has changed meanwhile it MUST refuse.
2. Creates the token, stores its digest and approved scope, and sends the token to the
   plugin with `PUT /__plugin/tenants/config`. It MUST NOT show, log or keep the token.
3. Reports success only when the answer lists the name in `configured`. If the answer is
   lost, the new token and the previous one both stay valid until a later delivery is
   confirmed, because the plugin may hold either.

A renewal with the same scope replaces the token. The previous one MUST stop working within
ten minutes of the confirmed delivery. The host MAY renew without an admin while the grant is
confirmed, unexpired and unrevoked, and the job's scope, the plugin's registration, `id` and URL
and the host's origin are all unchanged. It MUST tell the admin so before they allow the job, and
MUST audit each renewal as its own act and not the admin's. A changed scope needs a new approval.
Until then the earlier grant keeps its earlier scope and expiry. Revocation MUST end all the job's tokens at once, even
when the plugin cannot be reached.


## 6. Registration, identity and approval

### 6.1 Registration

An admin registers a plugin by base URL. The host fetches the manifest, shows
the admin what it requests, creates a pairwise secret, and stores the
registration. A new registration MUST start disabled. The host MUST check
`requiresSecurity` before enabling it and on each refresh. Unknown requirements
block activation. Setup, discovery and authenticated cleanup remain available
as described in [Security §2](cms-security-protocol.md#2-security-requirements).

### 6.2 Identity

A manifest `id` is only a claim by whoever serves that URL. A host MUST:

1. Bind the `id` to the registration the first time it resolves.
2. Allow each `id` to belong to one registration only.
3. Take the plugin offline if it later serves a different `id`, until an admin
   re-approves it. Re-approval MUST revoke the previous identity's approvals.

### 6.3 Approvals

Each of these is a separate admin decision. A host MUST NOT infer one from
another.

| Request | Grants |
| --- | --- |
| Owned type in `blueprint` | Defining, reading and writing that type |
| `readTypes` entry | Reading that type |
| `writeTypes` entry | Reading and writing that type |
| `assets` entry | Serving those exact bytes to browsers |
| `filePrefixes` entry | Exclusive use of that prefix and everything below it |
| `capabilities` entry | That capability |
| `autoPublishTypes` entry | Automatic republication for this owned type under Publish §5 |
| Service grant | Only the actions, records and lifetime approved under Security §5 |
| CMS peer pairing | Bind a verified CMS to its own registration (§10.8). No data access by itself |
| `replicate:<type>` | Keep private copies of approved records for this type. Requires pairing and read scope |
| Each reveal class and type | Only the named class under §8.8. No automatic disclosure through replication |
| `publishTarget`, for one page type or all | Receiving published pages of that type, see 12.1 |
| `publishTarget`, for contact details | Receiving emails and phone numbers unmasked, see 12.1 |
| `trusted-ui` | Rendering inside the admin interface |
| Weaker field protection for one type | Only the reviewed policy change under §5.7 and Security §6.1 |
| Wider publication for one type | Only the reviewed fields and destinations under Publish §4.1 |

- The effective write scope is the approved owned types plus approved
  `writeTypes`. The effective read scope adds approved `readTypes`.
- Access MUST stop when either the approval or the declaration is removed.
- Whoever approves access to personal data MUST hold the permission for each class
  concerned: `pii:reveal`, `spi:reveal` or `phi:reveal` (8.8). This covers reveal
  capabilities, scheduled reads, replication and unmasked contact details for a publish
  target. `plugin:manage` alone is not enough.
- A plugin MUST NOT redefine a type owned by the host or another plugin.
- Two plugins MUST NOT hold equal or nested file prefixes.
- Unregistering a plugin MUST revoke its access and approvals and remove its
  credentials and plugin-owned state. Preserve the effective §5.7 rules
  under host control, submission types, decision history and pending cleanup.
  Suspend affected replication if the policy cannot be verified.
- Keep records and rules by default. After unregistration, an administrator
  MAY keep the data and edit or clear retained plugin rules under
  [Security §6.1](cms-security-protocol.md#61-managing-privacy-rules).
  Clearing MUST NOT remove mandatory or independently configured host rules,
  change submission status, delete data or authorize wider publication.
  Disabling a plugin or losing contact with it never enables this procedure.
- An administrator MAY separately request deletion under normal deletion,
  retention and withdrawal rules. Require the applicable permissions and
  confirmation. Keep protection until cleanup is verified before using the
  empty-type procedure. Unregistration alone authorizes neither action.
- Reinstallation or transfer of a type MUST require fresh verification of the
  owner and new approvals. A matching id or type name grants no access.
  Reconcile the manifest with retained and host rules before enabling access.
  Apply Security §6.1 to any weakening. Reject approval of a changed manifest.
- A plugin MUST NOT be able to submit a decision itself. Its pages share the host's
  origin, so a form in their HTML arrives with the admin's session and passes a
  same-origin check. The host MUST require proof that the request came from its own
  approval page, such as a token bound to the session, and MUST NOT put that token
  on any page that shows plugin HTML. This applies to every route that registers,
  approves or configures a plugin. Apply the confirmation requirements in
  [Security §6](cms-security-protocol.md#6-admin-actions) as well.

A request outside the approved scope MUST answer `403`:

```json
{ "error": "forbidden_page_type", "page_type": "contact", "message": "..." }
```

Plugins SHOULD show `message` to an admin, because the remedy is an approval and
not a configuration change in the plugin.

## 7. Tenant enrollment

*Module: Enrollment.* A plugin MAY serve many hosts from one deployment.
Enrollment hands the pairwise secret to the plugin without an operator copying
it. A host and plugin without this module are configured by hand.

### 7.1 Sequence

```
Admin        Host                                  Plugin
  | Connect   |                                      |
  |---------->| create ticket, store only its hash   |
  |           | POST /__plugin/tenants/enroll ------>|
  |           |      { tenant, plugin_id, ticket }   |
  |           |                                      | validate the tenant origin
  |           |<------ POST /__cms/tenant/claim -----|
  |           |        { ticket, plugin_id }         |
  |           | consume ticket                       |
  |           |------- { tenant, cms_url, secret } ->|
  |           |                                      | verify, then store
  |           |<------ 200 { ok: true, ... } --------|
```

The plugin contacts the claimed origin itself, so a caller that lies about which
host it is gains nothing.

### 7.2 `POST /__plugin/tenants/enroll`

Carries no signature.

```json
{
  "tenant": "https://cms.example.com",
  "plugin_id": "events",
  "ticket": "64 lower-case hex characters"
}
```

The ticket MUST carry 256 bits of entropy, be single-use, expire within five
minutes, be stored only as a hash, and be bound to the plugin id and the
registered URL.

The plugin MUST validate `tenant` as a public HTTPS origin, and MUST enroll a new tenant
only when its operator has listed that origin. Without a list, only tenants it already
holds may enroll again. It MUST limit the request rate. It MUST answer `400`, without a
call to the host, when `plugin_id` is not its own id or the ticket does not have the form
above. It MUST ignore unknown members, including `tenant_vars`. On
success it answers:

```json
{ "ok": true, "tenant": "https://cms.example.com", "ref": "690b73ccdd458ea3", "rotated": false }
```

`ref` is the first 16 lowercase hex characters of the SHA-256 digest of the UTF-8
bytes of the tenant origin, without a trailing slash. It can
identify the tenant in public plugin URLs without revealing its origin. It is
not a secret and authorizes nothing.

| Status | `error` |
| --- | --- |
| 400 | `bad_request` |
| 403 | `enrollment_rejected` |
| 405 | `method_not_allowed` |
| 409 | `rotation_not_allowed`, `new_tenants_not_allowed`, `tenant_limit_reached` |
| 429 | `rate_limited` |
| 501 | `enrollment_unavailable` |

Plugin errors in this section have the shape `{ "ok": false, "error": "..." }`.

### 7.3 `POST /__cms/tenant/claim`

Sent with `x-plugin-id` and without a signature. The body is at most 4 KiB.

```json
{ "ticket": "...", "plugin_id": "events" }
```

Response `200`, with `cache-control: no-store`:

```json
{
  "tenant": "https://cms.example.com",
  "cms_url": "https://cms.example.com",
  "plugin_id": "events",
  "secret": "..."
}
```

| Status | `error` |
| --- | --- |
| 400 | `bad_request` |
| 403 | `unknown_plugin`, `invalid_ticket` |
| 503 | `enrollment_unavailable`, `audit_unavailable` |

The host MUST consume the ticket atomically, so two concurrent claims cannot
both succeed. Before storing the result, the plugin MUST check that `tenant` and
`plugin_id` match its request, that `cms_url` is on the tenant's origin, and that
`secret` is at least 32 characters.

### 7.4 Rotation, revocation and settings

Enrolling again rotates the secret. The plugin MUST keep that tenant's signing
key, public URL and variables. A plugin that caches tenant records MUST NOT keep one
for more than five minutes, and MUST drop its own copy when it handles a rotation or
a revocation.

Calls can be under way while the secret changes, and other instances of the plugin can still
have the old one in their cache:

- The plugin signs with the new secret once it has stored it, and the host once the plugin
  has confirmed the enrollment.
- For up to ten minutes after the claim, each side SHOULD also accept calls signed with the
  previous secret. It MUST NOT accept them for longer. An admin can end this at once, for
  example when the old secret has leaked.
- When a signature does not fit a cached record, the plugin MUST read the stored record and
  check again before it refuses the call. It SHOULD do so at most once in ten seconds for
  each tenant, so that false calls cannot cause many reads.
- A revocation and a changed origin end both secrets at once.
- Before accepting even a cache hit, every instance on both sides MUST check the
  current credential generation and revocation status against shared, strongly
  consistent state or use equivalent synchronous invalidation. Refuse the call
  if freshness cannot be established. Cache lifetime never extends a grace period.

`POST /__plugin/tenants/revoke` is authenticated. It deletes the tenant record
and answers `{ "ok": true, "tenant": "..." }`, or `409 legacy_tenant` when the
tenant is fixed in the plugin's own configuration.

`GET` and `PUT /__plugin/tenants/config` are OPTIONAL and authenticated. They let
an admin manage that tenant's variables. They are write-only: a plugin MUST NOT
return a value, and a host MUST NOT show one.

- `GET` answers `{ "ok": true, "tenant": "...", "vars": { "NAME": "" }, "configured": ["NAME"] }`.
  `configured` lists the names that have a value for this tenant. Every value in
  `vars` is blank.
- `PUT` takes `{ "vars": { "NAME": "value" }, "clear": ["OTHER"] }`. It sets the
  names in `vars` that have a value and removes the names in `clear`. A blank or
  `null` value changes nothing, so a form can be saved without retyping secrets.
- Errors: 400 `invalid_vars`, `invalid_variable`, `invalid_value`; 404
  `tenant_not_found`; 409 or 501 `tenant_config_unavailable`; 413
  `value_too_large`.

## 8. Content model

Sections 8.1 to 8.4 are defined by the [CMS Core Protocol](cms-core-protocol.md),
version 1. A host MUST follow that document. A plugin MUST follow what it says about
pages, lects, blueprints and merging. The rest of this section is about calls between
the two.

### 8.1 Page

`Page` in this document is the object in core protocol
[section 4](cms-core-protocol.md#4-page). That section also covers slugs, the
publication window and parents. How calls name a page or a tag is in 9.12.

### 8.2 Lect

The `lect` of a page is defined in core protocol
[section 5](cms-core-protocol.md#5-lect): attributes, localized fields, pointers,
repeatables and blocks.

A plugin can write content before it knows which languages the host uses. It SHOULD
then use the language code `mis`, which every host supports. `GET /content-meta`
(9.10) lists the languages.

### 8.3 Blueprint entries

[Core §6](cms-core-protocol.md#6-blueprints) defines blueprint entries and
[§6.2](cms-core-protocol.md#62-initializing-page-content) shows how a host
initializes page content. Each repeatable starts as `[]`. On update, omit the
field to keep its items or send `[]` to remove them all. Plugins MUST ignore
blank items in older content.

### 8.4 Merge rules

A host merges a partial lect into the stored one by core protocol
[section 7](cms-core-protocol.md#7-merging). To add, remove or move an item of an array, a
plugin MUST send the complete array, and SHOULD send the `_id` of each item, so that the host
knows which item is which. When it adds or moves items it MUST also send the `_weight` values
that give the order it wants, unless no item in the array has one. Readers sort by `_weight`,
not by array order (core protocol, [5.3](cms-core-protocol.md#53-reading)).

### 8.5 Masked values

For page API responses a host MUST mask personal data unless §8.8 permits
disclosure. The default mask is `***`. Include personal data in `name` and
`slug` in this check. Public snapshot rules in §12 remain separate.

A plugin that shows records to people can send `x-mask-style: partial` to tell
them apart. A host that does not support partial masks ignores the header and
sends `***`. A host that supports them MUST use this format:

| Value | Partial mask |
| --- | --- |
| Email address | The part before `@` and the first label of the domain are each masked as one token. The rest of the domain is kept |
| Name | Each word is masked as one token. The spaces and `·` between words are kept |
| Phone number | Spaces are removed, then the whole number is masked as one token |
| Page `slug` | `***` |
| Protected field, see 5.7 | `***` |
| Any other masked value | `***` |

A token is masked by its length and content:

| Token | Mask | Example |
| --- | --- | --- |
| 1 to 4 characters | First character, then `***` | `jane` becomes `j***` |
| 5 or more, with a letter `A` to `Z` in either case | First two characters, `***`, last character | `alice` becomes `al***e` |
| 5 or more, without one | First character, `***`, last character | `55550123` becomes `5***3` |

So `jane@example.com` becomes `j***@ex***e.com`, and `Jane Example` becomes
`J*** Ex***e`. A field that holds several addresses is not one address, so it
becomes `***`.

- A mask sent back unchanged MUST leave the stored value as it was, in either
  style, so a read-modify-write is safe.
- Items of an array can be removed, added or moved between the read and the write. The host
  MUST restore a mask from the stored item that it came from, and never from another item
  that now has the same index. An `_id` tells which item that is. When the host cannot tell,
  it MUST refuse the update with `400 invalid_lect`.
- A plugin MUST send the same `x-mask-style` on the read and the write.
- A plugin MUST NOT treat a masked value as data, for example as an email
  address or a lookup key. A partial mask can look like a real address.
- A partial mask still discloses part of the value, and common domains are easy
  to guess. A plugin SHOULD ask for it only where a person needs to tell records
  apart.

### 8.6 Searching labelled fields

Which pages a search returns says something about them. If a plugin could search
a value it is shown as `***`, it could work the value out one character at a
time. So a filter or search on a masked value is itself a disclosure.

A *labelled field* is one covered by the effective `sensitiveFields` policy in
§5.7, including host and retained rules. Labels follow the declared paths.
An unlabelled `email` still receives the masking and search protections below.
`GET /content-meta` lists the labelled fields of each type as `sensitive_fields`.

A host that supports `sensitiveFields` MUST apply these rules:

| Request | Allowed |
| --- | --- |
| `range_key` on a labelled field | Never |
| `field_key`, or `path` in a search, on a labelled field | Only for a permitted user |
| Free text, or a path above a labelled field | Yes, but labelled fields are left out unless there is a permitted user |
| `sort` on a labelled field | Ignored, as an unknown value is |

A *permitted user* is one the host has confirmed from `x-acting-user-token`, whose
session is still live, and whose own role and the plugin's approvals both allow
reading the specific class and page under §8.8. The host MUST NOT accept
`x-acting-user-id`, a statement by the plugin, or the token of a background job instead. Owning the page type is no exception.

- A refused request answers `403 { "error": "masked_field", "field": "email" }`.
  Refuse a direct field search across types if any requested type disallows
  the match.
- Results are masked as in any other read (8.5, 8.8).
- The host SHOULD limit how many of these searches one user can make through one
  plugin, answering `429 sensitive_search_limited`. It SHOULD log each one, without
  the search text.

Apply these rules to masked fields even when they have no label. A direct
filter or search on a masked email MUST return `403 masked_field`. Exclude
masked values from free text, parent paths, sorting and totals. Apply the same
checks to batch requests. Knowing an address, including through `identity:email`,
does not grant permission to match it. The only exception for matching an
address the caller cannot read is the separately approved lookup in §8.7.

For a labelled field also check the effective search mode (§5.7). A permitted
user still needs `exact` for equality or `ngram` for substring matching.
`exact+ngram` allows both. With `none`, exclude the value from general search
and refuse a direct filter or search. Check every applicable class. An owner
MUST classify personal fields before enabling replication. Unknown policy
blocks the affected type.

### 8.7 Looking up an email address

This route is OPTIONAL. A host without it answers `404`.

A plugin sometimes has to recognize a person by an address it was given, for
example on a public form, where no user is signed in. `POST /pages/lookup`
answers that and nothing else. It is not a search: section 8.6 applies to every
list and search as before.

```json
{ "page_type": "contact", "fields": ["email[*].email"], "value": "jane@example.com" }
```

Return at most 100 matching pages in ascending local id order. A host
without `uuids` in its module list returns only `ids`:

```json
{ "ids": [42] }
```

A host listing `uuids` MUST also return one UUID per id in the same order
(§9.12). The plugin uses only the UUIDs. For no matches return `{"ids":[]}`
or `{"ids":[],"uuids":[]}` respectively.

```json
{ "ids": [42], "uuids": ["0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d"] }
```

- The plugin needs read scope for the type **and** the approved capability
  `lookup:contact`, named after the page type. The host MUST NOT infer it from read
  or write access.
- An approved plugin gets an answer whoever is using it: no user, or a user who may
  not see the field. This differs from section 8.6 on purpose.
- Pages with limited access are the exception. The host MUST leave them out unless a
  verified user has access to them (core protocol,
  [11.4](cms-core-protocol.md#114-page-access)). An empty answer therefore does not prove
  that no page holds the address.
- The host MUST match the whole address, ignoring case. It MUST NOT accept part of
  one, a pattern, a range or several values.
- The host MUST also match addresses it stored before the field was labelled, or
  refuse the lookup until it can.
- `fields` names 1 to 8 labelled fields of kind `email` whose only effective
  class is `pii` and whose effective search mode allows exact matching.
  Reject the entire request with `400 invalid_fields` if any path is ineligible,
  including an unlabelled email or a path also protected as `spi` or `phi`.
- The host MUST return only the identifiers above, never which field matched.
  Pages read by either identifier stay masked. Several pages can hold one address, and the
  lowest id is not always the oldest page. Which page to use is the plugin's choice.
- The host MUST limit how many lookups a plugin can make. It SHOULD give each user
  confirmed from `x-acting-user-token` a separate allowance, so that traffic on a
  public page cannot use up theirs. It MUST log each lookup, without the address.

The answer still discloses something: an approved plugin can check whether an
address is on record, and guess at addresses within the limit. The host SHOULD say
so where an admin approves it. A plugin MUST NOT show the outcome to an
unidentified visitor.

An error means "unknown", not "no such person". A plugin MUST NOT create a record
because a lookup failed.

Errors: 400 `invalid_body`, `page_type_required`, `invalid_fields`,
`invalid_value`; 403 `forbidden_page_type`, `forbidden_capability`; 429
`lookup_limited`.

### 8.8 Seeing real contact details

A host MUST decide disclosure separately for each page type and class.
Require read scope, current page access, explicit admin approval of the
corresponding capability and the matching actor authority. For `guest`:

| Fields | Plugin capability | Live user permission |
| --- | --- | --- |
| Ordinary personal data, including personal names, emails and phone numbers | `reveal:guest` | `pii:reveal` |
| Sensitive personal information | `reveal-spi:guest` | `spi:reveal` |
| Protected health information | `reveal-phi:guest` | `phi:reveal` |

- Substitute the exact page type for `guest`. `reveal:*` requests a list
  of ordinary PII decisions. Never grant a wildcard. No approval implies
  another class, even when the plugin owns the type. Explicit SPI or PHI
  labels take precedence over the ordinary treatment of contact details.
- Verify an interactive user's live session under §4.6. A public request,
  claimed user id, missing proof or host replay cannot reveal protected
  values, except through a signed link as set out below. Mask each unauthorized
  value under §8.5. Never treat a partial mask as authorization. The signed-in
  user's own address follows §8.9.
- For unattended work require a distinct, expiring service identity under
  [Security §5](cms-security-protocol.md#5-service-actions). Scheduled
  page reads of real values use the action `page-read`. Require
  the action for the route, a separate administrator-approved disclosure
  decision for that job, destination, type and each class, and the matching
  plugin grants. A service token alone confers no disclosure. Limit unattended
  SPI and PHI to paired replication under §10.8. Never convert a refused user
  request into a scheduled job.
- A plugin MAY show ordinary personal data to the holder of a signed link, for
  example an approver without an account. This needs a service grant of its own
  with `page-read`, separate from scheduled jobs. Its `destination` MUST name the
  link holders, and before approval the administrator MUST be told that anyone
  holding the link sees the values. SPI and PHI are never shown this way.
  - The link MUST name one page and one purpose, carry a signature and expire.
    The plugin MUST be able to withdraw it.
  - On every request the plugin MUST check the signature and expiry before it
    reads real values, and MUST check that the link is not withdrawn before it
    shows any. A request without a valid link gets masked values or none.
  - The plugin MUST show values only from the page the link names. It MAY use
    values from other records to carry out the requested action, such as
    addressing the next approver, but MUST NOT show them.
  - Send the page with `Cache-Control: no-store` and
    `Referrer-Policy: no-referrer`. Record each opening without the values, the
    address or the link itself.
- A host that cannot protect or classify a requested type MUST withhold
  protected values and refuse its replication. Never return raw protected
  values in nested objects, list results, hook payloads or mutation responses
  outside the same checks. Respect the narrower route-specific rules.
- Record grants, denials and every disclosure with tenant, registration,
  actor or job, type, class, page UUID and outcome. Exclude values and secrets.
  Check current grants again at execution. A plugin MUST tolerate revocation
  and MUST NOT identify people by matching masked values.
- Access to process values for an approved task does not authorize keeping
  a synchronized CMS copy. That requires §10.8.

### 8.9 Knowing who is signed in

`id` in `x-cms-user` identifies the user, and a plugin SHOULD use it for its own
records. Some plugins must match the user to an email address that a person typed,
for example the approver named in a rule. Such a plugin requests `identity:email` in
`capabilities`.

- Without an approval the host sends `***` for `email`. With one, it sends the
  signed-in user's own address in the `x-cms-user` header. `name` can stay masked.
- The host MUST NOT send an address that several users share, because it does not say
  which of them is signed in. It sends `***` instead.
- The approval covers the signed-in user only. It gives no access to other users'
  addresses, or to addresses in pages.
- A plugin MUST treat a masked email or name as nobody. It MUST NOT compare `***` with
  `***`, and MUST NOT store it as an owner, approver or recipient.
- When a rule depends on who someone is, and either side is masked, the plugin MUST
  refuse the action. An example is a rule that nobody approves their own request.
- A signed-in user's address may still be masked in a page. To find pages by
  that masked address, a plugin MUST use [§8.7](#87-looking-up-an-email-address)
  with read scope and a separate `lookup:<type>` approval. If lookup is
  unsupported, refused or fails, the result is unknown. The plugin MUST NOT
  fall back to list filters, search or a different field.

### 8.10 Working without content permissions

Some plugins serve people who do not edit content, for example staff who file and approve
forms. With `content:read` and `content:write` those people could open and change every
draft in the CMS itself, past the plugin's own rules. Such a plugin can instead ask for
its own permissions (5.5) to be enough. A host MAY offer this:

| Capability | The plugin's permissions stand in for |
| --- | --- |
| `permit:own-pages` | `content:read`, `content:write` and `content:delete` on the types in its `blueprint` that it is approved to write, and the host's upload permission for its approved file prefixes |
| `permit:approved-reads` | `content:read` on the other types it is approved to read. Has no effect without `permit:own-pages` |

- It applies only to a user proven under 4.6 who may enter the plugin and holds at least one
  of its permissions now. It never applies to a service grant.
- It stands in for nothing else. Publishing, publication windows, tags, taxonomies,
  retention holds and seeing masked values still need the user's own permission. Page access
  (core protocol, [11.4](cms-core-protocol.md#114-page-access)) still applies.
- It MUST NOT open anything outside this plugin's calls, such as the host's own page screens.
- An approval of `"*"` as a read or write type does not count. Name the types.
- When a request relies on it for any permission, the host MUST limit the whole request to
  the types above. It answers `403 forbidden_user_action` for any other type the plugin is
  approved for. An item of a batch keeps the code `forbidden_page_type`.
- For a write, the host MUST check the approval and the user's permissions again when it
  commits.
- The host cannot tell which of its permissions the plugin means for which action. Before
  each call the plugin MUST check that this user may do this to this page, and MUST NOT
  show a page the host returned to a user who may not see it. A plugin that does not do so
  MUST NOT ask for these capabilities. The host SHOULD tell the administrator this
  before approval.

## 9. Host API: core

All paths are under `/__cms` and require the headers in 4.5. Reads need read
scope for the page type and writes need write scope. Wherever a call has the id of a
page or tag, its `uuid` can be used, see 9.12.

| Method and path | Purpose |
| --- | --- |
| `GET /protocol` | Version and modules, see 16.2 |
| `GET /pages` | List pages of one type |
| `POST /pages/list-batch` | Several lists in one call |
| `POST /pages/search` | Search across types |
| `POST /pages/lookup` | OPTIONAL. Find pages by an exact email address, see 8.7 |
| `GET /pages/:id` | Read one page |
| `POST /pages` | Create |
| `POST /pages/batch` | Create many |
| `PUT` or `PATCH /pages/:id` | Partial update |
| `PATCH /pages/batch` | Update many |
| `POST /pages/duplicate` | Copy child or linked pages |
| `DELETE /pages/:id` | Move to trash |
| `DELETE /pages/batch` | Move many to trash |
| `DELETE /pages/children` | Move child or linked pages to trash |
| `POST /pages/delete-batch`, `/pages/delete-children` | The same two deletions, see 9.9 |
| `GET /content-meta` | Types, languages, taxonomies, paths |
| `POST /tags/ensure` | Find or create tags |
| `POST /taxonomies/ensure` | Find or create taxonomies |

On a peer registration apply [§10.8](#108-cms-peer-replication) to the
entire request, including selection and response. It narrows the routes
and write scope below. It cannot be bypassed by omitting a request header.

### 9.1 `GET /pages`

| Parameter | Meaning |
| --- | --- |
| `page_type` | REQUIRED |
| `limit` | 1 to 500, default 50 |
| `offset` | Default 0 |
| `cursor` | Empty to start reading a whole list in steps, then `next_cursor`, see below |
| `updated_since` | Pages whose `updated_at` is this value or a later one, see below |
| `q` | Free text |
| `parent_id` | Parent page |
| `fields` | Comma-separated page columns to return |
| `ids`, `slugs` | Up to 500 of each, matched as alternatives |
| `pointer_key` with `pointer_value` or `pointer_values` | Pages whose pointer equals one of up to 500 values |
| `field_key` with `field_value` or `field_values` | Pages whose top-level attribute equals one of up to 50 values |
| `range_key` with `range_from`, `range_to` | Inclusive bounds. Compared as numbers when the bounds are numeric |
| `include_tags=1` | Add tag objects |
| `include_live_status=1` | Add `isPublished` |
| `count=0` | Skip counting. `total` is then `-1` |

**List parameters.** Send each of `ids`, `slugs`, `pointer_values` and
`field_values` once as a comma-separated string, for example
`ids=7,12&slugs=spring,autumn`. Omit unused filters. After verifying the
original request (§4.7), decode the query once as UTF-8 form data, then
split on commas. Thus `%2C` is also a separator. Trim surrounding whitespace,
discard empty entries and remove duplicates before applying the limits.
Reject repeated list parameters or a supplied list with no remaining entries
with `400 invalid_query`. JSON array syntax has no special meaning here.

Use `field_value` or `pointer_value` for one literal containing a comma,
for example `field_value=Lee%2CAnn`. Trim the singular value without splitting
and combine it with the corresponding list as alternatives. An empty singular
value counts as absent. Apply §9.12 to identifiers.

```json
{ "pages": [], "total": 0, "limit": 50, "offset": 0, "as_of": "2026-04-02 10:30:00" }
```

Results are ordered by `updated_at` then `id`, both descending. With
`include_tags`, `tags` is a list of `{ id, name, taxonomy, taxonomy_slug }`. An
equality filter on a labelled field needs a permitted user, and `q` leaves labelled
fields out without one (8.6).

**Reading a whole list.** Pages move in this order while others are saved, so `offset` can
skip some. With `cursor` the host orders by `id`, ignores `offset` and adds `next_cursor`,
which is null at the end. A page that matches the whole time MUST come exactly once. A cursor
is opaque, and fits only a request that is the same otherwise.

Each cursor expires 15 minutes after issue. Bind it to the tenant, registration,
actor, effective access and query parameters other than `cursor` and `offset`.
Recheck access on every call. Deny unauthorized calls normally. Otherwise return
`400 invalid_cursor` on expiry, tampering or a binding change. Restart with an
empty cursor and discard the incomplete scan. After a scope or filter change,
start a full scan without the previous watermark.

Use UTC whole seconds (`YYYY-MM-DD HH:mm:ss`) for `as_of`, `updated_since` and
`updated_at` on this route. Reject malformed or nonexistent times with
`400 invalid_updated_since`. Compare inclusively, including same-second writes.

**Reading what changed.** Fix `as_of` at the start of a scan and return it on every
step. Every change committed after that boundary MUST have `updated_at` at least
that high, even across clock corrections. Advance `updated_since` to that value
only after processing the last step successfully. Deduplicate by UUID (local id on an id-only host).
Deleted pages disappear, so use hooks and periodically compare the full list too.

`pointer_value` and `field_value` are compared as text, so they match only values
stored as strings. A numeric range matches only values stored as numbers. Store
an attribute that will be filtered in the form the filter needs.

Errors (400): `page_type_required`, `invalid_fields`, `invalid_ids`,
`invalid_cursor`, `invalid_updated_since`, `invalid_query`,
`too_many_lookup_values`, `pointer_key_and_value_required_together`,
`invalid_pointer_key`, `too_many_pointer_values`,
`field_key_and_value_required_together`, `invalid_field_key`,
`too_many_field_values`, `range_key_and_bound_required_together`,
`invalid_range_key`. From 8.6: 403 `masked_field`, 429
`sensitive_search_limited`. With `include_live_status`: 403 `forbidden_live_source`, 503
`live_source_unavailable`.

### 9.2 `POST /pages/list-batch`

```json
{
  "queries": [
    {
      "key": "sessions",
      "page_type": "session",
      "limit": 100,
      "sort": "weight",
      "order": "asc",
      "group_by": { "tag_taxonomy": "track", "include_untagged": true }
    }
  ]
}
```

- At most 20 queries, and their limits MUST total at most 500.
- `sort` is `weight`, `name`, `created_at`, `updated_at` or `published_at`. The last
  one sorts by the page's `start`, or by `created_at` when it has none.
- Each query MAY use the `field_*`, `range_*` and `ids` filters.
- In a batch, supply `ids` as a JSON array of identifiers (§9.12) and
  `field_values` as a JSON array of strings with `field_key`. Use 1–500
  identifiers or 1–50 strings respectively. Preserve each string literally,
  including commas and empty strings. Reject empty arrays, wrong element
  types and non-array values with `400 invalid_query`.

```json
{
  "pages_by_type": {
    "sessions": { "pages": [], "groups": [{ "tag": null, "pages": [] }] }
  }
}
```

Errors: 400 `invalid_query`, `duplicate_key`; 403 `masked_field` and 429
`sensitive_search_limited` (8.6); 413 `batch_too_large` with `max`.

### 9.3 `POST /pages/search`

```json
{
  "page_types": ["event"],
  "criteria": [{ "term": "gala", "path": "title" }, { "tags": [4, 9] }],
  "operator": "AND",
  "limit": 20,
  "page": 1,
  "sort": "updated_at",
  "order": "desc",
  "include_tags": false
}
```

- `page_types` or `page_type` names the types. When it is absent or `"all"`, the
  search covers every type in the caller's read scope.
- `term` without `path` matches the page name and content. `path` is a lect path
  from `path_specs` (9.10), where `[*]` matches any item.
- `tags` within one criterion MUST all be present on the page.
- `operator` is `AND` (default), `OR` or `NOT`.
- An empty `criteria` list matches every page of the selected types.
- `limit` is 1 to 500, default 20. `page` starts at 1.
- `sort` is `id`, `name`, `slug`, `weight`, `created_at`, `updated_at`, or an
  unencrypted blueprint path. An unknown value falls back to `updated_at`.

```json
{
  "pages": [], "total": 0, "limit": 20, "offset": 0,
  "pagination": { "total": 0, "totalPages": 1, "currentPage": 1, "limit": 20 },
  "page_types": ["event"],
  "sealed": false
}
```

`sealed` in the answer states whether labelled fields were searched, which takes
a permitted user (8.6). A caller MUST NOT be able to turn that on by asking for
it. It MAY send `"sealed": false` to leave them out.

Errors: 400 `invalid_body`, `invalid_criteria`, `page_type_required`; 403
`masked_field` and 429 `sensitive_search_limited` (8.6).

### 9.4 `GET /pages/:id`

Answers `{ "page": Page }`. Here `tags` is a list of tag **ids**. Accepts
`include_live_status=1`. Errors: 400 `invalid_id`, 404 `not_found`.
For live status, GET and conditional updates MUST return `403 forbidden_live_source`
or `503 live_source_unavailable` as in §9.1 if the status cannot be read.
In either case the host MUST NOT apply the update.

For an ordinary single-page GET the host MUST return `Cache-Control: no-store`
and a strong `ETag` for the entire authorized representation. The host chooses
how to generate it. Plugins MUST treat the quoted value as opaque. For example,

```http
ETag: "p7-vB2"
```

The tag MUST remain stable for repeated reads of the same unchanged version
and variant. Different representation bytes MUST have different tags, even
for changes within one second. This includes changes to visible lect, name,
slug, weight, tags, publication window, masking or requested live status.
A timestamp alone works only if it meets these guarantees. Clients MUST NOT
use this tag to revalidate a cached page. Peer GET follows §10.8, including
its validator rules and additional `replica` member.

### 9.5 `POST /pages`

```ts
{
  page_type: string,
  uuid?: string, id?: number, name?: string, slug?: string, lect?: object,
  weight?: number, start?: string, end?: string, timezone?: string,
  parent_id?: string | number, tags?: (string | number)[]   // uuids or ids, see 9.12
}
```

Answers `201 { "page": Page }`. `weight` defaults to 5 and `name` to
`Untitled <type>`. A plugin MAY choose `uuid`, a new random one, so that related pages can
refer to each other before they exist. On a host that knows only ids (9.12) it chooses a
number as `id` instead.

| Status | `error` |
| --- | --- |
| 400 | `invalid_body`, `page_type_required`, `invalid_id`, `invalid_tags`, `invalid_parent_id`, `parent_not_found`, `unknown_acting_user`, `invalid_uuid`, `invalid_publication_window` |
| 401 | `acting_token_required` (no verified user and either no service grant or a positive fee, see 10.6) |
| 402 | `insufficient_credits` |
| 403 | `forbidden_page_type` |
| 409 | `id_conflict`, `uuid_conflict`, `limit_exceeded` |

`insufficient_credits` includes the `credit` object described in 10.6.
`limit_exceeded` includes a `violation` object: `{ plugin_id, key, label,
page_type, scope, limit, current, attempted }`.

### 9.6 `POST /pages/batch`

`{ "pages": [...] }` with at most 100 entries shaped as in 9.5.

```json
{ "created": [], "errors": [{ "index": 3, "error": "parent_not_found" }], "count": 0 }
```

Quota and credit checks apply to the whole batch: either all of it fits or
nothing is created. Other problems are reported per item, so a `200` response can
contain errors. Callers MUST inspect `errors`. An entry MAY use the `uuid` or `id`
that another entry in the same batch asks for as its `parent_id`.

### 9.7 Updates

`PUT` and `PATCH /pages/:id` are the same partial update. The body takes any of
the fields in 9.5 except `id`, `uuid` and `page_type`, plus:

| Field | Meaning |
| --- | --- |
| `lect` | Merged by the rules in 8.4 |
| `tags` | Replaces the page's tags |
| `version_action` | A label for this version, at most 120 characters |

Answers `{ "page": Page }`. Every update MUST create a new version on hosts that
keep history. In `start`, `end`, `timezone` and `parent_id`, null clears the value.

For ordinary single-page PUT and PATCH, `If-Match` is optional and RECOMMENDED
when the change depends on a previous read. Copy the §9.4 ETag verbatim,
including quotes. Use the same mask style and repeat `include_live_status=1`
on the update if used on GET. Without the header the host skips this check.

- Accept one strong entity tag. Reject weak, wildcard, multiple or malformed
  values with `400 invalid_precondition`.
- After authorization the host MUST compare the tag with the current §9.4
  tag for this caller and the selected GET variant atomically with the update.
  On mismatch return `412 precondition_failed` without writing. Read again
  and reconcile before retrying (§15.3).
- A successful PATCH MUST return the resulting ETag for the corresponding
  GET variant. After PUT, use GET to obtain the current tag.

`PATCH /pages/batch` MUST reject `If-Match` with `400 invalid_precondition`
before processing any item.

Other errors include those of §9.5 that apply, `400 invalid_lect` (§8.5)
and `404 not_found`.

`PATCH /pages/batch` takes `{ "pages": [{ id, lect, version_action? }] }` with at
most 100 entries and answers `{ updated, errors, count }`. Item errors:
`invalid_item`, `invalid_id`, `duplicate_id`, `invalid_lect`, `not_found`,
`forbidden_page_type`.

Peer updates MUST use the single-page PATCH with `If-Match` under §10.8.
A peer MUST NOT downgrade to an unconditional update.

### 9.8 `POST /pages/duplicate`

Copies all pages of one type that share a parent or a pointer.

```ts
{
  source_page_type: string,
  source_page_id?: string | number,   // uuid or id, see 9.12. Exactly one selector
  source_pointer_key?: string, source_pointer_value?: string,
  target_page_id?: string | number,
  lect?: object,                      // merged into every copy
  drop_lect?: string[],               // top-level keys to remove first
  cursor?: string | number            // next_cursor, exactly as received
}
```

```json
{ "count": 1000, "next_cursor": 5120, "done": false }
```

Omit `cursor` on the first call. The host MUST fix the set of matching,
authorized source identities before creating any copies. A run MUST exclude
its own copies and all later additions, even if they match the selector.
Process each original at most once. Skip originals that have been deleted
or no longer match. Each call copies at most 1000 pages.

- While sources remain, return `done: false` and a non-null opaque `next_cursor`.
  Repeat the same request with that value as `cursor`. Plugins MUST NOT
  extract a page id from it. Finish with `done: true` and `next_cursor: null`.
  `count` reports copies created by this call.
- Bind the cursor to the run, tenant, registration, user or service job,
  effective access and all other request fields. Recheck current authority
  on every call, including access to each selected record. Deny unauthorized
  requests normally. Otherwise reject invalid, mismatched or consumed cursors
  with `400 invalid_cursor` before copying or charging. Commit progress with
  the copies and charges so concurrent uses cannot repeat a step (§15.3).

Tags are not copied. Errors (400):
`source_page_type_required`, `selector_required`, `ambiguous_selector`,
`pointer_key_and_value_required_together`, `invalid_page_id`, `invalid_cursor`.
Copies are charged like new pages, with the same `401` and `402` answers (9.5).

### 9.9 Deletion

When trash is disabled (Core §12.4), all routes below, including the POST
aliases, MUST reject otherwise valid and authorized requests with
`503 service_mutation_unavailable`. No page moves or withdrawals occur.
The success responses below apply when trash is enabled.

Deletes move pages to trash, from which an admin can restore them.

- `DELETE /pages/:id` answers `{ "ok": true, "id": 1201, "withdrawal": "complete" }`
  when withdrawal is confirmed.
- `DELETE /pages/batch` takes `{ "ids": [...] }`, at most 100, and answers
  `{ "ok": true, "trashed": 2, "withdrawal": "complete" }`.
- `DELETE /pages/children` takes `page_type` with either `parent_id` or
  `pointer_key` and `pointer_value`, both strings. It answers
  `{ "trashed": 1000, "done": false, "withdrawal": "pending" }` and handles at most 1000 pages per call.
  Repeat the same request until `done`. Each trashed page is withdrawn too.
  Selector errors are the same as in 9.8.

Some HTTP clients and proxies drop the body of a `DELETE`. `POST /pages/delete-batch` and
`POST /pages/delete-children` therefore take the same body and give the same answer as the
last two routes. A host MUST accept both forms. A plugin SHOULD use `POST`.

All these routes MUST record outstanding withdrawals with the move to trash
([Publish §6](cms-publish-protocol.md#6-withdrawing)). On success return
`"withdrawal": "pending"` if any required removal for this call is unconfirmed,
or `"withdrawal": "complete"` otherwise. A `done` flag describes selection
progress only. Never repeat a deletion to retry a withdrawal.

### 9.10 `GET /content-meta`

`types` and `tags` are OPTIONAL comma-separated lists of page types and taxonomy
slugs that narrow the answer.

```json
{
  "page_types": ["event"],
  "languages": ["en", "fr"],
  "default_language": "en",
  "taxonomies": [{ "name": "Track", "slug": "track" }],
  "path_specs": {
    "event": [
      { "path": "date", "kind": "scalar" },
      { "path": "title", "kind": "localized" },
      { "path": "_pointers.venue", "kind": "pointer" },
      { "path": "speakers[*].name", "kind": "localized" }
    ]
  },
  "sensitive_fields": { "event": ["speakers[*].email"] },
  "tags": [{ "id": 4, "name": "Design", "taxonomy_slug": "track" }]
}
```

`page_types` always lists the caller's whole read scope. Naming a type outside
that scope in `types` answers `403 forbidden_page_type`. `sensitive_fields` lists
only types that have some, and `tags` appears only when asked for.

### 9.11 Tags and taxonomies

`POST /tags/ensure` takes `{ "tags": [{ "taxonomy": "track", "name": "Design" }] }`
with at most 200 entries. `taxonomy` is a slug. It answers
`{ "tags": [{ taxonomy, name, id }], "errors": [] }`, with item errors
`name_required`, `unknown_taxonomy` and `forbidden_taxonomy`. A plugin can add tags only
to a taxonomy that is used by a page type it may write, or that it created with `POST
/taxonomies/ensure`. For any other the host MUST answer `forbidden_taxonomy`.

`POST /taxonomies/ensure` takes `{ "names": ["Track"] }`, at most 100 names of up
to 200 characters (`400 invalid_taxonomy_name`). It answers
`{ "taxonomies": [{ name, slug }] }`. It needs the
approved capability `taxonomy:create`; otherwise the host answers
`403 { "error": "forbidden_capability", "capability": "taxonomy:create" }`.

### 9.12 Ids and uuids

The `id` of a page or tag belongs inside the host's database, see core protocol
[4.4](cms-core-protocol.md#44-id-and-uuid). Plugins name pages and tags by `uuid`. Ids came
first, so ordinary registrations support both, and the examples in this document still show ids.

UUID support is REQUIRED for replication and RECOMMENDED otherwise. A host that follows it
lists `uuids` in `/protocol` (16.2). On any other host only ids work.
The request and answer rules below apply to hosts listing `uuids`. See §8.7
for lookup responses on both profiles.

**Requests.** Wherever a page or tag id is expected, in a path, a query, a header or a body,
the host MUST accept the `uuid` in its place. In JSON, a uuid is a string and an id is a
number. One list MAY hold both. This covers `:id`, `ids`, `page_id`, `parent_id`,
`source_page_id`, `target_page_id`, `tags` and `tag_ids`, and also the host paths in 13.7
and 13.9. The errors stay the same, such as `invalid_id`.

**Answers.** Hosts MUST give the uuid next to every id of a page or tag that exists, in
answers, hooks, snapshots and view requests:

| Id | Uuid |
| --- | --- |
| `id` of a page or tag | `uuid` |
| `parent_id` of a page or tag | `parent_uuid` |
| `page_id` | `page_uuid` |
| `tag_id` | `tag_uuid` |
| `ids` (8.7) | `uuids`, in the same order |
| `tags`, when it is a list of ids (9.4) | `tag_uuids`, in the same order |
| `published`, `unpublished` (10.1) | `published_uuids`, `unpublished_uuids`, in the same order |

**Pointers.** A pointer can hold an `id`, as a string, for example from a plugin without
`uuids: true` in its manifest (5.2). Therefore:

- A `pointer_value` that is the `id` or `uuid` of a page MUST find the pointers in both
  forms. The same applies to a quota with the scope `per_pointer` (10.5).
- An id has only digits, and a uuid has hyphens. A plugin that reads pointers SHOULD accept
  both.
- A host SHOULD replace the ids in the `_pointers` of a page type by uuids once every
  plugin that owns, reads or writes the type has `uuids: true`. It leaves an id that
  matches no page as it is.
- What the host publishes holds uuids in every case, see the publish protocol,
  [section 4](cms-publish-protocol.md#4-the-snapshot).

**Plugins.** On a host that lists `uuids`:

- A plugin MUST use uuids only, and ignore the ids that it gets.
- A signed link SHOULD name pages by `uuid`.

A `uuid` proves nothing about who sends it. Permission checks and signatures stay as they
are.

## 10. Host API: optional modules

### 10.1 Publishing

`POST /pages/publish` makes drafts public, so it needs the approved capability
`publish:trigger` as well as write scope for each page. Without it the host answers
`403 { "error": "forbidden_capability", "capability": "publish:trigger" }`. It takes
`{ "ids": [...] }`, at most 100:

```json
{
  "published": [1201],
  "errors": [{ "index": 1, "id": 1202, "error": "publish_failed", "failed_targets": ["plugin:search"] }],
  "count": 1
}
```

Item errors: `invalid_id`, `duplicate_id`, `not_found`, `forbidden_page_type`,
`no_publish_targets`, `publish_failed`, `submission_publish_refused`,
`regulated_publish_refused`, `invalid_publication_window`, `personal_slug_not_random`
(Publish §5.1), `publish_rules_unavailable`. The last one means that
the plugin that owns the type is away and its rules are not known (5.7), so it can
work later. If any eligible destination has not confirmed, report
`publish_failed` with those destinations in `failed_targets`. Include only
fully confirmed pages in `published` and `count`. Partial success still triggers
one `publish` event under Publish §5.2.

`POST /pages/unpublish` withdraws the published copies and leaves the drafts as they are
([Publish §6](cms-publish-protocol.md#6-withdrawing)). It takes the same body and needs the
same scope, capability and authority as `POST /pages/publish`:

```json
{
  "unpublished": [1201],
  "errors": [{ "index": 1, "id": 1202, "error": "not_published" }],
  "count": 1,
  "withdrawal": "complete"
}
```

`withdrawal` has the meaning in 9.9. Item errors: `invalid_id`, `duplicate_id`, `not_found`,
`forbidden_page_type`, `not_published`, `submission_unpublish_refused`. Use the operation
id in §15.3. A new operation lists a page with a pending withdrawal as
`unpublished` again without starting a second withdrawal.

`POST /ingest/submissions` asks the host to import the records of submission types (5.7)
that a public site wrote straight to the published store. It requires the `submission` hook, or the
host answers `403 submission_hook_required`. It answers
`{ "ok": true, "scanned": 40, "created": 8, "more": true }`. Each call does a
bounded amount of work. Repeat while `more` is true.

### 10.2 State

Small JSON records describing this plugin's relationship with this host, such as
a connected account.

| Request | Response |
| --- | --- |
| `GET /state?prefix=` | `{ "state": [{ key, value, updated_at }] }` |
| `GET /state/:key` | `{ key, value, updated_at }` or `404` |
| `PUT /state/:key` with `{ "value": ... }` | `{ "ok": true, "key": "..." }` |
| `DELETE /state/:key` | `{ "ok": true, "key": "..." }` |

In the answers to `GET`, `value` MUST be a string that holds the value as JSON text. For
example, after a `PUT` with `{ "value": { "a": 1 } }`, a `GET` answers
`"value": "{\"a\":1}"`. The plugin decodes it.

Keys match `^[a-z0-9._-]{1,64}$`. A host MUST support values of at least 64 KiB
and at least 100 keys per plugin. Errors: 400 `invalid_key`, `invalid_prefix`,
`missing_value`, `unserializable_value`; 409 `too_many_keys` with `max_keys`; 413 `value_too_large` with
`max_bytes`.

State is **not** a secret store. A plugin MUST treat only a `404` as absence. Any
other failure means the state is unknown.

### 10.3 Sequences

Atomic counters for numbering.

Keys follow the same pattern as state keys.

- `GET /sequences/:key` answers `{ "key": "invoice", "value": 0 }`. An unused
  sequence reads as 0.
- `POST /sequences/:key/next` increments and answers the new value.

Concurrent calls MUST receive different values. Gaps are allowed, because a
caller can fail after it takes a number. Sequences SHOULD survive removal of the
plugin. A host MAY cap the count with `409 too_many_sequences`.

### 10.4 Files

Files live in the host's storage under approved prefixes.

| Request | Response |
| --- | --- |
| `GET /files?prefix=&delimiter=/&limit=&cursor=` | Listing |
| `GET /files?key=` | The bytes |
| `HEAD /files?key=` | Metadata headers |
| `PUT /files?key=` with a raw body | `{ "ok": true, "key": "...", "size": 1024 }` |
| `DELETE /files?key=` | `{ "ok": true, "key": "..." }`, also when there is no such file |

Deletion requires the operation id in §15.3. Example listing response follows.

```json
{
  "objects": [{
    "key": "reports/a.csv", "size": 1024, "etag": "...", "http_etag": "\"...\"",
    "uploaded": "2026-04-01T09:00:00.000Z", "content_type": "text/csv"
  }],
  "delimited_prefixes": [],
  "truncated": false, "cursor": null
}
```

`limit` is 1 to 1000. Omit `cursor` on the first request. The host MUST
return `cursor` on every listing. When `truncated` is true it MUST be a
nonempty opaque string. Pass it unchanged with the same prefix, delimiter
and limit. When `truncated` is false it MUST be `null` and the scan ends.
Recheck authorization on every request. Bind cursors to tenant, registration,
effective access and listing parameters. Reject invalid or mismatched cursors
with `400 invalid_cursor`.

An upload needs a proven user or a service grant for `file-upload`, and a deletion one for
`file-delete` (Security §5). A deletion is final. A plugin that keeps personal data in files
MUST delete them when that data is erased.

| Status | `error` |
| --- | --- |
| 400 | `invalid_key`, `invalid_prefix`, `invalid_delimiter`, `invalid_limit`, `conflicting_query`, `invalid_cursor`, `invalid_operation` |
| 401 | `acting_token_required` (uploads and deletions) |
| 403 | `file_storage_not_enabled` (not declared), `file_storage_not_approved` |
| 409 | `file_upload_policy_changed`, `operation_conflict` |
| 413 | `file_too_large` with `max_bytes` |
| 422 | `file_scan_rejected` |
| 501 | `file_storage_unavailable` |
| 503 | `file_scan_unavailable`, `file_upload_unconfirmed` with `operation_id` |

After `file_upload_unconfirmed` the plugin SHOULD check with `HEAD` before it
uploads again.

### 10.5 Limits

A plugin declares quotas. The host lets an admin set them and enforces them on
every way of creating a page, including its own editor.

```ts
{
  key: string,                 // ^[a-z0-9_]{1,64}$
  label?: string, description?: string,
  page_type?: string,          // required except for per_second
  scope: "total" | "per_parent" | "per_pointer" | "per_second",
  pointer_key?: string,        // required for per_pointer
  default?: number
}
```

At most 20 are honored. `per_second` is advisory pacing for the plugin's own
work. The host reports it but does not enforce it.

`GET /limits?parent_id=&pointer_value=` answers:

```json
{
  "limits": [{
    "key": "guests_per_event", "label": "Guests per event", "description": "",
    "page_type": "guest", "scope": "per_parent", "pointer_key": null,
    "value": 500, "configured": true, "usage": 120
  }]
}
```

`value` is null when unlimited. `usage` is null when the request does not name
the parent or pointer needed to count it.

### 10.6 Credits

Prices for plugin actions, paid from host-managed balances. Which wallet pays, and when
recurring costs are due, is in the features protocol,
[section 7](cms-features-protocol.md#7-credits).

```ts
{
  key: string,                 // ^[a-z0-9_]{1,64}$
  label?: string, description?: string, unit?: string,
  charge: "page_create" | "metered" | "recurring",
  currency?: string,           // default "credit"
  page_type?: string,          // required for page_create
  default?: number,
  per?: number, period?: "month", billing?: "advance" | "arrears",   // recurring
  plugin_only?: boolean        // pay only from the plugin's own wallet
}
```

`default` and configured prices MUST be nonnegative integers. When supplied,
`per` MUST be a positive integer. Drop invalid entries under §5.10.
At most 40 are honored. An entry with an unknown currency MUST be dropped and
never billed in another currency. The host charges `page_create` itself. The
plugin charges `metered` costs and reports usage for `recurring` ones.

A user pays only when `x-acting-user-token` proves them (4.6). If the request names
a user by `x-acting-user-id` alone, the host MUST NOT take credits for it, from any
wallet:

- `POST /credits/charge` answers `401 acting_token_required`.
- Creating or copying without valid user or service proof also returns
  `401 acting_token_required`, even when free.
- `POST /credits/usage` answers the same. A scheduled report has a service grant for
  `usage-report` instead of a user. It can only update a subscription that the user
  already has. When it would start or restart one, the host answers `401` as well.

For creation and copying, check all applicable `page_create` fees before
writing or charging (Features §7.4). If any fee is positive, a verified user
is REQUIRED even when a plugin wallet can pay. With only a service grant,
return `401 acting_token_required` for the entire request, including a mixed
batch. Create nothing and charge nothing. When all fees are zero or absent,
a `page-create` grant permits unattended work within its scope (Security §5).

**`GET /credits`** answers `{ balance, shared_balance, balances, shared_balances,
plugin_balances, credits: [...] }`. The plural fields are keyed by currency. Each
credit has `key`, `label`, `description`, `charge`, `currency`, `page_type`,
`unit`, `value`, `configured`, `plugin_only`, and for recurring costs `per` and
`billing`.

**`GET /credits/quote?key=&quantity=`** answers `{ key, currency, unit_cost,
quantity, total, balance, shared_balance, plugin_balance, plugin_only,
affordable }`.

For quotes, charges and refunds, any supplied `quantity` MUST be a positive
integer. Usage accepts nonnegative integers. Return `400 invalid_quantity`
for invalid quantities without changing balances or usage.

**`POST /credits/charge`** takes `{ key, quantity, charge_id, entity_type?,
entity_id?, note? }` and needs a proven acting user. It answers `{ ok, charged,
currency, balance, source? }`.

- `quantity` is 1 to 1,000,000.
- `charge_id` matches `^[A-Za-z0-9._:-]{1,128}$` and makes the charge idempotent.
  The plugin MUST supply it and keep it for retries and refunds. A missing or
  malformed id returns `400 invalid_charge_id` before any debit. Scope the id to
  the tenant and registration. An identical retry by the same payer returns the
  original result without charging again. A different user or changed charge
  under that id returns `409 charge_id_conflict`.
- A charge MUST be paid in full from one wallet or not at all.

A shortfall answers `402`:

```json
{
  "error": "insufficient_credits",
  "credit": {
    "currency": "credit", "required": 50, "balance": 10,
    "shared_balance": 0, "plugin_balance": 0
  }
}
```

Errors (400): `key_required`, `invalid_quantity`, `invalid_charge_id`,
`unknown_acting_user`, `unknown_credit_key`, `not_metered`. Error (401): `acting_token_required`.

**`POST /credits/refund`** gives credits back when the work that a plugin charged for has
failed. It takes `{ charge_id, refund_id, quantity?, note? }` and answers `{ ok, duplicate,
refunded, currency }`, where `refunded` is the number of credits.

- `charge_id` names a charge that this plugin made. Without `quantity` everything that is left
  of the charge is refunded.
- The credits go back to the wallet that paid, at the price that was charged. The refunds of
  one charge together MUST NOT exceed it.
- `refund_id` has the form of a `charge_id` and makes the refund idempotent. Repeating the
  same request answers the first result with `duplicate: true`.
- No user is needed, because only what was taken can be given back. The host MUST accept a
  refund for at least 30 days after the charge. Later it MAY answer `unknown_charge`.
- Errors: 400 `invalid_charge_id`, `invalid_refund_id`, `invalid_quantity`; 404
  `unknown_charge`; 409 `refund_id_conflict`, `refund_exceeds_charge`, and
  `wallet_unavailable` when the wallet no longer exists.

**`POST /credits/plugin-grant`** adjusts the plugin's own wallet. That wallet pays only for
prices that this plugin declares, so a plugin that fills it only waives its own fees. It
takes `{ amount, currency?, grant_id, note? }`, where `amount` is a non-zero integer and
`grant_id` matches `^[A-Za-z0-9._:-]{1,100}$`. It answers `{ ok, duplicate, currency,
amount, plugin_balance }`.

- The plugin MUST supply a fresh `grant_id` for each new adjustment and reuse it
  for retries. A missing or malformed id returns `400 invalid_grant_id` before
  any balance change. Scope the id to the tenant and registration.
- Commit the adjustment and its result atomically. The first success returns
  `duplicate: false`. An identical retry returns the original result, including
  the original `plugin_balance`, with `duplicate: true`. Apply the adjustment
  only once, even for concurrent requests or after a restart.
- Reusing a committed id with a different `amount`, `currency` or `note` returns
  `409 grant_conflict` without changing the wallet. Check for a retry or conflict
  before testing the current balance.

If a new adjustment would make the balance negative, the host returns
`402 { "error": "insufficient_credits", "balance": 10, "required": 50 }`.
Errors (400): `invalid_amount`, `invalid_grant_id`, `unknown_currency`.

**`POST /credits/usage`** takes `{ key, quantity, user_id? }` with the current
total for a recurring cost, not a delta. `quantity` is 0 to 1,000,000,000. Without
`user_id` it applies to the acting user, and a proven acting user cannot report for
someone else. It answers `{ ok, currency, subscription }`. Errors (400): `key_required`,
`invalid_quantity`, `unknown_credit_key`, `not_recurring`, `user_required`,
`unknown_user`, `acting_user_conflict`. Error (401): `acting_token_required`.

**`GET /credits/subscriptions?user_id=`** answers `{ subscriptions: [{ key,
user_id, quantity, peak_quantity, status, next_charge_at, last_charged_at }] }`, or
`400 invalid_user_id`.

### 10.7 Audit and holds

**`POST /audit/events`** records that a plugin showed or exported content through
its own interface.

```json
{
  "events": [{
    "action": "report.viewed", "page_id": 1201,
    "event_class": "read", "detail": { "rows": 40 }
  }]
}
```

- 1 to 100 events. `action` matches `^[a-z][a-z0-9_.-]{0,63}$`. `event_class` is
  `read` (default) or `export`.
- `detail` is flat: at most 20 keys matching `^[a-z][a-z0-9_]{0,39}$`, strings up
  to 200 characters, and 2000 characters of JSON in all. It MUST NOT contain
  email addresses or other personal data.
- Validation errors are `400 { error, index }`: `invalid_event`,
  `invalid_action`, `invalid_page_id`, `invalid_event_class`, `invalid_detail`,
  `detail_contains_email`.

The response is `{ recorded, errors }`. Item errors include `not_found` and
`forbidden_page_type`.

**`GET /audit/events?page_id=&limit=&before=`** needs the plugin's approved
`audit:read` capability, read scope on the page and a verified user with
`audit:read` and page access. The host MUST record the read (Features §10).
The route answers `{ events: [...], next }`,
newest first and at most 200 at a time. Each event has `seq`, `event_id`,
`occurred_at`, `action`, `event_class`, `outcome`, `actor_user_id`, `actor_name`,
`actor_email` and `detail`. The two actor display fields MAY always be null.

**`POST /holds`** keeps pages from being permanently erased before a date.
It needs a separate `holds:place` approval and write scope for each page.
Require a verified user with the host's retention-management permission
(admin only if none is defined) or an authorized `place-hold` service.
Both routes return `403 forbidden_capability` for a missing plugin approval.

```json
{ "holds": [{ "page_id": 1201, "keep_until": "2033-12-31", "reason": "Tax record" }] }
```

At most 100 distinct pages, with `reason` of 1 to 500 characters. The response is
`{ holds: [{ page_id, status, keep_until? }] }`, where `status` is `placed`,
`extended`, `unchanged`, `held_by_other`, `not_found` or `forbidden_page_type`. A
plugin can lengthen a hold but MUST NOT be able to shorten one.

### 10.8 CMS peer replication

*Optional module: `replication`, Plugin v1.* CMS A runs the host API and
owns the original. CMS B registers as a peer using the plugin interface.
A sends notifications. B reads authorized drafts, stores private copies and
pushes its local edits to A. A never polls B. No reverse registration, direct
database access or additional HTTP routes are required.

#### Pairing and discovery

A **CMS peer** is a registration that both operators have explicitly paired.
An ordinary plugin cannot acquire this role through a manifest change,
`trusted-ui`, enrollment or a successful call to a discovery endpoint.

1. The administrators verify the other operator, canonical HTTPS origins,
   tenant, registration id, record selection, purposes and retention terms
   through an independently trusted channel. Both MUST record their approval.
   Configure a dedicated pairwise secret under §4, distinct from any other
   registration. Pairing may use the existing enrollment mechanism or secure
   operator provisioning. B MUST verify the configured host and A MUST verify
   the configured receiver before enabling content exchange.
2. A records the peer role locally. Require an explicit type list, read scope
   and `replicate:<type>` for each type. `contentTypes.writeTypes` includes
   read scope. It enables write-back only on the approved selection. Never
   grant a wildcard for replication. Require `replication: true`, `uuids: true`,
   `trustLevel: "server-only"` and subscriptions to all hooks for pages in §11.
   Reject a grant to an ordinary plugin. Removing a prerequisite suspends sync.
   A change of identity, origin or administrative operator suspends the
   relationship until both sides verify it again.
3. Both implementations MUST support v1, `uuids`, `hooks` and `replication`.
   B MUST verify the six controls below in A's authenticated
   `GET /__cms/protocol` (§16.2). A MUST verify that B explicitly requests
   `replica-class-sets` in `requiresSecurity` and MUST enforce all six controls
   even if B omits another requirement. Check again on refresh. If either side
   lacks support, suspend replication before exchanging data. Never fall back
   to a single class, public snapshots or shared storage.

Example manifest for B. This requests editable guest copies with ordinary PII.
It provides no SPI or PHI approval.

```json
{
  "id": "cms-b",
  "name": "Event operations",
  "version": "1.0.0",
  "protocolVersion": 1,
  "trustLevel": "server-only",
  "replication": true,
  "uuids": true,
  "requiresSecurity": [
    "tenant-isolation", "acting-user-required", "scoped-service-identity",
    "field-level-protection", "audit-log", "replica-class-sets"
  ],
  "hooks": ["create", "submission", "update", "publish", "unpublish", "delete", "restore", "purge"],
  "contentTypes": { "writeTypes": ["guest"] },
  "capabilities": ["replicate:guest", "reveal:guest"]
}
```

#### Scope and authorization

Use §4.5 on every call. For the peer credential allow only discovery,
`GET /__cms/content-meta`, `GET /__cms/pages`, `GET /__cms/pages/:uuid`
and `PATCH /__cms/pages/:uuid`. Restrict lists, counts, metadata, notifications,
reads and writes to the approved tenant, types, page access and selection.
No create, delete, batch mutation, publish or onward replication follows from
the peer grant. Use a separate registration for other roles.

For an interactive operation on behalf of an A user, require A's live proof
and permissions under §4.6. B's own user tokens cannot act as A's tokens.
For an independently authorized synchronization job, require a current
`x-cms-service-token` under [Security §5](cms-security-protocol.md#5-service-actions)
with `page-read` (§8.8) for data reads, and `page-update` for PATCH.
Require both for a write that returns a synchronized copy. B MUST check its
local editor's rights when accepting an edit and again before pushing it.
Record the local actor at B and the authenticated job at A. Never queue tokens
or retry a denied interactive action using a job.

Before returning data or committing an edit, A MUST check the current pairing,
replication approval, record access, type scope, class approvals and actor
authority. B MUST apply equivalent protection to its copy. Intersect both
sides' grants and preserve the source classifications. For a path covered
by several classes, every applicable row below MUST pass. If any required
grant is absent, mask the value on reads and refuse changes to it. B MUST
combine the source and local restrictions without discarding either set.
Administrators do not need to maintain a list of editable fields.

| Change to a replicated lect | Required in addition to valid replication and actor scope |
| --- | --- |
| Ordinary editable value | Approved `writeTypes` for this type |
| Personal value | Write plus `reveal:<type>` and the PII authority in §8.8 |
| Sensitive personal value | Write plus `reveal-spi:<type>` and the SPI authority in §8.8 |
| Health value | Write plus `reveal-phi:<type>` and the PHI authority in §8.8 |
| Identity, policy, system metadata or publication state | Never writable by replication |

For the first version of this module only partial `lect` edits are supported.
Reject other body keys except `version_action`. Validate the resulting change
after the §8.4 merge, including deletions, nulls, arrays, localized values and
parent replacements. Reject the entire edit with `403 forbidden_field` if it
changes a protected path without authority, changes a system field, or
contains an unrecognized field outside the agreed schema. Unchanged masks
preserve stored values (§8.5). Never persist a mask as a replacement. If B
cannot safely merge a partially visible collection it MUST leave it unchanged.
A MUST reject any operation that could move a protected value to another
item by reindexing a partially visible array. Check every affected path,
even when its value would remain unchanged at the same index.

#### Initial copy and subsequent reads

1. B lists approved UUIDs with `GET /__cms/pages?page_type=guest&fields=uuid`
   and reads the whole list with `cursor` (9.1). Allow only `page_type`, `fields=uuid`,
   `limit`, `offset` and `cursor` on peer lists. Return only UUIDs and pagination data.
   Use UUIDs across systems, never local ids.
   A MUST apply selection before counting or paginating.
2. B fetches each source with `GET /__cms/pages/:uuid`. A returns the authorized
   `page` with its [draft revision](cms-core-protocol.md#45-editable-replicas),
   a strong `ETag` header and a sibling `replica` object. Both members below
   are REQUIRED on successful single-page peer GET and PATCH responses.

   - `classes` maps every protected lect path (§5.7 syntax) to a nonempty
     array of distinct class names, including on withheld paths. Use the
     union of all applicable source classes in the order `pii`, `spi`, `phi`.
     A single class is still an array. Use `{}` when no path is protected.
     This format applies to the effective replica policy only. A single
     manifest declaration in §5.7 still uses a scalar `class`.
   - `masked` lists the withheld lect paths, each present in `classes`.
     Use `[]` when nothing is withheld. A masked repeatable path covers every
     matching item. Use full masks only. B MUST leave withheld values
     unavailable, including masked top-level contact details under §8.8.
     A withheld value cannot become an editable default.

   A MUST refuse the affected transfer if it cannot produce the complete
   policy. B MUST reject a missing or malformed map, an unknown class, a
   detected omission or any policy it cannot enforce. Suspend use and
   write-back of that record until a valid fresh read. Never replace a valid
   baseline with the rejected response. A MUST return
   `Cache-Control: private, no-store` on both routes. B keeps its authorized application copy under the agreed
   retention policy.
3. The validator MUST change with the source revision, representation,
   applicable policy or mask set. B MUST store it verbatim with its authorized
   baseline. B MUST NOT infer classifications from field names, copy unknown
   policy as public, or use the publication header `x-cms-page-revision`.
   If policy cannot be determined, stop the affected sync and restrict local
   access until it is resolved.
4. Apply §11 to every entry in a hook. A sends identifiers only for the
   approved selection and omits user details by sending `user: null` to
   peers. Treat each hook as a hint to re-read the current state. A save can
   send only `publish`. A withdrawal alone does not delete a draft. Never
   overwrite pending edits or generate a new outbound edit from a refresh.

In this guest response B may read the email. The identity number also
requires SPI approval. The medical note requires both SPI and PHI approval.

```json
{
  "classes": {
    "email": ["pii"],
    "id_no": ["pii", "spi"],
    "visits[*].note": ["spi", "phi"]
  },
  "masked": ["id_no", "visits[*].note"]
}
```

#### Pushing an edit

B MUST persist the pending change with its base validator before reporting
it queued. Send only the changed values, subject to §8.4. Example request
with authentication headers omitted:

```http
PATCH /__cms/pages/0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d HTTP/1.1
Host: a.example.test
Content-Type: application/json
If-Match: "guest-15-v3"
x-cms-operation-id: 4ba311cd-a391-4dbf-a5ed-8d2c438ce41f

{"lect":{"attendance":true,"checkin_at":"2026-12-28T08:30:00Z"}}
```

- Use a fresh UUID for each logical edit. Require one strong
  [If-Match](https://www.rfc-editor.org/rfc/rfc9110.html#section-13.1.1)
  value. Missing precondition returns `428 precondition_required`. Reject
  weak, wildcard, multiple or malformed validators with `400 invalid_precondition`
  and missing or malformed operation ids with `400 invalid_operation`.
- Authenticate and recheck current scope before consulting operation receipts.
  Bind the receipt to tenant, registration and operation id. Record the source
  UUID, actor or job, base validator and exact request identity securely.
  A conflicting reuse returns `409 operation_conflict`. For an authorized
  exact retry of a committed edit, skip the mutation and return the current
  authorized representation. Never replay stored sensitive response bodies.
- For a new operation compare and write atomically under Core §12.2. A stale
  validator returns `412 precondition_failed` without changes. On success,
  commit the draft, revision, receipt and audit event together. Respond
  `200` with the same authorized shape and fresh validator as the GET.
  Use the validator for the current authorized GET representation. Keep
  responses out of shared caches.
  Never republish automatically. B updates its baseline, acknowledges only
  this edit and preserves later pending edits.
- On timeout or transient failure apply §15.3 with bounded backoff. Reuse
  the same id, base and body. Keep receipts at least through the agreed retry
  period. After that period reconcile by reading before sending anything else.
  Serialize writes per source record. A repeated hook or a successful refresh
  MUST NOT cause another PATCH.

#### Conflicts, reconciliation and termination

On `412`, fetch the current authorized copy and compare it with the stored
baseline and local edits. Retain remote changes to untouched paths. A matching
result needs no write. Retry disjoint edits with the new validator and a new
operation id only if the baseline is complete for the affected paths and
authority is unchanged. Treat overlapping edits, arrays without stable identity,
hidden dependencies and incompatible schema changes as conflicts requiring
review. Never choose a winner by wall clock.

Periodically reconcile the full authorized selection, including after restart
or disconnection. Repeat unstable scans and recheck individual UUIDs missing
from a list. Never infer deletion from a missing hook or a single list page.
On a delete hint suspend writes until verified. On confirmed deletion, access
loss or an inaccessible source, block local use and outbound writes. Never
recreate a missing source. Separate transient failures from verified erasure.

On revocation A MUST immediately deny affected operations. B MUST stop affected
jobs and quarantine inaccessible data on notice or loss of valid authority.
Bound offline use by an agreed expiry. After expiry require fresh authorization
before use. Remove unauthorized copies, pending values, history and derived data
under the agreed retention schedule, isolating any required holds. Re-pairing
does not revive old queued writes. Publication withdrawal follows Publish §6
independently. Further distribution requires separate source and local approval.

Both sides MUST audit pairing, grants, access, pushes, conflicts, retries,
revocations and disposal with tenant, registration, UUID where applicable,
actor or job, operation id where applicable and outcome. Keep field values,
request bodies and credentials out of logs. A can revoke future access but
cannot remotely guarantee deletion of a copy already received by B.

## 11. Lifecycle hooks

*Module: Hooks.* For each subscribed event the host sends
`POST /__plugin/hooks/<event>`:

```json
{
  "event": "update",
  "page": { "id": 1201, "uuid": "...", "page_type": "event" },
  "pages": [{ "id": 1201, "uuid": "...", "page_type": "event" }],
  "user": { "id": 42, "email": "***", "name": "***", "role": "editor" }
}
```

| Event | When |
| --- | --- |
| `create` | A page was created |
| `submission` | A record from a public site was imported |
| `update` | A page was saved |
| `publish` | First confirmed delivery per page and operation (Publish §5.2) |
| `unpublish` | Withdrawal under Publish §6 |
| `delete` | A page was moved to trash |
| `restore` | A page came back from trash, as a draft |
| `purge` | A page was deleted for good |
| `tag` | A tag was created, changed or deleted |

- `pages` holds up to 100 entries. `page` is always the first of them. Plugins
  MUST process `pages` when it is present.
- `user` is null for background work.
- Hooks are notifications. Delivery is asynchronous, best effort and unordered, except that
  `purge` is repeated, see below. A failure MUST NOT undo the change.
- The payload carries no content. A plugin that needs the page reads it with
  `GET /pages/:id`, which applies its approved scope. For a page with limited access that
  call needs a user (core protocol, [11.4](cms-core-protocol.md#114-page-access)).
- A host MUST withhold access-restricted pages from plugins whose approved scope
  does not cover their type.
- Plugins MUST be idempotent on `x-cms-operation-id`, SHOULD answer any `2xx`
  quickly, and SHOULD queue slow work.
- Writing to the host from a hook can trigger another hook. Plugins MUST guard
  against loops.

**Purge.** A plugin that keeps content of pages MUST subscribe to `purge`. When a page is
purged, it MUST delete what it keeps from that page, its records in state (10.2) and its files
(10.4) included, unless the law requires it to keep them. For a peer, 10.8 says what happens to
its copy.

- With the purge, durably record a separate obligation for every current or former
  registration that received or may retain the page. Keep the original tenant,
  registration, page UUID and operation id across restarts and unregistration.
- While the original recipient can be authenticated and the notice is authorized,
  retry with backoff under §4.7 using the same operation id. Send only the affected
  identifiers and `user: null`. A plugin confirms with `2xx` only after deletion.
  A durable job may finish later, but until then return `503`. Remember completion
  so a lost response can be acknowledged again.
- Use an authorized `file-delete` grant for plugin file deletion. If plugin access
  ends or the grant is missing, the host MUST arrange authorized cleanup of the
  affected host state and files, verifying ownership and object versions. Do not
  grant broader access. Track host cleanup separately from the plugin reply.
- Revocation takes effect immediately. Stop delivery when authentication or
  authority ends. Never reuse revoked credentials or redirect a notice to a new
  registration with the same plugin id. Resume only after verifying the original
  recipient and fresh authority. If disconnected permanently, require an
  administrator to verify and audit independent evidence of deletion.
- Show pending obligations and legal holds to the administrator. A hold suspends
  affected deletion until release. Neither disconnection, elapsed time nor a hold
  counts as confirmation. Close only after verifying both plugin and host cleanup.

**Tags.** A `tag` notice has `tags` in place of `page` and `pages`, with up to 100 entries:

```json
{
  "event": "tag",
  "tags": [{ "id": 4, "uuid": "...", "taxonomy_slug": "track", "deleted": false }],
  "user": null
}
```

The host sends a plugin only the tags of taxonomies that a page type in its read scope uses.
The plugin reads the new name with `GET /content-meta?tags=track` (9.10). A change to which
tags a page has is an `update` of that page.

## 12. Publish targets

*Module: Publishing.* A plugin with `publishTarget: true` can receive published
content, once an admin approves it (12.1). These calls are **awaited**. A non-2xx answer is reported to the editor
as a failed target. What a snapshot holds, and when a page is published or withdrawn, is
in the [CMS Publish Protocol](cms-publish-protocol.md).

| Request | Body | Required |
| --- | --- | --- |
| `POST /__plugin/publish/page` | Snapshot | Yes |
| `POST /__plugin/publish/remove` | `{ "uuid": "..." }` | Yes |
| `POST /__plugin/publish/tags` | `{ "tags": Tag[] }` | No, `404` is ignored |
| `POST /__plugin/publish/remove-tag` | `{ "id": 4, "uuid": "..." }` | No, ignore `404` except for restricted tag cleanup below |

Apply [Publish §7](cms-publish-protocol.md#7-tags) to snapshots and separate
tag deliveries. For restricted tag cleanup, a `404` on `publish/remove-tag`
does not confirm removal. Verify absence from the separate catalogue.

```json
{
  "page": { "id": 1201, "uuid": "...", "parent_uuid": null, "page_type": "event", "lect": "{\"date\":\"2026-05-01\"}" },
  "tags": [{ "uuid": "link-uuid", "tag_id": 4, "tag_uuid": "tag-uuid", "weight": 0, "slug": "design", "name": "Design" }],
  "tagCatalogue": [{
    "id": 4, "uuid": "tag-uuid", "name": "Design", "slug": "design", "weight": 0,
    "taxonomy_slug": "track", "parent_id": null, "parent_uuid": null, "lect": null
  }],
  "publishedAt": "2026-04-02T10:30:00.000Z"
}
```

- **`page.lect` is a JSON-encoded string or null here**, unlike the host API,
  where it is an object. The same applies to `lect` in a tag.
- `tags` are the page's *links*. Their `uuid` identifies the link, and `tag_uuid` the tag.
  `tagCatalogue` holds the *tags* themselves.
- A target MUST find and link pages and tags by `uuid`.
- Hosts MUST omit editing metadata under Publish §4. Targets reading older
  snapshots MUST ignore all such metadata, including draft `revision`,
  `_modifier` and `_updated_at`.
  Plugins MUST NOT republish those fields or columns they do not recognize.
- The host MUST apply the effective rules in §5.7 and all restrictions in
  [Publish §4.1](cms-publish-protocol.md#41-reducing-the-lect) before sending,
  including after unregistration.
- Operations MUST be idempotent. The same `x-cms-operation-id` means the same
  operation. `publish/page` is an upsert by `uuid`, and removing an unknown
  `uuid` succeeds.
- A target that stores tags separately SHOULD implement `publish/tags`.
  Otherwise a renamed tag stays stale until its pages are published again.

A conforming target MUST declare both `pageRevisions: true` and
`staleRevisionErrors: true` in its manifest. Before each page delivery, including
retries, the host MUST verify both. If either is absent or not true, report the
target as unavailable for page deliveries. Continue authenticated removals for
previous targets. If either flag is missing or false, a success status alone
cannot confirm removal. Keep it pending under Publish §6 until the host verifies
absence independently and rules out outstanding older writes. During an upgrade, stop earlier
senders, drain old deliveries and keep the latest revision across restarts.

For `publish/page` and `publish/remove`, the host MUST send
`x-cms-page-revision` as a decimal integer from 1 to 9007199254740991 without
leading zeros. It increases on every new operation for the same tenant, target
and page UUID, including removal. Retries keep the same revision, operation id
and payload. Gaps are allowed. Never reset the counter on trash or restore.

The target MUST update the page and its latest revision and operation id
atomically. Keep this receipt after removal. Apply a higher revision, even
when the first operation seen is a removal. Return `204` without a change
for an exact repeat of the latest operation. Missing or invalid revision or
operation id returns `400 invalid_operation`, as does a higher revision that reuses
the latest operation id. The target MUST NOT make an older publication
visible again. It MUST refuse the following with `409`, change nothing and state the
latest revision that it has applied:

| `error` | Cause |
| --- | --- |
| `stale_revision` | The revision is lower than the latest one |
| `revision_conflict` | The revision is the latest one, with another operation id or body |

```json
{ "error": "stale_revision", "latest": 8 }
```

After such an answer the host compares `latest` with the revisions that it has issued for the
page at this target:

- When it has issued a higher revision than the refused one, a later operation has replaced
  this one. The host drops it.
- Otherwise the host has lost count, for example because it was restored from a backup. It
  MUST raise its counter to at least `latest` and tell an admin. It then sends a withdrawal
  again as a new operation, with a new id and revision. It MUST NOT do so with a publication,
  because the page can have been withdrawn since the backup. That needs a new authorized
  publication.

### 12.1 What a target receives

`publishTarget` is a request. It does not say which pages the plugin wants, so the
admin decides, separately from any read access:

- **Page types.** The host MUST NOT send a page unless an admin approved its type,
  or all types, for this target. It MUST NOT send the tag catalogue to a target
  with no approved type.
- **Contact details.** The host MUST mask emails and phone numbers in `lect` with
  `***`, in pages and in tags, unless an admin approved them for this target. The
  page's own `name` and `slug` are sent as the snapshot has them (Publish §4.1).
- **Removals.** `publish/remove` and `publish/remove-tag` MUST always be sent, even
  to a target with no approval, so that taking a page down works everywhere.

A page that no target may receive is reported as `no_publish_targets`, not as
published.

## 13. Admin UI

*Module: Admin UI.*

### 13.1 Routing

The host maps `/admin/plugins/<id>/<rest>?<query>` to
`/__plugin/admin/<rest>?<query>` with the same method and body.

- The user MUST be signed in and allowed to use this plugin before the host
  proxies anything.
- The host MUST forward only these request headers: `accept`,
  `accept-language`, `content-type`, `content-length`, `user-agent` and
  `x-requested-with`, plus those in 4.3. It MUST NOT forward cookies or
  authorization headers.
- The host MUST remove `set-cookie` from plugin responses, apply its own content
  security policy, and send `cache-control: no-store`.
- The host MUST send `x-content-type-options: nosniff` on every response with plugin bytes,
  approved assets included. Without it a browser can run a script that is sent as text.
- The host MUST check the content type without regard to case, and send only the
  type it checked. A response with several types is treated as its first.

| Plugin sends | Host does |
| --- | --- |
| `text/html` | Sanitizes it (13.3) and sends it as UTF-8 |
| JSON, PDF, plain text, CSV, Office files, archives, PNG, JPEG, GIF, WebP, audio, video | Passes it on |
| JavaScript | Sends it as `text/plain`. Scripts come only from approved assets (5.6) |
| SVG, XHTML, XML, an unknown type or none | Sends it with a policy that blocks scripts, such as `default-src 'none'; sandbox`. It still works as an image or a download |

- Accept a browser redirect only if the parsed destination is on the canonical
  host origin under `/admin/plugins/<id>/` for this plugin. Reject other
  destinations. The server never follows the redirect (4.1).

### 13.2 Response modes

| Mode | Plugin sends | Host does |
| --- | --- | --- |
| Document | HTML | Sanitizes and returns it |
| Fragment | HTML and `x-cms-chrome: 1` | Sanitizes it and wraps it in the admin layout |
| Client view | JSON, `x-cms-client-view: 1` and `x-cms-view-path` | Renders the JSON with the plugin's template in the browser |

| Response header | Meaning |
| --- | --- |
| `x-cms-title` | Page title, percent-encoded UTF-8. The host MUST escape it |
| `x-cms-view-path` | Starts with `/templates/` or `/sections/`, ends in `.json` or `.liquid`, contains no `..` |
| `x-cms-frame` | `1` allows framing by the same origin |
| `x-cms-permissions` | `camera` asks for camera access on this page. The host MUST ignore any other value |
| `x-cms-editor-page-id` | Joins the host's collaborative editing for that page. The plugin MUST own its type |

### 13.3 Sanitizing

The host MUST remove from plugin HTML: `<script>` elements that do not refer to
an approved asset, inline script bodies, `<base>`, `<object>`, `<embed>` and `<meta
http-equiv>` elements, `on*` and `srcdoc` attributes, and `javascript:`, `vbscript:` and
non-image `data:` URLs. A list of what is allowed is RECOMMENDED over a list of what is
not. Its content security policy MUST contain `base-uri 'none'` and `object-src 'none'`.
For approved scripts and stylesheets it MUST set the integrity hash itself.

Removing scripts is not enough on its own. HTML that is parsed, cleaned, written
out and parsed again can turn harmless text into a new script element. So:

- What a client view renders (13.4) is plugin HTML too, `| raw` included. The host MUST
  clean it before it adds it to the page.
- A host that allows scripts by a CSP nonce MUST NOT give the nonce to plugin
  templates, their data or any other plugin HTML.
- When the host adds HTML to a page and then runs its scripts, it MUST decide by its
  own list of approved assets, and set the nonce and integrity hash on the element
  it creates. It MUST NOT trust an attribute found in the HTML.
- It MUST also refuse a script of its own whose tag was taken over by an unclosed
  plugin attribute, as browsers do for nonces.

Plugins MUST NOT depend on inline scripts, inline event handlers or inline
styles. A host's policy can block all three. Put behavior and styling in
approved assets.

### 13.4 Templates

A plugin that uses client views MUST serve its templates at **both** paths:

| Path | Requested by |
| --- | --- |
| `/__plugin/admin/views/<path>` | The browser, through the admin proxy. Authenticated |
| `/__plugin/views/<path>` | The host. Public |

A JSON template lists sections in order:

```json
{
  "sections": {
    "main": { "type": "event-list", "settings": { "heading": "{{ title }}" } }
  },
  "order": ["main"]
}
```

Each `type` names `/sections/<type>.liquid`. Templates use the Liquid language:

- Output MUST be HTML-escaped by default. `| raw` opts out. An explicit
  `| escape` would escape twice.
- The response JSON is the template's data. Within a section, `section.id`,
  `section.settings` and `section.blocks` are also available.
- The host provides the filters `t` (translate a key), `l10n_number` and
  `l10n_date`, and the variables `uiLocale` and `uiDirection`. It does not provide
  its CSP nonce (13.3). If a `nonce` variable exists, it is empty.
- With `i18n: true`, translations come from `/locales/<code>.json`. Keys SHOULD
  be prefixed with the plugin id.

Templates contain no data and are cached, so they MUST NOT contain anything
confidential.

Templates are not approved like assets, so the host MUST make sure that they can
only be read as data. Through the admin proxy it MUST serve only `.json` and
`.liquid` files, only for a `trusted-ui` plugin, as `application/json` or
`text/plain`, and without passing on the plugin's response headers.

### 13.5 Forms

The host MAY add a hidden `_cms_once` field to forms to stop double submission. A
second submission with the same token answers `409` for scripted requests, or a
redirect. Plugins MUST ignore unknown form fields. A token SHOULD be released
after a `5xx`, so the user can try again. This field is on plugin pages too, so it
MUST NOT count as the proof that approvals need (6.3).

### 13.6 Field types

`fieldTypes: [{ "type": "map" }]` provides the editor control for blueprint
entries such as `"location:map"`. The plugin serves it at
`/__plugin/views/snippets/pagefield/map/basic.liquid`. Names SHOULD be prefixed
with the plugin id to avoid collisions.

### 13.7 Host pages and actions

Plugin pages link to the host's own screens and post to its actions. These paths
belong to the *Admin UI* module. They work from `trusted-ui` pages, where the
browser sends the user's session. A `sandboxed-ui` page has an opaque origin and
MUST NOT rely on them.

**Screens** (`GET`)

| Path | Shows | Query |
| --- | --- | --- |
| `/admin` | The admin home | none |
| `/admin/pages/list` | All pages | none |
| `/admin/pages/list/<type>` | Pages of one type | none |
| `/admin/pages/new` | The create form | `page_type`, `return_to` |
| `/admin/pages/<id>/edit` | The editor. A user who can only read is sent to the read view with the same query | `return_to`, `language`, `native` |
| `/admin/pages/<id>/read` | The read view | `return_to`, `language`, `native` |
| `/admin/advanced-search` | Search over all types | See below |
| `/admin/advanced-search/<type>` | Search within one type | See below |

- `native=1` asks for the host's own view where a plugin has replaced it
  (section 14).
- Search takes numbered criteria: `search1` is the text, `path1` a field path as in
  9.10 (empty means every field) and `tags1` a comma-separated list of tag ids. Then
  `search2`, and so on. `operator` is `AND`, `OR` or `NOT`. `pagesize` is 1 to 100,
  `page` starts at 1, `order` is `ASC` or `DESC`, and `sort` is `id`, `name`,
  `slug`, `weight`, `created_at` or `updated_at`. Unknown values fall back to the
  host's defaults.

**Actions** (`POST`)

| Path | Input | Success |
| --- | --- | --- |
| `/admin/pages/<id>/publish` | `return_to` in the query | Redirect to `return_to` |
| `/admin/pages/<id>/unpublish` | `return_to` in the query | Redirect to `return_to` |
| `/admin/pages/<id>/delete` | none | Moves the page to trash, withdraws its published copy and redirects to a host page |
| `/admin/pages/batch-weight` | JSON `{ "updates": [{ "id": 1201, "weight": 5 }] }` | `{ "success": true }` |

- `batch-weight` sets the sort order of drafts. The host MUST accept at least 1000
  updates in one call and answers `400` when an id is repeated or a value is not a
  number. It applies all of them or none, and announces `update`.
- The host MUST check the user's own permission on every action and answer `403` or
  `404` without it. `x-cms-user` lists only the plugin's permissions, so a plugin
  cannot know in advance whether the user may publish.
- The host MUST refuse an action that does not come from its own origin.
  A plugin form or same-origin `fetch` can start a publish, unpublish or
  deletion. The host MUST obtain confirmation as in [Security §6](cms-security-protocol.md#6-admin-actions)
  before committing it. The success column describes the confirmed action.
- These actions act as the signed-in user, not as the plugin. Work that the plugin
  does itself belongs on the host API (section 9).
- A host without publishing or search answers those paths with `404`.

**`return_to`** is a percent-encoded path on the host that starts with `/admin`,
such as `/admin/plugins/events/list`. The host MUST ignore any other value and use
its admin home. The editor keeps it across saves for its back link.

**Notices.** The host can add its own parameters to the address it returns to, such
as `flash`. A host MUST NOT show text from a query as its own message unless it can
prove that it wrote it. Plugins therefore cannot set a host message this way.

**Content types.** A host that lets admins define types SHOULD offer the forms
`/admin/page_types` and `/admin/block_types`. `GET` lists the types. `POST` creates
one from the form fields `name`, `slug`, `blueprint` (JSON, see 8.3) and `weight`,
and for page types also `block_lists` and `taxonomy_lists` (both repeated). Success
is a redirect. A rejected form comes back with a `200`, so a script MUST check
`response.redirected`. The list is a page for people. A plugin that needs to know
its types reads `GET /content-meta` (9.10).

### 13.8 Shared assets and templates

**Icons.** The host serves an SVG sprite at `/assets/icons.svg`:

```html
<svg fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
  <use href="{{ iconHrefPrefix }}#trash"></use>
</svg>
```

Client views get the sprite's address in `iconHrefPrefix`, with a cache key when the
host uses one. The host MUST define at least these symbols, drawn for a 24 by 24
view box: `arrow-left`, `calendar`, `check-circle`, `chevron-down`, `chevron-right`,
`cloud-upload`, `code`, `coins`, `document`, `download`, `duplicate`, `eye`,
`eye-off`, `folder`, `list`, `mail-check`, `menu`, `pencil-square`, `plus`,
`search`, `settings`, `tag`, `trash`, `trash-can`, `upload`, `user`, `user-group`
and `users`. A missing symbol draws nothing, so a plugin MUST NOT use an icon as a
control's only label.

**Templates.** A client view can render two kinds of host template by name. The host
MUST resolve these names itself, before it asks the plugin. The plugin does not serve
or redirect them.

| Name | Data |
| --- | --- |
| `color-tag-picker`, also `snippets/color-tag-picker` | `value`, `label`, `action`, `returnTo` |
| `snippets/pagefield/<type>/basic` | `field` with `id`, `inputName`, `label`, `value`, `placeholder` and `required` |

- `color-tag-picker` shows a color dot. With `action` it is a menu that posts `color`
  and, when given, `return_to` to that address. The colors are `red`, `orange`,
  `yellow`, `green`, `blue`, `purple`, `gray` and empty for none.
- `snippets/pagefield/<type>/basic` is the host's editor control. `inputName` is a
  field name as in section 14. The host MUST offer `picture`, and SHOULD offer the
  other types its editor supports. A type that a plugin adds through 13.6 has the
  same form of name.

**Translations.** `GET /admin/i18n/catalog/<locale>` answers one flat JSON object of
message keys and texts, including those of the plugins. Client views use it through
`t`. A script MAY fetch it. A locale that is unknown or switched off gets the catalog of
`en`, or `404` when `en` is switched off too (features protocol,
[6.3](cms-features-protocol.md#63-the-catalog)).

**Media.** A media value in a lect can be a path on the host, such as
`/media/2026/cover.jpg`. A host with media storage MUST serve public media there
without sign-in.
A plugin that shows it on another site MUST put the host's origin in front. Uploading and
serving are in the features protocol, [section 4](cms-features-protocol.md#4-media).

**Liquid.** On pages in the admin layout, a host that renders Liquid in the browser
SHOULD expose LiquidJS as `window.liquidjs`. A plugin that needs a certain version
MUST ship its own as an approved asset.

**Styles.** Pages in the admin layout also get the host's stylesheet. This version
defines no class names, so a plugin that relies on the host's classes can look
unstyled on another host. A portable plugin ships its own approved stylesheet.

### 13.9 Presence and live editing

OPTIONAL. A host MAY show who else has a page open and which field they are in. These
paths need the user's right to that page. A plugin MUST work without them and MUST
treat any error as "nobody else is here".

| Request | Body | Response |
| --- | --- | --- |
| `GET /admin/api/presence/<id>` | none | Array of `{ user_id, user_name, user_avatar, last_seen, last_active }` |
| `POST /admin/api/presence/<id>` | `{ "lastActive": "2026-04-01T09:00:00.000Z" }` | `{ "ok": true }` |
| `DELETE /admin/api/presence/<id>` | none | `{ "ok": true }` |

A client posts about every 30 seconds while the page is open and deletes its entry
when it leaves. The host takes the user from the session, never from the body, and
drops entries that are not renewed.

`GET /admin/api/sync/<id>` opens a WebSocket. The host MUST check its `Origin`.
Recheck current page access before returning snapshots or relaying changes.
An edit requires write permission. Revocation MUST stop further access.
A value that is masked for a user (8.5) MUST be left out of every message to that user.
Messages are JSON, `path` is the name of a form field, and receivers MUST ignore
types they do not know:

| Direction | Message | Meaning |
| --- | --- | --- |
| Both | `{ "type": "focus", "path" }` | A user entered a field |
| Both | `{ "type": "blur", "path" }` | A user left it. From the host, `clearAll: true` without a `path` means all their fields |
| Both | `{ "type": "op", "path", "value", "hlc", "opId" }` | An unsaved value. The greatest `hlc` wins |
| To host | `{ "type": "sync" }` | Asks for a snapshot |
| From host | `{ "type": "snapshot", "ops": [] }` | All unsaved values, each like an `op` |
| From host | `{ "type": "reset", "entries": [] }` | Someone left without saving. Each entry has a `path` with a `value` and `hlc`, or `baseline: true` for the saved value |
| From host | `{ "type": "saved" }` | The page was saved. Current values are the new baseline |

The host adds `userId` to relayed messages, and `userName` to `focus` and `op`. `hlc`
is a string that sorts by time: `<milliseconds>.<counter>.<user id>`. The host MUST refuse
an `op` whose time is too far ahead of its own clock, because it would win over every
later edit. One minute is RECOMMENDED as the limit. A host MAY also merge long text with
further message types.

A page that sends `x-cms-editor-page-id` (13.2) does not open the socket itself. The
host's client does, and matches inputs by `name`. An input that posts under another
name states its field in `data-cms-sync-path`.

## 14. Editor, create and read views

*Module: Editor views.* A plugin can replace the host's editor for its approved
page types. These calls require granted `trusted-ui`.

| Manifest field | Request |
| --- | --- |
| `editViews` | `POST /__plugin/edit` with `mode: "edit"`. Also handles creation when `newViews` is absent |
| `newViews` | `POST /__plugin/edit` with `mode: "new"` |
| `readViews` | `POST /__plugin/read` |

Request body for `/__plugin/edit`:

```ts
{
  mode: "new" | "edit",
  action: string,                 // form submission URL
  backHref: string,
  language: string, uiLocale: string, uiDirection: "ltr" | "rtl",
  pageType: string,
  page: {
    id: number | "", uuid: string,  // both empty for a new page
    name: string, slug: string, pageType: string,
    weight: number, start: string | null, end: string | null,
    timezone: string | null,
    lect: string                  // JSON-encoded
  },
  versions: { id: number, created_at: string, action: string }[],
  flash?: string, errors?: string[]
}
```

`/__plugin/read` receives the same context with `editHref` in place of `mode` and
`action`.

The response is a fragment or client view as in 13.2. The plugin answers `404` to
decline. On a decline, an error or an unusable response, the host MUST fall back
to its own view, so editors are never locked out.

The form MUST post to the host URL supplied in the `action` field of the edit
request. The host saves the page. The plugin does not write the page itself.

**Page fields:** `name`, `slug`, `weight`, `start`, `end`, `timezone`,
`page_type`, `parent_id`, `tag_ids` (repeated), `language`, `return_to`.
`action` selects an operation and is empty for a plain save, or `publish`.
Apply the same checks and confirmation as 13.7 to a publish from this form.

**Content fields:**

| Field name | Writes to |
| --- | --- |
| `@date` | Attribute `date` |
| `*venue` | Pointer `venue` |
| <code>.title&#124;en</code> | `title.en` |
| `.speakers[0]@email` | Attribute of a repeatable item |
| <code>.speakers[0].name&#124;en</code> | Localized field of a repeatable item |
| `.speakers[0]*company` | Pointer of a repeatable item |
| `.days[0].slots[1]@time` | Nested repeatables |
| <code>#0.body&#124;en</code> | Field of block 0 |

Repeatables nest at most two levels deep in a form. When the language suffix is
absent, the value goes to the form's `language`. A double underscore is part of the
name, so `.link__label|en` writes to `link__label.en`. The host merges the posted
content into the stored lect by the rules in 8.4. A form that shows a repeatable
MUST therefore post all of its items, and SHOULD post the `_id` of each as a hidden field,
such as `.speakers[0]@_id` or `#0@_id`. When a form adds or moves items or blocks, it MUST
also post their `_weight` values as in 8.4, such as `.speakers[0]@_weight` or `#0@_weight`.

## 15. Errors, limits and retries

### 15.1 Error format

Every error from `/__cms` is JSON with a stable machine-readable code:

```json
{ "error": "code", "message": "Optional text for people" }
```

Clients MUST branch on the status and `error`, never on `message`. They MUST
treat an unknown code according to its status.

| Status | `error` | Meaning |
| --- | --- | --- |
| 400 | `invalid_body` | Not the expected JSON shape |
| 404 | `not_found` | No such record, or an unsupported module |
| 413 | `body_too_large` with `max_bytes` | Request too large |
| 413 | `batch_too_large` with `max` | Too many items |
| 503 | `service_mutation_unavailable`, `audit_unavailable` | The host could not complete or record the work |
| 503 | `regulated_writes_unavailable` | Writes are paused by host policy |
| 503 | `security_control_unavailable` | A required control became unavailable |

### 15.2 Minimum limits

A conforming host MUST accept at least these sizes. It MAY accept more, but a
portable plugin MUST NOT exceed them.

| Item | Limit |
| --- | --- |
| Manifest | 256 KiB |
| Page list | 500 per call |
| Batch create, update, delete, publish, unpublish | 100 items |
| List batch | 20 queries and 500 pages |
| Duplicate, delete children | 1000 pages per call, resumable |
| Tags per page | 5000 |
| Tags per ensure call | 200 |
| JSON request body | 8 MiB unless stated otherwise |
| File upload | 25 MiB |

A host MUST refuse a plugin response of more than 8 MiB when it reads the response whole,
such as JSON, HTML or an asset. This does not apply to a download that it passes on as it
arrives.

### 15.3 Retries

**Withdrawal and file deletion.** Before calling `POST /pages/unpublish` or
`DELETE /files`, verify `operation-receipts` in the authenticated security offer.
For each new intent send a fresh random UUID in `x-cms-operation-id`. Missing or
malformed ids return `400 invalid_operation`. Apply these rules to both routes:

- Authenticate and check current authority on every attempt. Scope the id to the
  tenant and registration. Bind it to the user or service job, method, path, query
  and exact body bytes. Changed use returns `409 operation_conflict`.
- Before any effect, durably reserve the id and bind each selected page to its
  publication or the file to its object generation, including absence. Serialize
  concurrent duplicates. Commit each effect with its receipt or use equivalent
  conditional writes. Recovery MUST NOT affect a later publication or replacement.
- An exact retry returns the recorded status and result without repeating effects
  or events. A pending withdrawal continues under Publish §6. A new operation
  observes current state. Keep receipts across restarts for at least 48 hours
  after completion. Never expire unfinished work.
- Retry only within 24 hours of the first attempt, with the same operation id and
  a fresh signed request (§4.7). After that, or if the id is lost, reconcile
  current state and obtain fresh authorization before initiating a new operation.

**General rules.**

- `4xx` answers other than `429` MUST NOT be retried unchanged.
- After a `5xx` or a timeout on a write, the outcome is **unknown**. The write may
  have been committed. A plugin MUST check before it repeats a write that is not
  idempotent.
- Reads, `tags/ensure`, `taxonomies/ensure`, charges with the same `charge_id`,
  refunds with the same `refund_id` and plugin wallet adjustments with the
  same `grant_id` are safe to repeat with unchanged input.
- For ordinary page updates (§9.7), `If-Match` checks the page. It cannot confirm
  which request made a change. After an uncertain outcome,
  the plugin MUST read the affected records again and compare all intended
  changes before writing. If already applied, stop. If a concurrent edit or
  an unknown outcome prevents safe reconciliation, stop for review. Never
  blindly replay a batch. Peer PATCH uses the receipts in §10.8.
- Check for intervening writes before repeating `PUT /state/:key`. Before
  repeating a page deletion, verify the selection. A child selector can match
  new rows.
- `POST /holds` with unchanged input is safe to repeat. For `POST /credits/usage` send the
  current total, not the old one.
- Before repeating `POST /pages/publish`, check the page. It can have been changed or
  withdrawn since. A repeated `POST /audit/events` can record the same event twice.
- Not safe to repeat blindly: `POST /pages` and `POST /pages/batch` without a `uuid` for
  every page, `POST /pages/duplicate`, and `POST /sequences/:key/next`. With a `uuid` the
  repeat answers `uuid_conflict` when the first call created the page. On a host that knows
  only ids (9.12), the same applies to `id` and `id_conflict`.

## 16. Versioning and extension

This is protocol version 1. Check
the negotiated modules and security controls before enabling optional
features. A version number alone does not establish support for §8.8 or §10.8.

**Draft revision.** The six documents share one draft revision, a whole number at the top of
each. It increases when a subsequent draft changes a rule, and the [changelog](changelog.md) lists the changes.
Revision 1 is the initial draft. Final version 1 omits the draft number.

- A host states its revision as `draft` (16.2), and a plugin as `protocolDraft` (16.1).
- When the two differ or one is missing, the host SHOULD tell the admin. The number alone
  MUST NOT stop a plugin that otherwise passes every check, and it proves no security control.

Signed requests (4.7) are required. A host and its
plugins MUST be updated together, because each refuses the unsigned calls of the other.

- Bind the negotiated version to the registration. A version change MUST
  suspend access pending fresh review.
- When upgrading an existing installation, review existing disclosure approvals
  under §8.8. Never infer SPI, PHI or replication access from `reveal:`.
  Suspend access to affected types if either participant cannot enforce the
  current class rules.
- Require explicit pairing and authenticated discovery under §10.8. If the
  host lacks `replication` or any required control, the peer MUST keep
  replication disabled even when both sides report version 1.

The rules for evolving this version are:

- New optional fields, headers, error codes, routes and modules MAY be added
  within a version. Receivers MUST ignore fields and headers they do not know.
- Removing or changing the meaning of anything here requires a new version. This rule starts
  when version 1 is final. Until then a new draft revision is enough.
- Private manifest fields SHOULD start with `x-` followed by a vendor name, such
  as `x-acme-theme`. Private routes SHOULD be under `/__cms/x/<vendor>/` or
  `/__plugin/x/<vendor>/`.

### 16.1 The plugin states its version

The manifest field `protocolVersion` is a positive integer naming the protocol
version the plugin speaks. A missing field means 1.

- A host MUST NOT run a plugin whose version it does not support. It SHOULD tell
  the admin or the operator why.
- When a host does run a plugin, it MUST speak the version that plugin declared,
  even if the host also supports newer ones.
- A value that is not a positive integer makes the manifest invalid.

While version 1 is a draft, `protocolDraft` names the draft revision that the plugin was built
for. It is a positive integer too. A host ignores any other value.

### 16.2 The host states its version

`GET /__cms/protocol` needs the headers in 4.5 and answers:

```json
{
  "version": 1,
  "draft": 1,
  "modules": ["core", "hooks", "uuids", "replication"],
  "security": {
    "version": 1,
    "capabilities": [
      "tenant-isolation", "acting-user-required", "scoped-service-identity",
      "field-level-protection", "audit-log", "replica-class-sets"
    ]
  }
}
```

`version` is the highest version the host supports. `draft` is its draft revision while
version 1 is a draft. `modules` lists what this deployment can serve now. Names defined by this version:

`core`, `enrollment`, `hooks`, `publishing`, `admin-ui`, `editor-views`, `state`,
`sequences`, `files`, `limits`, `credits`, `audit-holds`, `replication` (§10.8), and `uuids` for hosts that follow
9.12.

- A host MUST list a module only if it implements it, and MUST always list
  `core`.
- A listed module can still need an approval. For example, `files` says nothing
  about which prefixes this plugin may use.
- Plugins MUST ignore names they do not know.
- Hosts that predate this route answer `404`. A plugin MUST then assume version 1
  and treat the modules as unknown, not absent. This supplies no evidence
  of a required security control.
- `security` is REQUIRED in this draft. Check capabilities separately from
  modules and approvals under [Security §2](cms-security-protocol.md#2-security-requirements).
  A plugin MUST NOT proceed with work that requires an unverified control.

## 17. Security considerations

**For hosts**

- *Server-side request forgery.* Plugin URLs are admin input. Apply 4.1 on every
  connection, including the destination used after DNS resolution.
- *Least privilege.* Check declared **and** approved scope on every request.
- *Identity takeover.* Without the binding in 6.2, a plugin could adopt another
  plugin's approvals by serving its id.
- *Changed code.* Without hash pinning, approving an asset once would approve
  everything the plugin serves there later.
- *Untrusted markup.* Treat all plugin HTML, template output and headers as
  untrusted, even from a trusted plugin. Expect cleaned HTML to change when it is
  parsed again, and never let plugin HTML see the CSP nonce (13.3).
- *Rules that live in the plugin.* What stays private must not depend on the plugin
  being online or staying honest. Keep a copy of its rules, refuse to publish
  without one, and ask an admin before weakening a label (5.7).
- *Data minimization.* Mask personal data by default and send identifiers, not
  content, in hooks. Keep labelled fields out of searches too (8.6), and send a
  publish target only what was approved for it (12.1).
- *Scripts outside approved assets.* Every other route that returns plugin bytes
  on the host's origin is a way to run an unapproved script. Apply 13.1 and 13.4
  to all of them.
- *Forged admin actions.* A plugin page needs no script to act as the admin: one
  disguised button can submit a form to a host route. Require the proof in 6.3 for
  approvals, and for any other route that hands out access, such as users, roles
  and settings: a new admin can approve the plugin. Do the same for routes that
  destroy data or lower its protection. A JSON body is not proof,
  because a host script may post JSON to an address it finds in the page. An
  approved script can read any admin page, so this does not limit one.
- *Spending on a claim.* A plugin can name any user in `x-acting-user-id`. Charge
  only a user proven by a token (10.6).

**For plugins**

- Check the signature before anything else, including before parsing `x-cms-user`.
- Keep tenants apart. Partition every cache, queue and stored record by tenant
  id.
- Never use input to choose the host URL, and never follow a redirect with a signed
  request.
- Never return a stored setting or credential, not even to the host that set it.
- Check permissions on each admin action. Navigation visibility is not access
  control.
- Public endpoints need their own signatures, made with a key other than the
  pairwise secret.
- Keep credentials in the plugin platform's secret store, not in host state or
  page content.

A plugin with `trusted-ui`, approved assets or `writeTypes: ["*"]` can do great
harm. Hosts SHOULD make that plain at the moment of approval.

## Appendix A: minimal plugin

A single-tenant example illustrates authentication, discovery and an unattended
update. It names pages by `uuid`, so it needs a host that lists `uuids` (9.12). The
deployment supplies a current service credential from its secret
store and two durable adapters. `runOnce` serializes retries by tenant, plugin and
operation id, records successful work and reconciles uncertain writes before retrying.
`firstUse` remembers a request id (4.7) and answers true only for the first use. Their
storage is outside this example. The HTTP layer MUST reject repeated signed headers
before combining their values into a Fetch `Headers` object (§4.7).

```js
const MANIFEST = {
  id: 'labeler',
  name: 'Labeler',
  version: '1.0.0',
  protocolVersion: 1,
  protocolDraft: 1,
  requiresSecurity: ['scoped-service-identity'],
  trustLevel: 'server-only',
  uuids: true,
  hooks: ['create'],
  contentTypes: { writeTypes: ['event'] },
};

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const bytes = text => new TextEncoder().encode(text);
const SIGNED = /^(x-cms-(?!signature$)|x-acting-|x-plugin-|(x-mask-style|if-match|content-type)$)/;

async function signingKey(secret, direction) {
  const root = await crypto.subtle.importKey('raw', bytes(secret), 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({
    name: 'HKDF', hash: 'SHA-256', salt: new Uint8Array(),
    info: bytes(`0xcms/request-signing/v1/${direction}`),
  }, root, { name: 'HMAC', hash: 'SHA-256', length: 256 }, false, ['sign', 'verify']);
}

async function signedText(method, url, headers, body) {
  const { pathname, search } = new URL(url);
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', body));
  return bytes([
    '0xcms/request/v1', method, pathname + search,
    [...hash].map(x => x.toString(16).padStart(2, '0')).join(''),
    ...[...headers].filter(([name]) => SIGNED.test(name)).sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([name, value]) => `${name}:${value}`),
  ].join('\n'));
}

async function signedFetch(secret, method, url, extra = {}, body = '') {
  const headers = new Headers({
    ...extra, 'x-plugin-id': MANIFEST.id, 'x-cms-request-id': crypto.randomUUID(),
    'x-cms-timestamp': String(Math.floor(Date.now() / 1000)),
  });
  const mac = await crypto.subtle.sign('HMAC', await signingKey(secret, 'plugin-to-host'),
    await signedText(method, url, headers, bytes(body)));
  headers.set('x-cms-signature', 'v1=' + btoa(String.fromCharCode(...new Uint8Array(mac)))
    .replaceAll('+', '-').replaceAll('/', '_').replace('=', ''));
  return fetch(url, {
    method, headers, body: body || undefined,
    redirect: 'manual', signal: AbortSignal.timeout(15000),
  });
}

async function verified(request, body, env) {
  const { headers } = request;
  const [, text] = /^v1=([A-Za-z0-9_-]{43})$/.exec(headers.get('x-cms-signature') ?? '') ?? [];
  const id = headers.get('x-cms-request-id');
  const timestamp = headers.get('x-cms-timestamp');
  if (!text || !UUID.test(id ?? '') || !/^[0-9]+$/.test(timestamp ?? '')) return false;
  for (const [name, value] of headers) {
    if (SIGNED.test(name) && /[^\x00-\x7f]/.test(value)) return false;
  }
  const mac = Uint8Array.from(atob(text.replaceAll('-', '+').replaceAll('_', '/')), x => x.charCodeAt(0));
  return await crypto.subtle.verify('HMAC', await signingKey(env.PLUGIN_SECRET, 'host-to-plugin'), mac,
    await signedText(request.method, request.url, headers, body)) &&
    Math.abs(Date.now() / 1000 - Number(timestamp)) <= 300 &&
    await env.firstUse(id);
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/__plugin/manifest') return Response.json(MANIFEST);
    if (pathname !== '/__plugin/hooks/create' || request.method !== 'POST') {
      return new Response('not found', { status: 404 });
    }

    if (!env.PLUGIN_SECRET) return new Response('not configured', { status: 500 });
    const body = await request.arrayBuffer();
    if (!await verified(request, body, env)) return new Response('forbidden', { status: 403 });

    const tenant = request.headers.get('x-cms-tenant') ?? env.CMS_URL;
    if (tenant !== env.CMS_URL) return new Response(null, { status: 403 });
    const op = request.headers.get('x-cms-operation-id');
    if (!op) return new Response(null, { status: 400 });
    const offer = await signedFetch(env.PLUGIN_SECRET, 'GET', `${tenant}/__cms/protocol`);
    if (!offer.ok) return new Response(null, { status: 503 });
    const { version, modules, security } = await offer.json();
    if (!Number.isInteger(version) || version < MANIFEST.protocolVersion || !modules?.includes('uuids') ||
        security?.version !== 1 || !Array.isArray(security.capabilities) ||
        !MANIFEST.requiresSecurity.every(x => security.capabilities.includes(x)) ||
        !env.SERVICE_TOKEN) return new Response(null, { status: 503 });
    const { pages, page } = JSON.parse(new TextDecoder().decode(body));
    for (const { uuid, page_type: type } of pages ?? [page]) {
      if (type !== 'event') continue;
      if (!UUID.test(uuid)) return new Response(null, { status: 400 });
      await env.runOnce([tenant, MANIFEST.id, op, uuid], async () => {
        const response = await signedFetch(env.PLUGIN_SECRET, 'PATCH', `${tenant}/__cms/pages/${uuid}`, {
          'content-type': 'application/json', 'x-cms-service-token': env.SERVICE_TOKEN,
        }, JSON.stringify({ lect: { label: 'new' }, version_action: 'labeled' }));
        if (!response.ok) throw new Error('update failed');
      });
    }
    return new Response(null, { status: 204 });
  },
};
```

To run it: deploy it, register its URL on the host, store the generated secret as
`PLUGIN_SECRET` and the host's canonical origin as `CMS_URL`, approve write
access to `event`, provision a `page-update` grant for the intended events as
`SERVICE_TOKEN`, then enable it. It subscribes only to `create`, so its own
update cannot trigger it again.

## Appendix B: implementation checklists

**Core host**

- [ ] Fetches and validates manifests within the size limit (5, 5.10)
- [ ] Rejects internal plugin URLs and does not follow redirects (4.1)
- [ ] Creates one secret per plugin and never sends it outside enrollment (4.2)
- [ ] Signs calls using the pairwise secret and enforces §4.7, except on ticket claims (§7.3)
- [ ] Binds manifest ids and takes changed ids offline (6.2)
- [ ] Stores approvals and checks them on every request (6.3)
- [ ] Lets only holders of a class approve access to it (6.3)
- [ ] Enforces required controls on activation, refresh and execution (16.2)
- [ ] Distinguishes user proof from scoped service authority (4.6)
- [ ] Tracks outstanding withdrawals for every deletion route (9.9)
- [ ] Retries authorized `purge` notices and tracks unresolved cleanup after revocation (11)
- [ ] Gives each page exactly once to a reader with `cursor`, and misses no change after `as_of` (9.1)
- [ ] Masks a page name labelled as personal, and makes the slug at random (5.7)
- [ ] Ends the previous secret ten minutes after a rotation at the latest (7.4)
- [ ] Never repeats an old publication by itself when a target reports a higher revision (12)
- [ ] Accepts an approval only with proof that plugin pages never receive (6.3)
- [ ] Charges only users proven by an acting token (10.6), if it has credits
- [ ] Refuses plugins that need an unsupported version and serves `/protocol` (16)
- [ ] Implements every route in section 9 with the stated error codes
- [ ] Accepts and gives uuids wherever it uses ids, if it lists `uuids` (9.12)
- [ ] Follows the core protocol, including its test vectors (8)
- [ ] Preserves stored values when a mask is written back, also when items have moved (8.5)
- [ ] Excludes masked fields from filters and searches even without labels (8.6)
- [ ] Never treats `identity:email` as `lookup:<type>` (8.7–8.9)
- [ ] Offers email lookup only with its own approval, a limit and a log, if at all (8.7)
- [ ] Checks type, class and user or job authority on each disclosure (8.8)
- [ ] Sends a user's email to a plugin only with its approval, and never one that users share (8.9)
- [ ] Lets plugin permissions stand in for content permissions only once approved, and only for the plugin's own types, files and approved reads (8.10)
- [ ] Runs no plugin script that was not approved, whatever its type or path (13.1, 13.4)
- [ ] Sends `nosniff` with all plugin bytes, and cleans what client views render (13.1, 13.3)
- [ ] Keeps its CSP nonce out of plugin templates and HTML (13.3)
- [ ] Serves the host pages, actions, icons and shared templates that plugin pages use, if it has the admin UI (13.7, 13.8)
- [ ] Ignores a `return_to` outside its admin, and query text it did not write itself (13.7)
- [ ] Uses the effective host policy and refuses publication and replication when it is unknown (5.7)
- [ ] Preserves host restrictions across refresh, unregistration and reinstall (5.7, 6.3)
- [ ] Checks separate authority for clearing rules and expanding publication (Security §6.1, Publish §4.1)
- [ ] Sends publish targets only approved page types, with contact details masked (12.1)
- [ ] Answers `404` for modules it lacks (3)

**CMS peer replication (optional, §10.8)**

Run [Conformance §4.3](cms-conformance-protocol.md#43-cms-peer-replication) for each supported direction.

- [ ] Negotiates `replica-class-sets` and checks all source and local classes on reads and writes.
- [ ] An ordinary registration cannot gain replication by changing a manifest. A v1 host without the replication module cannot enable peer sync.
- [ ] The same UUID under a different tenant gives no access. Losing a required control suspends work.
- [ ] An ordinary PII approval leaves SPI and PHI masked. Replacing a parent object cannot clear a hidden field.
- [ ] An offline change commits once after a lost response. Reusing the operation id for different content fails.
- [ ] A stale validator never overwrites a concurrent edit. Test independent and overlapping edits.
- [ ] Missed, repeated and reversed hooks converge without echo writes. Test a save which sends only `publish`.
- [ ] A live source stays unchanged publicly after write-back. Withdrawal, deletion and revocation have distinct outcomes.
- [ ] After revocation queued edits cannot run, even after restart. No sensitive values appear in logs.

**Core plugin**

- [ ] Serves a valid public manifest without secrets, with `protocolVersion` (5, 16.1)
- [ ] Rejects every other `/__plugin` call that lacks a valid signature (4.3)
- [ ] Signs host API requests except ticket claims and enforces §4.7 on protected routes
- [ ] Resolves tenant, secret and host URL from one record (4.3)
- [ ] Enrolls only listed origins, limits the rate and never returns a setting (7.2, 7.4)
- [ ] Drops a cached secret on rotation and revocation, and after five minutes at most (7.4)
- [ ] Reads the stored record again before it refuses a call on a cached one (7.4)
- [ ] Deletes what it keeps from a purged page before it confirms (11)
- [ ] Returns the `_id` of items when it sends an array, and sends `_weight` when it adds or moves items (8.4)
- [ ] Refunds a charge when the work has failed, if it charges credits (10.6)
- [ ] Does not follow redirects from the host (4.1)
- [ ] Returns `acting_token` when it serves a signed-in user (4.6)
- [ ] Checks required security controls for each tenant (16.2)
- [ ] Rejects stale page writes with the latest revision when acting as a target (12)
- [ ] Handles `forbidden_page_type` and missing modules clearly (3, 6.3)
- [ ] Inspects per-item `errors` in `200` batch responses (9.6)
- [ ] Names pages and tags by uuid on a host that lists `uuids` (9.12)
- [ ] Ignores blank items in older content (8.3)
- [ ] Treats write timeouts as unknown outcomes (15.3)
- [ ] Uses only host paths and shared templates listed here (13.7, 13.8), and works without presence (13.9)
- [ ] Treats a masked name or email as nobody, and refuses decisions that depend on it (8.9)
- [ ] Checks its own permissions and the page before each call, if it asks for `permit:own-pages` (8.10)

## Appendix C: reference host notes

*Informative.* These describe Worker CMS and are not requirements.

- It runs on Cloudflare Workers with D1. The protocol needs neither.
- Its implementation guide is
  [plugin-api.md](plugin-api.md). Where plugins load
  their templates from is covered in
  [plugin-view-loading.md](https://github.com/LionRockJS/worker-cms/blob/main/docs/plugin-view-loading.md).
- It masks `name` in `x-cms-user` in every case, and `email` unless `identity:email`
  (8.9) is approved. People with sub-accounts share one address, so theirs stays masked.
- It supports protocol version 1 only. A plugin that needs a newer version stays
  unavailable and the reason is written to the host's log.
- It caches manifests for about 60 seconds and times out plugin calls after 15.
- It keeps its copy of a plugin's rules (5.7) in `plugin_type_rules`. The first copy is
  taken from the manifest as served then. Weaker labels are approved under Admin →
  Plugins → Page types.
- It supports the currencies `credit` and `diamond`.
- Its proof for approvals (6.3) is the form field `_cms_form` or the header
  `X-CMS-Form-Token`. Every change under `/admin/plugins-manage`, `/admin/users`,
  `/admin/roles`, `/admin/settings`, `/admin/erasure` and `/admin/audit/classes`
  needs it. Scripts read it from that response
  header on `GET /admin/plugins-manage/proposals`. It works for the whole session.
- A permitted user (8.6) has the `pii:reveal` permission. Each user can make 600
  searches of labelled fields an hour through one plugin.
- It allows 300 email lookups (8.7) an hour for each plugin, and another 300 for each
  signed-in user of it.
- It masks emails, phones and the names beside them by the name of the field, and
  labelled fields by their label. Its exclusion of only labelled fields from
  searches falls short of §8.6 for other masked values.
  Form settings are not masked by name: those that start with `label_`, such as
  `label_email`, and the switch `require_email`.
- Publishing approvals are under Plugins, on the plugin's page types screen.
- Where it masks contact details, it also masks the names stored beside them, such
  as `first_name`.
- `batch-weight` (13.7) accepts 5000 updates. The delete action always returns to the
  admin home. It signs its notices for the user they were written for.
- Its page forms (14) also carry `editors`, an older label that is not part of this
  protocol. On a page without its own access policy, a save that leaves it out clears the label.
- Its stylesheet is built with Tailwind and holds only the classes its own screens use.
- Presence entries (13.9) end after 10 minutes without renewal. Long text is merged
  with Yjs, through the messages `text-sync` and `text-update`.
- It also accepts compiled section templates listed in `assets` under
  `/assets/sections/`. Portable plugins should ship Liquid sections.
- Besides the records of the types in `submissionTypes` (5.7), it still imports every
  record with a negative `id`, whatever its type is.
- It lists `uuids` and replaces the ids in stored pointers (9.12) from its timer, at most
  10 pages each time. When it has looked at every page, it starts again a day later. For a
  plugin that is disabled or does not answer, it cannot see `uuids: true`, so the page
  types of that plugin wait. A plugin that may use every type holds all of them. The
  host's log names the types and the plugins. It does not replace ids in older versions or
  in the trash.

It does not yet follow these points:

- It still uses `page_id` for the `parent_id` of a page, and `invalid_page_id` for
  `invalid_parent_id` (9.1, 9.5, 9.7, 10.5, 14). For the `parent_id` of a tag it uses
  `parent_tag` (12).
- It sends the pairwise secret in `x-plugin-secret` and does not sign requests (4.7).
- It accepts a manifest without a `trustLevel` and treats it as a request for `trusted-ui`
  (5.3).
- It answers a charge that names no user with `400 acting_user_required` instead of
  `401 acting_token_required` (10.6).
- It accepts a charge without a `charge_id`, so a retry of that charge can bill twice (10.6).
- It does not answer `409 grant_conflict` when a repeated wallet adjustment differs only in its
  `note` (10.6).
- It sends no `ETag` for a page and ignores `If-Match` (9.4, 9.7). An update can send `if_lect`
  instead, which has to equal the stored lect.
- It has no service grants (Security §5). It lets a plugin create, copy, change, delete and
  publish pages, upload files and report usage without a user. It then creates pages without
  charging their price (10.6).
- It republishes the types in `autoPublishTypes` without an approval for each type (6.3).
- It lets anyone with `plugin:manage` approve access to personal data (6.3).
- It lets a plugin add tags to any taxonomy (9.11).
- Its proof for approvals can be used again for the whole session and for every kind
  of change that needs it. It is not bound to one action, as the security protocol asks in
  [section 6](cms-security-protocol.md#6-admin-actions).
- When several stored items fit a mask, it takes the closest one instead of refusing (8.5).
- It does not remove `<base>`, `<object>`, `<embed>` or `<meta http-equiv>` from plugin HTML
  (13.3). Its content security policy blocks the first three.
- It does not mask live edits for each user, nor refuse an `hlc` that is ahead (13.9).
- `GET /protocol` has no `draft` or `security` (16.2), and the host ignores `requiresSecurity`
  (5.2). A plugin that follows this document therefore refuses work that needs a control.
- It neither sends nor checks page revisions (12), so a target that follows this document
  refuses its deliveries.
- `pii:reveal` and `reveal:` cover `spi` as well. It has no separate permissions or
  capabilities for `spi` and `phi` (8.8).
- With an acting token it checks access to the page, but not the user's own permission for
  the change (Security §4).
- It places holds without a `holds:place` approval, a user or a service grant (10.7).
- Its delete routes do not answer with `withdrawal`, and `DELETE /pages/children` does not
  withdraw published copies (9.9).
- It has no `privacy:` permissions and none of the steps in Security §6.1 for lowering
  protection. An admin approves weaker labels on one screen.
- It does not support replication (10.8).
- It does not have these routes and options: `cursor`,
  `updated_since` and `as_of` (9.1), the `POST` forms of the deletions (9.9),
  `POST /pages/unpublish` (10.1), `DELETE /files` (10.4) and `POST /credits/refund` (10.6).
- It sends no `restore`, `purge` or `tag` hooks (11), and ignores `pageName` (5.7).
- It accepts only one secret at a time during a rotation (7.4).
- It still uses the names `parent_page_id` (9.9), `tagId` (12), and `pluginId` and `pageType`
  in a `violation` (9.5).

<!-- {% endraw %} -->
