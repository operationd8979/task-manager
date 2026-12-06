/**
 * Android draws a few things before, or outside, JavaScript — the launcher
 * icon's background and the date/time picker dialogs — so their colours are
 * copies in android/app/src/main/res. A copy that drifts from its source is a
 * picker in last year's brand colour, which nobody notices on review; this
 * makes it a failing test that says which token to copy.
 *
 * A copy can also be right and still do nothing. Until specs/006 the picker
 * body colour was pinned here while the dialog painted AppCompat's hard-coded
 * white instead, so the dark picker showed white day numbers on white and the
 * suite stayed green. So the copies are followed to where the pickers use them,
 * and what the platform draws on them is held to the contrast it needs.
 */
import { readFileSync } from 'fs';
import path from 'path';
import { buildThemes, contrastRatio } from '@chipmobilesdk/rn-theme';

import { BRAND_COLORS } from '../brand';
import { themeConfig } from '../config';

const RES = path.resolve(__dirname, '../../../android/app/src/main/res');

/** WCAG AA: text, and icons or other non-text marks (1.4.11). */
const TEXT_MIN = 4.5;
const NON_TEXT_MIN = 3;

function read(file: string): string {
	return readFileSync(path.join(RES, file), 'utf8');
}

/** Every `<color name="…">#…</color>` in one resource file. */
function colors(file: string): Record<string, string> {
	const found: Record<string, string> = {};
	for (const match of read(file).matchAll(
		/<color name="(\w+)">(#[0-9A-Fa-f]+)<\/color>/g,
	)) {
		found[match[1]] = match[2].toUpperCase();
	}
	return found;
}

/** The `<item name="…">` values of one `<style>` in values/styles.xml. */
function styleItems(style: string): Record<string, string> {
	const body = new RegExp(
		`<style name="${style}"[^>]*>([\\s\\S]*?)</style>`,
	).exec(read('values/styles.xml'))?.[1];
	if (body === undefined) {
		throw new Error(`values/styles.xml has no style ${style}`);
	}
	const items: Record<string, string> = {};
	for (const match of body.matchAll(/<item name="([\w:]+)"[^>]*>([^<]+)<\/item>/g)) {
		items[match[1]] = match[2].trim();
	}
	return items;
}

/** Android writes alpha first (#AARRGGBB); the theme package reads it last. */
function fromAndroid(argb: string): string {
	return argb.length === 9 ? `#${argb.slice(3)}${argb.slice(1, 3)}` : argb;
}

/**
 * What AppCompat (1.7.1) draws picker text and icons with, by variant:
 * `primary_text_default_material_*` for day numbers and dial numerals,
 * `secondary_text_default_material_*` for the weekday row and, through
 * `colorControlNormal`, the arrows and the keyboard-input toggle.
 */
const PLATFORM_TEXT = {
	light: { primary: '#DE000000', secondary: '#8A000000' },
	dark: { primary: '#FFFFFFFF', secondary: '#B3FFFFFF' },
} as const;

const themes = buildThemes(themeConfig);

describe.each([
	['light', 'values/theme_colors.xml'],
	['dark', 'values-night/theme_colors.xml'],
] as const)('native %s colours', (scheme, file) => {
	const theme = themes[scheme];
	const native = colors(file);

	it.each([
		['app_accent', 'tone.accent.fg', theme.tone.accent.fg],
		['app_dialog_surface', 'color.surface', theme.color.surface],
	])('%s is a copy of %s', (name, _token, expected) => {
		expect(native[name]).toBe(expected.toUpperCase());
	});

	const body = native.app_dialog_surface;
	const text = PLATFORM_TEXT[scheme];
	it.each([
		['day numbers and dial numerals', fromAndroid(text.primary), TEXT_MIN],
		['the weekday row', fromAndroid(text.secondary), TEXT_MIN],
		['CANCEL and OK', native.app_accent, TEXT_MIN],
		['the arrows and the keyboard toggle', fromAndroid(text.secondary), NON_TEXT_MIN],
	])('keeps %s readable on the picker body', (_, foreground, minimum) => {
		expect(contrastRatio(foreground, body)).toBeGreaterThanOrEqual(minimum);
	});
});

describe('the picker dialogs', () => {
	it('open with AppPickerDialog', () => {
		const app = styleItems('AppTheme');
		expect(app['android:datePickerDialogTheme']).toBe('@style/AppPickerDialog');
		expect(app['android:timePickerDialogTheme']).toBe('@style/AppPickerDialog');
	});

	it('paint their body with app_dialog_surface, not the parent theme', () => {
		const background = styleItems('AppPickerDialog')['android:windowBackground'];
		expect(background).toMatch(/^@drawable\/\w+$/);
		const drawable = read(`drawable/${background!.slice('@drawable/'.length)}.xml`);
		const fills = [...drawable.matchAll(/android:color="([^"]+)"/g)].map(m => m[1]);
		expect(fills).toEqual(['@color/app_dialog_surface']);
	});

	it('take the accent from app_accent', () => {
		const picker = styleItems('AppPickerDialog');
		expect(picker.colorAccent).toBe('@color/app_accent');
		expect(picker['android:colorAccent']).toBe('@color/app_accent');
	});
});

it('keeps the launcher background on the brand primary', () => {
	expect(colors('values/ic_launcher_background.xml').ic_launcher_background).toBe(
		BRAND_COLORS.primary.toUpperCase(),
	);
});
