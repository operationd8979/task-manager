import {
	dateAt,
	deviceZone,
	nextWholeHour,
	setDeviceTimeZoneReader,
	timeAt,
	today,
	todayInZone,
	toDateTime,
	toInstantInZone,
} from '../date';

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

/**
 * The device-zone fix for the screens (2026-11-29). In a warm process after a
 * time-zone change the JS engine still reads the zone it started in, while the
 * OS picker and the clock on screen read the device's. Every conversion between
 * a real instant and a wall-clock value therefore has to go through the zone
 * the reader reports, and these tests pin that with a zone Jest is not in.
 */
describe('with a device zone reader installed', () => {
	afterEach(() => setDeviceTimeZoneReader(null));

	it('reads now, today and the next whole hour on the device clock', () => {
		setDeviceTimeZoneReader(() => 'Asia/Kolkata');
		// 04:44 UTC is 10:14 in Kolkata.
		const now = new Date('2026-11-29T04:44:00.000Z');
		expect(timeAt(now)).toBe('10:14');
		expect(dateAt(now)).toBe('2026-11-29');
		expect(today(now)).toBe('2026-11-29');
		expect(nextWholeHour(now)).toBe('11:00');
	});

	it('crosses midnight with the device, not the engine', () => {
		setDeviceTimeZoneReader(() => 'Asia/Tokyo');
		expect(today(new Date('2026-11-22T16:30:00.000Z'))).toBe('2026-11-23');
	});

	it('turns a stored date and time into the instant the device clock shows it', () => {
		setDeviceTimeZoneReader(() => 'Asia/Kolkata');
		expect(toDateTime('2026-11-29', '14:30').toISOString()).toBe(
			'2026-11-29T09:00:00.000Z',
		);
	});

	/**
	 * What the picker does: open at the stored value, let the OS set hours and
	 * minutes on its own (device) clock, read the result back. Picking 13:00 must
	 * store 13:00 — on the phone it stored 14:30.
	 */
	it('round-trips a picked time without shifting it', () => {
		setDeviceTimeZoneReader(() => 'Asia/Kolkata');
		const opened = toDateTime('2026-11-29', '12:00');
		expect(timeAt(opened)).toBe('12:00');
		// The OS moves the instant by exactly the wall-clock difference, 1 hour.
		const picked = new Date(opened.getTime() + 60 * 60_000);
		expect(timeAt(picked)).toBe('13:00');
		expect(dateAt(toDateTime('2026-11-29', '12:00'))).toBe('2026-11-29');
	});

	it('follows a zone change on the next read', () => {
		let zone = 'Asia/Ho_Chi_Minh';
		setDeviceTimeZoneReader(() => zone);
		const instant = new Date('2026-11-29T05:00:00.000Z');
		expect(timeAt(instant)).toBe('12:00');
		zone = 'Asia/Kolkata';
		setDeviceTimeZoneReader(() => zone); // drops the one-second cache
		expect(timeAt(instant)).toBe('10:30');
	});

	it('falls back to the engine zone when the reader fails or answers nonsense', () => {
		const engine = toDateTime('2026-11-22', '21:35').getTime();
		setDeviceTimeZoneReader(() => {
			throw new Error('no native module');
		});
		expect(deviceZone()).toBeUndefined();
		expect(toDateTime('2026-11-22', '21:35').getTime()).toBe(engine);
		setDeviceTimeZoneReader(() => 'Not/AZone');
		expect(deviceZone()).toBeUndefined();
		expect(toDateTime('2026-11-22', '21:35').getTime()).toBe(engine);
	});
});
