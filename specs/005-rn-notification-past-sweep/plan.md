---
rev: 3
spec_rev: 4
design_rev: none
gate: none
approved_rev: 3
---
# Plan: rn-notification 0.11.0: the past-entry sweep

## Context

- **Design**: none — no UI changes in scope (spec FR-8, Non-goals).
- The app assembles the SDK by hand, not through `createNotifications`:
  `src/services/notifications/runtime.ts` calls `initialize({ tones, eventSink: sink }, …)`
  and registers the re-anchor, verify and permission-refresh steps itself. That is why
  `MIGRATING.md`'s `cancelPastEntries` is inert here (spec AC-3.3, A-6).
- The diagnostic filter is a module-level `sink` in `runtime.ts`: it drops any code the
  package's own `isNonFailure` accepts, except `REPEAT_STOP_HANDLER_MISSING`, and forwards
  the rest to a sink the provider installs with `setNotificationDiagnosticSink`.
  `src/app/providers/ReminderProvider.tsx` installs one that calls
  `errorLog.report({ code, operation: 'reminder.sdk' })`.
- `ErrorLogInput` (`src/services/logging/errorLog.ts`) carries `code`, `operation` and an
  optional `recordId` — there is no field for a cause, and no UI reads `errorLog.recent()`.
  This is what spec FR-10 and the US-4 lead-in are built on.
- `src/services/notifications/sync.ts` already isolates maintenance from the reconcile, with
  its own `try` and a `report` call; `__tests__/sync.test.ts` pins that ordering with a fake
  service whose `runMaintenance` returns `Promise<unknown>`, so no fake has to grow the two
  new `MaintenanceResult` fields.
- `__tests__/reconcile.test.ts` runs against the **real** SDK reconciler, and
  `jest.config.js` transpiles `@chipmobilesdk/*` rather than mocking it. So a test can
  import the package's real `DIAGNOSTIC_CODES` and `isNonFailure`.
- Checks are `npx tsc --noEmit`, `npm run lint`, `npm test` (`docs/standards.md`); the app
  has no `typecheck` script. Release builds come from `npm run build:apk`, which takes
  `TM_VERSION_CODE` (currently vc7 on Play).

## Approach

Move the pin, then prove the four runtime behaviours at the two seams the app actually owns:
the diagnostic sink and the reminder-sync pass. Nothing is extracted or refactored to make
that possible — the sink is reached through the event sink the app hands to `initialize`, with
the package's root entry left unmocked so the real `isNonFailure` of 0.11.0 decides every
assertion. The evidence that disappears on upgrade (the 0.10.1 error log) is collected before
the pin moves. The device pass closes it, on an APK at vc8 installed over the Play build.

- D-1 US-4 is tested through the event sink captured from a mocked
  `@chipmobilesdk/rn-notification/advanced` (and a mocked `./engine`), with the root entry
  real — over extracting the filter into its own module, which would add production code that
  spec AC-1.5 does not admit, and over asserting on `isNonFailure` alone, which would pin the
  package's table without pinning the app's forwarding.
- D-2 The re-anchor step's sweep flag is read from the synced
  `.claude/skills/sdk-rn-notification/` and the installed README of 0.11.0, never from
  `node_modules` source (`AGENTS.md` rule 1). If 0.11.0 names it other than `cancelPast`, the
  call site follows the package and the record notes the difference against spec A-6.
- D-3 The 0.10.1 baseline log is read in SL-1, before the pin moves — after the upgrade that
  evidence for spec A-4 no longer exists on any device.
- D-4 No test is added for `needsRepair` (spec FR-4): what the repair relies on is "the
  reconcile runs regardless", which `sync.test.ts` already pins and SL-4 extends.
- D-5 (settled in spec r3) AC-1.5 separates production-code edits from the test files the ACs
  require, so SL-4's `diagnostics.test.ts` and the added `sync.test.ts` cases are admitted by
  the spec rather than read into a list that did not mention them.

## Changes

- `package.json` — change: `@chipmobilesdk/rn-notification` 0.10.1 → 0.11.0. No other
  dependency moves (FR-1).
