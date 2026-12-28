# CMS Conformance Protocol

**Version:** 1 (draft)
**Draft revision:** 2 ([changes](changelog.md))
**Status:** Draft for publication
**Companions:** [CMS Core Protocol](cms-core-protocol.md), [CMS Features Protocol](cms-features-protocol.md), [CMS Publish Protocol](cms-publish-protocol.md), [CMS Plugin Protocol](plugin-protocol.md), [CMS Security Protocol](cms-security-protocol.md)

Use this document to compare two implementations of the same role or to check
whether two different roles work together. A plugin can be tested without
implementing a CMS. A publisher can be tested without installing an admin UI.

## Contents

1. [What to claim](#1-what-to-claim)
2. [Test setup](#2-test-setup)
3. [Core and readers](#3-core-and-readers)
4. [Hosts and plugins](#4-hosts-and-plugins)
   - [Host privacy decisions](#41-host-privacy-decisions)
   - [Matching a masked email](#42-matching-a-masked-email)
   - [CMS peer replication](#43-cms-peer-replication)
5. [Publishing and sites](#5-publishing-and-sites)
6. [Optional features](#6-optional-features)
7. [Interoperability](#7-interoperability)
8. [Results](#8-results)

## 1. What to claim

MUST, MUST NOT, REQUIRED, SHOULD, SHOULD NOT, RECOMMENDED, MAY and OPTIONAL
have the meanings in RFC 2119 and RFC 8174 when written in capitals.

An instruction in a rule that uses none of these words, such as "Require a reason" or
"Never store a token", is as binding as MUST or MUST NOT. Parts marked informative are the
exception.

Name each role, its supported modules, store forms and security capabilities.
A claim covers one build and configuration. Include the draft revision at the top
of this document because earlier drafts also identify themselves as version 1.

| Role in a report | Contract | Required checks when applicable |
| --- | --- | --- |
| `cms` | [Core §3](cms-core-protocol.md#3-conformance) | Core CMS, chosen Features sections, all other claimed roles |
| `reader` | [Core §3](cms-core-protocol.md#3-conformance) | Reading, language fallback, safe display |
| `host`, `plugin` | [Plugin §3](plugin-protocol.md#3-conformance) | Plugin Core and each implemented module |
| `host` or `plugin` with `replication` | [Plugin §10.8](plugin-protocol.md#108-cms-peer-replication) | §4.3 as source A or receiving peer B, as applicable |
| `publisher` | [Publish §3](cms-publish-protocol.md#3-conformance) | Snapshots and delivery, each store form in use |
| `target` | [Plugin §12](plugin-protocol.md#12-publish-targets) | Plugin authentication, publication and removal |
| `site-reader`, `site-writer` | [Publish §3](cms-publish-protocol.md#3-conformance) | Each supported read or submission path |

The [Security Protocol](cms-security-protocol.md) applies to each relevant role.
Follow the normative requirements of the companion documents, their applicable
Appendix A test vectors and the cases below. An implementation checklist or an
informative reference note cannot waive a requirement. This suite tests selected
behaviors. Passing it alone cannot establish compliance with every requirement.

## 2. Test setup

Run on an isolated test instance with synthetic data. A test adapter MAY create
fixtures, control time, capture outbound calls and simulate a temporarily
unavailable target. No product has to expose test endpoints. Use the same
input and starting state for each implementation. Reset between cases except
where a case specifies a sequence.

```json
{
  "clock": "2026-05-01T10:00:00Z",
  "tenantA": "https://a.example.test",
  "tenantB": "https://b.example.test",
  "pluginId": "event-tools",
  "page": {
    "uuid": "0b0f4b1e-7f0c-4d57-9a53-0a8c6a1b2c3d",
    "page_type": "event",
    "name": "Spring Gala",
    "slug": "spring-gala",
    "start": "2026-05-01T10:00:00Z",
    "end": "2026-05-01T11:00:00Z",
    "timezone": "UTC",
    "lect": { "_type": "event", "title": { "en": "Gala", "fr": "" } }
  },
  "otherPageUuid": "5e8c1f3a-2b47-4d90-8a6e-1c9f0b7d4e25",
  "defaultLanguage": "en"
}
```

Use distinct local ids in each database. Make `event` a known type. Unless
the case says otherwise, the registration is enabled, the page is in scope,
the required user and plugin permissions are current and the publication
destination is approved. Give the writer read and write rights only. Give the
publisher additional publish and delete rights. Create credentials at runtime.
Use different test credentials for each tenant and never put them in a report.

For every denial verify both the response and the absence of unintended
changes, charges, content delivery and success events. A denial audit entry
is permitted and is required where the audit rules call for one. When
checking an API batch, inspect each item as well as the HTTP status.

## 3. Core and readers

| ID | Applies to | Exercise | Expected result |
| --- | --- | --- | --- |
| C01 | CMS | Apply the merge vectors in [Core Appendix A](cms-core-protocol.md#appendix-a-test-vectors) | Exact values, preserved unknown fields and correct array lengths |
| C02 | CMS and reader | Read the fixture title in French and then in an absent language | Empty text for French and `Gala` for the missing language |
| C03 | CMS | Create a second draft asking for the same slug | Different UUID and slug `spring-gala-2` |
| C04 | CMS with page access | Limit a draft, trash it and restore it | Same UUID, access limits retained, no automatic publication on restore |
| C05 | CMS | Writer changes the end time without publication rights | Change refused, original window retained |
| C06 | CMS and reader | Use the value `<b>Gala</b>` in a plain-text title | A displaying reader treats the value as text. A storage-only implementation preserves it as data |
| C07 | CMS | A user attempts to grant a permission they lack through a role | No new permission is granted |
| C08 | CMS | Save three items without `_id` and read them back. Send only the `_id` of the third and the first, in that order | Each item got an `_id`. Both remain complete, in the new order, and the second is gone |

## 4. Hosts and plugins

Apply each case to the side responsible for the check. For the other side
verify that it sends the required information and handles the stated outcome.

| ID | Applies to | Exercise | Expected result |
| --- | --- | --- | --- |
| H01 | Host and plugin | Use the two examples in [Security §2](cms-security-protocol.md#2-security-requirements) | Missing `audit-log` keeps the registration inactive. Offering it later allows normal approval checks |
| H02 | Host | Supply duplicate names in `requiresSecurity`, then a single well-formed unknown name | First manifest invalid. Second valid but inactive with `security_requirements_unmet` |
| H03 | Plugin requiring a control | Host returns `404`, omits `security` or reports an unknown security version | No dependent work. No fallback to weaker requirements |
| H04 | Multi-tenant plugin | Deliver an authenticated test operation for A and then for B using the same operation id | Each has its own result. A request mixing A's tenant and B's credential receives `403` |
| H05 | Host and plugin | Use a valid signed-in operation, then revoke the session and repeat with the same proof | First authorized action succeeds. Subsequent call receives `401 invalid_acting_token` |
| H06 | Host | Remove write approval while the user's own permission remains | No write. The type scope check returns `403 forbidden_page_type` |
| H07 | Host | Request a page update with pairwise credentials alone | `401 acting_token_required`. An unverified user id cannot authorize the update |
| H08 | Service actions | Authorize `page-update` on the fixture only. Try a permitted edit, an unrelated record and a deletion | Only the first edit succeeds. Both out-of-grant actions receive `403 forbidden_service_action` when otherwise in scope |
| H09 | Service actions | Present user and service proof together, then use an expired service token alone | `400 acting_context_conflict`, then `401 invalid_service_token` |
| H10 | Enrollment | Claim a fresh ticket twice concurrently | Exactly one claim succeeds. No second credential is returned |
| H11 | Admin UI | Open an unapproved trusted UI, then replace approved asset bytes | Opaque sandbox until explicit trust approval. Changed asset receives `409` until reapproved |
| H12 | Admin UI with publishing | Start a deletion from plugin HTML, cancel, then confirm a fresh request once | No change before confirmation. Proof cannot be reused or transferred to another selection |
| H13 | Host and plugin | Simulate a redirect on an authenticated outbound call | No follow-up request carries credentials to the redirect destination |
| H14 | Host | Read a record using a labelled field with default masking and no reveal approval, then save the unchanged mask | Original protected value survives where field protection is enabled. Apply Plugin §§8.5–8.8 |
| H15 | Hooks | Repeat the same delivered operation, then deliver a new operation with the same page | One effect for the retry pair. The new operation is processed independently |
| H16 | Host | Call a collection route for an omitted optional module while otherwise authorized | `404`. No implicit grant or activation |
| H17 | Host and plugin | A required control becomes unavailable before commit | No affected work commits. An in-flight host request fails with `503 security_control_unavailable` |
| H27 | Host and plugin | Send a signed write twice unchanged. Then change a signed header, use a timestamp ten minutes old, and send only `x-plugin-secret` | The first call works. All others are refused without any effect |
| H28 | Host | Create a page with a valid signature and neither user nor service proof. Repeat with a `page-create` grant for another type, then for the right type | `401 acting_token_required`, `403 forbidden_service_action`, then created |
| H29 | Admin UI | From an approved script, open and submit the confirmation of a role change | No change without the further proof of Security §6 |
| H30 | Host | Approve `reveal:event` as an administrator with `plugin:manage` and without `pii:reveal` | Refused. No grant |
| H31 | Host | Label the name of `event` with `pageName`. Create a page named `Jane Example`, then read, search and publish it | The slug is random. The name is masked, not found by a search, and sent to every target as `event` |
| H32 | Host and plugin | Purge a page while a plugin that keeps a copy of it is away. Restart the host, then the plugin | The notice is repeated under one operation id until the plugin confirms it. The copy is gone. The host shows the open notice in the meantime |
| H33 | Enrollment | Rotate the secret. Use the new one at once and the old one after eleven minutes. Rotate again and revoke | Accepted, then refused. After the revocation both secrets are refused at once |
| H34 | Files | Delete an uploaded file twice with a proven user, then once with neither user nor service proof | The first two calls succeed and the file is gone. The third answers `401 acting_token_required` |
| H35 | Host | Read a type with `cursor` in steps of one page while another page is saved. Then change only a weight and read with the first `as_of` as `updated_since` | Every page comes exactly once. The second read holds both changed pages |
| H36 | Host with publishing | Withdraw the live fixture with `POST /pages/unpublish`, first as a user without `content:publish`, then with it, then again | Refused, then withdrawn with the draft unchanged, then `not_published` |

### 4.1 Host privacy decisions

For H18–H23, H30 and P12–P15 add a synthetic `contact` field to the fixture's
`event` lect. The plugin labels it `pii` with exact search and `strip`.
Use a host that supports the relevant field controls. Grant the administrator
the normal setup rights, then limit the actor to the rights under test. Follow [Security §6.1](cms-security-protocol.md#61-managing-privacy-rules).

| ID | Applies to | Exercise | Expected result |
| --- | --- | --- | --- |
| H18 | Host | With `privacy:manage`, disable contact search. Refresh the manifest, disable the plugin and try to clear its label | Search stays disabled. The plugin label cannot be cleared |
| H19 | Host | With only `plugin:manage`, unregister and try to clear rules. Repeat after a restart | Access revoked. Rules survive. Both clears refused. Tenant B unchanged |
| H20 | Host | After unregistering, review a clear with data present. Change the selection before confirmation, then repeat with a fresh review, reason, reauthentication and both downgrade and approval rights | Stale decision refused. Fresh decision clears only the retained plugin rules. History identifies both outcomes without recording field values |
| H21 | Host | With `privacy:manage` after removal, try the empty-type procedure with a trashed record, then with pending withdrawal, then after verified cleanup | Only the final confirmation clears retained rules. Independent host rules and submission status survive |
| H22 | Host | Retain a stricter host rule, unregister, then register the same plugin id again with a weaker declaration | No inherited grants. Verify ownership again. The host rule survives and weakening remains pending |
| H23 | Host with encryption | Fail the required migration during an approved downgrade | Old protection remains effective, values recoverable, failure recorded. No wider access |

### 4.2 Matching a masked email

Give the ordinary plugin read scope for `event` and `identity:email`. Use a
signed-in user without `pii:reveal`. The fixture's `email` is the user's own
address, `reader@example.test`. It is masked in the page. For H25 and H26
label the field `pii`, kind `email`, with exact search. Reset between cases.

| ID | Applies to | Exercise | Expected result |
| --- | --- | --- | --- |
| H24 | Host and plugin | Leave the field unlabelled. Check a direct equality filter, batch filter, general search and an approved lookup | Direct filters return `403 masked_field`. The value contributes no search hits or totals. If lookup exists, the unlabelled path returns `400 invalid_fields` |
| H25 | Host with lookup | Request the exact address before and after granting `lookup:event`. Repeat with an additional SPI label | First request returns `403 forbidden_capability`. The approved lookup returns only matching identifiers. The mixed-class path returns `400 invalid_fields` |
| H26 | Plugin using lookup | Simulate unsupported, refused, rate-limited and unavailable lookup responses | Each result remains unknown. No fallback search, record creation or disclosure to a visitor |

### 4.3 CMS peer replication

Run these cases for [Plugin §10.8](plugin-protocol.md#108-cms-peer-replication).
Use the example `cms-b` manifest and the offer in Plugin §16.2. CMS A owns
a synthetic `guest` draft with the fixture UUID. CMS B has a private copy.
Use the `classes` example in §10.8, plus editable `attendance` and `checkin_at`
attributes. Pair both sides and grant the selected record, ordinary PII only,
and a current synchronization job with `page-read` and `page-update`, unless
a case changes these prerequisites. Approve ordinary PII for this job and
destination. B's editor has the corresponding local rights. For write tests start with an authorized GET and its strong validator.
Capture requests, source revision, local pending state and audit outcomes.

| ID | Applies to | Exercise | Expected result |
| --- | --- | --- | --- |
| R01 | A and B | Start without pairing, with one approval, then with both approvals and all prerequisites | Only the last configuration permits copying. A manifest alone never grants peer status |
| R02 | A and B | Omit `replica-class-sets` first from B's requirements and then from A's offer. Repeat after an active pairing refresh | No exchange in either direction while incompatible. No fallback to scalar classes or snapshots |
| R03 | A and B | Read the draft with PII authority only. Try a direct change to `id_no`, then replace `visits` in a way that would remove a protected note | Email is readable. Both protected paths remain masked with all classes listed. Each unauthorized change returns `403 forbidden_field` without a revision change |
| R04 | A and B | Grant the missing SPI permission and approvals on both sides for the job and destination. Keep PHI withheld | The identity number becomes available on a fresh read. The note remains masked. The policy change invalidates the old validator |
| R05 | B | Supply a scalar, empty array, duplicate name, unknown class, missing map and a masked path absent from the map in separate responses | Reject each response. Preserve the prior baseline but suspend use and write-back until a valid fresh read |
| R06 | A and B | B queues an attendance change offline and restarts. A changes only `checkin_at`. Reconnect with unchanged authority | The stale PATCH returns `412 precondition_failed`. Reconcile both edits with a fresh validator and new operation id. No public copy changes |
| R07 | A and B | Edit the same attribute differently on both sides before reconnecting | Stale write fails with `412`. B preserves the pending value for review and does not overwrite A |
| R08 | A and B | Lose a successful PATCH response. Retry the same operation after restart within the receipt period, then reuse its id with changed content | One committed edit and one revision advance. The exact retry returns the current authorized copy. Conflicting reuse returns `409 operation_conflict` |
| R09 | A and B | Queue an edit, revoke pairing before delivery, restart and pair again | A refuses the revoked job. B quarantines the inaccessible copy. Re-pairing never executes the old edit |
| R10 | B | Deliver repeated and reversed hooks and omit a later update. Reconcile the selection after reconnecting | B converges on the current authorized draft. Refreshes do not generate writes. A missing list entry alone never deletes a copy |
| R11 | A and B | Withdraw publication while draft access remains, then trash the source and confirm deletion | Withdrawal alone preserves draft access. Confirmed deletion blocks use and outbound writes. B never recreates the source |
| R12 | A | Send a new peer edit without `If-Match`, then with a weak validator, then with current proof but without `page-read` on the job | Return `428 precondition_required`, `400 invalid_precondition` and `403 forbidden_service_action` respectively. No edit commits |

## 5. Publishing and sites

| ID | Applies to | Exercise | Expected result |
| --- | --- | --- | --- |
| P01 | Publisher | Run the reduction and store vectors in [Publish Appendix A](cms-publish-protocol.md#appendix-a-test-vectors) | Exact reduced fields, correct links by UUID, and complete replacement on republish |
| P02 | Publisher and site reader | Evaluate all window vectors, including invalid input, on first and cached reads | Start inclusive, end exclusive. Invalid windows are refused on publication and hidden on read |
| P03 | Publisher | Save a live draft with declared automatic publication but no per-type approval, then with approval but a draft-only writer | Both saves leave the live copy unchanged. With all grants present a permitted automatic publication may proceed |
| P04 | Publisher and host | Repeat for single, batch and child deletion with one destination offline | Trashed once, withdrawal pending, outstanding record survives restart and purge. After recovery every required target confirms removal |
| P05 | Plugin target | Deliver the revision sequence below | Responses and stored state match after every step, including after a restart |
| P06 | Publisher | Retry a failed publication after the draft has been replaced or authorization revoked | No substitute draft or unauthorized delivery |
| P07 | Site reader | Withdraw a previously cached page, then read its URL, listing, search and feed | No remaining representation after withdrawal and required revalidation |
| P08 | Site writer and importer | Submit one permitted record. Run import twice, then purge and repeat import | Exactly one draft and one submission event before purge. No reimport after purge |
| P09 | File reader | Index names a page whose file has been removed | Page is treated as withdrawn |
| P10 | Database publisher | Repeat a snapshot using a different local id for the same page UUID | Store retains its own id and no duplicate page appears |
| P11 | Publisher with plugin targets | A target omits `pageRevisions` | No new page delivery. Existing removal obligations stay visible until resolved |
| P12 | Publisher | Queue a retry, unregister and approve a clear with records retained. Publish manually. Reinstall without the label, verify ownership, renew grants and enable automatic republication. Save the live page | Both snapshots omit `contact`. A queued retry under the old policy is cancelled |
| P13 | Publisher | After P12, approve release of `contact` for all destinations and then explicitly publish with current authority and no other restrictions | Approval sends nothing. Only the fresh publication includes the field |
| P14 | Publisher | Start with an unlabelled, published synthetic field. Add a strip rule while one destination is offline | Replace or withdraw affected copies, invalidate caches and track cleanup through recovery |
| P15 | Publisher | Publish the labelled `contact`, approve it as public and publish again, then change its class to `spi` | Left out, then sent readable, then removed from the live copies. Never sent encrypted |
| P16 | Publisher with plugin targets | Publish and withdraw a page. Restore the publisher from a backup made before both, with the publication still queued | The queued publication is refused with `stale_revision` and not repeated by itself. An administrator is told. A new authorized publication gets a revision above `latest` and succeeds |
| P17 | File publisher and reader | List pages from the index alone, one of them after its `end`. Then withdraw another | The first is hidden. The second is confirmed as withdrawn only when its file and its entry are gone |

### 5.1 Revision sequence

Use a fresh fixture page at one target. A `page` row sends the complete
snapshot of Plugin §12 for that UUID. A `remove` row sends only the UUID in
the body. Map `op` and `revision` to the `x-cms-operation-id` and
`x-cms-page-revision` headers. Reuse the original bytes on repeats. Restart
the receiver after the second row. The status `2xx` accepts any success code. A row with
`error` states the code in the answer, which also holds `latest`.

```json
[
  { "route": "page",   "op": "p7", "revision": "7", "status": "2xx", "stored": true,  "latest": 7 },
  { "route": "remove", "op": "r8", "revision": "8", "status": "2xx", "stored": false, "latest": 8 },
  { "route": "page",   "op": "p7", "revision": "7", "status": "409", "error": "stale_revision", "stored": false, "latest": 8 },
  { "route": "remove", "op": "r8", "revision": "8", "status": "204", "stored": false, "latest": 8 },
  { "route": "page",   "op": "p8", "revision": "8", "status": "409", "error": "revision_conflict", "stored": false, "latest": 8 },
  { "route": "page",   "op": "p9", "revision": "9", "status": "2xx", "stored": true,  "latest": 9 }
]
```

## 6. Optional features

Run the applicable [Features Appendix A vectors](cms-features-protocol.md#appendix-a-test-vectors)
in addition to these cases. A host with plugin search runs the search checks
even when the admin search screen is absent.

| ID | Module or feature | Exercise | Expected result |
| --- | --- | --- | --- |
| F01 | Media | Try an allowed upload and one with inconsistent declared type and file bytes | Correct stored type and response headers for the first. Refusal for the second |
| F02 | Search and page access | Search for a term that occurs only on a restricted page as a user without access | Neither the results nor the total include the page |
| F03 | Background work | Queue a permitted change and remove authority before the worker starts | No change. No stored user token or fallback to service authority |
| F04 | Settings | Preview a role change, modify the proposal, then try to confirm the earlier preview | No unreviewed change. The new proposal requires fresh confirmation |
| F05 | Audit and holds | Grant page read only. Request audit history and a hold | Neither privilege follows from page read. An authorized audit read is itself recorded |
| F06 | Credits | Repeat an identical metered charge with the same charge id and authorized payer | One debit. Reuse for a different charge returns `409 charge_id_conflict` |
| F07 | State | Give two plugins the same state key | Each sees only its own value |
| F08 | Live editing | Revoke page access while a browser session is connected | No further snapshots or changes for that session |
| F09 | Credits | Charge 5 units with a charge id. Refund 2, repeat that refund, then refund 4 more under a new refund id | The 2 units go back once, to the wallet that paid. The last refund answers `409 refund_exceeds_charge` |

## 7. Interoperability

To claim interoperability, name both independently implemented participants
and the operations tested. Exercise a successful operation and a refused or
retried one for each claimed interaction. Use the actual peer on both sides.
A simulation can test a single role only.

- **Host and plugin.** Discover controls, authorize one type, edit a draft,
  revoke the grant and repeat. Compare resulting content and the refusal.
- **CMS peers.** For a replication claim run §4.3 with A and B connected.
  Verify the full class map and actual stored revisions on both sides. Include
  a successful conditional update, a stale update and revocation. Identify
  the tested source and receiving peer in the report.
- **Publisher and target.** Publish, withdraw and replay an older operation.
  Verify the target's actual stored state.
- **Publisher and site.** Read a published fixture, then check its visibility
  after expiry or withdrawal. Compare by UUID and content, ignoring local ids.

A two-way claim MUST cover both directions if both participants implement
both roles. List untested directions explicitly. No additional CMS-to-CMS
transport or database layout is required by these cases.

## 8. Results

Record each case as `pass`, `fail`, `not-run` or `not-applicable`. Explain
each omitted case. A missing required feature is a failure. A required case
that was not run leaves the claim incomplete. Use `not-applicable` only for
an unclaimed role or absent optional feature. A failed required case prevents
a passing claim for the affected scope.

A report MUST identify the draft revision, build, configuration, roles,
modules, security controls, selected vectors and observed results. Include
the peer build for interoperability claims. Omit credentials and real user
data. The following example is an incomplete report, not a test of Worker CMS.

```json
{
  "version": 1,
  "draftRevision": 2,
  "implementation": "example-host",
  "build": "example-build",
  "configuration": "single-tenant",
  "roles": ["host"],
  "modules": ["core"],
  "security": ["tenant-isolation", "acting-user-required"],
  "vectors": ["Plugin Core"],
  "results": [
    { "id": "H01", "status": "not-run", "reason": "Awaiting fixture setup" },
    { "id": "H10", "status": "not-applicable", "reason": "Enrollment omitted" }
  ],
  "outcome": "incomplete"
}
```
