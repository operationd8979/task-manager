import React, { useState } from 'react';
import { Keyboard, Platform, Pressable } from 'react-native';
import DateTimePicker, {
	type DateTimePickerEvent,
} from '@react-native-community/datetimepicker';
import { StyleSheet, useUnistyles } from 'react-native-unistyles';

import { Text } from '../../../components/Text';
import {
	dateAt,
	timeAt,
	toDateTime,
	type LocalDate,
	type LocalTime,
} from '../../../lib/date';

interface BaseProps {
	accessibilityLabel: string;
}

export interface DateFieldProps extends BaseProps {
	mode: 'date';
	value: LocalDate;
	onChange: (next: LocalDate) => void;
}

export interface TimeFieldProps extends BaseProps {
	mode: 'time';
	/** The day the time belongs to, so the picker opens at the right instant. */
	date: LocalDate;
	value: LocalTime;
	onChange: (next: LocalTime) => void;
}

export type DateTimeFieldProps = DateFieldProps | TimeFieldProps;

/**
 * The OS picker, per Principle I — it follows the device's 12/24-hour setting
 * and first-day-of-week without the app reimplementing either.
 *
 * On Android the picker is a dialog that appears when mounted, so it is
 * rendered conditionally; on iOS it is inline and dismisses itself.
 */
export function DateTimeField(props: DateTimeFieldProps) {
	const [open, setOpen] = useState(false);
	const { theme } = useUnistyles();

	// The native dialog shows and returns instants on the DEVICE's clock, so both
	// directions go through the device zone. A warm JS engine can still be on the
	// zone the process started in; converting through it shifted every pick by
	// the gap between the two (13:00 picked, 14:30 stored). The date opens at
	// noon so no zone offset can push it onto a neighbouring day.
	const current =
		props.mode === 'date'
			? toDateTime(props.value, '12:00')
			: toDateTime(props.date, props.value);

	const display = props.mode === 'date' ? props.value : props.value;

	const handleChange = (event: DateTimePickerEvent, picked?: Date) => {
		// Android reports dismissal explicitly; treat anything else as a cancel too.
		if (Platform.OS === 'android') {
			setOpen(false);
		}
		if (event.type !== 'set' || !picked) {
			return;
		}
		if (props.mode === 'date') {
			props.onChange(dateAt(picked));
		} else {
			props.onChange(timeAt(picked));
		}
	};

	return (
		<>
			<Pressable
				accessibilityRole="button"
				accessibilityLabel={props.accessibilityLabel}
				accessibilityValue={{ text: display }}
				// The OS picker is about to cover the screen; leaving the keyboard
				// underneath it means it is still there when the picker closes.
				onPress={() => {
					Keyboard.dismiss();
					setOpen(true);
				}}
				style={styles.trigger}>
				<Text style={styles.value}>{display}</Text>
			</Pressable>
			{open ? (
				<DateTimePicker
					value={current}
					mode={props.mode}
					onChange={handleChange}
					// Every time in the app is 24-hour (lib/date.ts); a 12-hour dial
					// opened 22:00 as "10 PM" (specs/006 AC-1.5).
					is24Hour
					// iOS only. The Android dialogs take theirs from the native theme
					// (android/app/src/main/res/values/styles.xml, AppPickerDialog);
					// light/dark on both follows Hiển thị (theme/mode.ts).
					accentColor={theme.tone.accent.fg}
				/>
			) : null}
		</>
	);
}

const styles = StyleSheet.create(theme => ({
	trigger: {
		...theme.box.touchTarget,
		paddingHorizontal: theme.spacing.sm,
		borderWidth: theme.borderWidth.thin,
		borderColor: theme.color.outline,
		backgroundColor: theme.color.surfaceContainerHigh,
	},
	value: theme.text.body,
}));
