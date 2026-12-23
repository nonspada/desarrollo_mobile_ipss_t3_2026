import { createElement, useId } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import type { DateTimeFieldProps } from './DateTimeField';
import { formatEventDate, parseEventDate } from './events';
import { TOUCH_TARGET, fonts, md3, shape, spacing, typography } from './theme';

/**
 * Web build of DateTimeField: @react-native-community/datetimepicker has no web support, so
 * this renders the browser's own <input type="datetime-local">, which opens its native calendar.
 */
export default function DateTimeField({ label, value, onChange, error, testID }: DateTimeFieldProps) {
  const errorId = useId();
  return (
    <View style={styles.field}>
      <Text style={[styles.label, error ? styles.labelError : null]} importantForAccessibility="no">
        {label}
      </Text>
      {createElement('input', {
        type: 'datetime-local',
        'data-testid': testID,
        'aria-label': 'Fecha y hora del evento',
        'aria-invalid': Boolean(error),
        'aria-describedby': error ? errorId : undefined,
        value: value ? formatEventDate(value.toISOString()).replace(' ', 'T') : '',
        onChange: (event: { target: { value: string } }) => {
          const iso = parseEventDate(event.target.value);
          onChange(iso ? new Date(iso) : null);
        },
        style: {
          minHeight: TOUCH_TARGET + 8,
          boxSizing: 'border-box',
          width: '100%',
          padding: `0 ${spacing.lg}px`,
          border: `${error ? 2 : 1}px solid ${error ? md3.error : md3.outline}`,
          borderRadius: shape.extraSmall,
          backgroundColor: md3.surfaceContainerLowest,
          color: md3.onSurface,
          fontFamily: fonts.regular,
          fontSize: typography.bodyLarge.fontSize,
          accentColor: md3.primary,
        },
      })}
      {error ? (
        <Text nativeID={errorId} style={styles.errorText} accessibilityLiveRegion="assertive" accessibilityRole="alert">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: spacing.md },
  label: { ...typography.labelLarge, color: md3.onSurfaceVariant, marginBottom: spacing.xs },
  labelError: { color: md3.error },
  errorText: { ...typography.bodySmall, color: md3.error, marginTop: spacing.xs },
});
