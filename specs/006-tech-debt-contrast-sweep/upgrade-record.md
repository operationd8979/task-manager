# Upgrade record: tech-debt and contrast sweep (006)

What this round changed in `task-manager`, what was observed on a device, and what was paid
or retired from the 004 and 005 records. Written as it happened. Baseline: branch
`006-tech-debt-contrast-sweep` from `4b511c6` (the 005 merge, the code of vc9). No SDK
version changed in this app; rn-theme stays at 1.3.3.

## The build

- vc10, `1.0-10`, production environment:
  `npm run build:apk -- -Environment production -VersionCode 10` with
  `TEMP=C:\gtmp TMP=C:\gtmp`. `BUILD SUCCESSFUL in 24m 47s` (log `C:\gtmp\build-006.log`).
- `.artifacts/android/TaskManager-1.0-10-release.apk`, SHA-256
  `6def3b06a591791f707b0a39276fd4085e3b12dedd5c3deff9d4e04b92c7d592`.
- Installed with `adb install -r` over vc9 on the emulator `Pixel_3a_API_36` (Android 16,
  1080×2220, 480 dpi, `google_apis` userdebug). Not installed on the phone: it holds the
  owner's test data and nothing in this round needed hardware (owner's rule, 2026-12-05).
- Gate on the final tree: `npx tsc --noEmit` clean, `npm run lint` clean, `npm test` 51
  suites / 466 tests passed, `npm run check:native` 49 declared, 0 missing.

## Device evidence

Screenshots and recordings are in `temp/handoff-tech-debt/verification/vc10/` (git-ignored,
kept on the build machine). Pixels were read from `screencap` PNGs, not judged by eye.

### Pickers (US-1)

- **AC-1.1–AC-1.4, all six combinations** of {phone light, phone dark} × {Display
  Automatic, Light, Dark}, both pickers each (`pickers_matrix.png`, `v_date_*`,
  `v_time_*`). The body pixel at (150, 1600) on the date picker and (150, 1680) on the time
  picker reads `#FFF8F6` whenever the effective mode is light and `#181211` whenever it is
  dark, in all twelve captures. Every capture shows one mode only: phone dark with Display
  Light gives the light picker, phone light with Display Dark the dark one.
- Contrast on those bodies, with the platform's own text colours composited: light primary
  text 15.49:1, secondary (weekday row) 4.55:1, accent CANCEL/OK `#BB1800` 6.17:1; dark
  primary 18.53:1, secondary 9.38:1, accent `#FFB4A6` 10.88:1. The same pairs are asserted
  by `nativeColors.test.ts`. The month arrows and the keyboard toggle are visible in all
  twelve captures.
- The header is the framework's: `#BB1800` (the app accent) in light, `#555555` in dark,
  white text on it at 7.46:1. Dark's header is a neutral grey rather than an app colour; it
  is the dark variant, so AC-1.4 holds, and nothing in this feature themes the header.
- **AC-1.5.** The time picker is a 24-hour dial in all six combinations. Setting 22 on the
  hour ring and 00 on the minutes made the field read `Starts, 22:00`; reopening the picker
  showed the dial at 22:00 (`v_time_reopen22.png`).
- **AC-1.6.** A date picked through the date picker (6 Dec) and that 22:00 start were saved:
  the timeline for Sunday 12/6 lists `22:00, Picker22`. Dismissing either picker with Back
  left the field's value as it was (each matrix capture was dismissed that way, and the form
  still read `Starts, 23:00` afterwards). Whether the soft keyboard reopens on return was not compared
  against vc9; nothing about it changed in code.

### Launch screen (US-2)

Cold starts recorded with `screenrecord` from a force-stopped app, frames sampled at
(30, 450) after scaling to 270 px wide:

