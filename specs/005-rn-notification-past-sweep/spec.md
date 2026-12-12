---
status: done
rev: 4
gate: none
approved_rev: 4
---
# rn-notification 0.11.0: the past-entry sweep

## Goal

On 2026-11-29 a phone running this app moved from `Asia/Kolkata` to
`Asia/Ho_Chi_Minh`. Re-anchoring moved a wall-clock reminder to an instant 1h20m behind the
clock, the platform refused the trigger, and the throw failed the whole maintenance cycle on
every run until that entry's own alarm fired, leaving the rest of the schedule at the old
zone's instants. The app shipped a workaround the same day; `@chipmobilesdk/rn-notification`
0.11.0 removes the cause by cancelling a passed entry instead of throwing. After this feature
the app runs 0.11.0, the defect is proved gone on a real phone, the app's own comments and
error log tell the truth about the new behaviour, and the SDK maintainers get a record of what
this app was forced to change — including where the package's `MIGRATING.md` describes a knob
this app cannot use.

## User stories

### US-1 The app runs on 0.11.0 with every check green (P1)

As the app maintainer, I want the app on rn-notification 0.11.0 with every gate green, so that
the fix is in the build and nothing else moved with it.

- AC-1.1 Given `package.json`, when read, then `@chipmobilesdk/rn-notification` is pinned
  exactly to 0.11.0, and rn-ads 0.10.1, rn-i18n 0.4.3, rn-local-db 0.7.1, rn-payment 0.10.1
  and rn-theme 1.3.3 are unchanged.
- AC-1.2 Given a clean checkout, when `npm install` runs with no install flag or `overrides`
  entry, then it completes with no peer dependency error, and
  `.claude/skills/sdk-manifest.json` lists rn-notification at 0.11.0.
- AC-1.3 Given the install, when `npm run check:native` runs, then it passes.
- AC-1.4 Given the source tree, when `npx tsc --noEmit`, `npm run lint` and `npm test` run in
  that order, then all three pass, with no test skipped, deleted or loosened to get there.
- AC-1.5 Given the diff of this feature, when reviewed, then the only production-code changes
  under `src/` are the comment corrections of US-5 and the explicit `cancelPast` of FR-3, and
  the only other changes under `src/` are the test files the ACs of this spec require (AC-2.4,
  AC-4.1, AC-4.3, AC-4.4, AC-4.5). Any other edit the upgrade forced is listed in the record
  (US-3) with its cause and how it surfaced: install, type check, lint, test or device.
- AC-1.6 Given the source tree, when `npm run build:apk` runs in the release configuration
  with a `TM_VERSION_CODE` above the current Play build, then its release configuration check
  passes and it produces an APK that installs on a physical Android device and starts (FR-7).

### US-2 A reminder left in the past no longer breaks reminder sync (P1)

As a user whose phone changed time zone, I want the rest of my reminders to keep arriving at
the local times I set, so that one unreachable reading does not silence the schedule.

AC-2.1 to AC-2.3 run on a physical Android device (FR-7), reproducing the vc6/vc7 case: set a
reminder for a local time, then move the device zone east far enough that the reading falls
behind the clock.

- AC-2.1 Given a pending wall-clock reminder whose instant is now more than 60s behind the
  device clock, when the app is reopened, then the maintenance pass completes without
  throwing, no notification is delivered for that passed reading, and no error row is written
  for it.
- AC-2.2 Given that pass has finished, when the pending set is read back, then every other
  reminder in the desired set is scheduled at its intended local time in the new zone.
- AC-2.3 Given AC-2.1 has happened, when the app is force-stopped and cold-started, then the
  start completes, the reminder pass runs to completion, and a reminder whose local time is
  still ahead arrives at that local time.
- AC-2.4 Given the app's reminder-sync seam with its existing fakes, when a maintenance pass
  reports a passed entry cancelled, then the reconcile still runs in that same pass and the
  desired set is rebuilt from the app's data — asserted by an automated test.
- AC-2.5 Given a reminder whose local time passed while the app was closed, when the app is
  opened, then no notification is delivered for it, no catch-up notification is delivered, and
  nothing in the UI reports it as missed (FR-8).

### US-3 Upgrade record for the SDK maintainers (P1)

As an SDK maintainer, I want a record of what a real app had to change for 0.11.0, so that
`MIGRATING.md` describes the upgrade people actually perform.

- AC-3.1 Given the feature is complete, when the record is read, then it gives the version
  delta 0.10.1 → 0.11.0 and, for each file the app changed, what changed, why, and how it
  surfaced; a layer that needed no change is stated as "no change" rather than left out.
- AC-3.2 Given the expectations this feature started from (Assumptions A-3 to A-7), when the
  record is read, then each is marked confirmed or refuted by what happened, and a refuted one
  says what happened instead.
