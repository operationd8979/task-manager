import React, {
	createContext,
	useCallback,
	useContext,
	useMemo,
	useState,
} from 'react';
import { StyleSheet, View } from 'react-native';

/**
 * Keeps a screen reader inside an open sheet.
 *
 * Sheets are drawn in the bottom-sheet library's portal, beside the navigator
 * rather than over it in the accessibility tree. So with the task form open,
 * TalkBack could still swipe onto the timeline's header and rows underneath it
 * (specs/006 AC-4.4). Every open `Sheet` registers here, and
 * `HiddenWhileSheetOpen` takes what it wraps out of the tree while any is open.
 */
interface SheetPresence {
	/** Called by a sheet when it opens; the result is called when it closes. */
	register: () => () => void;
	open: boolean;
}

const SheetPresenceContext = createContext<SheetPresence | null>(null);

export function SheetPresenceProvider({
	children,
}: {
	children: React.ReactNode;
}) {
	const [count, setCount] = useState(0);
	const register = useCallback(() => {
		setCount(value => value + 1);
		let done = false;
		return () => {
			if (!done) {
				done = true;
				setCount(value => value - 1);
			}
		};
	}, []);
	const value = useMemo(
		() => ({ register, open: count > 0 }),
		[register, count],
	);
	return (
		<SheetPresenceContext.Provider value={value}>
			{children}
		</SheetPresenceContext.Provider>
	);
}

/** For `Sheet`. Outside a provider (tests, previews) there is nothing to hide. */
export function useSheetPresence(): SheetPresence['register'] | null {
	return useContext(SheetPresenceContext)?.register ?? null;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });

/** Wraps what sits behind the sheets: the navigator and its screens. */
export function HiddenWhileSheetOpen({
	children,
}: {
	children: React.ReactNode;
}) {
	const open = useContext(SheetPresenceContext)?.open ?? false;
	return (
		<View
			style={styles.fill}
			importantForAccessibility={open ? 'no-hide-descendants' : 'auto'}
			accessibilityElementsHidden={open}
		>
			{children}
		</View>
	);
}
