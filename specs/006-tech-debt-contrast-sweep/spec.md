---
status: done
rev: 2
gate: none
approved_rev: 2
---
# Tech-debt and contrast sweep (2026-12)

## Goal

When the app is in dark mode, the Android date picker is unreadable: the weekday row and all
the day numbers are white on a white body. The time picker hides its keyboard-input toggle the
same way. Cold-starting the app in dark mode while the phone is light flashes a light launch
screen first. The checks that should have caught this only compare colour values, and one of
the colours they protect has no visible effect. This feature makes every native surface the app
controls follow its Display setting with readable contrast, and replaces that check with one
that holds. It also pays or retires the open verification debts of features 002, 004 and 005.
The findings behind each item are in `temp/handoff-tech-debt/VERIFICATION.md` (2026-12-05).

## User stories

### US-1 The date and time pickers are readable in both modes (P1)

As a user who keeps the app dark, I want the pickers that open from the task form to be
readable, so that I can choose a date or a time at all.

- AC-1.1 Given the app's effective mode is dark (Display = Dark, or Automatic on a dark
  phone), when the date picker opens, then the month title, the previous/next arrows, the
  weekday row and every day number are visible, and each text pair on the picker body has a
  contrast of at least 4.5:1.
- AC-1.2 Given the same, when the time picker opens, then the dial numerals, the keyboard-input
  toggle and CANCEL/OK are visible, with text at least 4.5:1 and the toggle icon at least 3:1
  against what they sit on.
- AC-1.3 Given the app's effective mode is light, when either picker opens, then it meets the
  same thresholds, and its body is the app's surface colour, not plain white.
- AC-1.4 Given each of {phone light, phone dark} × {Display Automatic, Light, Dark}, when both
  pickers open, then each one shows the variant of the app's effective mode for every colour
  on it (accent, header, body, text); none mixes light and dark.
- AC-1.5 Given a task whose start is 22:00, when the time picker opens, then it shows a
  24-hour dial set to 22:00, matching the 24-hour times the form and the timeline show.
- AC-1.6 Given a picker opened and confirmed or dismissed, when the form returns, then the
  value and the keyboard state behave as before this feature (no regression in what is saved).

### US-2 The launch screen follows the Display setting (P2)

As a user who chose Dark or Light in Display, I want the app to open in that mode from the
first frame, so that it does not flash the opposite colour at me.

- AC-2.1 Given the phone is light and Display = Dark, when the app is cold-started, then no
  frame between the tap and the timeline shows a light full-screen background.
- AC-2.2 Given the phone is dark and Display = Light, when the app is cold-started, then no
  frame shows a dark full-screen background.
- AC-2.3 Given Display = Automatic, when the app is cold-started on a light or a dark phone,
  then the launch screen matches the phone, as it does today.
- AC-2.4 Given Display was changed and the app is then cold-started, when it opens, then the
  launch screen already uses the new choice.

### US-3 The native colour check means something (P2)

As the maintainer, I want a failing test whenever a native surface would render an unreadable
pair or ignore the colour copied into it, so that a defect like US-1 cannot pass the suite.

- AC-3.1 Given each native colour copied from a token, when the tests run, then a test fails
  if the copy disagrees with its token (as today) **or** if no native style that the pickers
  use references it.
- AC-3.2 Given the picker body colour in light and dark, when the tests run, then a test fails
  if the platform's primary and secondary text colours for that mode, or the accent, fall
  below the AC-1.1/AC-1.2 thresholds on it.
- AC-3.3 Given the pre-fix `styles.xml`, when the new tests run against it, then at least one
  fails (the test is shown to catch the defect it exists for).

### US-4 Verification debts from 002, 004 and 005 are paid or retired (P3)

As the maintainer, I want every open "not verified" claim either observed or retired with a
reason, so that the records stop carrying debt nobody intends to pay.