| Phone | Display | Frames between launcher and timeline | Result |
|---|---|---|---|
| light | Dark, first start after installing vc10 over vc9 | `#F7F7F7` (light splash) | flash, once |
| light | Dark, every later start | `#2E2E2E`, then the dark app | AC-2.1 met |
| dark | Light, first start after changing the mode | `#F7F7F7`, then the light app | AC-2.2 and AC-2.4 met |
| dark | Light, second start | `#F7F7F7`, then the light app | AC-2.2 met |
| dark | Automatic | `#2E2E2E`, then the dark app | AC-2.3 met |
| light | Automatic | `#F7F7F7`, then the light app | AC-2.3 met |

- The one flash left is the first start after upgrading from vc9 with Display already Dark:
  vc9 never wrote the native copy of the choice, so the system has nothing to read until JS
  writes it on that start. Every start after that is correct. Users who never chose Dark or
  Light see no difference.
- **flash-card does the same thing.** Its 1.0.4 (vc4) build on the same emulator, phone
  light and Appearance = Dark: every cold start shows `#F7F7F7` for about a second, then the
  dark app (`fc1_*`, `fc2_*`). It calls rn-theme's `applyThemeMode` and nothing native, as
  task-manager did before this feature. Appearance was put back to System afterwards.
  Moving the native half into rn-theme is an interface change and is the owner's decision.

### A reminder whose alarm was lost to a force-stop (AC-4.2) — fails

Emulator, vc10, phone light, Display Automatic:

1. 22:27 — task `ForceStop`, today 23:00, reminder on, 5 min before. `dumpsys alarm` listed
   the app's RTC_WAKEUP alarms at 22:55 and 23:00 (and 22:00 tomorrow for another task).
2. 22:27:37 — `am force-stop`. The app's alarms: 0. Its notifications: 0.
3. 23:02:09 — still not running, 0 alarms, 0 notifications. Nothing fired at 22:55 or 23:00,
   as expected with the alarms gone.
4. Before starting the app, notify-kit's own store (`databases/notifee_core_database`,
   table `work_data`, read as root) still held `task:t_mxakg9ci_c1e63n9v` (the 22:55
   reminder) and `cms.stop:9719c79ecc94c362` (23:00), both past.
5. 23:02:36 — app started from the launcher. Logcat, before any JS ran:

   ```
   23:02:38.215 NOTIFEE (RebootReceiver): Received reboot event
   23:02:38.242 NOTIFEE (NotifeeAlarmManager): Firing stale non-repeating trigger once
                within grace period (age 458242ms): task:t_mxakg9ci_c1e63n9v
   23:02:38.245 ... (age 158245ms): cms.stop:9719c79ecc94c362
   23:02:38.834 ReactNativeJS: Running "TaskManager"
   23:02:38.913 NOTIFEE (NotificationManager): Removing notification with id cms.stop:…
   ```

6. Result: **the `ForceStop` reminder was shown 7 min 38 s late**, on `task-reminder.v1`,
   category alarm, and was still in the shade afterwards. The store then held only the
   other task's entry; the 22:00-tomorrow alarm was back.

What can and cannot be told apart:

- The late notification comes from react-native-notify-kit 10.5.0's native reschedule path,
  which treats this start like a reboot and fires a passed one-shot trigger "within grace
  period". It runs before the JS bundle starts, so rn-notification's past-entry sweep never
  gets a chance at it. The sweep did not cause it and could not have prevented it.
- Whether the sweep then ran on that start cannot be seen in a release build: both entries
  were already gone from the store (fired), so there was nothing left to sweep.
- The grace period's length is not known. 458 s was inside it; nothing longer was tried.
  The library's docs could not be read from here (the docs site timed out).
- rn-notification's README says an entry past because "the app simply was not running when
  it was due" is cancelled with no catch-up. That holds for the zone-change route (005) but
  not for this one. The fix, or a corrected sentence, belongs in rn-notification; it is
  reported to the owner as a finding, not fixed here.

### 5,000 tasks (AC-4.3)