- AC-3.3 Given `MIGRATING.md` for 0.10.1 → 0.11.0 tells the reader to pass
  `cancelPastEntries: false` to `createNotifications`, when the record is read, then it states
  that this app never calls `createNotifications`, that the flag is therefore inert for it, and
  which knob the advanced assembly uses instead.
- AC-3.4 Given the device pass of US-2, when the record is read, then it carries a `TZ-PAST`
  entry with the build's version code, the device, the two zones used, and the outcome of
  AC-2.1, AC-2.2 and AC-2.3.
- AC-3.5 Given a check from this spec that was not performed or could not complete, when the
  record is read, then it is listed as not verified with the reason. Unverified checks are
  never left out.

### US-4 The error log reflects what 0.11.0 reports (P2)

As the maintainer reading the app's error log, I want it to hold the failures and nothing else,
so that a row in it still means something went wrong.

AC-4.1, AC-4.3, AC-4.4 and AC-4.5 are asserted at the app's diagnostic-sink seam with a fake
error log. None of them needs a device.

- AC-4.1 Given a maintenance pass that re-anchors successfully on 0.11.0, when the error log is
  read, then it holds no row for the re-anchor itself.
- AC-4.2 Given a device whose log was written by the current Play build (0.10.1) after at least
  one zone change, when that log can be read before the upgrade, then whether it holds a row
  per successful re-anchor is recorded in the upgrade record, confirming or refuting A-4. Given
  the log cannot be read off that build, then A-4 is listed as not verified with that reason
  (AC-3.5), and no other check in this feature waits on it.
- AC-4.3 Given a maintenance pass that cancels a passed entry, when the error log is read, then
  the cancellation wrote no row.
- AC-4.4 Given a passed entry the platform could not cancel, when the pass finishes, then the
  error log holds exactly one row for it, carrying the package's failure code and the reminder
  sink's operation, and the reconcile in that same pass still ran. The entry identifier and the
  cause stay in the SDK event and are not written to the log (FR-10).
- AC-4.5 Given a cycle in which the re-anchor step swept an entry the last reconcile had
  registered, when the verify step runs later in that same cycle, then any pending-set
  discrepancy it reports writes no error row, and after the reconcile in that pass the pending
  set agrees with the desired set.

### US-5 Reminder sync reads as 0.11.0's behaviour (P2)

As the next person to touch reminder sync, I want the comments there to describe the version
that is installed, so that I am not warned about a trap that no longer exists or promised a
guarantee that no longer holds.

- AC-5.1 Given `src/services/notifications/runtime.ts`, when the `runMaintenance` contract is
  read, then it no longer claims maintenance can never cancel a reminder reconciliation
  created, and it names the one case in which maintenance does cancel one.
- AC-5.2 Given `src/services/notifications/sync.ts`, when its header comment is read, then the
  2026-11-29 defect reads as history — dated, and naming the version that removed the cause —
  not as current behaviour.
- AC-5.3 Given the same file, when `syncReminders` is read, then maintenance is still in its
  own `try` with the reconcile running regardless, and the comment gives the reason that holds
  independently of that defect: a maintenance failure must never cost the reconcile.

## Requirements

- FR-1 Target version: `@chipmobilesdk/rn-notification` 0.11.0, pinned exactly, in the style
  the dependency already uses. It is the only dependency this feature changes.
- FR-2 The feature does not start until 0.11.0 is published on npm. No `file:`, `link:`,
  tarball or git install of the package, and no local build of it, is used at any point.
- FR-3 (confirmed 2026-12-05) The sweep stays on: the app keeps the package's default of
  cancelling a passed entry, and passes that choice explicitly at the re-anchor step's call
  site so it is visible there.
- FR-4 (confirmed 2026-12-05) The app does not read `MaintenanceResult.needsRepair`. An entry
  that could not be cancelled is repaired by the reconcile that runs unconditionally in the
  same pass (AC-4.4).
- FR-5 Reminder sync keeps isolating maintenance from the reconcile (AC-5.3). This holds
  whatever the installed package version does.
- FR-6 Source changes are limited to what AC-1.5 lists. No refactor, no adoption of other APIs
  the release offers, no change to the desired-set logic, and no install workaround.
- FR-7 Device checks run on a physical Android device, on a release-configuration APK with a
  `TM_VERSION_CODE` above the current Play build. An emulator may be used for extra runs but
  is not evidence for US-2. The device pass is a release gate: the feature is not `done` until
  AC-2.1, AC-2.2 and AC-2.3 pass on a phone. Uploading the build to Play is not part of this
  feature, and neither is proving the update in place (A-9): how the build reaches the device
  is left open, so long as the code under test is the release configuration of this upgrade.
- FR-8 A reminder whose local time passed while the app was closed disappears silently: the
  package delivers nothing for it, and the app adds no catch-up notification, no missed marker
  and no UI of its own. Whether it returns is decided by the desired set alone, unchanged.
