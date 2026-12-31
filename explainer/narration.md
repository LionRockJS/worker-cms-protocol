# Narration script

Voice-over for the [five-minute animation](index.html): 14 chapters, 73 lines, 891 words.
[narration.mp3](narration.mp3) is a rough recording made with the macOS voice Daniel, meant as a
placeholder.

- **Timing.** Start each line at its start time, which is when the caption changes. Finish at
  least a third of a second before the end time, so the next picture has room.
- **Pace.** About 185 words a minute, in a brisk, warm and conversational voice. Leave the silence in
  short lines. Do not stretch them to fill the slot.
- **Wording.** The lines follow the captions but do not repeat them word for word.
- **If a caption time changes** in `index.html`, change it here too and record the track
  again.

| Written | Say |
| --- | --- |
| CMS, CMSs | C-M-S, C-M-Ses |
| UUID | U-U-I-D |
| ID | I-D |
| JSON | JAY-son |
| lect | rhymes with "elect" |

## Meet the page (0:00 to 0:17.5)

| Start | End | Narration |
| --- | --- | --- |
| 0:00.0 | 0:03.7 | Meet a page. It announces a party: Spring Gala. |
| 0:03.7 | 0:09.4 | A website never reads the page itself. It shows a snapshot, like a reflection in a mirror. |
| 0:09.4 | 0:13.3 | Plugins want to work on it. Other CMSs want a copy. |
| 0:13.3 | 0:17.5 | The Worker CMS Protocol gives them one set of rules. |

## What a page is (0:17.5 to 0:55.7)

| Start | End | Narration |
| --- | --- | --- |
| 0:17.5 | 0:22.2 | Every page has a UUID, a name that never changes. |
| 0:22.2 | 0:27.2 | Each database also gives it an ID for internal use. That one can differ. |
| 0:27.2 | 0:30.8 | Its content is one JSON object, called a lect. |
| 0:30.8 | 0:36.6 | A field can hold one value, one per language, a list, or a pointer to another page. |
| 0:36.6 | 0:41.1 | A blueprint lists the fields of each page type, and builds the edit form. |
| 0:41.1 | 0:46.5 | Blocks are flexible. Add them to a single page, to extend it beyond its blueprint. |
| 0:46.5 | 0:50.7 | No translation? Readers get the default language. |
| 0:50.7 | 0:55.7 | Tags group pages, and a parent page keeps its children together. |

## Saving a change (0:55.7 to 1:10.2)

| Start | End | Narration |
| --- | --- | --- |
| 0:55.7 | 0:59.7 | Change only the date, and only the date is sent. |
| 0:59.7 | 1:04.4 | The CMS merges it in. Everything else stays as it was. |
| 1:04.4 | 1:10.2 | List items match by ID. Mei is removed, and Sam’s change still reaches Sam. |

## The life of a page (1:10.2 to 1:41.4)

| Start | End | Narration |
| --- | --- | --- |
| 1:10.2 | 1:14.2 | A page starts as a draft. Nothing is public yet. |
| 1:14.2 | 1:18.2 | Each save can keep a version, so you can go back. |
| 1:18.2 | 1:22.4 | Deleting moves it to trash, and takes its public copies down. |
| 1:22.4 | 1:26.4 | Restoring makes it a draft again. It isn’t republished. |
| 1:26.4 | 1:30.0 | Only a purge deletes it for good. |
| 1:30.0 | 1:35.0 | A plugin can only ask the CMS to delete a page. That moves it to trash. |
| 1:35.0 | 1:41.4 | After a purge, plugins must delete anything they kept, unless the law forbids it. |

## Who may do what (1:41.4 to 2:05.6)

| Start | End | Narration |
| --- | --- | --- |
| 1:41.4 | 1:44.7 | Every CMS has the same four standard roles. |
| 1:44.7 | 1:50.9 | By default, editors write and publish, moderators don’t write, and viewers just have an account. |
| 1:50.9 | 1:55.6 | Roles are checked on every request. Take one away, and access stops. |
| 1:55.6 | 2:00.6 | One page can be limited to certain people. Nobody else can even find it. |
| 2:00.6 | 2:05.6 | You can’t grant a permission you don’t have. And the last admin stays an admin. |

## Going public (2:05.6 to 2:38.7)

| Start | End | Narration |
| --- | --- | --- |
| 2:05.6 | 2:09.9 | Publishing starts with a snapshot of the draft. |
| 2:09.9 | 2:14.2 | Private fields are removed before it leaves the CMS. |
| 2:14.2 | 2:19.7 | Every target gets the same snapshot: a database, files, or a plugin. |
| 2:19.7 | 2:24.4 | If one fails, the others carry on, and the CMS tells you. |
| 2:24.4 | 2:28.7 | Retrying is safe. The same ID means repeats are recognised. |
| 2:28.7 | 2:33.7 | Saving isn’t publishing. The public copy waits until you publish again. |
| 2:33.7 | 2:38.7 | Take a page down, and the CMS keeps trying until every copy is gone. |

## On the website (2:38.7 to 2:52.3)

| Start | End | Narration |
| --- | --- | --- |
| 2:38.7 | 2:42.3 | A website reads the published copy, never the draft. |
| 2:42.3 | 2:47.3 | A page can have a start and an end, checked on every read. |
| 2:47.3 | 2:52.3 | Too early or too late, it looks as if the page doesn’t exist. |

