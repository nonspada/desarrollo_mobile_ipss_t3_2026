import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { TOUCH_TARGET, md3, shape, spacing, typography } from './theme';

/** Shared MD3 building blocks with accessibility baked in (48dp targets, roles, states, live regions). */

type ButtonVariant = 'filled' | 'tonal' | 'outlined' | 'text' | 'danger';

interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  hint?: string;
  disabled?: boolean;
  busy?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  /** Overrides the visible label for screen readers (e.g. adds the item name). */
  accessibilityLabel?: string;
}

const BUTTON_COLORS: Record<ButtonVariant, { bg: string; fg: string; border?: string }> = {
  filled: { bg: md3.primary, fg: md3.onPrimary },
  tonal: { bg: md3.secondaryContainer, fg: md3.onSecondaryContainer },
  outlined: { bg: 'transparent', fg: md3.primary, border: md3.outline },
  text: { bg: 'transparent', fg: md3.primary },
  danger: { bg: md3.error, fg: md3.onError },
};

export function Button({ label, onPress, variant = 'filled', hint, disabled, busy, testID, style, accessibilityLabel }: ButtonProps) {
  const palette = BUTTON_COLORS[variant];
  const inactive = Boolean(disabled || busy);
  return (
    <Pressable
      testID={testID}
      onPress={onPress}
      disabled={inactive}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={hint}
      accessibilityState={{ disabled: inactive, busy: Boolean(busy) }}
      android_ripple={{ color: md3.outlineVariant }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: palette.bg, borderColor: palette.border ?? 'transparent' },
        palette.border ? styles.buttonBorder : null,
        pressed && styles.pressed,
        inactive && !busy && styles.disabled,
        style,
      ]}
    >
      {busy ? (
        <ActivityIndicator color={palette.fg} accessibilityLabel="Cargando" />
      ) : (
        <Text style={[styles.buttonLabel, { color: palette.fg }]}>{label}</Text>
      )}
    </Pressable>
  );
}

interface TextFieldProps extends Omit<TextInputProps, 'style'> {
  label: string;
  error?: string;
  helper?: string;
}

/** Outlined text field: visible label, helper text and an error announced by screen readers. */
export function TextField({ label, error, helper, accessibilityHint, ...inputProps }: TextFieldProps) {
  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, error ? styles.fieldLabelError : null]} importantForAccessibility="no">
        {label}
      </Text>
      <TextInput
        {...inputProps}
        accessibilityLabel={label}
        accessibilityHint={error ? `Error: ${error}` : accessibilityHint ?? helper}
        placeholderTextColor={md3.onSurfaceVariant}
        style={[styles.input, error ? styles.inputError : null, inputProps.multiline ? styles.multiline : null]}
      />
      {error ? (
        <Text style={styles.errorText} accessibilityLiveRegion="assertive" accessibilityRole="alert">
          {error}
        </Text>
      ) : helper ? (
        <Text style={styles.helperText}>{helper}</Text>
      ) : null}
    </View>
  );
}

type MessageTone = 'info' | 'error' | 'success';

const MESSAGE_COLORS: Record<MessageTone, { bg: string; fg: string }> = {
  info: { bg: md3.secondaryContainer, fg: md3.onSecondaryContainer },
  error: { bg: md3.errorContainer, fg: md3.onErrorContainer },
  success: { bg: md3.primaryContainer, fg: md3.onPrimaryContainer },
};

/** Inline banner announced as a live region (errors assertive, the rest polite). */
export function StatusMessage({ tone, children, testID }: { tone: MessageTone; children: ReactNode; testID?: string }) {
  const palette = MESSAGE_COLORS[tone];
  return (
    <View
      testID={testID}
      accessible
      style={[styles.message, { backgroundColor: palette.bg }]}
      accessibilityLiveRegion={tone === 'error' ? 'assertive' : 'polite'}
      accessibilityRole={tone === 'error' ? 'alert' : 'text'}
    >
      <Text style={[styles.messageText, { color: palette.fg }]}>{children}</Text>
    </View>
  );
}

interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

/** MD3 segmented buttons used as tabs/filters; each segment reports its selected state. */
export function SegmentedButtons<T extends string>({
  options,
  value,
  onChange,
  role = 'tab',
  testIDPrefix,
}: {
  options: SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  role?: 'tab' | 'radio';
  testIDPrefix?: string;
}) {
  return (
    <View style={styles.segmented} accessibilityRole={role === 'tab' ? 'tablist' : 'radiogroup'}>
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <Pressable
            key={option.value}
            testID={testIDPrefix ? `${testIDPrefix}-${option.value}` : undefined}
            onPress={() => onChange(option.value)}
            accessibilityRole={role}
            accessibilityLabel={option.label}
            accessibilityState={role === 'tab' ? { selected } : { checked: selected }}
            android_ripple={{ color: md3.outlineVariant }}
            style={[
              styles.segment,
              index > 0 && styles.segmentDivider,
              selected && styles.segmentSelected,
            ]}
          >
            <Text style={[styles.segmentLabel, selected && styles.segmentLabelSelected]}>
              {selected ? `✓ ${option.label}` : option.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: TOUCH_TARGET,
    minWidth: TOUCH_TARGET,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.sm,
    borderRadius: shape.full,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  buttonBorder: { borderWidth: 1 },
  buttonLabel: { ...typography.labelLarge, textAlign: 'center' },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.38 },
  field: { marginBottom: spacing.md },
  fieldLabel: { ...typography.labelLarge, color: md3.onSurfaceVariant, marginBottom: spacing.xs },
  fieldLabelError: { color: md3.error },
  input: {
    minHeight: TOUCH_TARGET + 8,
    borderWidth: 1,
    borderColor: md3.outline,
    borderRadius: shape.extraSmall,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    backgroundColor: md3.surfaceContainerLowest,
    color: md3.onSurface,
    ...typography.bodyLarge,
  },
  inputError: { borderColor: md3.error, borderWidth: 2 },
  multiline: { minHeight: 96, textAlignVertical: 'top' },
  errorText: { ...typography.bodySmall, color: md3.error, marginTop: spacing.xs },
  helperText: { ...typography.bodySmall, color: md3.onSurfaceVariant, marginTop: spacing.xs },
  message: { borderRadius: shape.medium, padding: spacing.md, marginVertical: spacing.sm },
  messageText: { ...typography.bodyMedium },
  segmented: {
    flexDirection: 'row',
    borderWidth: 1,
    borderColor: md3.outline,
    borderRadius: shape.full,
    overflow: 'hidden',
  },
  segment: {
    flex: 1,
    minHeight: TOUCH_TARGET,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.md,
  },
  segmentDivider: { borderLeftWidth: 1, borderLeftColor: md3.outline },
  segmentSelected: { backgroundColor: md3.secondaryContainer },
  segmentLabel: { ...typography.labelLarge, color: md3.onSurface, textAlign: 'center' },
  segmentLabelSelected: { color: md3.onSecondaryContainer },
});
