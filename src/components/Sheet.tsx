import React, {
	createContext,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
	type ComponentRef,
} from 'react';
import { BackHandler, Pressable, View, type LayoutChangeEvent } from 'react-native';
import {
	BottomSheetBackdrop,
	BottomSheetFooter,
	BottomSheetModal,
	BottomSheetScrollView,
	type BottomSheetBackdropProps,
	type BottomSheetFooterProps,
	type BottomSheetScrollViewMethods,
} from '@gorhom/bottom-sheet';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';
import { layout, presets } from '@chipmobilesdk/rn-theme';

import { useRevealFocusedField } from '../hooks/useRevealFocusedField';
import { useT } from '../i18n/useT';
import { BAR_HEIGHT } from '../theme/tokens';
import { useSheetPresence } from './SheetPresence';
import { Text } from './Text';

/** Minimum gap to the screen edge, so the timeline stays visible behind. */
const TOP_GAP = 24;

/** What a text field inside a sheet can ask of the sheet around it. */
export interface SheetField {
	/** Scroll the focused field into sight above the keyboard, if it is not. */
	reveal: (animated: boolean) => void;
}

const SheetFieldContext = createContext<SheetField | null>(null);

/** For the text field component; throws outside a Sheet, where it cannot work. */
export function useSheetField(): SheetField {
	const field = useContext(SheetFieldContext);
	if (field === null) {
		throw new Error('useSheetField must be used inside a Sheet');
	}
	return field;
}

export interface SheetProps {
	title: string;
	children: React.ReactNode;
	/** Pinned to the bottom of the sheet; stays visible with the keyboard open. */
	footer?: React.ReactNode;
	/**
	 * A blocking sheet cannot be swiped down or dismissed by tapping the scrim.
	 * Used by the apply-scope sheet: a stray tap must never write data (S-05).
	 */
	blocking?: boolean;
	onClose?: () => void;
	/**
	 * The sheet body scrolls, so the ref belongs to the sheet rather than to the
	 * screen inside it. Exposed for the one caller that needs to move the view
	 * itself — bringing a validation error back into sight.
	 */
	scrollRef?: React.Ref<BottomSheetScrollViewMethods>;
}

/** Placeholder until the icon set is chosen (decisions.md D-06). */
const CLOSE_GLYPH = '×';

const styles = StyleSheet.create(theme => ({
	background: {
		backgroundColor: theme.color.background,
		borderRadius: theme.radius.md,
	},
	header: {
		...layout.rowBetween,
		minHeight: BAR_HEIGHT.sheetHeader,
		paddingLeft: theme.spacing.md,
		borderBottomWidth: theme.borderWidth.thick,
		borderBottomColor: theme.color.onBackground,
		// The handle sits above the sheet's own background, and the body scrolls
		// right up to it, so it has to be opaque in its own right.
		backgroundColor: theme.color.background,
		borderTopLeftRadius: theme.radius.md,
		borderTopRightRadius: theme.radius.md,
	},
	title: {
		...theme.appType.sheetTitle,
		...presets.glyphAlign,
		color: theme.color.onBackground,
		// Takes the row so the close button is pushed to the far edge of the SAME
		// line rather than being wrapped onto the next one.
		...layout.fill,
	},
	close: {
		width: theme.size.touchTarget,
		height: theme.size.touchTarget,
		...layout.center,
	},
	closeGlyph: {
		...theme.text.title,
		...presets.glyphAlign,
	},
	body: {
		padding: theme.spacing.md,
		gap: theme.spacing.md,
	},
	footer: {
		...theme.border.top,
		minHeight: BAR_HEIGHT.action,
		backgroundColor: theme.color.background,
	},
	/**
	 * Covers the strip the footer is lifted off (the gesture bar's inset). The
	 * body scrolls behind the footer, so without this its last fields showed
	 * through underneath the action button.
	 */
	footerInset: (height: number) => ({
		position: 'absolute',
		top: '100%',
		left: 0,
		right: 0,
		height,
		backgroundColor: theme.color.background,
	}),
}));

