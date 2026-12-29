# Narration script

Voice-over for the [five-minute animation](index.html): 13 chapters, 51 lines, 697 words.
[narration.mp3](narration.mp3) is a rough recording made with the macOS voice Daniel, meant as a
placeholder.

- **Timing.** Start each line at its start time, which is when the caption changes. Finish at
  least half a second before the end time, so the next picture has room.
- **Pace.** About 170 words a minute, in a warm and conversational voice. Leave the silence in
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

## Meet the page (0:00 to 0:22)

| Start | End | Narration |
| --- | --- | --- |
| 0:00.0 | 0:05.0 | Meet a page. It announces a party called Spring Gala. |
| 0:05.0 | 0:11.5 | A website never reads the page itself. It shows a snapshot, like a reflection in a mirror. |
| 0:11.5 | 0:16.2 | Plugins want to work on it. Other CMSs want a copy. |
| 0:16.2 | 0:22.0 | The Worker CMS Protocol gives them one set of rules, so they can all work together. |

## What a page is (0:22 to 0:50)

| Start | End | Narration |
| --- | --- | --- |
| 0:22.0 | 0:28.5 | Every page has a UUID. It’s a name that stays the same, everywhere the page goes. |
| 0:28.5 | 0:33.5 | Its content is one JSON object, called a lect. |
| 0:33.5 | 0:41.5 | A field can hold one value, a value per language, a list, or a pointer to another page. |
| 0:41.5 | 0:50.0 | A blueprint says which fields each type of page has. The CMS uses it to build the edit form. |

## Saving a change (0:50 to 1:10)

| Start | End | Narration |
| --- | --- | --- |
| 0:50.0 | 0:55.5 | An editor changes only the date, so only the date is sent. |
| 0:55.5 | 1:02.0 | The CMS merges it in. Everything that wasn’t sent stays just as it was. |
| 1:02.0 | 1:10.0 | List items are matched by their ID. So Mei is removed, and Sam’s change still reaches Sam. |

## The life of a page (1:10 to 1:37)

| Start | End | Narration |
| --- | --- | --- |
| 1:10.0 | 1:15.5 | A page begins as a draft. Nothing is public yet. |
| 1:15.5 | 1:21.0 | Each save can keep a version, so there’s a way back. |
| 1:21.0 | 1:26.5 | Deleting moves it to trash, and takes its public copies down. |
| 1:26.5 | 1:32.0 | Restoring makes it a draft again. It isn’t republished by itself. |
| 1:32.0 | 1:37.0 | Only a purge deletes it for good. |

## Who may do what (1:37 to 1:55)

| Start | End | Narration |
| --- | --- | --- |
| 1:37.0 | 1:41.5 | Every CMS has the same four standard roles. |
| 1:41.5 | 1:49.0 | By default, editors write and publish. Moderators publish but don’t write. Viewers just have an account. |
| 1:49.0 | 1:55.0 | Roles are checked on every request. Take one away, and that access stops. |

## Going public (1:55 to 2:26)

| Start | End | Narration |
| --- | --- | --- |
| 1:55.0 | 2:01.0 | Publishing starts with a snapshot, a copy of the draft at one moment. |
| 2:01.0 | 2:07.0 | Before anything leaves the CMS, private fields are taken out. |
| 2:07.0 | 2:13.5 | Every target gets the same snapshot: a database, files, or a plugin. |
| 2:13.5 | 2:20.0 | If one target fails, the others carry on, and the CMS reports the failure. |
| 2:20.0 | 2:26.0 | Retrying is safe. The operation keeps its ID, so repeats are recognised. |

## On the website (2:26 to 2:45)

| Start | End | Narration |
| --- | --- | --- |
| 2:26.0 | 2:31.0 | A website reads the published copy, never the draft. |
| 2:31.0 | 2:38.0 | A page can have a start and an end, and the site checks both on every read. |
| 2:38.0 | 2:45.0 | Too early or too late, visitors just see “page not found”, as if it didn’t exist. |

