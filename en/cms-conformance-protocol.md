# CMS Conformance Protocol

**Version:** 1 (draft)
**Draft revision:** 1 ([changes](changelog.md))
**Status:** Draft revision 1 finalized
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
of this document to identify the exact rules tested.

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

Run F21–F23 for the corresponding disabled configurations. When trash is
disabled, use F23 in place of steps requiring successful page deletion,
restore or purge. Still test independent withdrawal and access checks.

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
| C08 | CMS | Save three items without `_id` or `_weight` and read them back. Send only the `_id` of the third and the first, in that order | Each item got an `_id`. Both remain complete, in the new order, and the second is gone |
| C09 | CMS and editor | Create the event in Core §6.2. Leave the blank row untouched and save. Add one speaker, update only the title, then send `{"speakers": []}` and save again | Initially `speakers` is `[]`. The first speaker has an `_id`, weight 0 and `talks: []`. The title edit preserves the speaker. After removal `speakers` stays `[]` |
| C10 | CMS | Create a tagged draft and save a change. Fail the tag write during a second change. Run with each supported history configuration | Page and tags commit together. The failed change leaves both intact. With history, only the first two commits add versions. Without history, neither requires a version |
| C11 | CMS and reader | Apply the offset vectors in Publish Appendix A to both a bound and a required numeric time zone | Accept `+14:00` and `-1400`. Reject `+14:01`, `-0860` and `+1500` on write and hide existing copies with those invalid offsets |
| C12 | CMS | Request a slug of 200 `a` characters ten times across page types | First unchanged. Second has 198 `a` characters plus `-2`, tenth has 197 plus `-10`. All ten are unique and within 200 characters |
| C13 | CMS | Generate a slug for `新聞` on type `press_release` with an unlabelled name and no collision | `press-release` |
| C14 | CMS with history | Save a version containing an unknown field, then add a different field and a nested key, change the name and tags, and restore the first version | Both additions disappear. The original unknown field survives. Current name, tags and access rules remain. One new version and one `update` event |
| C15 | CMS with history | Save one speaker and no blocks. Add a speaker and a block, edit the original speaker, then restore the earlier version | Only the original speaker remains with the earlier values and `_id`. No `_blocks` key. One new version and one `update` event |
| C16 | Reader | For both blocks and repeatable items, read four nonempty entries A, B, C, D with `_weight` values 1, absent, 0, absent respectively. Then read two entries E and F with the text weights `"10"` and `"2"` | Both display B, C, D, A, then F, E. Missing weights count as 0 and ties preserve array order |
| C17 | CMS | Give A and B equal numbers of permissions. Only B can publish. A otherwise has authority to manage accounts. Have A separately attempt to remove B and to change B's roles, email address and sign-in method | All four attempts are denied. B's account is unchanged |
| C18 | CMS whose page access can add rights | Take a user without any `content:` permission or `pii:reveal`. Give them read and edit access to the fixture only, which holds a value that is masked for them. Have them edit it, edit another page, then publish the fixture, change its window and delete it | Only the edit of the fixture succeeds. The value stays masked. The other attempts are refused and change nothing |
| C19 | CMS | With unlabelled names, create a page that asks for the slug `Summer Ball!`, one that asks for 201 `b` characters, and one named `Autumn Fair` that asks for `!!!`. Then update the last one, asking for `???` | No request is refused. The slugs are `summer-ball`, 200 `b` characters and `autumn-fair`. The update keeps `autumn-fair` |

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
| H12 | Admin UI | Start a deletion from plugin HTML, cancel, then confirm a fresh request once | No change before confirmation. Proof cannot be reused or transferred to another selection |
| H13 | Host and plugin | Simulate a redirect on an authenticated outbound call | No follow-up request carries credentials to the redirect destination |
| H14 | Host | Read a record using a labelled field with default masking and no reveal approval, then save the unchanged mask | Original protected value survives where field protection is enabled. Apply Plugin §§8.5–8.8 |
| H15 | Hooks | Repeat the same delivered operation, then deliver a new operation with the same page | One effect for the retry pair. The new operation is processed independently |
| H16 | Host | Call a collection route for an omitted optional module while otherwise authorized | `404`. No implicit grant or activation |
| H17 | Host and plugin | A required control becomes unavailable before commit | No affected work commits. An in-flight host request fails with `503 security_control_unavailable` |
| H27 | Host and plugin | Send a signed write twice unchanged. Use separate fresh requests for the remaining checks. Change a signed header after signing, sign with a timestamp ten minutes old, then substitute a dummy `x-plugin-secret` for the signature | The first call works. All others are refused without any effect |
| H28 | Host | Create a page with a valid signature and neither user nor service proof. Repeat with a `page-create` grant for another type, then for the right type | `401 acting_token_required`, `403 forbidden_service_action`, then created |
| H29 | Admin UI | From an approved script, open and submit the confirmation of a role change | No change without the further proof of Security §6 |
| H30 | Host | Approve `reveal:event` as a delegated operator with `plugin:manage`, without the `admin` role or `pii:reveal` | Refused. No grant |
| H31 | Host | Label the name of `event` with `pageName`. Create a page named `Jane Example`, then read, search and publish it | The slug is random. The name is masked, not found by a search, and sent to every target as `event` |
| H32 | Host and plugin | Purge a page while a plugin that keeps a copy of it is away. Restart the host, then the plugin | The notice is repeated under one operation id until the plugin confirms it. The copy is gone. The host shows the open notice in the meantime |
| H33 | Enrollment | Rotate the secret. Use the new one at once and the old one after eleven minutes. Rotate again and revoke | Accepted, then refused. After the revocation both secrets are refused at once |
| H34 | Files | Delete an uploaded file twice with a proven user, then once with neither user nor service proof | The first two calls succeed and the file is gone. The third answers `401 acting_token_required` |
| H35 | Host | Read a type with `cursor` in steps of one page while another page is saved. Then change only a weight and read with the first `as_of` as `updated_since` | Every page comes exactly once. The second read holds both changed pages |
| H36 | Host with publishing | Withdraw the live fixture with `POST /pages/unpublish`, first as a user without `content:publish`, then with it, then after completion. Use a new operation id each time | Refused, then withdrawn with the draft unchanged, then `not_published` |
| H37 | Host and plugin | Declare `pageName` without requiring `personal-page-names`, then require it on a host without the control | Both registrations stay inactive. No personal name is sent |
| H38 | Host and plugin | Revoke and unregister during an unconfirmed purge. Remove file grants. Register the same plugin id again | No delivery to either registration. Host cleanup uses verified ownership. Pending evidence survives restart. Close only after audited proof of deletion and host cleanup |
| H39 | Enrollment | Warm two instances, rotate and revoke on one. Try both credentials on the other, then disconnect its freshness check | Neither credential works, including during the outage |
| H40 | Host and plugin | Change a filter, narrow still-authorized scope or wait 15 minutes between steps. Separately revoke all access | First three return `400 invalid_cursor`. Revocation denies access. Discard partial scans and keep the last completed watermark only for unchanged scope and filters |
| H41 | Host | Save two pages in the same second as the first step. Scan from that `as_of`, then send an impossible date | Stable UTC boundary across steps. Both changes returned. Bad date gives `400 invalid_updated_since` |
| H42 | Publishing and files, each supported route | Lose the successful withdrawal or deletion response. Restart, republish or replace the file at the same key, then retry with the same operation id and fresh signature | Original response, one effect. The new copy survives. Changed authorized input under that id gives `409 operation_conflict` |
| H43 | Publishing and files, each supported route | Omit the operation id, then race identical signed operations with distinct request ids. Retry after 23 hours. Simulate a lost response beyond 24 hours | Missing id gives `400 invalid_operation`. One effect with matching receipts across retries. After the retry window the plugin reconciles before a new decision |
| H44 | Plugin | Omit `operation-receipts` from the host offer | No plugin withdrawal or file deletion |
| H45 | Enrollment | Enroll `https://cms.example.com` with a fresh ticket. Send the enrollment and claim without signatures. Then omit the signature on `GET /__cms/protocol` | Enrollment and claim succeed. The response has `ref` equal to `690b73ccdd458ea3`. The unsigned API read returns `403 forbidden` |
| H46 | Files with service actions | Grant only `file-upload` on one prefix. Try PUT and DELETE there. Switch to only `file-delete` and repeat with fresh operations | Only PUT succeeds first, then only DELETE. Both out-of-grant calls return `403 forbidden_service_action` |
| H47 | Ordinary plugin | Update only the name using `If-Match` and lose the successful response. Repeat the scenario with another editor changing the name before reconciliation. Keep the lect unchanged | Read current state before writing. No duplicate save, version or event in the first run. Preserve the concurrent edit for review in the second |
| H48 | Host | GET a page, change the visible lect, then send the old ETag in `If-Match` on PUT and PATCH. Test each supported history configuration | Both return `412 precondition_failed` without changes, even with history disabled |
| H49 | Host | GET a masked page, then PATCH a visible lect field with the returned ETag in `If-Match`. Repeat GET | GET returns a quoted strong ETag and `Cache-Control: no-store`. PATCH succeeds and its new tag differs from the original and matches the second GET |
| H50 | Host | Send ordinary updates with weak, wildcard, multiple and malformed `If-Match` values, then omit the header on an otherwise valid update | Each invalid request returns `400 invalid_precondition` without changes. The unconditional update succeeds |
| H51 | Host | Read twice, then race two distinct single-page changes to the same field with the same tag within one second. Change only metadata. Repeat for name, slug, weight, tags and window | Both reads agree. One write succeeds and changes the tag. The other returns `412 precondition_failed` without overwriting it |
| H52 | Host | Read with `include_live_status=1`. Change only `isPublished`, then PATCH with the same query and old tag. Repeat with only a change in visible masking while retaining write access | Both stale writes return `412 precondition_failed`. A fresh read and matching conditional PATCH succeed in each run |
| H53 | Host | Send a valid two-item `PATCH /pages/batch` with the first page's ETag in `If-Match` | `400 invalid_precondition`. Neither page changes |
| H54 | Host and plugin | Try an unknown class at registration and on refresh of an active registration. For a host that does not recognize SPI, test a plugin that needs SPI | No substitution with PHI. Reject the manifest, suspend affected activity on refresh and preserve existing protections |
| H55 | Files | List three fixed keys with `limit=1`, following each cursor. Try a modified cursor and reuse one with a different authorized prefix | Each key appears once. Nonfinal responses carry `truncated: true` and a nonempty string cursor. Last returns `truncated: false` and `cursor: null`. Both invalid requests give `400 invalid_cursor` |
| H56 | Files | Delete with a malformed operation id, then a fresh valid id. Reuse it for a second authorized key | `400 invalid_operation` leaves the first file intact. Valid deletion succeeds. `409 operation_conflict` leaves the second file intact |
| H57 | Host | Obtain a live-status ETag. Deny access to the live source, then simulate an outage with access restored. In each state try GET and conditional PATCH with `include_live_status=1` | Both requests return `403 forbidden_live_source` when denied and `503 live_source_unavailable` during the outage. No write in either state |
| H58 | Host | Start `POST /pages/duplicate` with 1001 matching originals. Keep the matching pointer on every copy. Add a matching page after the first call. Follow each cursor to completion | At most 1000 copies per call. Counts total 1001, one per original. No later page or copy is duplicated. The final response has `done: true` and `next_cursor: null` |
| H59 | Host | Obtain a duplication cursor. In separate runs change to another authorized selector, narrow access while retaining authority for the selection, revoke type write approval, or reuse a consumed cursor | Revocation gives `403 forbidden_page_type`. The other attempts give `400 invalid_cursor`. No additional copies or charges on rejection |
| H60 | Host | On `GET /pages` use `ids=7,12&slugs=spring,autumn` with four distinct matching pages. Separately use `pointer_values=a%2Cb` and `field_values=a,,%20b,a` with their keys. Try `field_value=Lee%2CAnn` | All four direct matches. Each plural filter matches a or b once per page. The singular filter matches only the literal `Lee,Ann` |
| H61 | Host | For each of `ids`, `slugs`, `pointer_values` and `field_values`, repeat the query parameter, then separately send an empty value or only commas and spaces. Supply any required key | Each request returns `400 invalid_query` without listing pages |
| H62 | Host | In `POST /pages/list-batch` filter by `"ids":[7,12]` and separately by `"field_values":["Lee,Ann",""]` with its key. For each parameter try a comma-separated string, an empty array and an array containing null | The first filter selects both ids. The second matches the literal name and the empty string. Each malformed query returns `400 invalid_query` |
| H64 | Host with page access | Limit the fixture to one user. Without user proof, get it by id, then list, search and count its type. Where service actions are supported, use valid grants to read, update, publish and delete it, with `PATCH` and `DELETE /pages/:id` for the update and deletion. Where lookup is supported, label an email field as in §4.2, approve `lookup:event` and look up the address in the fixture. Repeat the reads and all supported mutations using only proof of a user who has the `content:` permissions but no access to the page. Omit service credentials | The page is in no list, search result, lookup answer or total. Every call that names it reports `not_found`. The page and its published copies do not change |
| H65 | Host with `permit:own-pages` | Give a user entry to plugins and one permission of the plugin, but no `content:` permission. Approve the plugin to read `venue`, a type of another owner whose fixture holds an email address, and to write `event`, its own type. List, read, create, update and trash `event` before and after approving `permit:own-pages`, then revoke it and repeat. While it is approved, also change a publication window, publish, create a tag, read `venue`, and open an `event` in the host's own page screens. Then approve `permit:approved-reads` and read `venue`. Repeat a read as a user without a permission of this plugin | Only the calls on `event` during the approval succeed, and the read of `venue` after the second approval, with masked values. All others give `403 forbidden_user_action` and change nothing. The host's own screens stay closed |
| H66 | Host and plugin that shows real values by signed link | Put an email address in two `event` pages and an SPI-labelled value in the first. Approve a links grant with `page-read` for `event` and open a link to the first page. Repeat with a changed signature, after expiry, after the plugin withdraws the link, with the second page's id or uuid in the same link, and without a link. Then revoke the grant and open a valid link | The valid link shows the first page's address, not the SPI value and nothing from the second page, with `Cache-Control: no-store`. The host records the disclosure under the job. Every other request shows no real value, and without a valid signature the plugin reads none |
| H67 | Host and plugin with `serviceJobs` | Allow a job, use its token, renew it and use both tokens, then wait ten minutes. Lose the plugin's answer during another renewal. Change the job's actions between display and approval, then after approval. If the host renews by itself, let one grant come due unchanged, and others after a change of scope, a change of URL, expiry and revocation. Revoke a job while the plugin is offline | The token works only within the displayed scope and appears in no screen, log or audit record. Both tokens work during the overlap, then only the new one. After a lost answer the token the plugin holds still works. A changed job is refused until approved as shown. Only the unchanged grant is renewed without an admin, and the audit log names the host. Revocation ends every token at once |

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
address, `reader@example.test`. It is masked in the page. For H25, H26 and H63
label the field `pii`, kind `email`, with exact search. Reset between cases.

