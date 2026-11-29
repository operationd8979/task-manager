# Upgrade record: SDK round 2 and native libraries

What `task-manager` was forced to change, written as it happened (spec US-3, plan D-6). Input
for each package's `MIGRATING.md`. Baseline: `master` at `0715373`.

## SDK packages

| Package | From → to | Forced change | How it surfaced |
|---|---|---|---|
| `@chipmobilesdk/rn-ads` | 0.9.0 → 0.10.0 | none | — |
| `@chipmobilesdk/rn-i18n` | 0.4.1 → 0.4.2 | none; `i18n:sync` writes no change | — |
| `@chipmobilesdk/rn-i18n-tooling` | 0.1.1 → 0.1.1 | none (already current) | — |
| `@chipmobilesdk/rn-local-db` | 0.6.0 → 0.7.0 | none | — |
| `@chipmobilesdk/rn-notification` | 0.8.0 → 0.10.0 | Import-path split in 2 files (below) | type check, 18 errors |
| `@chipmobilesdk/rn-payment` | 0.8.0 → 0.10.0 | none | — |
| `@chipmobilesdk/rn-theme` | 1.3.1 → 1.3.2 | none | — |
| `@chipmobilesdk/rn-core` (transitive) | 0.2.0 → 0.2.1 | none (not imported by the app) | — |

`npm install` added no peer warning or `ERESOLVE`, `npm ls --depth=0` exits 0, and
`check:native` reports 49 declared, 0 missing. The skills re-synced at the new versions.

### rn-notification 0.10.0: what the type checker said

`npx tsc --noEmit` right after the bump, before any edit, gave 18 errors:

- 16 × TS2305 / TS2724 "has no exported member": the 14 names in
  `src/services/notifications/runtime.ts` (`initialize`, `createChannels`,
  `createInteractions`, `createPermissions`, `createSnapshot`, `createMmkvStore`,
  `createPlatformTimeZoneReader`, `createPermissionRefreshStep`, `createReAnchorStep`,
  `createVerifyStep`, `createReconciler`, `createToneResolver`, types `Interactions` and
  `Permissions`), and `createReconciler` and `createToneResolver` in
  `__tests__/reconcile.test.ts`.
- 2 × TS7006 "implicitly has an 'any' type", knock-on effects:
  - `runtime.ts(161,33)` `report`;
  - `src/app/providers/ReminderProvider.tsx(226,54)` `event`.

  Both went away with the import fix, with no edit at either site.

  **Worth a line in MIGRATING.md:** the error list names a file that imports nothing that
  moved (`ReminderProvider.tsx`). Someone fixing errors top to bottom may start "fixing" an
  implicit `any` that is not the real problem. Fix the imports first; the rest goes away.

The fix was exactly MIGRATING.md's: each file got a second import statement from
`@chipmobilesdk/rn-notification/advanced` (plan D-2). After the fix, type check, lint and
426 tests pass (48 suites, same count as phase 6), with no test edited beyond the import.
`git diff --stat -- src` shows exactly these two files.

## Native libraries

| Library | From → to | Forced change | How it surfaced |
|---|---|---|---|
| `@op-engineering/op-sqlite` | ^17.1.3 → ^19.0.5 (19.0.5) | none | — |
| `react-native-google-mobile-ads` | 16.0.3 → 17.4.0 (Google Mobile Ads 25.5.0) | none: builds on Kotlin 2.1.20, no `android/` change | — |
| `react-native-iap` | 16.7.3 → 17.4.1 (openiap-google 4.2.1) | none: install, `check:native` 49/0, `tsc`, lint and 426 tests green; release APK and AAB build on Kotlin 2.1.20 with no `android/` change. On the Play-installed vc 4: buy, pending → approve, pending → decline, restore, cancel and clear-data all work (SL-5) | device (licence tester) |

## Where the package docs and this upgrade disagree

- **rn-notification 0.10.0 CHANGELOG** says "Nothing was removed, and no type moved." The
  committed API report and MIGRATING.md show types that moved to `./advanced` only:
  `Interactions` and `Permissions`, which this app imports, plus `Scheduler`, `Channels`,
  `Snapshot` and the other factory types. MIGRATING.md is right, and the CHANGELOG line
  should say the factory types moved with their factories.
- **rn-ads README** ("17.x on 0.86 and later") versus what was measured: bridge 17.4.0 with
  Google Mobile Ads 25.5.0 was only built on React Native 0.88 (Kotlin 2.2). React Native
  0.86.2 pins Kotlin 2.1.20, which the same README says cannot read Google Mobile Ads 25.x
  metadata. **Outcome (SL-4, 2026-11-22): the README is too pessimistic.**
  `npm run build:apk -- -DeepClean` with bridge 17.4.0 succeeds on React Native 0.86.2 /
  Kotlin 2.1.20 (`TaskManager-ads17.apk`, SHA-256 `1707B7CC…5EFF02`). The bridge's own
  `android/build.gradle` notes "Google Mobile Ads 25.4 ships Kotlin 2.3 metadata" and adds
  `-Xskip-metadata-version-check` to its Kotlin compile whenever the compiler is older than
  2.3, because it consumes only the SDK's Java API. So the "Kotlin 2.1 cannot read GMA 25"
  constraint applies to bridge 16.1.0–16.x, not to 17.4.0, and "17.x on React Native 0.86"
  holds without any toolchain change. Suggested README line: "bridge 17.4.0 compiles on
  Kotlin 2.1.x and 2.2.x by skipping the metadata check itself; measured on React Native
  0.86.2 and 0.88."

- **rn-payment README / `docs/device-verification.md`** say "a sideloaded build cannot
  connect to billing". On a physical phone (Galaxy S25 Ultra SM-S938U1, Android 17, signed in
  to Play), the sideloaded baseline APK (`0715373`, iap 16.7.3) connected and resolved the
  Remove-ads status to **owned** within 60 s; Settings showed "Ads removed". The limitation
  is the verification emulator's, not sideloading's. Plan D-4 probe, 2026-11-22.

- **rn-payment `src/adapter/iap-adapter.ts`** (0.10.0 header comment) still says "a
  licence-tester purchase on 17 is still an open device check". SL-5 closed it on a
  physical phone: buy, pending → approve, pending → decline, restore and cancel all work
  on iap 17.4.1 / openiap-google 4.2.1.