## Replies come back (2:45 to 3:03)

| Start | End | Narration |
| --- | --- | --- |
| 2:45.0 | 2:51.5 | Visitors can reply, too. The site adds each answer as a new row in the store. |
| 2:51.5 | 2:57.0 | The CMS picks up that row and makes a draft from it. |
| 2:57.0 | 3:03.0 | Replies are never published, and importing one twice won’t make a second copy. |

## Adding a plugin (3:03 to 3:36)

| Start | End | Narration |
| --- | --- | --- |
| 3:03.0 | 3:09.0 | A plugin is a separate service that adds features to the CMS. |
| 3:09.0 | 3:15.0 | First, it shows a manifest: a list of what it would like to do. |
| 3:15.0 | 3:22.0 | An admin decides on each request, one by one. Asking is never the same as being allowed. |
| 3:22.0 | 3:29.5 | Calls between them are signed with a shared secret. Change one on the way, and it’s refused. |
| 3:29.5 | 3:36.0 | When a page changes, the plugin gets a notice, and reads only what’s approved. |

## Personal data (3:36 to 3:56)

| Start | End | Narration |
| --- | --- | --- |
| 3:36.0 | 3:42.5 | Some fields are about people. A plugin must say which ones, and what kind. |
| 3:42.5 | 3:49.0 | When a plugin reads them, by default it sees stars, not the real value. |
| 3:49.0 | 3:56.0 | Sensitive and health data are never published. Other personal data needs an admin’s approval first. |

## Two CMSs, one page (3:56 to 4:15)

| Start | End | Narration |
| --- | --- | --- |
| 3:56.0 | 4:01.5 | Two CMSs can share a page: one owner, and one private copy. |
| 4:01.5 | 4:07.5 | An edit to the copy goes back with the revision it was based on. |
| 4:07.5 | 4:15.0 | If the owner’s page has moved on, that edit is refused, and the two are compared first. |

## Optional extras (4:15 to 5:04)

| Start | End | Narration |
| --- | --- | --- |
| 4:15.0 | 4:19.0 | Some features are optional. Here are six of them. |
| 4:19.0 | 4:26.0 | Sub-accounts let people share one login. Each has their own PIN and permissions. The login alone isn’t enough. |
| 4:26.0 | 4:33.0 | Media stores uploaded files. Each one gets its own address, and risky file types are refused. |
| 4:33.0 | 4:39.0 | Search finds drafts by their words and tags, but only the pages you may read. |
| 4:39.0 | 4:46.0 | Credits let a CMS charge for what plugins do. If the work fails, the credits go back. |
| 4:46.0 | 4:52.5 | Background work runs later, so nobody waits. Permission is checked again first. |
| 4:52.5 | 4:58.0 | The audit log records who did what, and when. Even admins cannot edit it. |
| 4:58.0 | 5:04.0 | Each CMS chooses its features, and tells plugins what it supports. |

## Come and join in (5:04 to 5:19)

| Start | End | Narration |
| --- | --- | --- |
| 5:04.0 | 5:11.0 | One page, written once, can now be shown, shared and extended by many different tools. |
| 5:11.0 | 5:19.0 | Follow the rules, and your CMS, plugin or website can join in. The full protocol is linked below. |

## 3D version

[3d.html](3d.html) opens with a sheet of paper that turns into the page, so it has its own
recording, [narration-3d.mp3](narration-3d.mp3). Its first line above is replaced by the two
lines below. Every later line is the same and starts 6.5 seconds later. The recording has a soft
thump at 0:05.7, when the paper bursts.

| Start | End | Narration |
| --- | --- | --- |
| 0:00.0 | 0:05.7 | This is a page. It starts as a sheet of paper. But a page can be anything! |
| 0:06.5 | 0:11.5 | This one is a Shiba. It announces a party called Spring Gala. |
