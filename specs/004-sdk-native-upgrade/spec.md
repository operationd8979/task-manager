---
status: done
rev: 3
gate: none
approved_rev: 3
---
# SDK and native library upgrade (round 2)

## Goal

The app runs `@chipmobilesdk/*` releases from two rounds ago. Since then rn-notification
0.10.0 and rn-payment 0.10.0 moved names to their `./advanced` entries, and rn-ads,
rn-payment and rn-local-db widened their peer ranges to admit newer Google Mobile Ads,
react-native-iap and op-sqlite majors. After this feature the app runs the current SDK
releases and those three native majors. Existing installs keep their tasks, reminders,
purchase and ads across the update, and the SDK maintainers get a written record of what the
app was actually forced to change. That record is what each package's `MIGRATING.md` is
written from, so it matters as much as the version numbers.

## User stories

### US-1 The app builds clean on the current SDK releases (P1)

As the app maintainer, I want the app on the current SDK releases with every check green, so
that later work starts from supported versions.

- AC-1.1 Given `package.json`, when read, then it pins rn-ads 0.10.0, rn-i18n 0.4.2,
  rn-local-db 0.7.0, rn-notification 0.10.0, rn-payment 0.10.0 and rn-theme 1.3.2 exactly, and
  rn-i18n-tooling resolves to 0.1.1.
- AC-1.2 Given a clean checkout, when `npm install` runs, then it completes with no peer
  dependency error, and `.claude/skills/sdk-manifest.json` lists every SDK package at its
  installed version.
- AC-1.3 Given the install, when `npm run check:native` runs, then it passes, with no native
  package present but undeclared.
- AC-1.4 Given the source tree, when `npx tsc --noEmit`, `npm run lint` and `npm test` run in
  that order, then all three pass, with no test skipped, deleted or loosened to get there.
- AC-1.5 Given the locale files, when `npm run i18n:sync` runs, then it writes no change.
- AC-1.6 Given the SDK packages only (native libraries unchanged), when the source change is
  reviewed, then the only edits under `src/` are the rn-notification import paths of FR-4.
  Any other edit the upgrade forced is listed in the upgrade record with its cause (US-3).
- AC-1.7 Given the source tree, when `npm run build:apk` runs, then the release configuration
  check it runs passes (002 AC-7.4, AC-7.5), and it produces an APK that installs and starts
  on an Android device.

### US-2 Existing installs survive the update (P1)

As a user who already has the app, I want to install the update over my current version and
find everything as I left it, so that the update is invisible to me.

The baseline is the build from before this feature (FR-6). Each AC installs the new build
**over** a baseline install that holds the stated data, never on a fresh install.

- AC-2.1 Given a baseline install with one-off tasks across several days, a weekly series
  and one edited occurrence, when the new build is installed over it and opened, then every
  task, the series and the edited occurrence read back unchanged, with no error, empty state
  or loading that does not finish.
- AC-2.2 Given a reminder that the baseline scheduled for a time after the update, when that
  time comes with the app closed, then the notification appears exactly once, with its tone
  if the task's reminder is on and silent if it is off, and tapping it opens that task's day
  with the task highlighted (001 US-6).
- AC-2.3 Given Remove ads owned and synced on the baseline, when the new build cold-starts
  online and then offline, with each start screen-recorded, then no frame shows the banner
  area or the "Remove ads" link (002 AC-1.1).
- AC-2.4 Given Remove ads not owned and consent that allows ads, when the timeline shows,
  then the banner fills with a test ad, identified by its "Test Ad" badge (002 AC-2.1,
  AC-7.2).
- AC-2.5 Given a language and a display mode chosen on the baseline, when the new build
  opens, then the same language and display mode apply from the first screen.

### US-3 Upgrade record for the SDK maintainers (P1)

As an SDK maintainer, I want a record of what a real app had to change for each package, so
that `MIGRATING.md` describes the upgrade people actually perform.

- AC-3.1 Given the feature is complete, when the record is read, then it lists every package
  and native library in FR-1 and FR-2 with its from → to version. Each entry gives either the
  changes the app was forced to make (file, what changed, why, and how it surfaced: install,
  type check, test, build or device) or "no change".
- AC-3.2 Given the expectations this feature started from (FR-4 and the "does not break"
  items in A-9), when the record is read, then each one is marked confirmed or refuted by what
  happened, and a refuted one says what broke instead.
- AC-3.3 Given a package whose `MIGRATING.md` describes a step, when the app's experience
  differed (the step was not needed, not enough, or an unlisted step was needed), then the
  record names the package, the step and the difference.
- AC-3.4 Given a check from this spec that was not performed or could not complete, when the
  record is read, then the check is listed as not verified, with the reason. Unverified checks
  are never left out.
