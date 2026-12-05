# Upgrade record: rn-notification 0.11.0, the past-entry sweep

What `task-manager` was forced to change for 0.11.0, written as it happened (spec US-3, FR-9).
Input for the package's `MIGRATING.md`. Baseline: `chore/ignore-temp` at `5b65fa9`, which is
the code of Play build vc7.

## The version delta

| Package | From → to | Forced change | How it surfaced |
|---|---|---|---|
| `@chipmobilesdk/rn-notification` | 0.10.1 → **0.11.0** | none at compile time; 1 line added by choice (`cancelPast`), 2 comments corrected | — |
| every other `@chipmobilesdk/*` | unchanged | none | — |

`npm install` reported `changed 1 package`, with no `ERESOLVE`, no peer warning, no install
flag and no `overrides` entry. `check:native` reports 49 declared, 0 missing. The skill
re-synced to 0.11.0 (`.claude/skills/sdk-manifest.json`, `SKILL.md` `packageVersion: 0.11.0`);
that directory is gitignored, so the install produced no tracked churn at all.

## What the type checker said

`npx tsc --noEmit` immediately after the pin moved, **before any source edit**: clean. So were
`npm run lint` and `npm test` (49 suites, 443 tests). `git diff --name-only -- src/` was empty
at that point.

Two new **required** fields on `MaintenanceResult` (`pastCancelled`, `needsRepair`) and three
new `DiagnosticCode` members cost nothing, for the three reasons the app was built on:

- the app never constructs a `MaintenanceResult` — `runtime.ts` returns the one
  `runAutomatic('foreground')` hands it;
- `sync.ts`'s own port types maintenance as `runMaintenance(): Promise<unknown>`, so the test
  fake did not have to grow either field;
- there is no exhaustive `switch` over `DiagnosticCode` anywhere — the only use is a
  membership test through `isNonFailure`.

For contrast, the 0.10.0 step in round 2 cost 14 names across 2 files. This one cost zero.
**Spec A-3 confirmed.**

## Where the package docs and this upgrade disagree

### 1. The documented knob does not exist on the path this app uses (spec AC-3.3)

`MIGRATING.md` 0.10.1 → 0.11.0 gives exactly one way to opt out:

> You want the old behaviour … pass `cancelPastEntries: false`.