export function Sheet({
	title,
	children,
	footer,
	blocking = false,
	onClose,
	scrollRef,
}: SheetProps) {
	const t = useT();
	const sheet = useRef<BottomSheetModal>(null);
	/** True once the owner has taken this sheet off screen. See `handleDismiss`. */
	const removed = useRef(false);
	/** Set when the library closed the sheet itself (a pan down). See `handleDismiss`. */
	const closedByGesture = useRef(false);
	const [dismissals, setDismissals] = useState(0);

	/**
	 * BottomSheetModal is an imperative component: it renders nothing at all
	 * until `present()` is called on its ref. Every call site here is declarative
	 * — the sheet is mounted exactly when it should be visible — so the bridge
	 * between the two belongs in this one place rather than in six screens.
	 *
	 * Without it the buttons that open a sheet look dead: the press fires and the
	 * state updates, but nothing is ever drawn.
	 */
	useEffect(() => {
		sheet.current?.present();
		return () => {
			removed.current = true;
		};
	}, []);

	/** While this sheet is up, the screen behind it is hidden from a screen reader. */
	const registerPresence = useSheetPresence();
	useEffect(() => registerPresence?.(), [registerPresence]);

	/**
	 * `onDismiss` answers two different questions with one callback: "the user
	 * closed this" and "the owner replaced this". Only the first is news.
	 *
	 * The library reports a dismissal when the EXIT ANIMATION ends, which is a
	 * few hundred milliseconds after the tap that caused it. So a row action —
	 * unmount this sheet, then open the next one — had its replacement wiped by
	 * the reply to a close it had already handled: the sheet shut and no dialog
	 * appeared. Once React has unmounted us, the owner has already decided what
	 * is on screen and does not need telling.
	 */
	const handleDismiss = useCallback(() => {
		if (removed.current) {
			return;
		}
		closedByGesture.current = true;
		onClose?.();
		// Re-checked after the owner has answered: see the effect below.
		setDismissals(count => count + 1);
	}, [onClose]);

	/**
	 * A pan down closes the sheet before anyone is asked. An owner that refuses —
	 * the task form with unsaved edits shows its "save or discard" prompt instead
	 * of closing — keeps us mounted, and a mounted sheet must be on screen: left
	 * hidden, the owner still thought it open, so tapping New task changed
	 * nothing and the button looked dead. An owner that agrees unmounts us, and
	 * this never runs.
	 */
	useEffect(() => {
		if (closedByGesture.current) {
			closedByGesture.current = false;
			sheet.current?.present();
		}
	}, [dismissals]);

	/**
	 * On Android, back is how a sheet is dismissed. Neither the sheet library nor
	 * the navigator claims it, so without this the press falls through to the
	 * navigator, finds the timeline at the root of the stack, and quits the app
	 * with the sheet still open.
	 *
	 * Always consumed, even when a sheet chose not to pass `onClose`: leaving the
	 * app is never the right answer to back while a sheet is up. Listeners fire
	 * most-recent-first, so a nested sheet closes before the one that opened it.
	 */
	useEffect(() => {
		const subscription = BackHandler.addEventListener(
			'hardwareBackPress',
			() => {
				onClose?.();
				return true;
			},
		);
		return () => subscription.remove();
	}, [onClose]);

	const insets = useSafeAreaInsets();
	const { theme } = useUnistyles();
	const scrim = theme.color.scrim;

	const scroll = useRef<BottomSheetScrollViewMethods | null>(null);
	const content = useRef<ComponentRef<typeof View> | null>(null);
	const footerHeight = useRef(0);
	const field = useRevealFocusedField({
		scroll,
		content,
		coveredBottom: footerHeight,
		margin: theme.spacing.md,
	});
	const fieldApi = useMemo<SheetField>(
		() => ({ reveal: field.reveal }),
		[field.reveal],
	);

	/** The sheet needs the scroll view too, so the caller's ref is fed from here. */
	const attachScroll = useCallback(
		(node: BottomSheetScrollViewMethods | null) => {
			scroll.current = node;
			if (typeof scrollRef === 'function') {
				scrollRef(node);
			} else if (scrollRef) {
				scrollRef.current = node;
			}
		},
		[scrollRef],
	);

	const measureFooter = useCallback((event: LayoutChangeEvent) => {
		footerHeight.current = event.nativeEvent.layout.height;
	}, []);

	const renderBackdrop = useCallback(
		(props: BottomSheetBackdropProps) => (
			<BottomSheetBackdrop
				{...props}
				appearsOnIndex={0}
				disappearsOnIndex={-1}
				// A tap on the scrim asks the owner, exactly like × and back: the
				// owner decides whether to close, or to ask about unsaved edits first.
				// `'close'` would hide the sheet before anyone was asked. Snapping to
				// the current position keeps the tap handler attached and moves
				// nothing ('none' would detach it and drop `onPress`).
				pressBehavior={blocking ? 'none' : 0}
				onPress={blocking ? undefined : onClose}
				// A plain object, not a Unistyles style: RN style arrays do not accept
				// Unistyles' style objects, and the animated opacity must survive.
				style={[props.style, { backgroundColor: scrim }]}
			/>
		),
		[blocking, onClose, scrim],
	);

	const renderFooter = useMemo(() => {
		if (!footer) {
			return undefined;
		}
		return (props: BottomSheetFooterProps) => (
			// `bottomInset` rather than padding inside the footer: the library shifts
			// it out of the way when the keyboard opens, and padding would sit there
			// as dead space above the keyboard.
			<BottomSheetFooter {...props} bottomInset={insets.bottom}>
				<View style={styles.footer} onLayout={measureFooter}>
					{footer}
				</View>
				<View style={styles.footerInset(insets.bottom)} />
			</BottomSheetFooter>
		);
	}, [footer, insets.bottom, measureFooter]);

	/**
	 * `enableFooterMarginAdjustment` reserves the footer's own height; this adds
	 * the inset the footer is lifted by, so the reserved space matches exactly
	 * what covers the content.
	 */
	const contentStyle = useMemo(
		() => ({ paddingBottom: insets.bottom }),
		[insets.bottom],
	);

	/**
	 * The header is the sheet's HANDLE, not the first row of its content.
	 *
	 * `stickyHeaderIndices` was the obvious way to pin it and it is a trap: React
	 * Native's sticky wrapper hoists the child's style onto itself and hands the
	 * child `{flex: 1}` instead (ScrollViewStickyHeader). Our `flexDirection:
	 * 'row'` went with it, so the title and the close button stacked into a
	 * column. The handle slot is outside the scrollable, is measured into the
	 * sheet's height by the library, and keeps the style we give it.
	 */
	const renderHandle = useCallback(
		() => (
			<View style={styles.header}>
				{/* One line: a title that wraps would push the close button off the
            row it belongs on. */}
				<Text style={styles.title} numberOfLines={1}>
					{title}
				</Text>
				{blocking ? null : (
					<Pressable
						accessibilityRole="button"
						accessibilityLabel={t('form.close')}
						onPress={onClose}
						style={styles.close}>
						<Text style={styles.closeGlyph}>{CLOSE_GLYPH}</Text>
					</Pressable>
				)}
			</View>
		),
		[title, blocking, onClose, t],
	);

	return (
		<BottomSheetModal
			ref={sheet}
			topInset={insets.top + TOP_GAP}
			enablePanDownToClose={!blocking}
			enableDynamicSizing
			/**
			 * The library's default is `switch`, which MINIMISES whichever sheet is
			 * already open when a second one is presented. Every nested sheet here is
			 * opened from inside its parent — repeat setup from the form, apply-scope
			 * from a row action — so the default made the screen the user was working
			 * in slide away the moment they opened a sub-sheet, which reads as the
			 * app closing their work. `push` stacks them instead.
			 */
			stackBehavior="push"
			/**
			 * The keyboard is handled by the sheet itself — it lifts, shrinks its
			 * scroll area to end at the keyboard, and parks the footer on top of
			 * it — but only for fields that are `BottomSheetTextInput`s (see
			 * SheetTextInput). `android_keyboardInputMode` stays at its default
			 * ("the sheet does the maths") because the app is edge-to-edge on every
			 * Android version (gradle.properties), so the window itself never
			 * resizes; letting both resize would lift the sheet twice.
			 *
			 * `restore` puts the sheet back where it was once the keyboard goes.
			 */
			keyboardBlurBehavior="restore"
			backdropComponent={renderBackdrop}
			footerComponent={renderFooter}
			backgroundStyle={styles.background}
			handleComponent={renderHandle}
			onDismiss={handleDismiss}>
			{/*
        A scrollable, not a plain view. `enableDynamicSizing` sizes the sheet to
        its content and caps it at the screen — but a BottomSheetView reports
        its full height and then simply overflows past the cap, which is why a
        long form ran off the bottom with its last fields unreachable. A
        scrollable reports its CONTENT size instead, so the sheet grows to fit,
        stops at the cap, and scrolls the remainder. It also coordinates with
        the pan-down-to-close gesture, which a bare ScrollView fights.
      */}
			<SheetFieldContext.Provider value={fieldApi}>
				<BottomSheetScrollView
					ref={attachScroll}
					enableFooterMarginAdjustment={Boolean(footer)}
					// Chips and toggles stay tappable while the keyboard is up, instead
					// of spending the first tap on dismissing it.
					keyboardShouldPersistTaps="handled"
					contentContainerStyle={contentStyle}
					onScroll={field.onScroll}
					onLayout={field.onViewportLayout}>
					<View ref={content} style={styles.body}>
						{children}
					</View>
				</BottomSheetScrollView>
			</SheetFieldContext.Provider>
		</BottomSheetModal>
	);
}

