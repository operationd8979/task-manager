import { nextWholeHour, todayInZone, toDateTime, toInstantInZone } from '../date';

/**
 * Runs without a renderer, like every other test under src — this is pure
 * wall-clock arithmetic (Principle II, VIII).
 */

const at = (iso: string) => new Date(iso);

describe('nextWholeHour', () => {
	it('rounds up to the next hour', () => {
		expect(nextWholeHour(at('2026-08-05T09:32:00'))).toBe('10:00');
		expect(nextWholeHour(at('2026-08-05T14:59:59'))).toBe('15:00');
	});

	it('moves on from an exact hour rather than offering the one just reached', () => {
		expect(nextWholeHour(at('2026-08-05T09:00:00'))).toBe('10:00');
	});

	it('pads a single-digit hour', () => {
		expect(nextWholeHour(at('2026-08-05T00:05:00'))).toBe('01:00');
	});

	it('clamps at the end of the day instead of wrapping to the start of it', () => {
		// 00:00 would be twenty-three hours in the PAST on the day being edited,
		// which is the opposite of what a "next hour" default is for.
		expect(nextWholeHour(at('2026-08-05T23:01:00'))).toBe('23:00');
		expect(nextWholeHour(at('2026-08-05T23:59:00'))).toBe('23:00');
	});

	it('still reaches the last hour from the one before it', () => {
		expect(nextWholeHour(at('2026-08-05T22:10:00'))).toBe('23:00');
	});
});

/**
 * Scheduling reads the zone from the device, not from the JS engine. A running
 * engine keeps the zone the process started in after the device changes zone,
 * so these must not depend on the zone Jest happens to run in.
 */
describe('toInstantInZone', () => {
	it('resolves a wall-clock time in the named zone, whatever the process zone', () => {
		expect(toInstantInZone('2026-11-22', '21:35', 'Asia/Tokyo').toISOString()).toBe(
			'2026-11-22T12:35:00.000Z',
		);
		expect(
			toInstantInZone('2026-11-22', '21:35', 'Asia/Ho_Chi_Minh').toISOString(),
		).toBe('2026-11-22T14:35:00.000Z');
		expect(toInstantInZone('2026-11-22', '03:00', 'Asia/Kolkata').toISOString()).toBe(
			'2026-11-21T21:30:00.000Z',
		);
	});

	it('handles midnight and a date that crosses the UTC day', () => {
		expect(toInstantInZone('2026-01-01', '00:00', 'Asia/Tokyo').toISOString()).toBe(
			'2025-12-31T15:00:00.000Z',
		);
		expect(
			toInstantInZone('2026-01-01', '23:30', 'America/Los_Angeles').toISOString(),
		).toBe('2026-01-02T07:30:00.000Z');
	});

	it('follows daylight saving on each side of a change', () => {
		// New York: EST (-5) before 8 March 2026, EDT (-4) after.
		expect(
			toInstantInZone('2026-03-07', '09:00', 'America/New_York').toISOString(),
		).toBe('2026-03-07T14:00:00.000Z');
		expect(
			toInstantInZone('2026-03-09', '09:00', 'America/New_York').toISOString(),
		).toBe('2026-03-09T13:00:00.000Z');
	});

	it('falls back to the local helper when the zone is missing or unreadable', () => {
		const local = toDateTime('2026-11-22', '21:35').getTime();
		expect(toInstantInZone('2026-11-22', '21:35', undefined).getTime()).toBe(local);
		expect(toInstantInZone('2026-11-22', '21:35', 'Not/AZone').getTime()).toBe(local);
	});
});

describe('todayInZone', () => {
	it('reads the date the clock in that zone shows', () => {
		const instant = new Date('2026-11-22T16:30:00.000Z');
		expect(todayInZone(instant, 'Asia/Tokyo')).toBe('2026-11-23');
		expect(todayInZone(instant, 'America/Los_Angeles')).toBe('2026-11-22');
	});
});