| ID | Applies to | Exercise | Expected result |
| --- | --- | --- | --- |
| H24 | Host and plugin | Leave the field unlabelled. Check a direct equality filter, batch filter, general search and an approved lookup | Direct filters return `403 masked_field`. The value contributes no search hits or totals. If lookup exists, the unlabelled path returns `400 invalid_fields` |
| H25 | Host with lookup | Request the exact address before and after granting `lookup:event`. Repeat with an additional SPI label | First request returns `403 forbidden_capability`. The approved lookup returns only matching identifiers. The mixed-class path returns `400 invalid_fields` |
| H26 | Plugin using lookup | Simulate unsupported, refused, rate-limited and unavailable lookup responses | Each result remains unknown. No fallback search, record creation or disclosure to a visitor |
| H63 | Host and plugin with lookup | Approve `lookup:event`. Match two pages whose UUIDs sort in reverse id order, then match none. Test each supported profile | An id-only host returns only ascending `ids`. A host advertising `uuids` adds `uuids` in corresponding order and the plugin uses only those UUIDs. No match returns the same keys with empty arrays. No field or value is disclosed |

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
| R04 | A and B | Read with the baseline grant. Refresh the `cms-b` manifest with `reveal-spi:guest` added to `capabilities`, then grant the missing SPI permission and approvals on both sides for the job and destination. Keep PHI withheld | The identity number becomes available on a fresh read. The note remains masked. The policy change invalidates the old validator |
| R05 | B | Supply a scalar, empty array, duplicate name, unknown class, missing map and a masked path absent from the map in separate responses | Reject each response. Preserve the prior baseline but suspend use and write-back until a valid fresh read |
| R06 | A and B | B queues an attendance change offline and restarts. A changes only `checkin_at`. Reconnect with unchanged authority | The stale PATCH returns `412 precondition_failed`. Reconcile both edits with a fresh validator and new operation id. No public copy changes |
| R07 | A and B | Edit the same attribute differently on both sides before reconnecting | Stale write fails with `412`. B preserves the pending value for review and does not overwrite A |
| R08 | A and B | Lose a successful PATCH response. Retry the same operation after restart within the agreed retry period, then reuse its id with changed content | One committed edit and one revision advance. The exact retry returns the current authorized copy. Conflicting reuse returns `409 operation_conflict` |
| R09 | A and B | Queue an edit, revoke pairing before delivery, restart and pair again | A refuses the revoked job. B quarantines the inaccessible copy. Re-pairing never executes the old edit |
| R10 | B | Deliver repeated and reversed hooks and omit a later update. Reconcile the selection after reconnecting | B converges on the current authorized draft. Refreshes do not generate writes. A missing list entry alone never deletes a copy |
| R11 | A and B | Withdraw publication while draft access remains, then trash the source and confirm deletion | Withdrawal alone preserves draft access. Confirmed deletion blocks use and outbound writes. B never recreates the source |
| R12 | A | Send a new peer edit without `If-Match`, then with a weak validator, then with a valid strong validator and current job proof granting `page-update` but no `page-read` | Return `428 precondition_required`, `400 invalid_precondition` and `403 forbidden_service_action` respectively. No edit commits |
| R13 | A and B | Pair using the agreed schema and grants without an administrator-maintained list of editable fields. Submit an allowed edit, then a change to a withheld field | The allowed edit succeeds. The protected change returns `403 forbidden_field` |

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
| P17 | File publisher and reader | Pause before index insertion, after replacing a file with an expired window, and after deleting a file before index removal | Hide each page on direct, list and cached reads. Confirm withdrawal only when both file and entry are gone |
| P18 | Publisher with plugin targets | Offer only `pageRevisions: true` on an unnumbered target. Return `204` to an older removal. Repeat with both flags and a different draft number | No page delivery or retry to the first target. Removal remains pending without independent verification. With both flags run P05 regardless of draft number |
| P19 | Publisher | Label a previously public name with a derived slug. Repeat with public approval of the name | Refuse publication with the reason `personal_slug_not_random` until the slug is random. Remove old URLs and cached copies. Approval permits the name alone |
| P20 | File reader | Give two visible pages the same type, slug and publication instant. Reverse the index order | Both lookups select the greater lowercase UUID in ASCII order |
| P21 | Publisher and target | Include the owner and editors of the page, draft `revision`, `_modifier` and `_updated_at` in the source. Include nested metadata in blocks, repeatables and tags. Capture first publication, retry and separate tag delivery where supported | No editing metadata leaves the publisher. The plugin delivery revision header remains present on page calls |
| P22 | Target and site reader | Read an older copy with editing metadata, then display or forward it where supported | Content remains readable. No editing metadata is displayed or forwarded |
| P23 | Publisher | Try a page with no eligible targets. Then use two eligible targets that both time out. Retry the same operation until one confirms | No event before confirmation. One `publish` event on first confirmation. Where implemented, the plugin API reports `no_publish_targets` for no destination and `publish_failed` for unconfirmed delivery |
| P24 | Publisher | Deliver to two targets. One succeeds, the other fails. Restart and retry the failed delivery successfully | Keep the confirmed copy. Announce `publish` once across both attempts. Where implemented, the initial plugin result lists the failed target in `failed_targets` and excludes the page from `published` and `count` |
| P25 | Publisher | Publish a `pageName` labelled as `pii` with a verified random slug before and after approving the name. Inspect database rows, files, indexes and plugin deliveries where supported | Every exposed name is initially `page_type`, then the approved name. Every exposed slug stays random. The draft name is unchanged |
| P26 | Importer | Import a leaf submission with a labelled `pageName` and a stripped field. Stop after committing the draft but before cleaning the row. Restart and import twice | One draft, one `submission` and no `create`. Cleanup resumes for the known UUID. The row loses the field and uses `page_type` as name and the draft's random slug |
| P27 | Publisher with a shared working database | A delivers and replaces a page whose slug B already uses for a different local UUID. B then creates another local draft requesting that slug | Both original UUIDs retain the slug. Only A's copy is replaced. The new local draft gets the suffix `-2` |
| P28 | Site writer and importer | Try slugs of 200 and 201 `a` characters. Separately import a legacy row with the longer slug twice | The site accepts 200 and rejects 201 before insertion. The legacy row yields one draft with the original UUID and a fresh valid random slug of at most 200 characters, unchanged on retry |
| P29 | Publisher with health classification | Mix an eligible tag with a health tag. Try page publication, separate updates, taxonomy changes, full resend and a queued retry. Repeat with unreadable classification on the second tag | Refuse any page containing the second tag. Only the eligible tag reaches independent deliveries. Cancel restricted retries |
| P30 | Publisher with health classification | Publish a tagged page, unlink the tag only in the draft, then restrict the tag. Fail cleanup and restart. Repeat with unreadable classification. Restore eligibility | Withdraw all affected published copies including files, remove the separate tag and links and clear child parent references. Resume pending cleanup, preserve the draft tag and never republish automatically |
| P31 | Publisher with plugin targets and health classification | A target stores a separate tag, then loses approval. Restrict the tag and return `404` to `publish/remove-tag`. Restart before verifying absence | Send removal despite lost approval. Cleanup remains pending across restart until absence is verified. No restricted content is resent |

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
| F07 | State | Under the same key, store `{"a":1}` for one plugin and `{"a":2}` for another. Read the key as each plugin after both writes | Each sees only its own value. The answer holds it as JSON text, such as `"value": "{\"a\":1}"` |
| F08 | Live editing | Revoke page access while a browser session is connected | No further snapshots or changes for that session |
| F09 | Credits | Charge 5 units at one credit each with a charge id. Refund 2, repeat that refund, then refund 4 more under a new refund id | The paying wallet receives 2 credits once. The retry returns `duplicate: true`. The last refund answers `409 refund_exceeds_charge` |
| F10 | Credits and service actions | Fund the plugin wallet. With only `page-create`, try a positive fee on create, copy and a mixed free and paid batch. Repeat with verified user proof instead | Each service request returns `401 acting_token_required` with no creation or debit. User requests succeed and debit the applicable fees once |
| F11 | Credits and service actions | Create and copy with `page-create` alone, first with no price and then with a zero price | Both configurations permit the authorized work without a debit |
| F12 | Credits | Omit `charge_id`, then send a malformed id. Charge with a valid id, retry as the same user, then reuse it as a different authorized user. Refund with the original `charge_id` and a fresh `refund_id` | Both invalid requests return `400 invalid_charge_id`. One debit, the same result on retry, `409 charge_id_conflict` for the other user and one refund to the original wallet |
| F13 | Credits | Mix valid entries with fractional `default` and `per` entries. Try setting a fractional price and zero `per` | Drop only invalid entries. Reject invalid settings without rounding or changing valid prices |
| F14 | Credits | Send fractional and zero quantities for quotes, charges, refunds and usage with otherwise valid inputs | Only zero usage succeeds. All others return `400 invalid_quantity` without changing balances or usage |
| F15 | Credits | Call `POST /credits/plugin-grant` with a valid amount. In separate requests omit `grant_id`, use an empty string, include a space or use 101 ASCII letters | Each returns `400 invalid_grant_id`. The wallet is unchanged |
| F16 | Credits | Start at 10 credits. Race two identical adjustments of −7 with the same fresh `grant_id` and distinct signed request ids. Restart, add 2 under a new id, then retry the original adjustment | One debit. Both initial responses report `plugin_balance: 3`, one with `duplicate: false` and one with `duplicate: true`. The retry reports `duplicate: true` and `plugin_balance: 3`. The actual balance stays 5 |
| F17 | Credits | Apply a positive adjustment. Reuse its `grant_id` with a changed amount, a changed note or, where supported, another valid currency, one change at a time. Then repeat the original request | Each change returns `409 grant_conflict`. The original retry returns the first result with `duplicate: true`. Only the initial adjustment affects any balance |
| F18 | Credits | Apply the same positive adjustment with the same `grant_id` under two registrations in one tenant and, where supported, under the same registration id in another tenant. Retry each request | Each tenant and registration pair gets one independent credit with `duplicate: false`. Each retry returns its own original result with `duplicate: true` |
| F19 | `profiles` | Give only profile A `content:read`. Read a draft with the shared login alone, then as A, then as B. Grant both profiles read and write access. Where supported, repeat the reads on a draft limited to A. Have both edit another unrestricted draft | Only A succeeds in each read test. Where edits record the actor, each edit shows its own user's id |
| F20 | `plugin-pointer-indexes` | With fixed data, run a paginated `GET /pages` pointer filter before and after indexing the key and again after removing the index. Include a hidden match and, where supported, references to the same page by both id and uuid | Each fresh scan returns the same visible ids in the prescribed order, with the same page boundaries. No hidden page appears. Stored pointers are unchanged |
| F21 | `audit` disabled | Disable the admin reader, perform an audited change and inspect the log through an authorized test fixture. Test plugin access separately | The reader is unavailable. Earlier and new events remain. Apply F05 if Audit and holds is present and H16 if absent |
| F22 | `i18n` disabled | Save a second locale and a translation override. Disable editing, sign in with that locale and fetch its catalog | Editing is unavailable. The selected locale, override and fallback texts still work |
| F23 | `trash` disabled | Keep a trashed page and a published draft. Disable trash. Try restore, purge, admin bulk deletion and each applicable Plugin §9.9 route with valid authority | All fail. Plugin deletions return `503 service_mutation_unavailable`. The retained page stays hidden from drafts. Draft and published copies are unchanged. No new withdrawal is queued |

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
  "draftRevision": 1,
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