with a diff against `createNotifications({ tones, cancelPastEntries: false })`. **This app
never calls `createNotifications`**: it wires the runtime itself with `initialize()` and
registers the steps from `./advanced`, which `MIGRATING.md` acknowledges elsewhere ("Wiring it
yourself with `initialize()` … still works; then registering the steps is yours").

Asked of the type checker rather than read out of the package source:

```ts
type Deps = Parameters<typeof createReAnchorStep>[0];
const a: Deps['cancelPast'] = undefined;         // ok — boolean | undefined
const b: Deps['cancelPastEntries'] = undefined;  // TS2339: Property 'cancelPastEntries'
                                                 // does not exist on type
                                                 // 'ReAnchorStepDependencies'
```

So on the advanced path the knob is `cancelPast?: boolean` on `createReAnchorStep`, and
`cancelPastEntries` is inert. An app that followed `MIGRATING.md` literally while assembling
its own runtime would believe it had opted out and would still be swept. **Spec A-6 confirmed,
and wider than the spec assumed**: `cancelPastEntries` is named in four places — twice in
`MIGRATING.md` (prose and the diff) and twice in `README.md` (`### What re-anchoring cannot
fix`, `## Maintenance versus reconciliation`, where it says "`cancelPastEntries: false` removes
the exception") — and `cancelPast` is named in none of them. The gap is in the README too, not
only in the migration guide.

Suggested correction for the SDK repo: wherever `cancelPastEntries: false` appears, add the
advanced-path equivalent, e.g. "assembling the runtime yourself:
`createReAnchorStep({ …, cancelPast: false })` — the config flag is read only on the
`createNotifications` path."

### 2. `pastCancelled` is a count, not a list of identifiers

`MIGRATING.md`'s table and the spec input both read as though the swept identifiers arrive in
the cycle result. They do not: `MaintenanceResult.pastCancelled` is a `number`
(`README.md` is right — "counts it in the cycle result's `pastCancelled`"), while
`needsRepair` is the list of identifiers. Found by the type checker when a test built
`pastCancelled: ['task:t1']`:

```
sync.test.ts(137,24): error TS2322: Type 'string[]' is not assignable to type 'number'.
```

Cheap to discover, but worth one word in the migration table ("how many", not "which"), since
an app that wants to tell the user *which* reminder vanished has to read the
`PAST_ENTRY_CANCELLED` events, not the cycle result.

## What this app decided

| Question | Decision | Where |
|---|---|---|
| Sweep on or off | on (the package default), written out explicitly at the call site | `runtime.ts`, `cancelPast: true` |
| A reminder missed while the app was closed | disappears silently; no catch-up, no missed marker | spec FR-8 |
| `needsRepair` | not read; the unconditional reconcile after maintenance repairs it | spec FR-4 |
| The 2026-11-29 workaround | kept, comment rewritten as history | `sync.ts` |
| Diagnostics sink | unchanged; a row still carries a code and an operation only | spec FR-10 |

Two statements in the app were false on 0.11.0 and were corrected:

- `runtime.ts` — "Additive only: it can never cancel a reminder reconciliation created." Now
  states the one exception, with the 60s threshold and that no catch-up is delivered.
- `sync.ts` — the paragraph describing the stuck-entry failure as live. Now dated history
  naming 0.10.1 as the last affected version, with the standing reason for the isolation
  separated from it.

## Tests added

| Test | Pins |
|---|---|
| `sync.test.ts` "still reconciles from the data when maintenance swept a passed entry" | AC-2.4 |
| `sync.test.ts` "reconciles on the same pass when maintenance reported an entry to repair" | AC-4.4 (the reconcile half), FR-4 |
| `diagnostics.test.ts` (6 cases) | AC-4.1, AC-4.3, AC-4.4, AC-4.5, FR-10 |

`diagnostics.test.ts` mocks only `./advanced` and the engine, leaving the package's root entry
real, so the installed version's own `isNonFailure` decides every case: it fails if 0.11.0 ever
stops declaring `REANCHOR` or `PAST_ENTRY_CANCELLED` as non-failures. Each new case was also
run with its expectation inverted and observed to fail, so none of them passes vacuously.

After the additions: 50 suites, 451 tests, `npx tsc --noEmit` and `npm run lint` clean.

## Expectations from the spec

| # | Expectation | Verdict |
|---|---|---|
| A-3 | the pin costs no source edit for the type checker or the tests | **confirmed** — tsc, lint and 443 tests green with `src/` untouched |
| A-4 | 0.10.1 wrote an error-log row per successful re-anchor since 0.4.0 | **not verified** — the release build is not debuggable (`run-as: package not debuggable`), so its database could not be read, and the Play build it would have been read from is now gone |
| A-5 | a swept entry makes the verify step report a discrepancy, which the sink swallows | **partly confirmed** — the swallowing is now pinned by test (`PENDING_SET_DISCREPANCY` writes no row); that the verify step emits it after a sweep in the same cycle is still unobserved |
| A-6 | `cancelPastEntries` is inert here; the advanced knob is `cancelPast` | **confirmed** by the type checker, and the doc gap is wider than assumed (§1) |
| A-7 | `npm install` re-stamps the synced skill; generated, not an edit | **confirmed** — and gitignored, so not even a tracked change |
| A-8 | unknown whether an emulator can change zones convincingly for the cold-start check | **moot** — the pass ran on a physical phone; `service call alarm 3 s16 <zone>` over adb moved the zone convincingly enough that the platform re-fired its zone-change receivers |

## The build, and why it first failed

`npm run build:apk -- -Environment production -VersionCode 9` succeeded and produced a valid
APK (`versionCode='9'`, 1207 entries, 122 MB).

It failed three times first, always before compiling anything, with Gradle dying on its own
daemon:

```
FAILURE: Build failed with an exception.
* What went wrong:
java.io.IOException: Unable to establish loopback connection
Caused by: java.net.SocketException: Invalid argument: connect
	at java.base/sun.nio.ch.UnixDomainSockets.connect0(Native Method)
	at java.base/sun.nio.ch.PipeImpl$Initializer$LoopbackConnector.run(PipeImpl.java:131)
```

Nothing to do with this upgrade, the app or the machine: `Selector.open()` on Windows builds
its wakeup pipe from an **AF_UNIX** socket placed under `java.io.tmpdir`, and an AF_UNIX path
is limited to about 108 bytes. The agent session's `TEMP` pointed deep inside
`AppData\Local\Temp\claude\<16 hex>\<uuid>\tasks`, well past that, so the connect failed with
`Invalid argument`. The same command with `TEMP=C:\gtmp` builds first time. Worth knowing for
anyone driving Gradle from a tool with a deep temp directory; it is not a finding against the
package.

**Why vc9 and not vc8.** The phone already carried a vc8 (`1.0.8-test`) of this app, so vc8
would have been a same-code reinstall. The build is vc9.

**Upgrade in place could not be tested.** The vc8 on the phone was installed by Play
(`installerPackageName=com.android.vending`), so it carries the Play App Signing key; a
locally built APK can never install over it:

```
adb: failed to install ...: Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE:
Existing package io.github.operationd8979.taskmanager signatures do not match newer version]
```

This refutes an assumption inside spec FR-7/AC-1.6 — that a locally built APK can be
"installed over the current Play build". With Play App Signing it cannot, for any app, for
any upgrade. Proving upgrade-in-place needs the build to come from a Play track. With the
maintainer's approval the app was uninstalled and vc9 installed fresh, which is how the rest
of the pass was run; data migration across the update is therefore **not** covered here. The
spec was corrected afterwards (r4): FR-7 and AC-1.6 no longer ask for the update in place,
and A-9 records why a local build cannot prove it.

Worth carrying back to the SDK repo too: a migration guide that asks a consuming app to
"install the new build over the old one" to verify behaviour should say this is only possible
from the same signing identity — for a Play-distributed app, from a Play track.

## Device evidence

### TZ-PAST - the case the package could not verify

| Field | Value |
|---|---|
| Build | production APK, `TM_VERSION_CODE` 9, fresh install (see above) |
| Device | Samsung SM-S938U1, Android 17 |
| Zones | `Asia/Kolkata` to `Asia/Ho_Chi_Minh` (+1:30 east), set over adb |
| Reminders | TZ-PAST-A start 19:00, TZ-PAST-B start 20:30, both with the default -5 min alert |

Scheduled in Kolkata (`origWhen` from `dumpsys alarm`, local readings):

| Entry | Pending in IST |
|---|---|
| A alert / A silent | 18:55 / 19:00 |
| B alert / B silent | 20:25 / 20:30 |

The app was then sent to the background - **not** force-stopped, which cancels an app's
alarms and would have destroyed the very state under test - and the zone moved east. With the
app still in the background, the entries were unchanged in absolute terms and so read 1h30m
late:

| Entry | Reading in ICT, before the foreground return |
|---|---|
| A alert / A silent | 20:25 / 20:30 |
| B alert / B silent | 21:55 / 22:00 |

That is the state a traveller's phone is in. On the foreground return (maintenance trigger
`timeZoneChange`), 0.11.0 gave:

| Entry | After the pass | Verdict |
|---|---|---|
| A alert (would re-anchor to 18:55 ICT, ~62 min past) | **gone** | swept, not thrown |
| A silent (19:00 ICT, ~58 min past) | **gone** | swept |
| B alert | **20:25 ICT** | re-anchored to the local time chosen |
| B silent | **20:30 ICT** | re-anchored |

- **(a) no notification was delivered for the passed reading** - `dumpsys notification`
  reports **0** posted records for the package after the pass. No catch-up, as documented.
- **(b) later reminders at their intended local times** - B moved from 21:55 back to 20:25
  ICT, the time the user chose. On 0.10.1 the re-anchor would have thrown on A and left B at
  21:55: this is precisely the regression the upgrade removes.
- **(c) the following cold start is not broken** - the app was force-stopped (which cancels
  every alarm it holds: the pending list went to 0) and relaunched. It started with no
  crash, rendered the day, and the reconcile rebuilt the one entry still in the future
  (B's 20:30 silent notice). No `FATAL`/`AndroidRuntime` exception in logcat at any point in
  the pass.

B's alert fired on time, at its re-anchored reading:

```
NotificationRecord(pkg=io.github.operationd8979.taskmanager ... importance=4
  Notification(channel=task-reminder.v1 ... flags=INSISTENT|AUTO_CANCEL category=alarm))
  android.title=TZ-PAST-B
  android.text=20:30 - 2026-12-05
```
captured at 20:26 ICT, one minute after the 20:25 instant.

Two observations worth keeping, neither a defect:

- The timeline marks a passed task **LATE** ("1 hour LATE" for A at 20:29, "1 minute LATE"
  for B at 20:30) and counts down to an upcoming one ("00:31 LEFT"). That is the task's own
  badge (spec 001), about the start time, not a "missed reminder" marker - so spec FR-8
  holds: the *reminder* disappeared with nothing said about it, while the *task* stays
  visible and plainly late.
- Opening the passed task in the editor says, in the app's own words: *"The reminder time has
  already passed, so the app won't set a reminder for this task."* That is FR-038, and it is
  what keeps the sweep coherent end to end - the package drops the entry, and the app's
  desired set does not put it back.

Cleanup: both test tasks were deleted, the pending alarm list is back to 0, the posted
notification cleared with its task, and the device zone was returned to `Asia/Ho_Chi_Minh`,
which it was on before this pass.

### A note on tooling, for whoever repeats this

`uiautomator dump` repeatedly returned a **stale** view tree during the pass - it kept
reporting a lateness badge from half an hour earlier, which read like a frozen-clock bug
until a screenshot showed the live value. Where the two disagreed, the screenshot was right.
Read UI state from `screencap`, and use `dumpsys alarm` / `dumpsys notification` (not the
view tree) for anything being asserted.

## Not verified

- **A-4, the 0.10.1 error-log baseline (spec AC-4.2).** No device was attached when the
  upgrade was done (`adb devices` empty), and the rows in question are written by the release
  build, whose database is not readable over `adb` without root. AC-4.2 admits this: A-4 stays
  unverified and nothing else in the feature waits on it. It must be read, if at all, **before**
  vc8 is installed over vc7 — the working-tree upgrade does not destroy it, the install does.
- **Upgrade in place over the Play build (spec FR-7, AC-1.6).** Not exercised, and not
  exercisable from here — see "The build, and why it first failed" above.
- **The provider's one-line mapping from a forwarded event to an error-log row**
  (`ReminderProvider.tsx`: `errorLog.report({ code: event.code, operation: 'reminder.sdk' })`).
  `diagnostics.test.ts` pins which events reach that sink, and the type system pins that a row
  has nowhere to carry a cause, but no test mounts the provider. Covered by type and review,
  not by a test.
- **`PAST_ENTRY_FAILED` on a real device.** Forcing a cancellation the platform refuses was
  not attempted; the code path is asserted only at the app's sink seam. Every cancellation in
  the device pass succeeded, so `needsRepair` was never exercised on hardware either.
- **The sweep of an entry that was simply due while the app was not running.** The pass
  covered the zone-change route into the past. The other route — the app not running when an
  entry came due — was not reproduced separately, because force-stopping the app cancels its
  alarms on Android and so destroys the state under test. Same code path, same 60s rule, but
  not observed.