- `package-lock.json` — change: the install's own output.
- `.claude/skills/sdk-rn-notification/`, `.claude/skills/sdk-manifest.json` — change:
  re-stamped by `postinstall`. Generated, not an edit (A-7).
- `src/services/notifications/runtime.ts` — change: pass the sweep flag explicitly where the
  re-anchor step is registered (FR-3); correct the `runMaintenance` contract comment so it no
  longer promises that maintenance can never cancel a reminder (AC-5.1).
- `src/services/notifications/sync.ts` — change: rewrite the 2026-11-29 paragraph as history,
  naming 0.11.0 as what removed the cause, and state the isolation's standing reason
  (AC-5.2, AC-5.3). No behaviour change.
- `src/services/notifications/__tests__/sync.test.ts` — change: add the swept-entry pass
  (AC-2.4) and the pass that emitted a discrepancy (AC-4.5, second half).
- `src/services/notifications/__tests__/diagnostics.test.ts` — add: which diagnostic codes
  reach the app's log on 0.11.0 (AC-4.1, AC-4.3, AC-4.4, AC-4.5 first half, FR-10).
- `specs/005-rn-notification-past-sweep/upgrade-record.md` — add: the record of US-3 (FR-9).

No change to `src/services/logging/errorLog.ts`, `src/app/providers/ReminderProvider.tsx`,
the desired-set logic or the diagnostics wiring (FR-10, Non-goals).

## Standards

- **VIII (no magic strings)**: every code in the new tests comes from the package's exported
  `DIAGNOSTIC_CODES`, never a string literal, so a renamed code fails the type check instead
  of passing a test that asserts nothing.
- **VIII (no `any`)**: the diagnostics test fakes the `/advanced` factories; each fake is
  typed against the package's exported types or `unknown` with narrowing, as
  `sync.test.ts:32` already does for `ReconcileResult`.
- **IV (no silent catch)**: the maintenance `catch` in `sync.ts` keeps reporting through
  `deps.report`; this plan only rewrites its comment (FR-5).
- **VII (lifecycle)**: the provider still clears the diagnostic sink on unmount. The
  diagnostics test must restore the module-level sink with
  `setNotificationDiagnosticSink(null)` after each case, or it leaks into the next.
- Not at risk, so not restated: the theming, accessibility, list and form rules — this
  feature renders nothing.

## Slices

- [x] SL-1 Baseline captured before the phone is updated — the npm gate passed (0.11.0 on
  npm); the 0.10.1 log proved unreadable (release build, `run-as` refused) and the Play copy
  holding it is gone, so A-4 is recorded as not verified — AC-4.2's second branch — covers AC-4.2, FR-2, A-4 —
  verify: `npm view @chipmobilesdk/rn-notification version` reports 0.11.0 (stop here if it
  does not, FR-2); the error log of the installed vc7 build is read on a device **before vc8
  is installed over it in SL-5**, and `upgrade-record.md` holds either the re-anchor row count
  or a "not verified" line with the reason it could not be read.
- [x] SL-2 The pin moves and nothing else does — covers US-1, AC-1.1, AC-1.2, AC-1.3, AC-1.4,
  FR-1, FR-6, A-3, A-7 — verify: `npm install` with no flag and no `overrides`;
  `.claude/skills/sdk-manifest.json` shows rn-notification 0.11.0; `npm run check:native`;
  `npx tsc --noEmit`, `npm run lint`, `npm test` all pass with **no** edit under `src/`, and
  `git diff --stat` proves it. Whatever the type checker said goes to the record.
- [x] SL-3 The sweep is visible at the call site and the comments are true — covers FR-3,
  FR-5, AC-1.5, AC-5.1, AC-5.2, AC-5.3, A-6 — verify: the flag's name is quoted from the
  synced skill or installed README (D-2); `npx tsc --noEmit`, `npm run lint`,
  `npm test -- src/services/notifications`; `git diff src/` shows only the flag and the two
  comments, and neither false statement survives.
