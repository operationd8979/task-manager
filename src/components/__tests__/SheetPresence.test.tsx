import React, { useEffect } from 'react';
import ReactTestRenderer from 'react-test-renderer';
import { View } from 'react-native';

import {
	HiddenWhileSheetOpen,
	SheetPresenceProvider,
	useSheetPresence,
} from '../SheetPresence';

/**
 * specs/006 AC-4.4: with the task form open, the timeline under it stayed in
 * the accessibility tree, so TalkBack could swipe behind the sheet. Every open
 * sheet registers, and the navigator is hidden while any is.
 */

function FakeSheet() {
	const register = useSheetPresence();
	useEffect(() => register?.(), [register]);
	return null;
}

function tree(sheets: number) {
	return (
		<SheetPresenceProvider>
			<HiddenWhileSheetOpen>
				<View testID="screen" />
			</HiddenWhileSheetOpen>
			{Array.from({ length: sheets }, (_, i) => (
				<FakeSheet key={i} />
			))}
		</SheetPresenceProvider>
	);
}

function hiding(renderer: ReactTestRenderer.ReactTestRenderer) {
	const wrapper = renderer.root.findAllByType(View)[0];
	return [wrapper.props.importantForAccessibility, wrapper.props.accessibilityElementsHidden];
}

describe('SheetPresence', () => {
	it('hides the screens while a sheet is open and restores them after', () => {
		let renderer!: ReactTestRenderer.ReactTestRenderer;
		ReactTestRenderer.act(() => {
			renderer = ReactTestRenderer.create(tree(0));
		});
		expect(hiding(renderer)).toEqual(['auto', false]);

		ReactTestRenderer.act(() => renderer.update(tree(1)));
		expect(hiding(renderer)).toEqual(['no-hide-descendants', true]);

		// A nested sheet closing leaves the first one open.
		ReactTestRenderer.act(() => renderer.update(tree(2)));
		ReactTestRenderer.act(() => renderer.update(tree(1)));
		expect(hiding(renderer)).toEqual(['no-hide-descendants', true]);

		ReactTestRenderer.act(() => renderer.update(tree(0)));
		expect(hiding(renderer)).toEqual(['auto', false]);
	});

	it('does nothing outside a provider', () => {
		expect(() =>
			ReactTestRenderer.act(() => {
				ReactTestRenderer.create(<FakeSheet />);
			}),
		).not.toThrow();
	});
});
