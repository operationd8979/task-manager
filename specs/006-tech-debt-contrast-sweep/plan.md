---
rev: 2
spec_rev: 2
design_rev: none
gate: none
approved_rev: 2
---
# Plan: Tech-debt and contrast sweep (2026-12)

## Context

- RN 0.86.2, React 19.2.3, New Architecture (bridgeless). AppCompat 1.7.1.
  `@react-native-community/datetimepicker` 9.1.0 opens the framework `DatePickerDialog` /
  `TimePickerDialog` with no theme, so `AppTheme`'s `android:datePickerDialogTheme` /
  `android:timePickerDialogTheme` → `AppPickerDialog` (`android/app/src/main/res/values/styles.xml`)
  decides their colours.
- Root cause of US-1 (VERIFICATION.md Q1): `AppPickerDialog`'s parent sets
  `android:windowBackground` to AppCompat's `abc_dialog_material_background`, a hard-coded
  white shape that only AppCompat's own dialogs tint. Every other colour already follows the
  app's effective mode.
- Display mode: `src/theme/mode.ts` → `Appearance.setColorScheme` → RN's `AppearanceModule`
  → `AppCompatDelegate.setDefaultNightMode` (not persisted). Called from `App.tsx` once
  settings load and from `SettingsScreen.tsx` on change. `MainActivity` handles `uiMode`
  config changes itself (manifest `configChanges`).
- The app has no native module of its own yet; `MainActivity.kt` / `MainApplication.kt` are
  the template's, package `com.taskmanager`.
- Times are 24-hour everywhere (`src/lib/date.ts`, `hourCycle: 'h23'`); `DateTimeField.tsx`
  does not pass `is24Hour`.
- Tests to extend: `src/theme/__tests__/nativeColors.test.ts`, `theme.test.ts` (has
  `contrastRatio`), `mode.test.ts`. The reminder diagnostics sink is set in
  `src/app/providers/ReminderProvider.tsx` and filtered in `services/notifications/runtime.ts`
  (`diagnostics.test.ts`).
- **Design**: none (readability fix to platform dialogs; no new screen).

## Approach

US-1 replaces the picker dialog's window background with the app's own inset shape filled with
`@color/app_dialog_surface`, so the colour copied from the token is finally what paints the
body, in each night variant. The time picker becomes 24-hour. US-2 adds a small app-side Turbo
Module that, whenever the Display setting is applied, (a) stores it in `SharedPreferences` and
(b) on API 31+ declares it with `UiModeManager.setApplicationNightMode`, which the system uses
for the launch screen; `MainActivity` applies the stored mode before `super.onCreate`. US-3
turns the native colour test into a check of what the pickers actually reference plus the
contrast of the platform's text on that body. US-4/US-5 are tests, device observations and
record edits.

- D-1 Own window background (inset shape, `@color/app_dialog_surface`) — over a
  `android:Theme.Material.*` dialog parent, because the framework parent would drop the
  AppCompat attributes the accent and corners already rely on, and over a theme-attribute
  colour in the drawable, because a named colour is what `nativeColors.test.ts` can pin.
  `app_dialog_surface` becomes a copy of `color.surface` (was `surfaceContainerHigh`): SL-1's
  contrast test showed AppCompat's 54 % black weekday row at 4.38:1 on the raised tone.
- D-2 `is24Hour` always true — over following the device's 12/24 setting, because the app
  never shows 12-hour time anywhere else (spec Assumptions).
- D-3 A codegen Turbo Module in the app (`codegenConfig` in `package.json`, spec in
  `src/theme/native/`) — over a legacy `ReactContextBaseJavaModule`, because the app is
  bridgeless and the legacy interop is not something to start depending on; and over persisting
  from `MainActivity.onPause` by reading `AppCompatDelegate.getDefaultNightMode()`, because the
  per-app night mode must change the moment the user picks Automatic, or `Appearance` keeps
  reporting the previously declared mode until the app is backgrounded.
- D-4 `TurboModuleRegistry.get` (nullable), so Jest and iOS run without the module and
  `mode.ts` treats it as absent.
- D-5 The 5,000-task measurement (AC-4.3) runs on the phone only if seeding needs no product
  code; the seeding method is chosen at SL-5. Otherwise it is recorded as not verified with the
  reason. It never seeds the owner's own app data.

## Changes

- `android/app/src/main/res/drawable/picker_dialog_background.xml` — add: inset 16 dp, square,
  solid `@color/app_dialog_surface`.
- `android/app/src/main/res/values/styles.xml` — change: `AppPickerDialog` sets
  `android:windowBackground` to it; comments say what paints what.
- `src/features/task-editor/components/DateTimeField.tsx` — change: `is24Hour`.
- `src/theme/native/NativeNightMode.ts` — add: codegen spec, `persist(mode: string): void`.
- `package.json` — change: `codegenConfig` (name `TaskManagerSpecs`, `jsSrcsDir`
  `src/theme/native`, Android package `com.taskmanager.specs`).
- `android/app/src/main/java/com/taskmanager/NightModeModule.kt`, `NightModePackage.kt` — add:
  persist to `SharedPreferences`, `setApplicationNightMode` on API 31+; a static reader for
  `MainActivity`.
- `MainApplication.kt` — change: register the package. `MainActivity.kt` — change: apply the
  stored mode before `super.onCreate`.
- `src/theme/mode.ts` — change: `createDisplayModeApplier` takes a `persistNative` dependency
  and calls it on every apply.
- `src/theme/__tests__/nativeColors.test.ts` — change: follow the picker style to the
  drawable and assert it fills with `app_dialog_surface`; contrast of the platform's text and
  the accent on that colour per variant. `mode.test.ts` — change: the new dependency.
