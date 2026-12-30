# CMS Security Protocol

**Version:** 1 (draft)
**Draft revision:** 1 ([changes](changelog.md))
**Status:** Draft revision 1 finalized
**Companions:** [CMS Core Protocol](cms-core-protocol.md), [CMS Features Protocol](cms-features-protocol.md), [CMS Publish Protocol](cms-publish-protocol.md), [CMS Plugin Protocol](plugin-protocol.md), [CMS Conformance Protocol](cms-conformance-protocol.md)

A host can recognize a plugin without giving it permission to publish. A user can
open the plugin without having permission to delete a page. This document tells
each participant which checks it makes before accepting work.

## Contents

1. [Scope](#1-scope)
2. [Security requirements](#2-security-requirements)
3. [Connections and tenants](#3-connections-and-tenants)
4. [Acting for a user](#4-acting-for-a-user)
5. [Service actions](#5-service-actions)
6. [Admin actions](#6-admin-actions)
   - [Managing privacy rules](#61-managing-privacy-rules)
7. [Publishing and withdrawal](#7-publishing-and-withdrawal)
8. [Limits and records](#8-limits-and-records)
9. [Compatibility](#9-compatibility)

## 1. Scope

MUST, MUST NOT, REQUIRED, SHOULD, SHOULD NOT, RECOMMENDED, MAY and OPTIONAL
have the meanings in RFC 2119 and RFC 8174 when written in capitals.

An instruction in a rule that uses none of these words, such as "Require a reason" or
"Never store a token", is as binding as MUST or MUST NOT. Parts marked informative are the
exception.

Apply the rules for the roles and features you implement. A reader of static
files needs no plugin endpoints. A host without publishing needs no delivery
queue. A plugin running for several tenants applies the rules separately to each.

| Participant | Applies |
| --- | --- |
| CMS | Current permissions and the checks for each enabled feature |
| Plugin host | Sections 2 to 6, including policy changes after unregistration |
| Plugin | Sections 2 to 5, plus 6 for a browser interface |
| Publisher and plugin target | Section 7, including recovery after a failed delivery |
| Site and reader | Window checks, safe display, cache handling and the site's existing access rules |
| All | Applicable limits, error handling and conformance reporting |

[Publish §8.3](cms-publish-protocol.md#83-several-cmss),
[Publish §8.4](cms-publish-protocol.md#84-administrative-control-and-replication) and
[Plugin §10.8](plugin-protocol.md#108-cms-peer-replication) govern
communication between CMSs. The existing privacy rules in Plugin §§5.7, 6.3
and 8.5–8.9, Publish §§4 and 11–12 and Features §§4–5 continue to apply.
Section 6.1 governs changes to those rules. It adds no data classes or
disclosure grants.

## 2. Security requirements

### 2.1 What the host offers

A host MUST include a `security` object in the authenticated response to
`GET /__cms/protocol` ([Plugin §16.2](plugin-protocol.md#162-the-host-states-its-version)).
This is an example for a host with publishing and background service actions.

```json
{
  "version": 1,
  "draft": 1,
  "modules": ["core", "publishing"],
  "security": {
    "version": 1,
    "capabilities": [
      "tenant-isolation",
      "acting-user-required",
      "scoped-service-identity",
      "reliable-withdrawal",
      "operation-receipts"
    ]
  }
}
```

Both version fields are integers. The outer version concerns the plugin protocol.
The inner version identifies the security rules. A capability describes an
implemented control. Only the host's approved grants authorize actions.

| Name | When the host MUST list it | Evidence |
| --- | --- | --- |
| `tenant-isolation` | Every conforming plugin host | Section 3 |
| `acting-user-required` | Every conforming plugin host | Section 4 |
| `scoped-service-identity` | When it accepts unattended actions under §5 | Section 5 |
| `reliable-withdrawal` | When it implements the Publishing module | Section 7 |
| `sandboxed-ui` | When it implements Admin UI | Section 6 and Plugin §5.3 |
| `audit-log` | When it implements Features §10 | Features §10.1 |
| `replica-class-sets` | When it implements replication with complete class arrays and checks every applicable grant | [Plugin §10.8](plugin-protocol.md#108-cms-peer-replication) |
| `field-level-protection` | When it implements protection at rest and the associated checks of Plugin §§5.7, 8.5 and 8.6 | Those existing rules |
| `personal-page-names` | When it enforces name masking, search restrictions, random slugs, migration and snapshot rules | Plugin §5.7 and Publish §4.1 |
| `operation-receipts` | Required when offering publishing or files. Covers withdrawal and file deletion wherever supported | Plugin §15.3 |

A host MUST omit a control it cannot currently enforce. A temporary loss of a
required control suspends affected work. Discovery and recovery remain possible.
A security name never implies that a module, page type or permission is granted.

### 2.2 What the plugin requires

The public manifest MAY include a top-level `requiresSecurity` array.

```json
{
  "id": "event-tools",
  "name": "Event tools",
  "version": "1.0.0",
  "protocolVersion": 1,
  "trustLevel": "server-only",
  "requiresSecurity": ["tenant-isolation", "acting-user-required", "audit-log"],
  "contentTypes": { "readTypes": ["event"] }
}
```

Both capability arrays contain unique strings matching
`^[a-z][a-z0-9-]{0,63}$`. Order has no meaning. Omission of `requiresSecurity`
means an empty list. A malformed requirement list makes the manifest invalid.
An unknown but well-formed requirement is unsatisfied. Ignore unknown offers.

1. Before activation and on manifest refresh, the host MUST check every
   requirement. It MUST keep an incompatible registration inactive, report
   `security_requirements_unmet` and list the missing names to its administrator.
   It MAY still fetch a manifest and complete enrollment. The host checks
   its own offer locally before activation. The plugin checks the authenticated
   endpoint after activation, before its first dependent operation.
2. A plugin with requirements MUST verify the authenticated offer for that
   tenant before doing dependent work. Refresh the offer on reconnection,
   changes of requirements and a control failure. A missing or unreadable offer, a
   `404`, or an unsupported security version proves no capabilities. The
   example host above cannot activate the example plugin because it lacks
   `audit-log`.
3. A host MUST enforce the controls again when executing the operation. It MUST
   invalidate cached decisions on local revocation or capability loss. If the
   control becomes unavailable during a request, return
   `503 security_control_unavailable` before committing the affected work.
   A plugin MUST NOT remove a requirement automatically to make a retry succeed.
4. An unavailable control MUST NOT expand access. Continue withdrawal and revocation through an authenticated cleanup
   path where possible. Keep unresolved withdrawals pending under §7.

## 3. Connections and tenants

Use [Plugin §4](plugin-protocol.md#4-transport-and-authentication) for HTTPS,
pairwise credentials, canonical origins and header formats.

- The caller MUST apply the destination policy at registration and when opening
  each connection, including enrollment callbacks and fetches of public assets.
  Check all resolved addresses and connect only to an allowed address. A
  platform-enforced outbound policy MAY do this. Keep the registered host name
  for TLS verification. Do not follow redirects. The development and explicit
  operator exceptions of Plugin §4.1 still apply.
- Resolve tenant, secret and host URL from the same registration. A multi-tenant
  plugin MUST refuse an absent tenant. A single-tenant plugin MAY use the
  fallback in Plugin §4.3. Reject conflicting or repeated authentication headers.
- Partition credentials, approvals, state, job queues, caches and operation
  receipts by tenant and registration. A matching page UUID, plugin id or
  operation id in a different tenant MUST confer no authority.
- A changed registration origin MUST require fresh verification, credentials
  and approval before use. A host MUST stop accepting revoked credentials and
  grants immediately. Follow Plugin §7.4 for rotation at the plugin.
- Check authentication before using caller-supplied identity or content.
  Plugin §4.3 lists public plugin routes. The host also accepts the unsigned
  enrollment claim authenticated by a single-use ticket (Plugin §7.3). Treat public
  manifests, templates and visitor input as untrusted.

## 4. Acting for a user

A host MUST verify the caller's registration, declared scope and current
approval on every protected request. For each operation done for a signed-in
user, the plugin MUST pass `x-acting-user-token`. The host MUST also check
the user's current permission, applicable page access and the operation's own
rules. Every applicable check must allow the action.

| Action on behalf of a user | Required host permission in addition to plugin scope |
| --- | --- |
| Read, list, search or count drafts | `content:read` on the visible records |
| Create or update drafts | `content:write` |
| Copy drafts | Read the sources and write the copies |
| Publish, withdraw or change a publication window | `content:publish` |
| Trash a page | `content:delete`. Withdrawal follows automatically |
| Change tags or taxonomies | `tag:write` or `taxonomy:write` respectively |
| Read the audit log | `audit:read` and access to the named page |

Equivalent local permissions are allowed under Core §11.3. On a single page, page access can
stand in for `content:read` or `content:write` (Core §11.4). With an administrator's
approval, a plugin's own permissions can stand in for content permissions on the plugin's
own pages and files (Plugin §8.10). For requests that
combine actions, check all of them. Check each item of a batch before changing
it. Preserve the route's existing transaction and per-item error rules.

An interactive token MUST be short-lived and bound to tenant, plugin, user and
live session. Refuse expired, mismatched or revoked proof. Check disabled users
and changed roles again. Plugin §4.6 defines the errors. Never substitute a user
id, role string, session cookie from the browser or a service credential for
a required user token.

A host replaying work under Features §8.2 issues fresh proof tied to the user
and job after rechecking authority. This proof MUST be distinguishable from a
live session and MUST NOT satisfy a live-session requirement. The special rules
for search, lookup, reveal, identity and charging remain in Plugin §§8.6–8.9
and 10.6.

## 5. Service actions

A host MAY support the following unattended operations. They need a separate
service grant and `x-cms-service-token` in addition to the pairwise headers.
The plugin MUST require `scoped-service-identity` if it depends on this facility.

| Service action | Plugin API routes under `/__cms` |
| --- | --- |
| `page-read` | Scheduled and signed-link reads of real values under Plugin §8.8 and authorized peer reads under §10.8, including a synchronized copy returned by PATCH. An ordinary read with masked values needs no grant |
| `page-create` | `POST /pages`, `/pages/batch`, `/pages/duplicate` only when no positive fee applies (Plugin §10.6) |
| `page-update` | `PUT` or `PATCH /pages/:id`, `PATCH /pages/batch` |
| `page-delete` | `DELETE /pages/:id`, `/pages/batch`, `/pages/children`, and `POST /pages/delete-batch`, `/pages/delete-children` |
| `page-publish` | `POST /pages/publish`, `/pages/unpublish`, or an update that would automatically republish |
| `place-hold` | `POST /holds` |
| `file-upload` | `PUT /files` |
| `file-delete` | `DELETE /files` |
| `usage-report` | `POST /credits/usage` |

For these operations a caller MUST provide verified user proof or a valid service grant. A
host without service actions accepts only user proof for them, so a plugin with a public
form cannot create pages there. The table leaves other routes under their existing rules,
including the import of submissions, lookup and state. [Plugin
§4.8](plugin-protocol.md#48-what-each-route-needs) lists what each route needs. A service
grant alone cannot authorize disclosure, a user charge or a change to host approvals. It
does not reach pages with limited access (Core §11.4).
`usage-report` only updates the amount of a subscription that a user has started (Plugin
§10.6). For a protected scheduled or signed-link read, also require the separate job, destination, type
and class decisions in Plugin §8.8. A peer PATCH returning a synchronized copy requires
both `page-update` and `page-read` under Plugin §10.8.

- The host issues an opaque, expiring token for an administrator-approved job. Bind it to
  a tenant, registration, job, allowed actions, types and record selection. For
  `page-create` the selection is a list of page types, and for `file-upload` and
  `file-delete` a list of file prefixes. Restrict the destination when the job delivers
  content. The operator provisions it over a protected channel. Issuance and renewal use
  the deployment's own management interface. For a job in the manifest (Plugin §5.11)
  the host MAY offer them to an admin who can manage plugins, and an admin who allows
  a job with `reveal` MUST be allowed to see that personal data. That section also says
  when the host may renew by itself.
- The plugin stores the credential in its secret store. It MUST NOT expose it
  to a browser, put it in a URL or save it in a queued request. A worker obtains
  it at execution. Check expiry, revocation, scope and each selected record on
  every call. A service grant can only narrow existing plugin rights.
- For a job requiring several actions, authorize each one. A service update
  MUST NOT change a publication window without `page-publish`. A plugin MUST
  NOT resubmit a refused user operation as a service job.

| Host API result | Meaning |
| --- | --- |
| `400 acting_context_conflict` | Service token supplied together with user proof or claimed user id |
| `401 acting_token_required` | Required authorization missing |
| `401 invalid_service_token` | Unrecognized, expired, revoked or incorrectly bound service token |
| `403 forbidden_service_action` | Service action unsupported or outside the grant |
| `403 forbidden_user_action` | User lacks permission. Existing record-hiding rules may require `404` |

## 6. Admin actions

Keep the browser trust levels in [Plugin §5.3](plugin-protocol.md#53-trust-levels).
A server-side grant MUST NOT elevate browser trust. Run sandboxed pages in an
opaque-origin frame. Only an explicitly trusted UI may run approved scripts
on the admin origin. Before approval, explain that such scripts can act with
the signed-in user's browser access. Hash approval fixes the bytes allowed to run.

For a plugin-initiated publish, withdrawal, deletion or change to authority,
the host MUST show a host-controlled confirmation identifying the operation
and affected resource or selection. Apply the same protection to privileged
settings imports and changes to users, roles or plugin approvals.

- The initial request MAY open confirmation. Until confirmation it MUST have no
  effect. A host form already showing the exact operation can serve this purpose.
- Bind proof to the session, action and exact selection or proposed change.
  Expire it, accept it once and recheck authority at commit. Never include
  this proof in plugin markup. A plain same-origin request or `_cms_once`
  alone is insufficient.
- An approved script on the admin origin can read a confirmation shown there and send it.
  For a change to users, roles, plugin approvals or privacy rules the host MUST therefore
  do at least one of these. It MAY do so for other actions.
  - Require the user to sign in again for this change. A sign-in that completes without
    asking the user for anything does not count.
  - Show the confirmation on a separate protected origin.
  - Require approval by a second administrator, from that person's own session.
- A confirmation MUST NOT be shown inside a frame.
- Require origin checks for browser mutations. Check permission again for
  each live-edit operation and before returning an editing snapshot.
  Stop access after revocation.

### 6.1 Managing privacy rules

The host MUST keep a versioned policy for each tenant and page type, independent
of the plugin registration. Show the administrator which restrictions come
from the host, the plugin or a retained policy, and which rules apply after
combining them under [Plugin §5.7](plugin-protocol.md#57-content-types).

Use the following host permissions or local equivalents under Core §11.3.
Neither `plugin:manage` nor a plugin permission with the same spelling grants
these rights. Plugins and service jobs MUST NOT approve policy changes.

| Permission | Allows |
| --- | --- |
| `privacy:read` | Inspect rules and their sources without revealing field values |
| `privacy:manage` | Add or tighten restrictions, or approve reductions on a verified empty type |
| `privacy:downgrade` | Propose a reduction in protection for retained data |
| `privacy:approve` | Confirm the exact reduction after reviewing its effects |

An administrator MAY edit host restrictions while the plugin is installed.
The host MUST refuse any override that would bypass a mandatory host rule or
a current plugin requirement. A plugin may propose a weaker requirement in a
new manifest under Plugin §6.3. After unregistration, a host administrator MAY
edit or clear the retained plugin rules without contacting the former plugin.

**Empty type.** To clear retained rules or approve a weaker declaration,
require `privacy:manage` and explicit host confirmation under §6.
Verify at commit that no affected records remain, including trash, restorable
versions, pending imports, managed copies, unresolved purges and outstanding withdrawals. If the
host cannot establish this, it MUST NOT use the empty-type procedure. A later
restore MUST recover the applicable protection before making data accessible.
Quarantine records whose policy cannot be recovered.

**Reducing protection with data present.** Apply these steps to any reduction,
including a clear, rollback, import or change to a host override.

1. Require `privacy:downgrade`. Show the tenant, type, affected paths and record
   count, old and proposed rules, and effects on storage, reads, search, exports,
   replication and publication. If the impact cannot be determined, stop.
2. Require a reason, fresh authentication and `privacy:approve` with the
   single-use confirmation in §6. The same administrator MAY act in both roles
   unless the host requires two people. Bind approval to the reviewed scope,
   policy revision, registration state and applicable manifest. Recheck these,
   the affected selection and permissions at commit. Reject a stale decision.
3. Keep the old protection until any required migration of encrypted values
   and indexes succeeds. Preserve recoverability on failure.

**Every policy change.** Commit the new revision, its audit record and the
publication restrictions required by [Publish §4.1](cms-publish-protocol.md#41-reducing-the-lect)
together. A clear MUST leave an explicit record of the decision. Missing policy
MUST NOT count as an approved clear. Invalidate stale access decisions and
cached representations. Recheck queued work before delivery and refresh peer
validators under Plugin §10.8. A change grants no new reveal, replication or
publishing right.

The host MUST record policy changes, approvals, failed attempts and separate
publication decisions with time, tenant, type, actor IDs, affected paths,
before and after revisions, reason and outcome. Keep values, credentials
and confirmation proof out of the history. Use [Features §10.1](cms-features-protocol.md#101-events)
when supported. Otherwise keep an equivalent protected decision record.
Restoring an earlier revision is a new decision subject to the same checks.

## 7. Publishing and withdrawal

Follow [Publish §§5–6](cms-publish-protocol.md#5-publishing). Every deletion
route that trashes published pages MUST initiate withdrawal. Record the page
UUID and outstanding destinations durably with the trash transition. Report
pending destinations to an administrator and retry failed deliveries. A purge
MUST NOT lose this record. If a former target cannot be reached safely,
keep the obligation visible until removal can be verified.

Use an operation id for retries. For plugin page deliveries the additional
revision in Plugin §12 orders changes to one page. Keep the latest revision
after removal so that a late publish cannot restore a withdrawn page. An
operation id alone cannot order distinct operations.

A reader MUST verify visibility on cached reads and refuse an invalid window.
Escape content or sanitize allowed rich text before display. Check permissions
for any non-public resource even when its UUID is known.

## 8. Limits and records

Implementations MUST bound request size, nesting, processing time and queued
work per caller. Respect the supported sizes in Plugin §15.2. Reject excessive
input without truncating data. Rate limits SHOULD return `429` with a retry
delay. A failed authorization MUST cause no business change or data delivery.

Keep credentials, acting tokens, service tokens and confirmation proof out of
logs, exception reports, redirects and exported settings. A host with audit
support MUST record approvals, revocations, service actions, privileged imports
and failed permission checks using Features §10. Record the plugin and outcome.
Use a null actor for service work. Preserve the user on verified deferred work.

## 9. Compatibility

This is version 1. A version number alone cannot establish support. Check the security offer and required modules before enabling dependent
features. Keep unsupported actions unavailable. Use the [conformance cases](cms-conformance-protocol.md)
for the roles claimed. An implementation report describes a tested build and
configuration. It cannot grant access.