- [x] SL-4 The four runtime behaviours pinned at the app's seams — covers AC-2.4, AC-4.1,
  AC-4.3, AC-4.4, AC-4.5, FR-4, FR-10, A-5 — verify:
  `npm test -- src/services/notifications` with the new `diagnostics.test.ts` and the two
  added `sync.test.ts` cases green; each new case fails when its expectation is inverted
  (a successful re-anchor asserted *into* the log, a failed cancellation asserted out of it),
  so none of them is vacuous.
- [x] SL-5 Device pass on vc9 — covers US-2, AC-1.6, AC-2.1, AC-2.2, AC-2.3, AC-2.5, AC-3.4,
  FR-7, FR-8, A-8 — verify: `npm run build:apk` with `TM_VERSION_CODE=8` passes its release
  check; the APK installs over vc7 on a physical Android phone; a reminder set for a local
  time, the zone moved east until that reading is behind the clock, the app reopened — no
  notification for the passed reading, no error row for it, later reminders at their intended
  local times, and the next cold start completes. Each of (a), (b), (c) recorded as observed.
- [x] SL-6 The record closes — covers US-3, AC-3.1, AC-3.2, AC-3.3, AC-3.5, FR-9 —
  verify: `upgrade-record.md` carries the version delta, what the type checker said, the
  `MIGRATING.md` disagreement of AC-3.3, the `TZ-PAST` device entry, every one of A-3 to A-8
  marked confirmed or refuted, and a "Not verified" section that lists anything SL-1 or SL-5
  could not complete.

## Verification

- Fast (per slice): `npx tsc --noEmit` · `npm run lint` ·
  `npm test -- src/services/notifications`
- Full (before done): `npx tsc --noEmit` · `npm run lint` · `npm test` ·
  `npm run check:native` · `npm run build:apk` with `TM_VERSION_CODE=8`
