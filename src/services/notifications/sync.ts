import type { RecurrenceOverride, RecurringRule } from '../../domain/recurrence';
import type { Task } from '../../domain/task';
import {
	reconcileReminders,
	type ReconcileReport,
	type ReminderReconciler,
} from './reconcile';

/** What one pass needs from the SDK runtime. */
export interface ReminderSyncService extends ReminderReconciler {
	runMaintenance(): Promise<unknown>;
	timeZone(): string;
}

export interface ReminderData {
	tasks: readonly Task[];
	rules: readonly RecurringRule[];
	overrides: readonly RecurrenceOverride[];
}

export interface ReminderSyncDeps {
	service: ReminderSyncService;
	load: () => Promise<ReminderData>;
	/** Records a failed step. Codes only, never notification content (FR-055b). */
	report: (failure: { error: unknown; operation: string }) => void;
	/** True once the caller no longer wants the result (the provider unmounted). */
	isCancelled?: () => boolean;
}

/**
 * One reminder pass: SDK maintenance, then reconciliation from the data.
 *
 * Maintenance is housekeeping: window refresh, re-anchoring after a zone change,
 * verification, and — from rn-notification 0.11.0 — sweeping a pending
 * wall-clock entry whose moment is more than 60s past, which is the one thing it
 * cancels. Reconciliation is the source of truth. So a maintenance failure is
 * reported and the pass carries on; it must never cost the reconcile.
 *
 * That isolation is not here for one defect. It holds whatever the installed
 * version does: the reconcile is what converges the device to the app's data,
 * and no housekeeping step is worth losing it for.
 *
 * History, and what the isolation was written for on 2026-11-29: up to
 * rn-notification 0.10.1, a zone change that moved a wall-clock reminder into
 * the past made re-anchoring throw on every run. The provider awaited
 * maintenance and reconciliation in one `try`, so every later pass, cold starts
 * included, skipped the reconcile, and the rest of the schedule stayed at the
 * old zone's instants until the stuck entry's alarm fired. 0.11.0 removed the
 * cause: the entry is cancelled instead, and one that still cannot be written
 * costs only itself.
 *
 * Returns undefined when the pass was cancelled. A failed data read or reconcile
 * propagates to the caller, which reports it like before.
 */
export async function syncReminders(
	deps: ReminderSyncDeps,
): Promise<ReconcileReport | undefined> {
	try {
		await deps.service.runMaintenance();
	} catch (error) {
		deps.report({ error, operation: 'reminder.maintenance' });
	}

	const data = await deps.load();
	if (deps.isCancelled?.()) {
		return undefined;
	}
	return reconcileReminders(deps.service, {
		...data,
		timeZone: deps.service.timeZone(),
	});
}
