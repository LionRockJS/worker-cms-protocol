# Changelog

The six protocols share one draft revision, see
[Plugin §16](plugin-protocol.md#16-versioning-and-extension). This page lists what each
revision changed for implementers. It is informative.

## Draft revision 1

Initial draft of version 1. It covers the core data model, publishing, optional features,
plugins and replication, security and privacy, and the conformance tests for each role.

Credit checks F15–F18 cover idempotent plugin wallet adjustments under Plugin §10.6.

H60–H63 cover list filters and lookup responses with and without UUID support.
P29–P31 cover restricted tags and cleanup of published copies.

C18 and H64 cover the limits of page access under Core §11.4, for users and for plugins.

Plugin §8.10 adds the optional capabilities `permit:own-pages` and `permit:approved-reads`: with
an administrator's approval, a plugin's own permissions are enough for its own pages and
files. H65 covers them. Security §4 and Core §11.3 refer to it.

Plugin §8.8 lets a plugin show ordinary personal data to the holder of a signed link, under
a service grant of its own. Before, no public request could reveal it. H66 covers this.
Security §5 refers to it.

Plugin §5.11 adds the optional manifest field `serviceJobs`. An admin can allow, renew and
revoke a listed job, and the host sends its token to the plugin. The host may renew an
unchanged grant by itself. H67 covers it. Security §5 refers to it.

F19 and F20 cover shared-login profiles and plugin pointer indexes (Features §§2.1–2.2).

F21–F23 cover disabled audit review, locale editing and trash (Features §§6 and 10, Core §12.4 and Plugin §9.9).