- Device (SL-5, release gate per FR-7): physical Android phone, vc8 over vc7, two zones.
- Evidence:
  - AC-1.1 — `package.json` pins rn-notification 0.11.0; the other five SDK pins untouched
    (`git diff package.json`) ✓
  - AC-1.2 — `npm install`: "changed 1 package", no `ERESOLVE`, no peer warning, no flag;
    `sdk-manifest.json` reports 0.11.0 ✓
  - AC-1.3 — `npm run check:native`: 49 declared, 0 missing ✓
  - AC-1.4 — `npx tsc --noEmit`, `npm run lint`, `npm test` (50 suites, 451 tests) all green,
    nothing skipped or loosened ✓
  - AC-1.5 — right after the pin, `git diff --name-only -- src/` was empty; the final `src/`
    diff is `runtime.ts` (+13/-1), `sync.ts` (+28/-12 comments) and the two test files ✓
  - AC-1.6 — **partly met**: the release config check passed and `build:apk` (production,
    `TM_VERSION_CODE` 9) produced a valid APK (`versionCode='9'`, 1207 entries) that
    installs and starts on the phone ✓. The clause "installs **over** the current Play build"
    was dropped from the AC in spec r4 (A-9): the Play copy is signed by Play App Signing, so
    `adb install -r` gives `INSTALL_FAILED_UPDATE_INCOMPATIBLE` and no local build can ever
    satisfy it. Installed fresh instead, with the maintainer's approval ✓
  - AC-2.1 — device, Samsung SM-S938U1, Android 17: after `Asia/Kolkata` → `Asia/Ho_Chi_Minh`
    and a foreground return, the two entries of TZ-PAST-A (readings ~62 and ~58 min past)
    left the pending set, no error row, no throw, no crash ✓
  - AC-2.2 — same pass: TZ-PAST-B moved from 21:55/22:00 back to 20:25/20:30 ICT, the local
    times chosen, and its alert fired at 20:25 (notification captured) ✓
  - AC-2.3 — force-stop (pending alarms → 0) then cold start: app started, rendered, and the
    reconcile rebuilt the one future entry; no crash ✓
  - AC-2.5 — `dumpsys notification` showed 0 posted records for the package after the sweep;
    the editor states "The reminder time has already passed, so the app won't set a reminder
    for this task" (FR-038), and no missed-reminder UI exists ✓
  - AC-2.4 — `sync.test.ts` "still reconciles from the data when maintenance swept a passed
    entry"; fails when inverted ✓
  - AC-3.1, AC-3.2, AC-3.3, AC-3.5 — `upgrade-record.md`: version delta, what the type checker
    said, two doc disagreements, A-3 to A-8 each judged, "Not verified" section ✓
  - AC-3.4 — `upgrade-record.md` → "Device evidence": build, device, both zones and the
    outcome of (a), (b) and (c) ✓
  - AC-4.1 — `diagnostics.test.ts` "keeps a successful re-anchor out of the log"; fails when
    inverted ✓
  - AC-4.2 — **not verified**: `run-as` refuses the release build (`package not debuggable`),
    so its database could not be read, and the Play copy that held those rows is now gone.
    A-4 stays open, as AC-4.2 allows. Met by the AC's second branch: A-4 is listed as not
    verified with that reason in the record ✓
  - AC-4.3 — `diagnostics.test.ts` "keeps a swept past entry out of the log" ✓
  - AC-4.4 — `diagnostics.test.ts` "records one row for a past entry it could not cancel"
    (fails when inverted) and `sync.test.ts` "reconciles on the same pass when maintenance
    reported an entry to repair" ✓; the provider's own `{ code, operation }` mapping is pinned
    by type, not by a test (recorded under "Not verified")
  - AC-4.5 — `diagnostics.test.ts` "keeps a pending-set discrepancy out of the log" ✓; that the
    verify step emits it after a sweep in the same cycle is unobserved (A-5, partly confirmed)
  - AC-5.1 — `runtime.ts` `runMaintenance` now states the one exception; the old sentence is
    gone (`grep "Additive only"` finds nothing) ✓
  - AC-5.2 — `sync.ts` header is dated history naming 0.10.1 as the last affected version ✓
  - AC-5.3 — maintenance still in its own `try` with the reconcile after it; the standing reason
    is stated separately from the defect ✓ (`sync.test.ts` "still reconciles when maintenance
    fails" unchanged and green)

## Notes

- SL-1 is ordered first for a reason that is not dependency but evidence: the 0.10.1 error log
  stops existing once the upgrade lands (D-3).
- 2026-12-05, SL-5: three things diverged from the plan, all recorded. The Gradle failure was
  not the machine: Java's selector pipe uses an AF_UNIX socket under `java.io.tmpdir`, and the
  agent session's temp path exceeded the ~108-byte AF_UNIX limit; `TEMP=C:\gtmp` builds
  first time. The build is vc9, not vc8, because the phone already carried a vc8. And
  upgrade-in-place could not be tested at all: the installed copy came from Play, so it is
  signed with the Play App Signing key and no local APK can replace it — the app was
  uninstalled and vc9 installed fresh, with the maintainer's approval.
- 2026-12-05, SL-4: the type checker corrected an assumption carried from the raw input —
  `MaintenanceResult.pastCancelled` is a count, not a list of identifiers; `needsRepair` is the
  list. Recorded as the second doc disagreement.
- 2026-12-05, SL-1: the npm gate passed (0.11.0 published). D-3's ordering was stated against
  the pin move; it actually binds against the *install* — the phone keeps its vc7 log while
  the working tree moves to 0.11.0, and that evidence is only overwritten when vc8 is
  installed in SL-5. No device was attached (`adb devices` empty), so the log read stays open
  as a prerequisite of the SL-5 device session, and SL-2 to SL-4 proceed.
- The whole feature is blocked until 0.11.0 is on npm. On 2026-12-04 the registry served
  0.10.1 with the change merged but unreleased (spec FR-2).

## Changelog

- r1 (2026-12-05): created from spec r2, no design.
- r2 (2026-12-05): absorbed spec r3 — D-5 now cites the amended AC-1.5; no slice changed.
- r3 (2026-12-05): absorbed spec r4 — AC-1.6's evidence follows the amended wording; SL-1
  ticked on AC-4.2's second branch; SL-5 retitled to vc9. Approach unchanged.