Seeding needed no product code. The emulator image is `userdebug`, so `adb root` reaches
the app's unencrypted store (`files/chipmobilesdk-localdb/…/data.db`, table `c_tasks`). A
copy got 5,000 rows on 2026-11-30 (`Seed 0000`–`Seed 4999`, times spread over the day, one
in three done, reminders off so nothing was scheduled), went back with the app's owner and
SELinux label, and was removed the same way afterwards (`deleted 5000`). The phone was not
touched (D-5).

- **SC-004, met on the emulator.** Fresh process, timeline on 1 Dec, then Previous day.
  `screenrecord --bugreport` stamps every frame. The tap was injected at 23:14:29.895–.920;
  the first changed frame is 23:14:30.027, and the full rows are on screen at
  23:14:30.213 (frame 12), settled by 30.225. Tap to full timeline: **about 0.30 s**
  against the 0.5 s budget (`p5k2_*`).
- **SC-006, not judgeable here.** 10 s of continuous swipes on that day:
  `dumpsys gfxinfo` 505 frames, 73 janky (14.46%), median 31 ms, p90 53 ms, p99 69 ms.
  The same swipes in the system Settings app on the same emulator: 479 frames, 15.66%
  janky, median 29 ms. The emulator cannot hold 60 fps for the platform's own list, so
  these numbers say the timeline is no worse than Settings here, and nothing about the
  low-end phone SC-006 names.
- Seen in passing: with "BACK TO TODAY" showing, the day title truncates to
  `Monday 11…`. Not a regression of this round.

### Screen reader (AC-4.4)

TalkBack 16 on the emulator was switched on through `settings`, but swipe gestures injected
with `adb shell input` did not move its focus (the focus stayed on the window), so no
spoken pass was completed. TalkBack was switched off again and both settings read back as
before (`enabled_accessibility_services` null, `accessibility_enabled` 0).

What was checked instead is the accessibility tree TalkBack reads, from `uiautomator dump`,
with a done, an overdue and a skipped row on screen (`a11y_*.xml`):

- **Timeline:** every interactive element has a role and a label. Header buttons
  (Previous day, Open the date picker, Next day, Settings); per row a CheckBox ("Mark Lost
  done", unchecked; "Mark ForceStop not done", checked), a Button whose label carries time,
  title and state ("…, 44 minutes LATE, …", "…, DONE, …", "…, SKIPPED, …"), and "More
  actions". A skipped occurrence's toggle is a Button "Un-skip Weekly".
- **Form:** Close, Task name (EditText), Date/Starts/Ends buttons with their values, the
  duration buttons, "No end time" with `selected=true`, Repeat, Reminder (Switch, with
  checked state), Note (EditText), CREATE TASK. All labelled.
- **Pickers:** the framework's own nodes. Date: Previous month / Next month, each day as
  "05 December 2026", CANCEL, OK. Time: hour and minute, "Switch to text input mode for the
  time input.", CANCEL, OK. All labelled.
- **Defect found:** while the task form's bottom sheet is open, the timeline under it stays
  in the accessibility tree (header buttons and every row are still listed). A screen-reader
  user swiping through the form can land behind the sheet. **Fixed after the vc10 pass:**
  every open `Sheet` registers with `SheetPresenceProvider`, and `HiddenWhileSheetOpen`
  (around `RootStack` in `App.tsx`) sets `importantForAccessibility="no-hide-descendants"`
  while any sheet is open (`src/components/SheetPresence.tsx`, test
  `SheetPresence.test.tsx`). The device check is in the vc11 pass below.
- Minor: a done row's checkbox is labelled "Mark … not done" and is also `checked`, so it
  would be read as both. Left as it is.

## vc11: the screen-reader fix on a device

- vc11, `1.0-11`, production environment, same command with `-VersionCode 11`.
  `BUILD SUCCESSFUL in 12m 22s` (log `C:\gtmp\build-006-vc11.log`).
  `.artifacts/android/TaskManager-1.0-11-release.apk`, SHA-256
  `210fa7dca89008ef2f7b232f11624db618b9062281e81e61d842a0f00291fa87`. Installed with
  `adb install -r` over vc10 on the same emulator. Gate on that tree: `npx tsc --noEmit`
  clean, `npm run lint` clean, `npm test` 52 suites / 469 tests passed.
- **Method.** `uiautomator dump --compressed`, which keeps only the nodes a screen reader is
  given. The plain dump also lists views marked unimportant, so it shows the timeline in both
  builds and cannot tell them apart; the vc10 finding above holds in the compressed view
  too (control below).
- **vc11, form open:** the backdrop, then only the form's own nodes (Close, Task name, Date,
  Starts, Ends, the duration buttons, No end time, Repeat, Reminder, Note, CREATE TASK). No
  header button, row or "+ NEW TASK".