- `src/app/providers/__tests__/ReminderProvider.test.tsx` — add (AC-4.1).
- `docs/standards.md` `## Design` — change: rn-theme version line (AC-5.1).
- `src/components/SheetPresence.tsx` — add; `Sheet.tsx`, `App.tsx` — change: hide the screens
  behind an open sheet from a screen reader (the defect AC-4.4 found).
- `specs/002-ads-and-remove-ads/plan.md` — change: SL-6 record (AC-5.2).
- `specs/006-tech-debt-contrast-sweep/upgrade-record.md` — add: device results, triage, Not
  verified.

## Data & interfaces

- New native module `NightMode`: `persist(mode: 'light' | 'dark' | 'auto'): void`, synchronous
  void, no events. App-internal; not an SDK surface.
- New `SharedPreferences` file `display_mode`, key `mode`, values as above. It mirrors the
  Display setting; the setting's own storage is unchanged (FR-5).

## Standards

- V Accessibility: the fix is judged by measured contrast on the rendered dialog, not by
  tokens; the time picker's keyboard toggle (the non-drag input) must be visible.
- VIII Type-safe, testable: the native dependency of `mode.ts` stays injected, so its logic is
  unit-tested without a device.
- Dependencies: no new package (FR-2). Native code justified in D-3.

## Slices

- [x] SL-1 Native colour check that fails on today's XML — covers US-3, AC-3.1, AC-3.2,
  AC-3.3 — verify: `npm test -- src/theme` fails on the unmodified `styles.xml` with a message
  naming the missing window background, before SL-2 starts.
- [x] SL-2 Readable 24-hour pickers — covers US-1, AC-1.1–AC-1.6, FR-1, FR-3 — verify:
  SL-1 tests green; release APK on the emulator, the 3×2 matrix (Display × phone) for both
  pickers captured with `screencap`, body pixel = `#FFF8F6` / `#181211`, text and toggle
  visible; pick a date and a time and see them saved.
- [x] SL-3 Launch screen follows Display — covers US-2, AC-2.1–AC-2.4, FR-5 — verify:
  `mode.test.ts`; on the emulator (API 36) `screenrecord` of cold starts for phone light +
  Dark and phone dark + Light shows no opposite-colour frame; Automatic follows the phone;
  switch the mode, cold-start, first frame matches.
- [x] SL-4 Error-log mapping test — covers AC-4.1 — verify: the new test passes and fails
  when the provider's `operation` string is changed.
- [x] SL-5 Device debts — covers AC-4.2–AC-4.5, FR-6 — verify: force-stop lost alarm observed;
  SC-004/SC-006 measured or recorded as not verified (D-5); TalkBack pass on form, pickers,
  timeline; 004/005 items triaged in `upgrade-record.md`.
- [x] SL-6 Records — covers US-5, AC-5.1, AC-5.2, FR-4 — verify: read the edited lines; full
  gate.

## Verification

- Fast: `npx tsc --noEmit` · `npm run lint` · `npm test -- <touched paths>`
- Full: `npx tsc --noEmit` · `npm run lint` · `npm test` · `npm run check:native` · release
  APK `npm run build:apk -- -Environment production -VersionCode <n>` with
  `TEMP=C:\gtmp TMP=C:\gtmp`
- Evidence (2026-12-05, vc10 on the emulator; details in `upgrade-record.md`):
  - AC-1.1–AC-1.4: 12 captures (6 modes × 2 pickers), body `#FFF8F6` / `#181211` in every
    one, single-mode colours; contrast 4.55:1 minimum (light weekday row) ✓
  - AC-1.5, AC-1.6: 24-hour dial, 22:00 set and saved, timeline shows `22:00, Picker22` ✓; the keyboard state
    after a picker closes was not compared with vc9 (record, "Not verified")
  - AC-2.1–AC-2.4: cold-start recordings, no opposite-colour frame except the first start
    after upgrading from vc9 ✓ — vc9 never wrote the native
    copy of the choice, so that one start cannot follow it (record)
  - AC-3.1–AC-3.3: `nativeColors.test.ts` fails on the old `styles.xml` (missing
    `android:windowBackground`) and passes now ✓
  - AC-4.1: `ReminderProvider.test.tsx`, fails when `operation` changes ✓
  - AC-4.2: **not met** — notify-kit fires the lost reminder 7 min 38 s late on the next
    start, before JS runs. Reported to the owner as an rn-notification finding. AC retired in spec r2;
    the fix is a separate rn-notification spec.
  - AC-4.3: SC-004 ≈ 0.30 s with 5,000 tasks; SC-006 frames measured and recorded, not
    judgeable on the emulator; a low-end phone run is the follow-up the AC allows ✓
  - AC-4.4: roles and labels from the accessibility tree; spoken pass not run; one defect
    (form sheet does not hide the timeline from the screen reader), fixed in vc11 and checked
    with `uiautomator dump --compressed` against vc10 (upgrade record, vc11 section) ✓ — from the tree TalkBack reads; a spoken
    pass is listed as not verified
  - AC-4.5: every 004/005 item observed or retired ✓
  - AC-5.1, AC-5.2: standards line and 002 SL-6 record edited ✓
  - Gate: tsc clean, lint clean, 51 suites / 466 tests, `check:native` 0 missing.

## Notes

## Changelog

- r1 (2026-12-05): created from spec r1, no design.
- r2 (2026-12-05): all slices done, evidence filled, AC-4.2 recorded as not met; SL-2's expected body pixels follow D-1 (`color.surface`);
  SL-5 verifies the force-stop case the spec's AC-4.2 names, not `am kill`.
