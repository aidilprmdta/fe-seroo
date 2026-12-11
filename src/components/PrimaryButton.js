import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors } from "../theme/tokens";

export default function PrimaryButton({
  label,
  onPress,
  disabled = false,
  loading = false,
  secondary = false,
  accessibilityLabel,
}) {
  // Figma 52:8 / 134:1389: disabled memakai latar soft + label Muted.
  const isDisabled = disabled && !loading;
  const labelStyle = isDisabled
    ? styles.disabledLabel
    : secondary
      ? styles.secondaryLabel
      : styles.primaryLabel;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      disabled={disabled || loading}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary ? styles.secondary : styles.primary,
        isDisabled && styles.disabled,
        pressed && !disabled && !loading && styles.pressed,
      ]}
    >
      <View style={styles.content}>
        {loading ? (
          <Text style={[styles.label, labelStyle]}>
            Memproses...
          </Text>
        ) : (
          <Text style={[styles.label, labelStyle]}>
            {label}
          </Text>
        )}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 52,
    borderRadius: 10,
    borderWidth: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
  },
  primary: {
    backgroundColor: colors.light.primary,
    borderColor: colors.light.primary,
  },
  secondary: {
    backgroundColor: colors.light.surface,
    borderColor: colors.light.goldBorder,
  },
  content: {
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    fontSize: 16,
    fontWeight: "700",
    textAlign: "center",
  },
  primaryLabel: {
    color: colors.light.onPrimary,
  },
  secondaryLabel: {
    color: colors.light.textPrimary,
  },
  disabled: {
    backgroundColor: colors.light.disabledSurface,
    borderColor: colors.light.border,
  },
  disabledLabel: {
    color: colors.light.textSecondary,
  },
  pressed: {
    opacity: 0.82,
  },
});