- FR-9 The record of US-3 is `specs/005-rn-notification-past-sweep/upgrade-record.md`,
  following the shape of `specs/004-sdk-native-upgrade/upgrade-record.md`.
- FR-10 The diagnostic sink keeps recording a code and an operation and nothing else. No field
  is added to the error log, and no entry identifier or cause is passed through it for the new
  codes.

## Non-goals

- Any other SDK package, native library, React Native or React version; all are current.
- Any new reminder feature, UI change or change to the desired-set logic.
- Adopting `createNotifications` in place of the app's advanced assembly.
- Reworking the diagnostics sink beyond what the new codes require.
- Fixing the package's `MIGRATING.md` from here. The gap is recorded (AC-3.3); a PR to the SDK
  repo is separate work.
- Enabling push or FCM.
- Uploading a build to Play or releasing on any Play track (FR-7).

## Assumptions

- A-1 (confirmed 2026-12-05) A reminder whose local time passed while the app was closed
  disappears silently; the app does not surface it as missed (FR-8).
- A-2 (confirmed 2026-12-05) The device pass is a release gate, not something folded into a
  later Play build (FR-7).
- A-3 Changing the pin and installing costs no source edit for the type checker or the tests:
  the app never constructs a `MaintenanceResult`, its reminder-sync port types maintenance as
  returning `unknown`, and it has no exhaustive switch over the diagnostic codes. US-3 confirms
  or refutes this.
- A-4 On 0.10.1 the app has been writing an error-log row for every successful re-anchor since
  0.4.0, because the code was emitted through a cast and was not in the package's non-failure
  set. Reasoned from both versions' source, not observed on a device. AC-4.2 settles it if that
  build's log can be read; otherwise it stays unverified and nothing depends on it.
- A-5 A swept entry makes the verify step report a pending-set discrepancy in the same cycle,
  which the app's sink already swallows as a non-failure (AC-4.5). Reasoned from source.
- A-6 `cancelPastEntries` on `createNotifications` is inert for this app, and the advanced
  path's equivalent is the re-anchor step's own `cancelPast` dependency (AC-3.3).
- A-7 Re-running `npm install` re-stamps `.claude/skills/sdk-rn-notification/` to 0.11.0. That
  churn is generated output, not an edit, and is not counted against AC-1.5.
- A-8 Whether an emulator can change zones convincingly enough for AC-2.3 is unknown; the
  phone is the evidence that counts (FR-7).
- A-9 (confirmed 2026-12-05) A locally built APK cannot be installed over a copy that came
  from Play, because Play App Signing re-signs it with a key the build cannot reproduce.
  Upgrade in place is therefore unprovable from a local build and is out of scope here; it
  belongs to whatever release goes through a Play track. The earlier wording of FR-7 and
  AC-1.6 assumed otherwise.

## Clarifications

- 2026-12-05 Q: What does the error-log row for a failed past-entry cancellation carry? →
  A: the code and the operation only; the sink is unchanged (AC-4.4, FR-10).
- 2026-12-05 Q: How are the error-log claims of US-4 verified, given no UI reads the log? →
  A: at the app's diagnostic-sink seam with a fake error log; reading the 0.10.1 build's own
  log is best effort and becomes a "not verified" entry when it cannot be read (US-4 lead-in,
  AC-4.2).
- 2026-12-05 Q: Does the app read `MaintenanceResult.needsRepair`? → A: no; the unconditional
  reconcile repairs it (FR-4 confirmed).
- 2026-12-05 Q: Is `cancelPast` passed explicitly at the re-anchor call site? → A: yes, so the
  choice is visible there (FR-3 confirmed).
- 2026-12-05 Q: Does AC-1.5's closed list of `src/` changes admit the test files US-4 needs?
  → A: yes; it separates production-code edits from the tests the ACs require (AC-1.5).
- 2026-12-05 Q: Which build carries the device pass, and is a Play upload in scope? → A: a
  release-configuration APK at vc8 installed over the Play build; no Play upload (FR-7,
  AC-1.6, Non-goals).
- 2026-12-05 Q: The device's copy came from Play, so no local APK can install over it — drop
  that clause? → A: yes; FR-7 and AC-1.6 no longer require the update in place, and A-9
  records why it cannot be proven locally.

## Changelog

- r1 (2026-12-05): created.
- r2 (2026-12-05): clarified FR-3, FR-4, FR-7, AC-1.6, AC-4.2, AC-4.4; added FR-10 and the
  sink-seam lead-in to US-4; added the Play-upload non-goal.
- r3 (2026-12-05): AC-1.5 now separates production-code edits from the test files AC-2.4 and
  AC-4.1 to AC-4.5 require, and cites the record as US-3 (it said US-4).
- r4 (2026-12-05): FR-7 and AC-1.6 drop "installed over the current Play build" and the fixed
  vc8, which Play App Signing makes unprovable from a local build; added A-9 with the reason.