## MIGRATING.md against this upgrade (AC-3.3)

Each package's installed `MIGRATING.md`, read for the step that covers the range this app
crossed:

| Package (from → to) | Step in MIGRATING.md | What the app experienced |
|---|---|---|
| rn-notification 0.8.0 → 0.10.0 | "0.9.0 → 0.10.0": change the import path for the names moved to `./advanced` | **Matched, plus one gap.** The diff in the guide is exactly the fix. The gap is the knock-on TS7006 in a file that moved nothing (`ReminderProvider.tsx`); a line saying "fix imports first" would save a detour. No 0.8.0 → 0.9.0 section; none was needed here (FCM is unused), but a "nothing to do unless you use push" line would make the guide continuous |
| rn-payment 0.8.0 → 0.10.0 | "0.9.0 → 0.10.0": change the import path for the 27 moved names | **Not needed.** The app imports none of them, as the guide predicts ("Neither consuming application did"). No 0.8.0 → 0.9.0 section; none was needed |
| rn-ads 0.9.0 → 0.10.0 | none (the guide stops at "0.4.x → 0.9.0") | **Unlisted step needed.** 0.10.0's point is the widened bridge range (`<18.0.0`). Taking it means bumping `react-native-google-mobile-ads` to 17.x yourself. That needed no `android/` or Kotlin change on React Native 0.86.2 (SL-4). Suggested section: "0.9.0 → 0.10.0: no source change; you may move the bridge to 17.4.0, which compiles on Kotlin 2.1.x" |
| rn-local-db 0.6.0 → 0.7.0 | none (the guide stops at "0.1.x → 0.6.0") | **No step needed, but one is worth listing.** 0.7.0 admits op-sqlite 19. Moving to `^19.0.5` needed no source change and no OpenSSL pin, and data written by 17.1.3 read back (SL-3). Worth a section saying so |
| rn-i18n 0.4.1 → 0.4.2 | none (the guide stops at "0.1.x → 0.4.1") | **No step needed** (no source change between the tags) |
| rn-theme 1.3.1 → 1.3.2 | none (the guide stops at "1.0.x → 1.3.1") | **No step needed.** There is no source diff between the tags (CHANGELOG, MIGRATING.md, `package.json` only), so no token changed and no design-system re-sync is due (A-7) |
| rn-i18n-tooling 0.1.1 → 0.1.1 | no `MIGRATING.md` shipped | already current |

## Expectations (spec A-9)

| Expectation | Result |
|---|---|
| 14 rn-notification names move, in 2 files | confirmed; plus 2 knock-on TS7006, see above |
| rn-payment's 27 moved names are unused here | confirmed: no hit in `src/`, no type error |
| `PermissionState` stays on the root | confirmed: `types.ts` and `runtime.ts` compile unchanged |
| Every `./testing` subpath unchanged | confirmed: the notification, local-db, ads and payment fakes compile and 426 tests pass |
| Push / FCM unused, so the 0.9.0 fix changes nothing | confirmed: no `@react-native-firebase/*`, no `/push` import |
| No OpenSSL pin needed | confirmed: op-sqlite 19 builds with no pin and no `android/` change |
| No React Native upgrade needed | confirmed: op-sqlite 19, ads bridge 17.4.0 and iap 17.4.1 all build and run on 0.86.2 / Kotlin 2.1.20 / nitro 0.36.5 |

## Device evidence

Device: Galaxy S25 Ultra (SM-S938U1), Android 17, signed in to a Play account that owns
Remove ads. The fixture was entered on the baseline through the app's UI (driven over `adb`,
plan D-7):

- Fixture A, today 01:50, reminder on (on time);
- Fixture B, today 01:55, reminder off;
- Fixture C, 11/23 09:00–10:00;
- Fixture D, 11/24 14:00;
- Fixture W, weekly Wed 08:00, with the 11/25 session alone moved to 08:30;
- language 日本語, mode Dark, notification and exact-alarm permissions granted.

Then `adb install -r TaskManager-sdk-only.apk` at 01:20:22. The first install time was kept,
so this was an update, not a reinstall.

| AC | Build | Channel | Result | Date |
|---|---|---|---|---|
| AC-2.1 | SDK-only over baseline | sideload | ✓ All 5 items read back on their days, incl. W 11/25 08:30 "この日だけ変更済み"; Settings "5件のタスク"; the 9 scheduled alarms (A, B, a 02:05 follow-up, C, D, W 11/25 08:30 and the next three Wednesdays) are identical before and after (`dumpsys alarm`) | 2026-11-22 |
| AC-2.2 (fires once, sound) | SDK-only over baseline | sideload | ✓ Both reminders scheduled by the baseline fired once after the update. A posted at 01:50:00.067 on `task-reminder.v1` (default sound + vibration, `INSISTENT`, category alarm). B posted at 01:55:00.025 on `task-notice.v1` (no sound, no vibration); the only other record is Android's auto-group summary. Each title appears once in `dumpsys notification` | 2026-11-22 |
| AC-2.2 (tap opens the day) | SDK-only over baseline | sideload | ✓ With the app backgrounded on 11/24, tapping Fixture G's notification (today, 02:15) switched the timeline to 11/22 (tapped by the user, 11:5x). So routing works through the moved `createInteractions`. The highlight half is missing, and was already missing on the baseline; see "Pre-existing" | 2026-11-22 |
| AC-2.3 | SDK-only over baseline | sideload | ✓ Cold start online, then offline (airplane mode), each screen-recorded 15 s at 6 fps (53 and 57 frames): no frame shows a banner area or "Remove ads" link, and the New-task bar never moves. Settings still "広告は削除済みです" | 2026-11-22 |
| AC-2.4 | — | — | Moved to SL-5: the account owns Remove ads, so no banner can show until the AC-6.6 refund | — |
| AC-2.5 | SDK-only over baseline | sideload | ✓ The first frame after the splash is Japanese (11月22日 日曜日) and dark | 2026-11-22 |

Build artifacts so far (`.artifacts/android/`, not committed):