- AC-4.1 Given the reminder provider mounted, when a diagnostic event reaches the sink it
  installs, then a test asserts the error-log row it writes (the event's code and the
  operation `reminder.sdk`, nothing else), and that unmounting uninstalls the sink. Which
  events reach the sink stays covered by `diagnostics.test.ts`.
- ~~AC-4.2~~ (r2: not met — react-native-notify-kit shows the lost reminder late, before the app's code runs; the fix is an rn-notification change, moved to its own spec as the owner agreed on 2026-12-06) Given a reminder whose alarm was lost while the app was not running (force-stop),
  when the app next starts after its due time, then no late notification is shown — observed
  on the emulator and recorded; whether the sweep or the lost alarm is the reason is recorded
  as what could and could not be told apart.
- AC-4.3 Given a day with 5,000 tasks on the device, when the timeline opens and is scrolled
  for 10 s, then the render time against SC-004 and the frame figures against SC-006 are
  measured and recorded; a failure becomes a follow-up, not a refactor in this feature.
- AC-4.4 Given TalkBack on, when the task form, both pickers and a timeline with a done, an
  overdue and a skipped row are read, then every interactive element announces a role and a
  label, and the result is recorded with any defect found.
- AC-4.5 Given the 004 and 005 "Not verified" lists, when this feature's record is read, then
  each item is marked observed (with where) or retired (with the sentence that says why).

### US-5 The records match reality (P3)

As the maintainer, I want the project's records to say what is true, so that the next round
does not start from stale facts.

- AC-5.1 Given `docs/standards.md` `## Design`, when read, then it names the rn-theme version
  the app runs and states that the token values used by the design system are unchanged since
  1.0.0.
- AC-5.2 Given `specs/002-ads-and-remove-ads/plan.md`, when read, then SL-6 lists the release
  steps done outside the repo with their dates and source, and what is still open with who owns
  it; the 5,000-task and cold-start checks point to this feature's record.

## Requirements

- FR-1 Every threshold is WCAG 2.x: 4.5:1 for text, 3:1 for icons and other non-text marks.
- FR-2 No SDK package version changes in this feature, and no new JavaScript dependency.
  Native code added to the app is allowed where a fix needs it and is justified in the plan.
- FR-3 `@react-native-community/datetimepicker` stays on its current version.
- FR-4 Every change traces to an AC here; no refactor for tidiness (Q7 in the verification).
- FR-5 The Display setting's stored values and its meaning are unchanged; only where it takes
  effect grows.
- FR-6 Results observed on hardware are recorded in `upgrade-record.md` in this folder, in the
  house style of 004 and 005, with a "Not verified" section.

## Non-goals

- Upgrading React Native (0.86 → 0.88) or any native library — a later round.
- Restyling the pickers beyond readability: header colour, typography and shape stay platform.
- The keyboard's own theme, which belongs to the input method.
- Any SDK change; those go in the SDK repo's own specs, after this one.
- The Play Console and AdMob release stages of 002 — the owner runs those.

## Assumptions

- A 24-hour picker is a defect fix, not a behaviour change: the app shows every time as
  24-hour (`src/lib/date.ts`, `hourCycle: 'h23'`), and the picker was the one place that did
  not.
- The picker body is `color.surface`, not the raised `color.surfaceContainerHigh` that
  `styles.xml` intended: the platform draws the weekday row in 54 % black, which reaches only
  4.38:1 on the raised tone in light and 4.56:1 on `color.surface`. Recolouring the platform's
  own text would mean copying two more tokens into native XML for a tint nobody asked for.
- US-2 is judged on Android 12+ (API 31+), where the system draws the launch screen from the
  app's own night mode once the app declares it. On API 24–30 the platform preview window
  keeps following the phone; there the app's own window is right from its first frame.
- The emulator is acceptable for every AC except AC-4.3 (performance needs the phone) and
  AC-4.4 if emulator TalkBack is unavailable.

## Changelog

- r1 (2026-12-05): created from the Q1–Q12 verification pass.
- r2 (2026-12-12): retired AC-4.2, which the record found not met; its fix moved to a
  separate rn-notification spec.
