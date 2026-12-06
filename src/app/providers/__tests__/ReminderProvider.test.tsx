import React from 'react';
import ReactTestRenderer from 'react-test-renderer';
import type { DiagnosticEvent, EventSink } from '@chipmobilesdk/rn-notification';

import { ReminderProvider } from '../ReminderProvider';

/**
 * The one line between the SDK's diagnostics and the app's error log
 * (`errorLog.report({ code: event.code, operation: 'reminder.sdk' })`). Which
 * events reach it is `runtime.ts`'s filter, pinned by diagnostics.test.ts; this
 * pins what the provider writes for one, and that the sink dies with it
 * (specs/006 AC-4.1; 005's record listed it as covered by types and review only).
 *
 * Everything the provider reaches beyond that sink is faked just far enough for
 * it to mount: the notification service never resolves, so no reconcile runs.
 */

const mockInstalled: Array<EventSink | null> = [];

jest.mock('../../../services/notifications/runtime', () => ({
	setNotificationDiagnosticSink: (sink: EventSink | null) => mockInstalled.push(sink),
	getNotifications: () => new Promise(() => undefined),
}));

const mockReport = jest.fn();
// One object across renders, as the real provider's is.
const mockDatabase = { handle: {}, errorLog: { report: mockReport } };
jest.mock('../DatabaseProvider', () => ({ useDatabase: () => mockDatabase }));
jest.mock('../InterruptionProvider', () => ({ useInterruptions: () => null }));
jest.mock('../../../services/db/taskRepository', () => ({
	createTaskRepository: () => ({}),
}));
jest.mock('../../../services/db/recurrenceRepository', () => ({
	createRecurrenceRepository: () => ({}),
}));
jest.mock('@chipmobilesdk/rn-i18n', () => ({
	...jest.requireActual('@chipmobilesdk/rn-i18n'),
	useLocale: () => ({ locale: 'vi-VN' }),
}));

function event(code: string): DiagnosticEvent {
	// Context and a cause ride along on real events; neither may reach the log.
	return {
		code,
		context: { id: 'task:t1', lateByMs: 1200 },
		cause: new Error('Kiểm tra'),
	} as unknown as DiagnosticEvent;
}

describe('ReminderProvider diagnostics', () => {
	beforeEach(() => {
		mockInstalled.length = 0;
		mockReport.mockClear();
	});

	it('writes a forwarded event as its code under reminder.sdk, and nothing else', () => {
		let tree!: ReactTestRenderer.ReactTestRenderer;
		ReactTestRenderer.act(() => {
			tree = ReactTestRenderer.create(<ReminderProvider>{null}</ReminderProvider>);
		});

		const sink = mockInstalled.at(-1);
		expect(sink).toEqual(expect.any(Function));
		sink!(event('PAST_ENTRY_FAILED'));

		expect(mockReport).toHaveBeenCalledTimes(1);
		expect(mockReport).toHaveBeenCalledWith({
			code: 'PAST_ENTRY_FAILED',
			operation: 'reminder.sdk',
		});

		ReactTestRenderer.act(() => tree.unmount());
	});

	it('uninstalls its sink when it unmounts', () => {
		let tree!: ReactTestRenderer.ReactTestRenderer;
		ReactTestRenderer.act(() => {
			tree = ReactTestRenderer.create(<ReminderProvider>{null}</ReminderProvider>);
		});
		ReactTestRenderer.act(() => tree.unmount());

		expect(mockInstalled.at(-1)).toBeNull();
	});
});