| Artifact | From | SHA-256 |
|---|---|---|
| `TaskManager-baseline-0715373.apk` | `0715373`, env test, versionCode 1 | `24AC9BAD…BCE98` |
| `TaskManager-baseline-0715373.aab` | `0715373`, env test, versionCode 3, `1.0.3` | `7F0911CC…1BD72` |
| `TaskManager-sdk-only.apk` | SL-1 tree, env test, versionCode 1 | `B1524623…D9559` |
| `TaskManager-opsqlite19.apk` | + op-sqlite 19.0.5 | `0927CD36…5ABEC` |
| `TaskManager-ads17.apk` | + ads bridge 17.4.0 | `1707B7CC…5EFF02` |
| `TaskManager-final.apk` | + iap 17.4.1 (final tree), env test, versionCode 1 | `D47C21CC…D62E` |
| `TaskManager-final-1.0.4.aab` | final tree, env test, versionCode 4, `1.0.4` | `390A83A0…D62F28` |
| `TaskManager-finish-check.apk` | final tree after a fresh `npm ci` (finish check, 2026-11-28), env test, versionCode 1 | `BB6B6402…ACCEC4B` |

### SL-3: op-sqlite 17.1.3 → 19.0.5

- `npm install @op-engineering/op-sqlite@^19.0.5`: 1 package changed, no peer or `ERESOLVE`
  error. rn-local-db 0.7.0 dedupes onto 19.0.5.
- `check:native` 49/0, `tsc` 0, lint 0, 426/426 tests, with no source change.
- `npm run build:apk -- -DeepClean` succeeded, with no OpenSSL message in the log and
  `git diff -- android` empty: no OpenSSL pin needed. Confirms the A-9 expectation.
  `TaskManager-opsqlite19.apk`, SHA-256 `0927CD36…5ABEC`.
- `adb install --user 0 -r` over the SDK-only install at 12:08:38 (first install time
  kept). The 6 future alarms (C, D, W 11/25 08:30, W 12/2, 12/9, 12/16) are identical before
  and after.

| AC | Build | Channel | Result | Date |
|---|---|---|---|---|
| AC-5.1 | op-sqlite 19 over SDK-only | sideload (`--user 0`) | ✓ After a cold start, all 8 tasks written by op-sqlite 17 read back: A (定刻に通知), B, G, F on 11/22; C 09:00–10:00; D 14:00; W 11/25 08:30 "この日だけ変更済み"; W 12/2 08:00 | 2026-11-22 |
| AC-5.2 | op-sqlite 19 | sideload | ✓ Deleted E (waited out the undo toast), moved D 14:00 → 16:00, created H 11/24 14:00. After `am force-stop` and a relaunch: E gone, D 16:00, H 14:00 | 2026-11-22 |
| AC-5.3 | op-sqlite 19 | sideload | ✓ Settings → すべてのデータを削除 → 削除 (the confirm said "8件のタスクとすべての通知"). The timeline is empty and the app's alarms go from 7 to 0 (`dumpsys alarm`). After a force-stop and relaunch: still empty, still 0 alarms, Settings "0件のタスク". Remove ads stays owned (002 AC-4.5) | 2026-11-22 |
| AC-5.4 | op-sqlite 19 | build | ✓ `build:apk -DeepClean` succeeded with no OpenSSL pin and no `android/` change | 2026-11-22 |

op-sqlite 19 needed no app change. rn-local-db 0.7.0's claim ("the only surface change is
the additive `failOnCreate`") held for this app's queries, migrations and delete-all. This
was the first device run of rn-local-db on op-sqlite 19, which its CHANGELOG lists as not
verified.

### SL-4: react-native-google-mobile-ads 16.0.3 → 17.4.0 (GMA 25.5.0)

The Remove-ads entitlement was revoked by the user in Play Console (order refunded with
"thu hồi quyền", 2026-11-22 07:31:14 UTC). All four Remove-ads orders on this account are
licence-test orders at 0 VND. Then `TaskManager-ads17.apk` was installed (`--user 0 -r`,
14:34:14).

- **Status after a revoke.** Ten background → foreground cycles over 13 minutes
  (14:36–14:48) still showed "Ads removed", and Play billing was queried only once, at the
  14:34 cold start. After a force-stop and cold start the status was "Remove ads" (not
  owned). So either the app's foreground sync is rate-limited, or Play's cache lagged.
  This bears directly on AC-6.6 ("when the app next returns to the foreground online"),
  which is re-tested in SL-5.

| AC | Build | Channel | Result | Date |
|---|---|---|---|---|
| AC-4.1 | ads17 | sideload | ✓ The banner fills under the New-task bar: app label "AD", link "REMOVE ADS", Google's "Test Ad" badge on an "AdMob Adaptive Banner" test creative | 2026-11-22 |
| AC-4.2 | ads17 | sideload | ✓ A full-screen test ad (`gms.ads.AdActivity`, "Test Ad") appeared right after a new-task save. The counter was already due from 9 earlier saves (002 FR-11: counts whatever the status, resets only on a shown ad, and survives "delete all data"). Closing it returns to the same day with the new task visible and the banner still filled (002 AC-8.8) | 2026-11-22 |
| AC-4.4 | ads17 | sideload | ✓ Airplane mode plus a cold start: the banner area and its link are fully collapsed, with no gap and no error, and the New-task bar sits directly above the navigation bar | 2026-11-22 |

- **GMA 25.5.0 and the creative's body text, confirmed with a nuance.** The body text
  ("You've loaded a test ad from AdMob. Way to go!") is still **drawn**, but the
  accessibility tree (`uiautomator dump`) exposes only `Test Ad` from the creative, plus
  the app's own "AD" and "REMOVE ADS". So "not exposed" means not exposed to automation,
  not invisible. Suggested CHANGELOG wording: "…no longer exposes the test creative's body
  text **to the accessibility tree**."
