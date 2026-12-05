import {
	DIAGNOSTIC_CODES,
	type DiagnosticEvent,
	type EventSink,
} from '@chipmobilesdk/rn-notification';

import type { ErrorLogInput } from '../../logging/errorLog';

/**
 * Which SDK diagnostics reach the app's error log on 0.11.0.
 *
 * The filter under test is `runtime.ts`'s own sink: it drops every code the
 * package's `isNonFailure` accepts, except the missing repeat-stop handler, and
 * forwards the rest to whatever `setNotificationDiagnosticSink` installed. So
 * the package's root entry is deliberately NOT mocked — the real
 * `NON_FAILURE_CODES` of the installed version is what decides each case here,
 * which is the whole point: it fails if 0.11.0 ever stops declaring `REANCHOR`
 * or `PAST_ENTRY_CANCELLED` as non-failures.
 *
 * Only `./advanced` and the engine are faked, and only as far as `build()`
 * walks them, to get at the event sink the app hands to `initialize`.
 */

let capturedSink: EventSink | undefined;

jest.mock('../engine', () => ({
	notificationEngine: () => ({
		retireTone: async () => false,
	}),
}));

jest.mock('@chipmobilesdk/rn-notification/advanced', () => ({
	initialize: async (config: { eventSink: EventSink }) => {
		capturedSink = config.eventSink;
		return {
			runtime: {
				state: {},
				maintenance: { runAutomatic: async () => undefined },
				registry: { register: () => undefined },
			},
		};
	},
	createMmkvStore: () => ({}),
	createToneResolver: () => () => undefined,
	createPlatformTimeZoneReader: () => () => 'Asia/Ho_Chi_Minh',
	createPermissions: () => ({
		getPermissions: async () => ({ exactAlarm: 'granted' }),
		getBackgroundRestrictions: async () => ({}),
		onPermissionChange: () => undefined,
	}),
	createChannels: () => ({
		apply: async () => ({}),
		appliedVersions: () => ({}),
	}),
	createReconciler: () => ({ reconcile: async () => ({}) }),
	createInteractions: () => ({ collectInitial: async () => undefined }),
	createSnapshot: () => ({ capture: async () => ({}) }),
	createReAnchorStep: () => ({}),
	createVerifyStep: () => ({}),
	createPermissionRefreshStep: () => ({}),
}));

const event = (code: string): DiagnosticEvent => ({
	code,
	severity: 'warn',
	message: 'from the package',
	at: 1_700_000_000_000,
	context: { id: 'task:t1' },
});

/**
 * One event in, and whatever the app's log would have been asked to record.
 * The sink is cleared afterwards: it is module-level state, and Principle VII
 * is the reason the provider clears it on unmount too.
 */
function rowsFor(ev: DiagnosticEvent): DiagnosticEvent[] {
	const { setNotificationDiagnosticSink } = require('../runtime') as typeof import('../runtime');
	const rows: DiagnosticEvent[] = [];
	setNotificationDiagnosticSink(e => rows.push(e));
	try {
		capturedSink?.(ev);
	} finally {
		setNotificationDiagnosticSink(null);
	}
	return rows;
}

beforeAll(async () => {
	const { getNotifications } = require('../runtime') as typeof import('../runtime');
	await getNotifications();
	// Without this the cases below would pass for the wrong reason: no sink, no
	// rows, every expectation of an empty log satisfied.
	expect(capturedSink).toBeInstanceOf(Function);
});

describe('what the SDK reports and what the error log keeps', () => {
	it('keeps a successful re-anchor out of the log (AC-4.1)', () => {
		expect(rowsFor(event(DIAGNOSTIC_CODES.REANCHOR))).toEqual([]);
	});

	it('keeps a swept past entry out of the log (AC-4.3)', () => {
		expect(rowsFor(event(DIAGNOSTIC_CODES.PAST_ENTRY_CANCELLED))).toEqual([]);
	});

	it('records one row for a past entry it could not cancel (AC-4.4)', () => {
		const rows = rowsFor(event(DIAGNOSTIC_CODES.PAST_ENTRY_FAILED));

		expect(rows).toHaveLength(1);
		expect(rows[0].code).toBe(DIAGNOSTIC_CODES.PAST_ENTRY_FAILED);
	});

	it('keeps a pending-set discrepancy out of the log (AC-4.5)', () => {
		expect(rowsFor(event(DIAGNOSTIC_CODES.PENDING_SET_DISCREPANCY))).toEqual([]);
	});

	it('still records a missing repeat-stop handler, non-failure though it is', () => {
		const rows = rowsFor(event(DIAGNOSTIC_CODES.REPEAT_STOP_HANDLER_MISSING));

		expect(rows).toHaveLength(1);
	});
});

describe('what a log row can carry (FR-10)', () => {
	it('has no place for a cause, so the sink cannot leak one', () => {
		const row: ErrorLogInput = {
			code: DIAGNOSTIC_CODES.PAST_ENTRY_FAILED,
			operation: 'reminder.sdk',
			// @ts-expect-error FR-10: the row carries a code and an operation; the
			// identifier and cause of a failed cancellation stay in the SDK event.
			cause: new Error('platform refused'),
		};

		expect(row.code).toBe(DIAGNOSTIC_CODES.PAST_ENTRY_FAILED);
	});
});
