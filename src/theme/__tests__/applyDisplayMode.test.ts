import { applyThemeMode } from '@chipmobilesdk/rn-theme';
import { Appearance } from 'react-native';
import { UnistylesRuntime } from 'react-native-unistyles';

import { createDisplayModeApplier, nativeChoice, setAppTheme } from '../mode';

jest.mock('@chipmobilesdk/rn-theme', () => ({ applyThemeMode: jest.fn() }));
jest.mock('react-native-unistyles', () => ({
	UnistylesRuntime: { setAdaptiveThemes: jest.fn(), setTheme: jest.fn() },
}));

type SchemeListener = (preferences: { colorScheme: 'light' | 'dark' }) => void;

/**
 * The real wiring (rn-theme 1.4.0 records every `applyThemeMode` natively):
 * only the user's choice may reach it, never the scheme Tự động follows.
 */
describe('applyDisplayMode wiring', () => {
	let listener: SchemeListener | null = null;

	beforeEach(() => {
		jest.clearAllMocks();
		listener = null;
		jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
		jest.spyOn(Appearance, 'getColorScheme').mockReturnValue('dark');
		jest
			.spyOn(Appearance, 'addChangeListener')
			.mockImplementation(next => {
				listener = next as SchemeListener;
				return { remove: jest.fn() } as never;
			});
	});

	const apply = () =>
		createDisplayModeApplier(Appearance, setAppTheme, nativeChoice);

	it('records Tự động as system and follows the phone without recording', () => {
		apply()('auto');
		listener?.({ colorScheme: 'light' });
		listener?.({ colorScheme: 'dark' });

		expect(applyThemeMode).toHaveBeenCalledTimes(1);
		expect(applyThemeMode).toHaveBeenCalledWith('system');
		expect(UnistylesRuntime.setTheme).toHaveBeenNthCalledWith(1, 'dark');
		expect(UnistylesRuntime.setTheme).toHaveBeenNthCalledWith(2, 'light');
		expect(UnistylesRuntime.setTheme).toHaveBeenNthCalledWith(3, 'dark');
	});

	it('records a fixed choice as itself', () => {
		apply()('light');
		apply()('dark');

		expect((applyThemeMode as jest.Mock).mock.calls).toEqual([
			['light'],
			['dark'],
		]);
	});

	it('turns adaptive themes off before setting a theme', () => {
		setAppTheme('dark');

		const adaptive = (UnistylesRuntime.setAdaptiveThemes as jest.Mock).mock
			.invocationCallOrder[0];
		const theme = (UnistylesRuntime.setTheme as jest.Mock).mock
			.invocationCallOrder[0];
		expect(UnistylesRuntime.setAdaptiveThemes).toHaveBeenCalledWith(false);
		expect(adaptive).toBeLessThan(theme);
	});
});