- **The rn-ads 0.10.0 skill is stale.** `.claude/skills/sdk-rn-ads/SKILL.md`, stamped
  `packageVersion: "0.10.0"` (and its source in `C:\cms\packages\rn-ads\skills\`), still
  says under "Five things not to 'fix'" that the bridge is "peered at `>=16.0.3 <16.1.0`"
  and warns against widening it. 0.10.0's range is `>=16.0.3 <18.0.0`. An agent following
  the skill would refuse the very bump this release enables. The skill needs the
  README's 0.10.0 compatibility text.
- **`ConsentTestingOptions` has no test-device ID.** It offers `debugGeography` and
  `resetOnStart` only. Google's consent SDK applies a debug geography only to test devices,
  which on a physical phone means passing its hashed ID.
- **AC-4.3 could not be verified (AC-3.4).** A local, uncommitted build with
  `consentTesting: { debugGeography: 'eea', resetOnStart: true }` ran on the phone. UMP
  logged "Use new ConsentDebugSettings.Builder().addTestDeviceHashedId(…) to set this as a
  debug device", wrote `IABTCF_gdprApplies: 0`, showed no form, and the banner served. The
  forced geography is ignored on a physical phone, and rn-ads exposes no field for the
  test-device ID. The emulator is a test device automatically, but it cannot reach Play
  billing, so the app never leaves `undecided` and never reaches the consent step. What did
  run: `consent.requestInfoUpdate()` through bridge 17.4.0 / UMP completed and let ads
  initialize. **Finding for rn-ads:** add `testDeviceIdentifiers` to
  `ConsentTestingOptions` (stripped in production like the other two), or document that
  `debugGeography` only works on an emulator. The local edit was reverted (`git diff --
  src/services/monetization` empty) and the local APK deleted.

### SL-5: react-native-iap 16.7.3 → 17.4.1, final build from Play

The phone runs vc 4 (`1.0.4-test`) installed by `com.android.vending` at 16:22:32 (Play
internal testing). The account did not own Remove ads (revoked in SL-4).

| AC | Build | Channel | Result | Date |
|---|---|---|---|---|
| AC-2.4 (on final) | vc 4 | Play | ✓ Not owned: the banner fills under the New-task bar with "AD", "REMOVE ADS" and Google's "Test Ad" badge | 2026-11-22 |
| (002 AC-3.1) | vc 4 | Play | ✓ The purchase sheet shows the store price "₫39,000" via iap 17.4.1, with BUY and RESTORE PURCHASE | 2026-11-22 |
| AC-6.4 | vc 4 | Play | ✓ BUY opened Google Play's sheet ("Test card, always approves", "This is a test order, you will not be charged"). Back returned to the app's purchase sheet with no error and BUY still offered | 2026-11-22 |
| AC-6.1 | vc 4 | Play | ✓ **The first completed purchase through react-native-iap 17 on any device.** The user tapped 1-tap buy with the licence-tester test card, and Play showed "Payment successful", followed by Play's own purchase-verification settings prompt (an account setting, closed by the user). The app showed "✓ PURCHASED · Ads removed · Thank you. Ads are off — no restart needed". After DONE the banner area was gone and the New-task bar was back at the bottom, in the same process (pid 20088) | 2026-11-22 |
| AC-6.2 | vc 4 | Play | ✓ Airplane mode, force-stop, cold start recorded for 15 s at 6 fps (64 frames): from the splash on, no frame shows the banner area or link | 2026-11-22 |
| AC-6.3 | vc 4 | Play | ✓ `pm clear --user 0` (permissions re-granted), reopened online: no banner, Settings "Ads removed" without tapping Restore. Then Restore purchase → "PURCHASED · Purchase restored · Ads are off on this device" | 2026-11-22 |
| AC-6.6 | vc 4 | Play | ✓ against spec r2 (cold start; ✗ against r1's "next foreground" wording). The user refunded today's order with revoke (09:33:04 UTC = 16:33:04). Ten background → foreground cycles while online (16:34–16:44, same pid 24696, ≥ 60 s apart, so past rn-payment's once-a-minute limit) never showed the banner. A force-stop and cold start at 16:44:48 showed it immediately | 2026-11-22 |

| AC-6.5 (approve) | vc 4 | Play | ✓ The user paid with "Slow test card, approves after a few minutes" at about 16:46. The app's sheet showed "PAYMENT PENDING · The store hasn't confirmed your payment yet · Ads turn off by themselves once the payment completes, even on a later launch", with no BUY (only RESTORE PURCHASE) and the banner still up (002 AC-5.1, AC-5.2). Polled every ~25 s with the app in the foreground: still pending through 16:50:11; at 16:50:36 "PURCHASED · Ads removed" and the banner gone, in the same pid 30307 with no restart (002 AC-5.3). The pending → purchased transition arrived through iap 17's purchase listener with no foreground or relaunch needed | 2026-11-22 |

| AC-6.5 (decline) | vc 4 | Play | ✓ after a cold start. The user refunded and revoked the slow-approve order (16:51:30). A cold start 44 s later still showed owned; the next one, at 16:53:26, showed the banner (Play needs 1–2 minutes to reach the phone). The user paid with "Slow test card, declines after a few minutes" at about 16:54: "PAYMENT PENDING", no BUY, banner up. Watched in-app every ~30 s until 17:04: still pending in the same pid 1875 (the sheet closed at 17:04, but reopening it still showed PAYMENT PENDING). After a cold start at 17:05:25 the purchase screen showed "₫39,000 · BUY · RESTORE PURCHASE", with the banner up: not owned, Buy offered again (002 AC-5.5). The in-session lag is the same as AC-6.6 | 2026-11-22 |

| AC-6.7 (attempt 1) | final, env development (`TaskManager-final-dev.apk`, debug, Metro) | emulator | not reachable. With no Play billing on the emulator ("[RN-IAP] … Store service is not connected"), the status stays "Checking your purchase with the store…" and Settings offers only "Restore purchase", no BUY to block. Needs a development build on the phone | 2026-11-22 |

### SL-6: full device pass on Play vc 4

Coverage of the P1 stories of 001–003 on the final build, from SL-5 and this pass:

| Story | Evidence on vc 4 (Play) |
|---|---|
| 001 US-1 plan a day | ✓ Created "Pass 1" today 21:35 with "On time" reminder; it shows on today's timeline as "REMINDER ON TIME", with alarms at 21:35 plus a 21:50 follow-up |
| 002 US-1 owners never see an ad | ✓ AC-6.1/6.2/6.3: no banner after the purchase, on an offline cold start, or after clearing data |
| 002 US-2 banner | ✓ AC-2.4 / AC-4.1 fill with the "Test Ad" badge, AC-4.4 offline collapse (ads17 build), theme follows (003 row below) |
| 002 US-3 buy | ✓ AC-6.1, AC-6.4, store price ₫39,000 |
| 002 US-4 restore / reinstall | ✓ AC-6.3 |
| 002 US-5 pending | ✓ AC-6.5 approve and decline (decline needs a cold start, see AC-6.6) |
| 002 US-6 consent | not verifiable (AC-4.3) |
| 002 US-7 safe builds | ✓ `check:release` passes for env test and development; test ad units served. AC-7.1 dev Buy block skipped (AC-6.7) |
| 002 US-10 privacy policy | ✓ Settings → Privacy policy opens Chrome on "Task Manager Privacy Policy" (operationd8979.github.io) |
| 003 US-1 display mode | ✓ Light and then Dark apply immediately to Settings, the timeline and the banner strip, with no restart |
| 003 US-2 palette | ✓ by observation in the same screenshots: palette colours in both modes, no clipped text. No pixel audit was run |
| AC-7.3 time zone | ✓ on cold start. The user switched the phone to Asia/Tokyo (19:27 JST). Before reopening, the alarms kept their instant (shown as 23:35 / 23:50 JST = 21:35 / 21:50 ICT) while the timeline still showed Pass 1 at 21:35. Opening the app and a foreground cycle left them at 23:35 JST. After a force-stop and cold start they were re-anchored to **21:35 / 21:50 JST**, the task's wall-clock time (001 US-6 scenario 10, "when the user reopens the app") |
| AC-7.4 (denied) | ✓ The user turned TaskManager's notifications off in Android settings (2026-11-28; `POST_NOTIFICATIONS granted=false`, importance NONE). After a cold start, Settings shows "Permission to show notifications · ⚠ Not granted" with OPEN SETTINGS, and exact-alarm still "✓ Granted" (001 US-7 sc. 1) |
| AC-7.4 (re-grant) | ✓ The user turned notifications back on (`POST_NOTIFICATIONS granted=true`). Back in the app, in the same process (pid 4215, no restart), Settings showed "✓ Granted" and the notice was gone (001 US-7 sc. 1). A new task "Perm test" (today 23:00, reminder on time) registered alarms at 23:00 and a 23:15 follow-up. It fired once: `usagestats` logs one `NOTIFICATION_INTERRUPTION` at 23:00:00 on `task-reminder.v1`. At 23:15 the repeat-stop re-posted it quietly (`ONLY_ALERT_ONCE`, no longer `INSISTENT`, `when` 23:15:00.035). One record for the title, category alarm. The phone was off `adb` from before 23:00 until 23:25; the evidence was read afterwards |
| AC-7.3 reboot | ✓ The user rebooted the phone (uptime 1 min, app not running). The alarms (21:35 and the 21:50 follow-up) were already re-registered before the app was opened, by the notification library's boot receiver. After opening the app they were unchanged: 2 entries, no duplicates |

- **A pattern across packages: foreground returns do not resync, cold starts do.** The same
  thing showed up twice. Payment: a revoke and a declined pending purchase were picked up
  only at a cold start (AC-6.6, AC-6.5). Reminders: the re-anchor after a time-zone change
  happened only at a cold start (AC-7.3). Both the payment sync (`MonetizationProvider`)
  and the reminder sync (`ReminderProvider`) hang off `AppState` "active". **Pre-existing
  (AC-7.5), by code equivalence.** The round-2 SDKs did not change what a foreground does:
  - `git diff` between the release tags in the SDK repo, outside tests:
    - rn-notification `0.8.0..0.10.0` touches only `index.ts`, `advanced.ts` (the export
      split) and `push/fcm-provider.ts` (unused here). The maintenance controller, the
      re-anchor step and the time-zone reader are identical.
    - rn-payment `0.8.0..0.10.0` touches `advanced.ts` and `index.ts` (the export split),
      a comment block in `adapter/iap-adapter.ts` and an `override` keyword in
      `diagnostics/errors.ts`. `handleForeground` and its once-a-minute limit are identical.
  - The app's diff is two import statements, so both `AppState` handlers are the
    baseline's.
  - The payment half was also seen directly on iap 16.7.3 (SL-4).

  No baseline-APK reproduction was run (see "Not verified").

  **Follow-up, 2026-11-29 (after this feature was done):**
  - **Reminder half: cause found and fixed in the app.**
    - **Cause.** An instrumented build on the emulator, after the zone moved from Kolkata
      to Bangkok, showed `AppState` firing normally. The native zone and the `Intl` default
      both read `Asia/Bangkok`. Hermes's `Date` kept Kolkata: `getTimezoneOffset()` was
      −330, and `new Date(y, m, d, h, mi)` resolved in Kolkata. So the SDK re-anchored
      correctly, and the app's `reconcileReminders` then rebuilt every reminder from
      `toDateTime` (a `Date` local constructor) at its old instant. That undid the
      re-anchor until a cold start.
    - **Fix.** Reminder instants and the window's "today" are now computed in the native
      zone through `Intl` with an explicit zone (`toInstantInZone` / `todayInZone` in
      `src/lib/date.ts`, `ReminderNotifications.timeZone()`).
    - **Verified** on the emulator, development build. Bangkok → Kolkata → Bangkok with
      foreground returns only (same pid): the alarm re-anchors to the wall-clock 03:00 each
      time. Before the fix it stayed at the old instant until a cold start.
    - **Verified on the phone**, vc 5 (`1.0.5-test`, from Play, which carries this fix and
      the rn-payment branch below). One process throughout, pid 24386, started at 03:37
      ICT, so its Hermes zone stayed ICT:
      - The user switched the phone to Asia/Kolkata. "TZ6" was created in the warm process
        at 14:30. Alarm `origWhen=1795942800000` = **14:30 IST**, the device zone (before
        the fix it would have been 14:30 ICT = 13:00 IST).
      - The app went to the background, and the user switched back to Asia/Ho_Chi_Minh.
        Before reopening, the alarm kept its instant (shown as 16:00 ICT). On a foreground
        return, same pid, it became `1795937400000` = **14:30 ICT**. It was unchanged 15 s
        later, so reconcile no longer undoes the re-anchor.
  - **Same cause, in the screens: the task form's time picker and "now".** In that warm
    process with the device on IST:
    - The form's default start (12:00) was rounded from ICT.
    - The native picker opened at 10:30 for a field reading 12:00.
    - Picking 13:00 wrote **14:30** into the field: both directions shifted by the 1h30
      zone gap.
    - The timeline's "7 hours LATE" was also measured from ICT.
    
    A cold start clears all of it. Any `Date` local getter or constructor in the UI
    (picker value ↔ `HH:mm`, today, the lateness labels) has to move to the device zone,
    the way `toInstantInZone` did for reminders.

    **Fixed (2026-11-29, commit `ec8a0fc`), verified on the phone in vc 6:**
    - `src/lib/date.ts` gains an injectable device-zone reader
      (`setDeviceTimeZoneReader`, cached for 1 s). `index.js` installs it with
      react-native-localize's `getTimeZone` before the first render.
    - `today`, `nextWholeHour` and `toDateTime` now convert through the device zone, so
      "today", the default start and the overdue/countdown labels follow it. New helpers
      `dateAt` / `timeAt` read a real instant.
    - `DateTimeField` opens and reads the OS picker through them. The date mode opens at
      noon.
    - `notificationPlan` defaults to the reader too, which covers the form's
      "notification in the past" warning.
    - Calendar arithmetic (`parseLocalDate` ↔ `toLocalDate`) is unchanged, since both
      ends stay in one zone.
    - Jest: 6 new tests in `date.test.ts`, 438/438 in total.
    - The emulator check was skipped by the user's decision: the APK build was blocked
      by the agent sandbox (Gradle: "Unable to establish loopback connection").
    - **Phone, vc 6** (`1.0.6-test`, versionCode 6, from Play 13:17:33). Cold start on
      ICT (pid 22911). The user switched to Asia/Kolkata, then a warm return in the same
      pid at 11:49 IST:

      | Check | vc 5 | vc 6 |
      |---|---|---|
      | "LATE" on a 04:00 task | from ICT ("9 hours") | **"7 hours"** ✓ |
      | New task's default start | 14:00 | **12:00** ✓ |
      | Picker opens at | 10:30 for "12:00" | **12:00 PM** ✓ |
      | Pick 1:00 PM | stored 14:30 | **stored 13:00** ✓ |
      | TZ7's alarm | — | **13:00 IST** (`1795937400000`) ✓ |
      | TZ6 re-anchored | ✓ | **14:30 IST** ✓ |

  - **New, found on the way back to ICT: one past re-anchor blocked every later
    reconcile.**
    - The user switched back to Asia/Ho_Chi_Minh at 13:20 ICT. Neither alarm moved, not
      on two warm returns (pid 22911) and not on a cold start (pid 26631).
    - TZ6 stayed at 16:00 ICT (should be 14:30). TZ7 stayed at 14:30 ICT, although its
      13:00 had passed and it should have been dropped. The screen read the zone
      correctly ("9 hours LATE", TZ7 "22 minutes LATE").
    - **Cause, by reading:**
      - Re-anchoring keeps the wall-clock reading, so TZ7 moves to 13:00 ICT, 20 minutes
        in the past. rn-notification's re-anchor step writes it with
        `timestamp: resolvedAt` and has no past check or per-entry `catch`.
      - The maintenance cycle (`maintenance/cycle.ts`) has no `catch` either, so one
        failed write fails the whole run on every trigger. Entries after TZ7 (TZ6) are
        never rewritten.
      - The app awaited `runMaintenance()` and `reconcileReminders` in one `try`, so
        each failed run also skipped the reconcile, including on a cold start.
      - That the write throws on a past timestamp is inferred: release builds do not
        log it, and the persistence across a cold start is the evidence.
    - Pre-existing. vc 5 and earlier have the same code path; it only needs a zone
      change that moves a pending wall-clock entry into the past.
    - **App fix (commit `47771bb`):**
      - `src/services/notifications/sync.ts` (`syncReminders`): maintenance failures are
        reported (`reminder.maintenance`, with the SDK's code) and the reconcile runs
        anyway. The reconcile drops the past entry and rebuilds the rest in the device
        zone, so the next maintenance run has nothing left to re-anchor.
      - `ReminderProvider` uses it.
      - 5 tests, one mutation-checked; 443/443 in total.
    - **Verified on the phone, vc 7** (`1.0.7-test`, versionCode 7, from Play 13:31:57):
      - **Repair.** Before the first open, vc 6's stuck pair was still pending: TZ7 at
        14:30 ICT and TZ6 at 16:00 ICT. Cold start (pid 29161): one alarm left, TZ6 at
        14:30 ICT (`1795937400000`). TZ7 (13:00, past) was cancelled. Unchanged 10 s
        later.
      - **Round trip with two past entries**, same pid throughout:
        - On Asia/Kolkata at 12:03 IST: TZ6 re-anchored to 14:30 IST, and TZ7 came back
          at 13:00 IST (future again on that clock).
        - "TZ8" was created at 12:30 IST through the picker, which opened at 1:00 PM,
          the next whole hour. Alarm 12:30 IST (`1795935600000`).
        - Back on Asia/Ho_Chi_Minh at 13:34 ICT, both TZ8 (12:30) and TZ7 (13:00) were
          past. One warm return: TZ8 and TZ7 cancelled, TZ6 rewritten to 14:30 ICT
          (new alarm, `1795937400000`) as the only entry. Unchanged 12 s later.
        - The timeline read "1 hour LATE" (TZ8), "33 minutes LATE" (TZ7) and "9 hours
          LATE" (04:00).
    - **Finding for rn-notification:** a re-anchor whose new instant is past the tolerance
      should not fail the cycle. Options: skip and report it (`MOMENT_IN_PAST`), and
      catch per entry so one entry cannot block the others. Also worth a
      per-step `catch` in `MaintenanceRegistry`.
  - **Alarm sound stops after 5 minutes (FR-035b, changed from 15 on 2026-11-29).**
    `REPEAT_ALERT_MS` in `tones.ts`.
    - Emulator: posted `INSISTENT` at 03:00, re-posted `ONLY_ALERT_ONCE` at 03:05:00.07.
    - Phone, vc 5: "Ring5" rang `INSISTENT` at 03:30:03 and went quiet (`ONLY_ALERT_ONCE`)
      at 03:35:02.
  - **Payment half: not fixable in the app.**
    - Nothing in the warm path is cached by the app or rn-payment. `handleForeground` →
      `syncer.sync('foreground')` → `queryOwned()` → iap `getAvailablePurchases()` runs
      once a minute, and a purchase the store stops reporting is revoked.
    - Play Billing's `queryPurchasesAsync` answers from the Play Store app's local cache,
      and that cache was refreshed only when a new billing connection was made (cold start).
    - Options: rn-payment reconnects billing on a foreground return when the last sync is
      old; or a server-side refund signal (Real-Time Developer Notifications); or 002
      AC-9.x and AC-6.6 read "at the next launch".
    - **Chosen: the reconnect.** Branch `fix/payment-foreground-reconnect` in `C:\cms`,
      uncommitted, unpublished (rn-payment 0.11.0 candidate):
      - New `foregroundReconnectAfterMs` option, default 5 min, `false` turns it off.
      - `handleForeground` rebuilds a billing connection older than that before it syncs.
        It never does so under an open purchase, and it does not count its own teardown as
        a drop.
      - Eight engine tests.
      
      vc 5 bundles it through a local `node_modules` copy.
    - **Phone result so far: inconclusive.** The user bought at 03:29 and refunded with
      revoke at 03:31:41 ICT. Warm returns at 03:34:17 (Play's billing service was called
      by the app at that exact moment) and 03:36:33 did not show the banner. A cold start
      at 03:37:42 showed it.
      - The 03:34 return came 2m36s after the refund. Play's own propagation took between
        44 s and about 3 min on 2026-11-22, so it may simply have been early.
      - The app had connected at about 03:29, so the 5-minute threshold had probably not
        passed at 03:34 and no rebuild was due yet.
    - **Conclusive repeat, 12:16–12:35 ICT: the reconnect works, but it does not fix
      AC-6.6.** One process throughout (pid 24386) until the control. The app's binding to
      Play's `InAppBillingService` was read from `dumpsys activity services
      com.android.vending`.

      | Time | What | App's billing connection | Remove ads |
      |---|---|---|---|
      | 12:15:59 | warm return, connection about 16 min old | `3809b3a` → **`283c9f2`** (rebuilt) | not owned |
      | ~12:25 | purchase, return from Play's sheet | `283c9f2` kept (purchase open, by design) | owned |
      | ≤12:27:39 | user refunds with revoke; app left in the background | `283c9f2` | — |
      | 12:33:23 | warm return, 5m44s after the refund | `283c9f2` → **`2f7f452`** (rebuilt) | **still owned** after 45 s |
      | 12:34:26 | warm return, sync allowed again | `2f7f452` | **still owned** |
      | 12:34:50 | force-stop, cold start (pid 16087) | new process | **not owned**, banner at once |

      - So rn-payment's `refreshIfStale` does rebuild the connection on the device, and
        it holds off under an open purchase. Ownership still did not change until a new
        process.
    - **Resolution (2026-11-29): Play was never stale, and the app holds "owned" for the
      whole process by design.**
      - **Play's side, from its own logcat (`Finsky`):**
        - 12:27:25.255: an FCM notification of type `in_app_item_canceled` arrived →
          `[FinskyLibrary] Trying to replicate library` → `Received library replication
          response` at 12:27:25.79.
        - The app's billing calls then reached Play at 12:33:28 (reconnect plus query),
          12:34:32 (sync) and 12:34:56 (cold start). All three came after Play's library
          had changed.
      - **The app's side.** `createMonetizationWiring` (`src/services/monetization/
        wiring.ts`) keeps `ownedThisProcess = latchOwned(...)`, and
        `effectivePurchaseStatus` / `toAdsEnablement` read it. Once the purchase has been
        seen as owned, the screens and the ads stay "owned" until the process ends. That is
        **002 FR-3** ("the one exception is owned → not owned, which applies from the next
        cold start"), **002 AC-9.2** ("a foreground sync detects a revocation … ads stay off
        until the next cold start") and plan D-9.
      - **The stack below the app does not cache purchases:**
        - rn-payment's `querySnapshot` revokes whatever the store stops reporting.
        - The adapter's `queryOwned` passes `getAvailablePurchases()` straight through.
        - openiap-google 4.2.1's `getAvailablePurchases` calls
          `HelpersKt.restorePurchases(billingClient, …)` → `queryPurchasesAsync`
          (bytecode). It caches only products (`ProductManager`).
      - **So AC-6.6 is a spec error in 004, not a defect.** It reads "when the app next
        returns to the foreground" while citing 002 US-9, which says the next cold start.
        Measured against 002 the result is ✓: Play had the revoke within about a minute,
        and the next cold start showed ads at once, today and on 2026-11-22.
      - **Not directly observed:** the engine reporting `not_entitled` on the warm sync
        (release builds do not log it). `setprop log.tag.RnIap DEBUG` makes
        react-native-iap log `getAvailablePurchases result: {purchaseCount…}` on a release
        build, if that is ever wanted.
      - **The earlier hypothesis is withdrawn.** It said `queryPurchasesAsync` serves a
        warm connection from a stale Play Store cache, under "Payment half" above and in
        the `C:\cms` branch's test header. `foregroundReconnectAfterMs` solves a problem
        that does not exist. **Recommendation:** discard the branch and do not publish
        rn-payment 0.11.0 from it.
      - **AC-6.5 (decline) probably has a different, ordinary cause.** That purchase was
        never owned, so the latch does not apply. On 2026-11-22 it was watched with the app
        kept in the foreground, so no foreground event (and no sync) ran until the cold
        start. Not re-tested.
- **GMA test creative's body text, correction to SL-4.** On vc 5 (2026-11-29) the
  accessibility tree does contain the body text "You've loaded a test ad from AdMob. Way
  to go!". SL-4's "exposes only `Test Ad`" was true of that run, not of GMA 25.5.0 in
  general. Hold the suggested CHANGELOG wording until it reproduces.

  What reading the code ruled out (2026-11-28):
  - The app does intend a foreground resync. `ReminderProvider` calls `sync()` on
    `AppState` "active", which runs `runMaintenance()` → `maintenance.runAutomatic(
    'foreground')` and then `reconcileReminders`.
  - rn-notification's re-anchor step (`src/maintenance/reanchor.ts` in `C:\cms`) does not
    filter by trigger. It compares `deps.timeZone()` with each pending entry's
    `anchoringGeneration`.
  - The reader (`createPlatformTimeZoneReader`, `src/schedule/anchor.ts`) calls
    react-native-localize 3.7.0's `getTimeZone()` on every run, which is a native
    `TimeZone.getDefault().id`. Android resets that default in running processes on a zone
    change, so the reader should not be stale.

  Remaining candidates: the maintenance controller throttles or skips the `'foreground'`
  automatic run, or the app's foreground path does not reach it (the `AppState` event, or
  `running.current` still set from an earlier run). Payment has its own path
  (`MonetizationProvider` → `handleForeground()`), so a shared `AppState` cause would
  explain both. **Follow-up:** reproduce on a debug build with `installSdkSink` diagnostics
  and a log line in both `AppState` handlers, on the baseline APK and on the final one.
  Readme note for rn-notification: the README says the package itself runs the steps on
  foreground, but an app that wires `initialize()` by hand (this app) must call
  `runAutomatic` itself. That is worth stating next to the `./advanced` entry.

- **AC-6.6 is pre-existing, not an iap 17 regression.** SL-4 saw exactly the same on iap
  16.7.3: 10 foreground cycles over 13 minutes, then a cold start picked the revoke up. The
  app calls `runtime.payment.handleForeground()` on every `AppState` change to `active`
  (`MonetizationProvider.tsx:111-121`), and rn-payment rate-limits that to once a minute.
  So either the foreground sync is not reaching Play, or Play Billing answers a warm
  connection from the Play Store's local purchase cache, which a fresh connection at cold
  start bypasses. Effect: a refunded-and-revoked user stays ad-free until the next cold
  start. That is the generous direction (no paying user sees ads), but it breaks 002 US-9
  and spec AC-6.6 as written. **Follow-up, outside this upgrade (FR-5):** find which side
  it is, using rn-payment's diagnostics on a debug build, and either fix it or reword 002
  AC-9.x / spec AC-6.6 to "at the next launch".
  **Superseded 2026-11-29:** neither side. The app latches owned for the process (002 FR-3,
  AC-9.2), and Play had the revoke within a minute. 002 already says "next cold start", so
  only 004 AC-6.6 was reworded (spec r2). See "Resolution" under the SL-6 follow-up.

### Pre-existing, not caused by this upgrade (spec AC-7.5)

How each item was classified. No item was reproduced on the baseline APK itself. The
phone runs the Play-signed vc 4, and the baseline APK is upload-key signed, so installing
it means an uninstall that wipes the test state. Each item is instead classified by code
equivalence: every app file and every SDK source file on its path is identical to the
baseline's. The app diff is two import statements; the SDK diffs come from the release tags
in `C:\cms`. Payment also has an iap 16 observation (SL-4).

- **"Delete all data" also resets the display mode, and was seen resetting the language.**
  Before SL-3's AC-5.3 the phone was on 日本語 + Dark; afterwards it was English +
  Automatic. 001 FR-054 lists tasks, repeat rules, overrides and reminders, not settings.
  - **Display mode** lives in the SQLite `settings` collection
    (`src/services/db/settingsRepository.ts`). `destroyAll` deletes the whole scope, so it
    goes with the tasks. This is the app's design since 001, unchanged.
  - **Language** lives in its own MMKV instance (`taskmanager.i18n`,
    `src/i18n/storage.ts`), which nothing on the wipe path removes. The wipe reboots the
    tree (`App.tsx` `withReboot`), and a second `i18n.init()` is a no-op ("runs once").
    The cause is not found.
  - Every package on the path is unchanged in code:
    - rn-i18n `0.4.1..0.4.2` has no source diff (MIGRATING.md only);
    - rn-local-db `0.6.0..0.7.0` changes only tests, docs and `package.json`;
    - react-native-mmkv is not part of this upgrade.

  So it is pre-existing by code equivalence. **Follow-up:** whether a wipe should keep
  preferences is a spec question for 001 FR-054. The language reset needs a debug-build
  repro.

- **A notification tap does not highlight the task.** 001 US-6 and spec AC-2.2 say a tap
  "opens that task's day with the task highlighted". The app only moves the timeline to the
  day (`TimelineScreen.tsx`, the `pendingTarget` effect). `focusTaskId` is declared in
  `src/app/navigation/routes.ts` but nothing reads it. The code is unchanged since `0715373`
  (this feature's diff touches only two import statements), so the baseline behaves the same.
  Seen with Fixture E: after the tap, its row looked like the other overdue rows.
- **A tap while Settings is open leaves Settings on top.** With the app backgrounded on
  Settings, tapping Fixture A's notification resumed the app on Settings; the timeline
  underneath stayed on today. Same code path, same pre-existing status.

## Not verified

_Filled as checks are skipped or cannot complete (AC-3.4)._

- AC-1.7 "installs and starts" was checked on an emulator, not a phone. US-1 does not
  require a physical device; SL-2 installs the same APK on one.
- AC-4.3 (consent form in a consent region, on bridge 17): not verifiable with rn-ads 0.10.0
  on a physical phone, because there is no test-device ID option, and not reachable on the
  emulator, because it has no Play billing. Details under SL-4.
- AC-7.1 (final build installed over a fixture-bearing baseline through Play): not run, by
  the user's decision on 2026-11-22 to go straight to vc 4 and treat its results as the
  reference. Upgrade-in-place was verified per stage instead: SL-2 (SDK-only over
  baseline) and SL-3 (op-sqlite 19 over SDK-only), both sideloaded. The ads-bridge and iap
  stages were installed over earlier builds without a fixture.
- AC-6.7 (development build: Buy blocked, no store transaction): skipped by the user's
  decision on 2026-11-22. It cannot run on the emulator (no Play billing, so no BUY to
  block), and running it on the phone would mean swapping the Play install for a
  debug-signed build. The development payment block itself is unchanged code since
  `0715373`; it is rn-payment's `environment_blocked` path.
- AC-7.5, reproduction on the baseline APK: no deviation was reproduced on the baseline
  build itself. Each was classified as pre-existing by code equivalence: identical app
  files, and identical SDK source between the release tags. Payment also has the iap 16.7.3
  observation. The reason it was not run: the phone holds the Play-signed vc 4, and the
  upload-key-signed baseline cannot install over it without an uninstall that wipes the
  test state.
- AC-2.4 on the SDK-only build specifically: not run, since the account owned Remove ads
  until 14:31. The same check (banner fills, "Test Ad" badge) passed on the later ads17
  build (AC-4.1) and is repeated on the final build in SL-5.