- **vc11, form closed:** the header, both rows and "+ NEW TASK" are back.
- **Control, vc10 reinstalled with `install -r -d`, form open:** the header, both rows and
  "+ NEW TASK" are listed before the form's nodes. vc11 was then installed again.
- **Regression:** two cold starts with Display Automatic on a light phone show the light
  splash (`#F7F7F7`) and then the timeline; the date picker from the form is still themed
  (light surface, brand header). Evidence in `temp/handoff-tech-debt/verification/vc11/`.

## vc12: rn-theme 1.4.0 replaces the app's own night-mode module

- rn-theme 1.4.0 (its spec 017) records the mode natively from `applyThemeMode`, so the
  app's `NightMode` TurboModule, its `codegenConfig`, the `MainApplication` registration and
  the `MainActivity` hook are removed (commit `c9add26`). rn-notification 0.12.0 comes in
  the same commit; it only adds exported types, nothing in the app changes for it.
- **What had to change in the app.** "Tự động" followed the phone by calling
  `applyThemeMode('light' | 'dark')`. On 1.4.0 each of those calls would also be recorded
  natively and pin the app to whichever scheme the phone had. `applyDisplayMode` now records
  the user's choice through `applyThemeMode` once (Tự động as `system`) and follows the phone
  with `UnistylesRuntime` directly (`src/theme/mode.ts`, `applyDisplayMode.test.ts`).
- Gate: `npx tsc --noEmit` clean, `npm run lint` clean, `npm test` 53 suites / 472 tests,
  `npm run check:native` 49 declared, 0 missing.
- vc12, `1.0-12`, production environment, `-VersionCode 12`. `BUILD SUCCESSFUL in 11m 45s`
  (log `C:\gtmp\build-vc12.log`; it shows `:chipmobilesdk_rn-theme` codegen running from the
  published package). `.artifacts/android/TaskManager-1.0-12-release.apk`, SHA-256
  `68b5a7a1afe855f596c68568d6eb491901acdfbcdef6c2983695e76b025f4d22`.
- **Upgrade in place:** installed with `adb install -r` over vc11 on the emulator. 6 tasks in
  `c_tasks` before and after, first install time unchanged. The first start wrote
  `mode=system` to rn-theme's own preferences file. The old module's `display_mode.xml` is
  left behind; nothing reads it.

Cold starts recorded and read frame by frame as before (the blue frames are the launcher):

| Display | Phone | Starts | Launch screen, then app |
|---|---|---|---|
| Tối | light | 2 | `#2E2E2E` then `#14100C`, no light frame |
| Sáng | dark | 2 | `#F7F7F7` then `#FCF6F3`, no dark frame |
| Tự động | light | 2 | `#F7F7F7` then `#FCF6F3` |
| Tự động | dark | 1 | `#2E2E2E` then `#14100C` |

- **Tự động while the app is open:** phone dark → app `#181211`; phone light → `#FFF8F6`;
  dark → `#181211`; light → `#FFF8F6`. rn-theme's stored mode stayed `system` throughout.
- **Pickers:** the date picker is light under Tự động on a light phone, and dark under Tối
  on a light phone, matching the app.
- Afterwards: Display back to Tự động (stored `system`), phone light. Evidence in
  `temp/handoff-tech-debt/verification/vc12/`.

## The 004 and 005 "Not verified" items (AC-4.5)