- AC-3.5 Given a behaviour change that no type check or test caught (for example, the test
  creative's body text no longer being readable), when it was found, then the record says
  where and how it was found.

### US-4 Ads on Google Mobile Ads library 17 (P2)

As a free user, I want ads to behave exactly as before after the ads library changes major
version, so that the update changes nothing I see.

- AC-4.1 Given react-native-google-mobile-ads 17, Remove ads not owned and consent that
  allows ads, when the timeline shows on a device, then the banner fills with a test ad,
  identified by its "Test Ad" badge, with the "Remove ads" link beside it (002 AC-2.1).
- AC-4.2 Given the same state, when the user creates a third new task, then a full-screen test
  ad appears and closing it returns to the timeline (002 US-8).
- ~~AC-4.3~~ (r3: retired in 006, record "Verification debts": not verifiable while rn-ads has no consent test-device ID; moved to 002's release pass) Given a device forced into a consent region on a fresh install, when the app starts,
  then the consent form appears before any ad request, and Settings → Privacy options reopens
  it (002 AC-6.1, AC-6.4).
- AC-4.4 Given the device offline, when the timeline shows, then the banner area and its link
  collapse with no gap and no error (002 AC-2.8).
- AC-4.5 Given any automated test or written check that asserts on an ad, when it runs, then
  it asserts only on the "Test Ad" badge or on the slot being filled or collapsed, never on
  the creative's body text.

### US-5 Local data on op-sqlite 19 (P2)

As a user, I want my tasks intact after the database library changes major version, so that
nothing I wrote is lost.

- AC-5.1 Given a device whose tasks were written by a build on op-sqlite 17, when the build on
  op-sqlite 19 is installed over it, then every task, series and edited occurrence reads back
  unchanged.
- AC-5.2 Given op-sqlite 19, when a task is created, edited and another deleted, and the app
  is force-stopped and reopened, then all three changes have persisted.
- AC-5.3 Given op-sqlite 19, when the user deletes all data and confirms, then every task,
  series, edited occurrence and scheduled reminder is gone, and still gone after a restart
  (001 FR-054).
- AC-5.4 Given op-sqlite 19, when `npm run build:apk` runs, then it succeeds with no OpenSSL
  version pin or other native dependency override added to the Android build.

### US-6 Remove ads purchase on react-native-iap 17 (P2)

As a user paying to remove ads, I want buying, restoring and pending payments to work after
the store library changes major version. A purchase through react-native-iap 17 has never
completed on any device, so this story is proved only on a real device.

All ACs run a test build from a Play testing track on a physical Android device, signed in
with a licence-tester account (002 AC-7.3).

- AC-6.1 Given the account does not own Remove ads, when the user buys it, then the purchase
  completes without a charge, the screen confirms success, and the banner area disappears
  without a restart (002 AC-3.2).
- AC-6.2 Given the purchase in AC-6.1, when the app is force-stopped and cold-started offline
  with the start screen-recorded, then the status is owned and no frame shows the banner area
  (002 AC-1.1).
- AC-6.3 Given the purchase in AC-6.1, when the app's data is cleared and it is opened online,
  then the status becomes owned without tapping Restore, and tapping Restore afterwards says
  "Purchase restored" (002 AC-4.1, AC-4.2).
- AC-6.4 Given the store purchase flow is open, when the user cancels, then they return to the
  purchase screen with no error, Buy is still available and ads are unchanged (002 AC-3.3).
- AC-6.5 Given the user pays with the slow test card that approves, when they return to the
  app, then the purchase screen shows payment pending and ads continue; when it approves, ads
  disappear in that session (002 AC-5.1, AC-5.3). Given the slow test card that declines,
  then after the next sync the status is not owned and Buy is offered again (002 AC-5.5).
- AC-6.6 Given the purchase is refunded and revoked in the Play Console, when the app next
  cold-starts online after Play has the revoke, then the status is not owned and ads resume;
  foreground returns in the session that saw the purchase keep ads off (002 US-9, FR-3).
- ~~AC-6.7~~ (r3: retired in 006, record "Verification debts": owner's decision of 2026-11-22, no Play billing on the emulator) Given a development build, when the user taps Buy, then no store transaction is
  created and the screen says purchases are disabled in this build (002 AC-7.1).

### US-7 Full device pass on the final build (P3)

As the app maintainer, I want every user-facing feature exercised on the final build, so that
a regression anywhere is found before release, not only on the paths these packages touch.

- ~~AC-7.1~~ (r3: retired in 006, record "Verification debts": owner's decision of 2026-11-22 to take Play vc4 as the reference) Given the final build (all of FR-1 and FR-2), when it is installed over a baseline
  install, then US-2 passes again.
- AC-7.2 Given the final build on a physical Android device, when every P1 story of specs 001,
  002 and 003 is exercised, then each behaves as its spec states.
- AC-7.3 Given reminders scheduled for the future, when the device reboots, and separately
  when its time zone changes, and the app is reopened, then missing or mistimed reminders are
  rescheduled (001 US-6 scenario 10).
- AC-7.4 Given notification permission was denied, when the user grants it in system settings
  and returns to the app, then the disabled-reminders notice clears and future reminders fire
  (001 US-6 scenario 2, US-7 scenario 1).
- AC-7.5 Given a deviation found in the full pass, when it is recorded, then the record says
  whether it also reproduces on the baseline build. A deviation that does not reproduce on the
  baseline blocks done; one that does is recorded as pre-existing and does not.

## Requirements

- FR-1 SDK target versions: rn-ads 0.10.0, rn-i18n 0.4.2, rn-local-db 0.7.0, rn-notification
  0.10.0, rn-payment 0.10.0, rn-theme 1.3.2, rn-i18n-tooling 0.1.1. Pinned in the style each
  dependency already uses.
- FR-2 Native target versions: react-native-google-mobile-ads 17.4.0, react-native-iap
  17.4.1, and @op-engineering/op-sqlite at the newest 19.x that rn-local-db 0.7.0 admits
  (`<20.0.0`).
- FR-3 react-native stays 0.86.2, react stays 19.2.3 and react-native-nitro-modules stays
  within its current range. If a target version turns out to need any of them raised, the
  work stops at that library and the record says why. No upgrade is made to get past it.
- FR-4 The expected source change for rn-notification 0.10.0 is an import-path move of 14
  names to `@chipmobilesdk/rn-notification/advanced`, in
  `src/services/notifications/runtime.ts` (all 14) and
  `src/services/notifications/__tests__/reconcile.test.ts` (`createReconciler`,
  `createToneResolver`). The moved names are `initialize`, `createChannels`,
  `createInteractions`, `createPermissions`, `createSnapshot`, `createMmkvStore`,
  `createPlatformTimeZoneReader`, `createPermissionRefreshStep`, `createReAnchorStep`,
  `createVerifyStep`, `createReconciler`, `createToneResolver` and the types `Interactions`
  and `Permissions`. Every other name, including `PermissionState`, stays on the root entry.
- FR-5 Source changes are limited to what the upgrade forces. There is no refactor, no
  adoption of APIs the new versions offer, and no install workaround (`--force`,
  `--legacy-peer-deps`, `overrides`).
- FR-6 Baseline build: the APK built from `master` at `0715373`, signed with the same key as
  the new build so that the new build installs over it.
- FR-7 Attributable changes: the SDK packages land first and pass US-1 and US-2 on a device
  before any native library changes. The native libraries then change one at a time, each
  passing its own story (US-4, US-5, US-6) before the next. US-7 runs last, on the final build.
- FR-8 Device checks run on a physical Android device. Emulators may be used for extra runs
  but do not count as evidence for US-2, US-6 or US-7.

## Non-goals

- Any React Native, React or nitro-modules upgrade (FR-3).
- Enabling push or adding Firebase. rn-notification 0.9.0's FCM fix makes push possible for
  the first time, and that is a feature of its own.
- Database encryption (SQLCipher build flag and an app-supplied key) — a product decision,
  not a version bump.
- iOS builds and iOS device verification — deferred to the shared iOS test round, as in 003.
- Adopting anything new the releases offer, such as rn-payment `./advanced` tuning or new ad
  formats.

## Assumptions

- A-1 (confirmed 2026-11-21) One feature takes the SDK packages and all three native
  libraries, so a real-device licence-tester purchase is in scope (US-6).
- A-2 (confirmed 2026-11-21) Device verification is the upgrade-in-place check (US-2) plus a
  full pass over every P1 story (US-7), not only the paths the changed packages touch.
- A-3 Taking all three native libraries in one feature keeps the attributability that
  separate features would have given, through staging (FR-7) rather than separate specs.
- A-4 If a native library fails its story and cannot be fixed within FR-5, the feature ships
  with that library at its installed version, which the new SDK ranges still admit, and the
  record says why. This applies above all to react-native-iap 17 (US-6).
- A-5 The upgrade record is `specs/004-sdk-native-upgrade/upgrade-record.md`, summarised in
  the commit message(s) as the phase 6 upgrade (`339b48c`) was.
- A-6 `@chipmobilesdk/rn-core` and other transitive SDK packages follow whatever the
  upgraded packages require. The app imports none of them directly.
- A-7 rn-theme 1.3.2 is a patch. `docs/standards.md` and the Claude Design system are not
  re-synced here; if the patch changes a token, the record notes it and
  `/factory:design-build-system` follows separately.
- A-8 The licence-tester account, a Play testing track and the Play Console refund access
  that US-6 needs are available to the maintainer, as they were for 002 AC-7.3.
- A-9 The raw input's measured "does not break" items are taken as expectations, and US-3
  confirms or refutes each one. They are: rn-payment's 27 moved names are unused by the app;
  `PermissionState` stays on the root; every `./testing` subpath is unchanged; push and FCM
  are unused; no OpenSSL pin is needed (no quick-crypto, no SQLCipher); and no React Native
  upgrade is needed.

## Changelog

- r1 (2026-11-21): created.
- r2 (2026-11-29): AC-6.6 now expects the revoke at the next cold start, as 002 US-9 and FR-3
  require; it said the next foreground return, which contradicted the requirement it cites.
- r3 (2026-12-12): retired AC-4.3, AC-6.7 and AC-7.1, as spec 006's record already did (its
  "Verification debts" table gives each reason). Their evidence lines in the plan stay as history.
