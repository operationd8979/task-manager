import type { NotificationRequest, ReconcileResult } from '@chipmobilesdk/rn-notification';

import type { Task } from '../../../domain/task';
import { syncReminders, type ReminderSyncService } from '../sync';

/**
 * The pass around reconciliation. Reconciliation itself is pinned against the
 * real SDK reconciler in reconcile.test.ts; what this pins is the ordering and
 * the failure boundary between maintenance and the reconcile.
 */

const task = (over: Partial<Task> = {}): Task => ({
	id: 't1',
	title: 'TZ6',
	note: null,
	taskDate: '2099-08-03',
	startTime: '14:30',
	endTime: null,
	status: 'processing',
	reminderEnabled: false,
	reminderOffsetMinutes: 15,
	...over,
});

const EMPTY_RESULT = {
	created: [],
	replaced: [],
	unchanged: [],
	cancelled: [],
	rejected: [],
	dropped: [],
} as unknown as ReconcileResult;

function fakeService(maintenance: () => Promise<unknown>) {
	const calls: string[] = [];
	const desiredSets: (readonly NotificationRequest[])[] = [];
	const service: ReminderSyncService = {
		runMaintenance: async () => {
			calls.push('maintenance');
			return maintenance();
		},
		reconcile: async desired => {
			calls.push('reconcile');
			desiredSets.push(desired);
			return EMPTY_RESULT;
		},
		timeZone: () => 'Asia/Ho_Chi_Minh',
	};
	return { service, calls, desiredSets };
}

const data = { tasks: [task()], rules: [], overrides: [] };

describe('syncReminders', () => {
	it('runs maintenance first, then reconciles from the data', async () => {
		const fake = fakeService(async () => undefined);
		const report = jest.fn();

		await syncReminders({ service: fake.service, load: async () => data, report });

		expect(fake.calls).toEqual(['maintenance', 'reconcile']);
		expect(fake.desiredSets[0].map(r => r.id)).toEqual(['task:t1']);
		expect(report).not.toHaveBeenCalled();
	});

	/**
	 * The phone, 2026-11-29: re-anchoring a reminder into the past threw on every
	 * run, and because the reconcile shared its `try`, nothing was ever rebuilt
	 * again — not even on a cold start.
	 */
	it('still reconciles when maintenance fails, and reports the failure', async () => {
		const failure = Object.assign(new Error('moment in the past'), {
			code: 'MOMENT_IN_PAST',
		});
		const fake = fakeService(async () => {
			throw failure;
		});
		const report = jest.fn();

		await syncReminders({ service: fake.service, load: async () => data, report });

		expect(fake.calls).toEqual(['maintenance', 'reconcile']);
		expect(fake.desiredSets[0].map(r => r.id)).toEqual(['task:t1']);
		expect(report).toHaveBeenCalledTimes(1);
		expect(report).toHaveBeenCalledWith({
			error: failure,
			operation: 'reminder.maintenance',
		});
	});

	it('computes the instants in the zone the service reports', async () => {
		const fake = fakeService(async () => undefined);

		await syncReminders({ service: fake.service, load: async () => data, report: jest.fn() });

		const moment = fake.desiredSets[0][0].moment as { at: number };
		// 14:30 in Ho Chi Minh City (UTC+7), whatever zone Jest runs in.
		expect(moment.at).toBe(Date.UTC(2099, 7, 3, 7, 30));
	});

	it('does not reconcile once the caller has gone away', async () => {
		const fake = fakeService(async () => undefined);

		const result = await syncReminders({
			service: fake.service,
			load: async () => data,
			report: jest.fn(),
			isCancelled: () => true,
		});

		expect(result).toBeUndefined();
		expect(fake.calls).toEqual(['maintenance']);
	});

	it('lets a failed data read reach the caller', async () => {
		const fake = fakeService(async () => undefined);

		await expect(
			syncReminders({
				service: fake.service,
				load: async () => {
					throw new Error('db closed');
				},
				report: jest.fn(),
			}),
		).rejects.toThrow('db closed');
		expect(fake.calls).toEqual(['maintenance']);
	});
});
