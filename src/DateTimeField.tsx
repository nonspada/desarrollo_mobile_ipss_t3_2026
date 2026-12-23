import { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker, { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { TOUCH_TARGET, fonts, md3, shape, spacing, typography } from './theme';
import { Button } from './ui';

/**
 * Event date and time chosen with the platform picker: Material date and clock dialogs on
 * Android, a spinner sheet on iOS. The web build resolves DateTimeField.web.tsx instead.
 */
export interface DateTimeFieldProps {
  label: string;
  value: Date | null;
  onChange: (date: Date | null) => void;
  error?: string;
  testID?: string;
}

type PickerMode = 'date' | 'time';

const pad = (value: number) => String(value).padStart(2, '0');
export const formatTime = (date: Date) => `${pad(date.getHours())}:${pad(date.getMinutes())}`;
export const formatDay = (date: Date, long = false) =>
  date.toLocaleDateString('es-CL', long
    ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
    : { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** Starting point for a new event: the next full hour, so picking only a date gives a sane time. */
export function defaultEventDate(now = new Date()): Date {
  const next = new Date(now);
  next.setHours(now.getHours() + 1, 0, 0, 0);
  return next;
}

/** Applies the part the user picked (day or time) and keeps the other part of `base`. */
export function mergeDateTime(base: Date, picked: Date, mode: PickerMode): Date {
  const result = new Date(base);
  if (mode === 'date') result.setFullYear(picked.getFullYear(), picked.getMonth(), picked.getDate());
  else result.setHours(picked.getHours(), picked.getMinutes(), 0, 0);
  return result;
}

export default function DateTimeField({ label, value, onChange, error, testID }: DateTimeFieldProps) {
  const [iosMode, setIosMode] = useState<PickerMode | null>(null);
  const base = value ?? defaultEventDate();

  const apply = (mode: PickerMode) => (event: DateTimePickerEvent, picked?: Date) => {
    if (event.type === 'set' && picked) onChange(mergeDateTime(base, picked, mode));
  };

  const open = (mode: PickerMode) => {
    if (Platform.OS === 'android') {
      DateTimePickerAndroid.open({ value: base, mode, is24Hour: true, onChange: apply(mode) });
    } else {
      setIosMode((current) => (current === mode ? null : mode));
    }
  };

  const hint = (action: string) => (error ? `Error: ${error}` : action);

  return (
    <View style={styles.field}>
      <Text style={[styles.label, error ? styles.labelError : null]} importantForAccessibility="no">
        {label}
      </Text>
      <View style={styles.row}>
        <Pressable
          testID={testID ? `${testID}-day` : undefined}
          onPress={() => open('date')}
          accessibilityRole="button"
          accessibilityLabel={`Fecha del evento: ${value ? formatDay(value, true) : 'sin elegir'}`}
          accessibilityHint={hint('Abre el calendario')}
          style={[styles.box, styles.day, error ? styles.boxError : null]}
        >
          <Text style={[styles.value, value ? null : styles.placeholder]}>{value ? formatDay(value) : 'Elegir fecha'}</Text>
        </Pressable>
        <Pressable
          testID={testID ? `${testID}-time` : undefined}
          onPress={() => open('time')}
          accessibilityRole="button"
          accessibilityLabel={`Hora del evento: ${value ? formatTime(value) : 'sin elegir'}`}
          accessibilityHint={hint('Abre el selector de hora')}
          style={[styles.box, styles.time, error ? styles.boxError : null]}
        >
          <Text style={[styles.value, styles.mono, value ? null : styles.placeholder]}>{value ? formatTime(value) : 'Hora'}</Text>
        </Pressable>
      </View>
      {iosMode ? (
        <View style={styles.sheet}>
          <DateTimePicker
            testID={testID ? `${testID}-picker` : undefined}
            value={base}
            mode={iosMode}
            display="spinner"
            locale="es-CL"
            themeVariant="light"
            onChange={apply(iosMode)}
          />
          <Button variant="text" label="Listo" accessibilityLabel="Listo, cerrar selector" onPress={() => setIosMode(null)} style={styles.done} />
        </View>
      ) : null}
      {error ? (
        <Text style={styles.errorText} accessibilityLiveRegion="assertive" accessibilityRole="alert">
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
  box: {
    minHeight: TOUCH_TARGET + 8,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: md3.outline,
    borderRadius: shape.extraSmall,
    paddingHorizontal: spacing.lg,
    backgroundColor: md3.surfaceContainerLowest,
  },
  boxError: { borderColor: md3.error, borderWidth: 2 },
  value: { ...typography.bodyLarge, color: md3.onSurface },
  errorText: { ...typography.bodySmall, color: md3.error, marginTop: spacing.xs },
  row: { flexDirection: 'row', gap: spacing.md },
  day: { flexGrow: 1, flexBasis: 0 },
  time: { minWidth: 104 },
  placeholder: { color: md3.onSurfaceVariant },
  mono: { fontFamily: fonts.mono },
  sheet: { marginTop: spacing.sm, borderRadius: shape.medium, backgroundColor: md3.surfaceContainerLowest },
  done: { alignSelf: 'flex-end' },
});