Each item is now **observed** (with where) or **retired** (with why). None is left open
without an owner.

### 004 — SDK round 2 and native libraries

| Item | Verdict | Where, or why |
|---|---|---|
| AC-1.7 "installs and starts", emulator only | observed | 004 itself installed the same APK on the phone in SL-2 (`adb install -r`, first install time kept), and later builds have run there since (vc4 and vc5 from Play, vc9 sideloaded). |
| AC-4.3 consent form in a consent region | retired here, moved | Still not verifiable: rn-ads 0.10.1's `ConsentTestingOptions` still has no test-device ID, so a forced geography is ignored on a phone, and the emulator never reaches the consent step without Play billing. It belongs to 002's release pass, where ads and consent are finished; making it testable needs `testDeviceIdentifiers` in rn-ads, an interface addition for the owner to approve. |
| AC-7.1 final build over a fixture baseline through Play | retired | The owner decided on 2026-11-22 to go straight to vc4 and treat it as the reference. Upgrade in place was verified per stage (004 SL-2, SL-3), and again here for vc9 → vc10 on the emulator. |
| AC-6.7 development build blocks Buy | retired | Owner's decision, 2026-11-22. The emulator has no Play billing, and the phone would need its Play install swapped for a debug build. The blocking code (rn-payment's `environment_blocked`) is unchanged since `0715373`. |
| AC-7.5 reproduction on the baseline APK | retired | The deviations were classified pre-existing by code equivalence. Reproducing them needs the upload-key baseline installed on a phone that holds the Play-signed build, which means an uninstall that wipes test data. |
| AC-2.4 on the SDK-only build | observed | The same check (banner fills, "Test Ad" badge) passed on the ads17 build (004 AC-4.1) and the final build (004 SL-5). |

### 005 — rn-notification 0.11.0

| Item | Verdict | Where, or why |
|---|---|---|
| A-4, the 0.10.1 error-log baseline | retired | It could only be read before vc8 replaced vc7. The phone now runs vc9, so the rows it would have been read from are gone. Nothing waited on it. |
| Upgrade in place over the Play build | retired here, moved | Not reachable from this machine: a Play upgrade needs an upload to the internal track, which is gated on the owner. vc9 → vc10 was installed in place on the emulator (sideload over sideload). The Play path is exercised when vc10 or its successor goes to the internal track. |
| The provider's mapping from a forwarded event to an error-log row | observed | `src/app/providers/__tests__/ReminderProvider.test.tsx` mounts the provider and asserts the row `{ code, operation: 'reminder.sdk' }` and nothing else, and that unmounting uninstalls the sink. Changing the `operation` string makes it fail (006 AC-4.1). |
| `PAST_ENTRY_FAILED` on a real device | retired | It needs the platform to refuse a cancellation, which cannot be arranged without fault injection inside the package. The app side of it is the sink seam above, now tested. |
| The sweep of an entry due while the app was not running | observed, and it fails | Reproduced with a force-stop: the reminder was shown late by notify-kit before the sweep could run. See AC-4.2 above. |

## Not verified

- **AC-4.2 is not met.** A reminder whose alarm was lost to a force-stop is shown late on
  the next start, by react-native-notify-kit before the app's code runs. The grace period's
  length was not measured. Fixing it is an rn-notification change.
- **SC-006 on target hardware.** The emulator misses the 60 fps budget on the system's own
  Settings list, so it cannot judge the timeline. The phone was not seeded (D-5). It needs a
  low-end phone that holds no test data worth keeping.
- **A spoken TalkBack pass.** Injected gestures did not drive TalkBack. Roles, labels and
  the hidden timeline (vc11) were checked from the compressed accessibility tree instead.
- **Anything on the phone.** vc10, vc11 and vc12 were not installed on the S25 Ultra; Samsung's handling of
  `setApplicationNightMode` on the launch screen is therefore unobserved.
- **Upgrade over the Play build** (005's item): waits for an internal-track upload.
- **Keyboard state after a picker closes** (AC-1.6): not compared with vc9.
