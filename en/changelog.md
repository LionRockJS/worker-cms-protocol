# Changelog

The six protocols share one draft revision, see
[Plugin §16](plugin-protocol.md#16-versioning-and-extension). This page lists what each
revision changed for implementers. It is informative.

## Draft revision 2

New rules. Points marked **breaking** change something that revision 1 already had.

**For hosts and CMSs**

- Every block and item gets an `_id`. **Breaking:** arrays merge by `_id` when the sender gives
  one, and a block of another type replaces the stored block completely (Core §5.2 and §7).
- A change of weight, an import and a restore set `updated_at`, and a change of weight
  announces `update` (Core §4 and §12.7).
- New hooks `restore`, `purge` and `tag`. A `purge` is repeated until the plugin confirms it
  (Plugin §11).
- `sensitiveFields` can label the page name with `pageName` (Plugin §5.7).
- New routes: `POST /pages/unpublish` (Plugin §10.1), `DELETE /files` with the service action
  `file-delete` (§10.4), `POST /credits/refund` (§10.6), and `POST /pages/delete-batch` and
  `/pages/delete-children` (§9.9). The capability `publish:trigger` now also covers
  withdrawing.
- `GET /pages` can read a whole list with `cursor` and changes with `updated_since` (§9.1).
- The previous secret works for at most ten minutes after a rotation (§7.4).
- **Breaking:** `DELETE /pages/children` takes `parent_id` instead of `parent_page_id`, and a
  `violation` has `plugin_id` and `page_type` instead of `pluginId` and `pageType`.
- The entries of `index.json` hold the window, the parent and the tags (Publish §9).

**For plugins**

- **Breaking:** a publish target answers an operation with a lower revision with
  `409 stale_revision` and `latest`, no longer with `204` (Plugin §12).
- **Breaking:** `publish/remove-tag` sends `id` instead of `tagId` (§12).
- A plugin that keeps content of pages has to subscribe to `purge` and delete what it keeps.
- A plugin reads the stored tenant record again before it refuses a call on a cached one
  (§7.4).
- A new table sums up what each route needs (§4.8).

## Draft revision 1

The first draft with a number. Compared with the drafts before it:

- The documents, the manifest (`protocolDraft`) and `GET /__cms/protocol` (`draft`) state the
  draft revision.
- An instruction such as "Require" or "Never" in a rule is as binding as MUST or MUST NOT.
- The exact form of `start`, `end` and `timezone` is stated (Core §4.2), with new test vectors
  for dates that do not exist and for local times that the clock skips or repeats
  (Publish, Appendix A).
- `POST /pages/duplicate` takes uuids, and its cursor is opaque (Plugin §9.8).
- Creating pages is safe to repeat with a `uuid` (Plugin §15.3).
- The minimal plugin names pages by `uuid` (Plugin, Appendix A).
- The notes on Worker CMS list more points that it does not follow yet (Appendix C of each
  document).