## Replies come back (2:52.3 to 3:05.3)

| Start | End | Narration |
| --- | --- | --- |
| 2:52.3 | 2:57.0 | Visitors can reply. Each answer becomes a new row in the store. |
| 2:57.0 | 3:01.0 | The CMS picks it up, and makes a draft. |
| 3:01.0 | 3:05.3 | Replies are never published, and never imported twice. |

## Adding a plugin (3:05.3 to 3:41.4)

| Start | End | Narration |
| --- | --- | --- |
| 3:05.3 | 3:09.6 | A plugin is a separate service that adds features. |
| 3:09.6 | 3:13.9 | First, it shows a manifest: what it would like to do. |
| 3:13.9 | 3:18.9 | An admin decides on each request. Asking isn’t the same as being allowed. |
| 3:18.9 | 3:24.3 | Calls are signed with a shared secret. If one is changed on the way, it’s refused. |
| 3:24.3 | 3:29.3 | When a page changes, the plugin gets a notice, and reads only what’s approved. |
| 3:29.3 | 3:35.8 | With approval, people who only use the plugin can edit its pages, but not open the CMS’s drafts. |
| 3:35.8 | 3:41.4 | It can also work while nobody’s signed in. An admin allows each job, and can stop it. |

## Keeping plugins in check (3:41.4 to 4:04.6)

| Start | End | Narration |
| --- | --- | --- |
| 3:41.4 | 3:47.4 | A plugin can’t approve itself. Big changes need a real admin, who may have to sign in again. |
| 3:47.4 | 3:53.3 | Its screens stay in an isolated frame until an admin trusts them. Only approved scripts run. |
| 3:53.3 | 3:58.5 | Remove a plugin, and its access ends. Its pages and their privacy rules stay. |
| 3:58.5 | 4:04.6 | One plugin can serve many CMSs. Each has its own secret, and its data stays apart. |

## Personal data (4:04.6 to 4:31.7)

| Start | End | Narration |
| --- | --- | --- |
| 4:04.6 | 4:10.0 | Some fields are about people. A plugin must say which, and what kind. |
| 4:10.0 | 4:14.7 | By default, plugins see stars, not the real value. |
| 4:14.7 | 4:19.7 | Sensitive and health data are never published. The rest needs an admin’s approval. |
| 4:19.7 | 4:25.8 | With approval, a signed link can show ordinary personal data from one page, until it expires. |
| 4:25.8 | 4:31.7 | Searching can’t reveal a hidden value. A plugin may only look up one exact email, if approved. |

## Two CMSs, one page (4:31.7 to 4:51.8)

| Start | End | Narration |
| --- | --- | --- |
| 4:31.7 | 4:36.6 | Two CMSs can share a page: one owner, one private copy. |
| 4:36.6 | 4:40.9 | An edit to the copy goes back with the revision it was based on. |
| 4:40.9 | 4:46.3 | If the owner’s page has moved on, it’s refused, and the two are compared. |
| 4:46.3 | 4:51.8 | CMSs can also form a chain. Pages flow down, and replies flow back up. |

## Optional extras (4:51.8 to 5:43.7)

| Start | End | Narration |
| --- | --- | --- |
| 4:51.8 | 4:55.4 | Some features are optional. Here are nine. |
| 4:55.4 | 5:00.4 | Sub-accounts share one login, but each person has their own PIN and permissions. |
| 5:00.4 | 5:05.4 | Media stores your files, and refuses risky types. |
| 5:05.4 | 5:09.7 | Search finds drafts, but only the ones you may read. |
| 5:09.7 | 5:14.7 | Credits pay for what plugins do. If the work fails, they go back. |
| 5:14.7 | 5:19.4 | Background work runs later, after checking permission again. |
| 5:19.4 | 5:23.6 | The audit log records who did what. Even admins can’t edit it. |
| 5:23.6 | 5:28.6 | People can edit together, and see who’s in which field. |
| 5:28.6 | 5:33.6 | An admin can set limits, like five hundred guests per event. |
| 5:33.6 | 5:39.0 | Settings can move to another CMS, but never pages, users or secrets. |
| 5:39.0 | 5:43.7 | Each CMS chooses its features, and tells plugins what it supports. |

## Come and join in (5:43.7 to 5:56.8)

| Start | End | Narration |
| --- | --- | --- |
| 5:43.7 | 5:49.4 | One page, written once, can now be shown, shared and extended by many tools. |
| 5:49.4 | 5:56.8 | Follow the rules, and your CMS, plugin or website can join in. The full protocol is linked below. |

## 3D version

[3d.html](3d.html) opens with a sheet of paper that turns into the page, so it has its own
recording, [narration-3d.mp3](narration-3d.mp3). Its first line above is replaced by the two
lines below. Every later line is the same and starts 6.5 seconds later. The recording has a soft
thump at 0:05.7, when the paper bursts.

| Start | End | Narration |
| --- | --- | --- |
| 0:00.0 | 0:05.7 | This is a page. It starts as a sheet of paper. But a page can be anything! |
| 0:06.5 | 0:11.5 | This one is a Shiba. It announces a party called Spring Gala. |
