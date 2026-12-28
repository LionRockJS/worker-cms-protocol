# Changelog

The six protocols share one draft revision, see
[Plugin §16](plugin-protocol.md#16-versioning-and-extension). This page lists what each
revision changed for implementers. It is informative.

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
